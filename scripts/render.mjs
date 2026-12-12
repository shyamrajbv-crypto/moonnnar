// Deterministic Headless Chromium SwiftShader Renderer for Munnar 3D Reel
// Modes:
//   node scripts/render.mjs --stills   -> renders 12 scene keyframe stills (1080x1920) + composites Malayalam karaoke + builds hook/overview sheets
//   node scripts/render.mjs --preview  -> renders short 60fps preview clips with audio & subtitles for user inspection gate
//   node scripts/render.mjs --final    -> renders full 4,539-frame 1080x1920@60fps master MP4 (ONLY after explicit user approval!)

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const ROOT = process.cwd();
const CHROME = '/data/user/0/ai.antigem/files/usr/bin/chromium-browser';
const MODE = process.argv.includes('--final')
  ? 'final'
  : process.argv.includes('--preview')
    ? 'preview'
    : 'stills';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function startServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanPath = decodeURIComponent(req.url.split('?')[0]);
      if (cleanPath === '/favicon.ico') {
        res.writeHead(204);
        return res.end();
      }
      const target = path.join(ROOT, cleanPath === '/' ? 'index.html' : cleanPath);
      if (!target.startsWith(ROOT) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        res.writeHead(404);
        return res.end('Not found');
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(target)] || 'application/octet-stream' });
      fs.createReadStream(target).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port }));
  });
}

async function launchBrowser(port, w = 1080, h = 1920) {
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--enable-unsafe-swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      `--window-size=${w},${h}`,
    ],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  const errors = [];
  let rejectFast;
  const failFast = new Promise((_, rej) => {
    rejectFast = rej;
  });
  page.on('pageerror', (e) => {
    console.error('PAGE ERROR:', e.stack || e.message);
    errors.push(e.message);
    rejectFast(e);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) {
      console.error('HTTP ERROR:', r.status(), r.url());
      errors.push(`HTTP ${r.status()} ${r.url()}`);
    }
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?w=${w}&h=${h}`, { waitUntil: 'domcontentloaded' });
  await Promise.race([
    page.waitForFunction('window.ready === true', { timeout: 120000 }),
    failFast,
  ]);
  if (errors.length) throw new Error(`Aborting due to browser errors: ${errors.join('; ')}`);
  return { browser, page };
}

function compositeOverlayOnStill(rawJpg, tSec, outPng) {
  const tmpSub = outPng.replace(/\.png$/, '_sub.png');
  execFileSync('python3', ['src/subtitles/malayalam_karaoke.py', '--still', String(tSec), tmpSub], { stdio: 'inherit' });
  execFileSync(
    'ffmpeg',
    [
      '-v', 'error', '-y',
      '-i', rawJpg,
      '-i', tmpSub,
      '-filter_complex', '[0:v][1:v]overlay=0:0',
      outPng,
    ],
    { stdio: 'inherit' }
  );
  fs.unlinkSync(tmpSub);
}

async function renderStills(page) {
  const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
  fs.mkdirSync(path.join(ROOT, 'out/stills'), { recursive: true });

  const times = tl.scenes.map((s) => ({
    id: s.lineId,
    name: s.id,
    t: Number(((s.beats.speak + s.beats.end) * 0.5).toFixed(3)),
  }));
  // Add explicit hero stills: hook at 1.4s, Ewing wheels at 33.5s, 1924 bridge collapse at 60.5s, and last frame at 75.3s
  times[0].t = 1.4;
  times[5].t = 33.5;
  times[9].t = 60.5;
  times[11].t = 74.2;

  const stillFiles = [];
  for (const item of times) {
    const dataUrl = await page.evaluate(async (t) => await window.frame(t), item.t);
    const rawJpg = path.join(ROOT, `out/stills/${item.id}_${item.name}_raw.jpg`);
    const finalPng = path.join(ROOT, `out/stills/${item.id}_${item.name}.png`);
    fs.writeFileSync(rawJpg, Buffer.from(dataUrl.split(',')[1], 'base64'));
    compositeOverlayOnStill(rawJpg, item.t, finalPng);
    fs.unlinkSync(rawJpg);
    stillFiles.push(finalPng);
    console.log(`Rendered still ${item.id} (${item.name}) @ t=${item.t}s -> ${finalPng}`);
  }

  // Build 4x3 overview contact sheet for quick visual inspection
  execFileSync(
    'python3',
    [
      '-c',
      `
from PIL import Image
files = ${JSON.stringify(stillFiles)}
tw, th = 360, 640
sheet = Image.new("RGB", (tw * 4, th * 3), (18, 20, 22))
for i, fp in enumerate(files[:12]):
    im = Image.open(fp).resize((tw, th), Image.Resampling.LANCZOS)
    sheet.paste(im, ((i % 4) * tw, (i // 4) * th))
sheet.save("out/stills/overview_sheet_12scenes.jpg", quality=92)
print("Saved out/stills/overview_sheet_12scenes.jpg")
`,
    ],
    { stdio: 'inherit' }
  );
}

async function renderRangeToMp4(page, startT, endT, fps, outRawMp4) {
  const startF = Math.round(startT * fps);
  const endF = Math.round(endT * fps);
  const total = endF - startF;
  fs.mkdirSync(path.dirname(outRawMp4), { recursive: true });

  const ff = spawn('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p',
    outRawMp4,
  ]);
  const done = new Promise((res, rej) => {
    ff.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg exited ${code}`))));
  });
  const t0 = Date.now();
  for (let i = 0; i < total; i++) {
    const fIdx = startF + i;
    const t = fIdx / fps;
    const dataUrl = await page.evaluate(async (ts) => await window.frame(ts), t);
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0 || i === total - 1) {
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      process.stdout.write(`\r  [${path.basename(outRawMp4)}] frame ${i + 1}/${total} (${elapsed}s)`);
    }
  }
  ff.stdin.end();
  await done;
  process.stdout.write('\n');
}

async function renderPreviews(page) {
  const fps = 60;
  // Build full audio master + subtitle overlay mov once
  execFileSync('python3', ['src/audio/sfx_synth.py'], { stdio: 'inherit' });
  execFileSync('python3', ['src/subtitles/malayalam_karaoke.py'], { stdio: 'inherit' });

  const clips = [
    { name: 'preview_01_hook', start: 0.0, end: 4.0 },
    { name: 'preview_02_ewing_monorail', start: 28.6, end: 32.6 },
    { name: 'preview_03_flood_1924', start: 57.5, end: 61.5 },
  ];

  for (const c of clips) {
    const rawMp4 = path.join(ROOT, `out/previews/${c.name}_raw.mp4`);
    const finalMp4 = path.join(ROOT, `out/previews/${c.name}.mp4`);
    await renderRangeToMp4(page, c.start, c.end, fps, rawMp4);
    const dur = (c.end - c.start).toFixed(3);
    execFileSync(
      'ffmpeg',
      [
        '-v', 'error', '-y',
        '-i', rawMp4,
        '-ss', String(c.start), '-t', dur, '-i', 'out/subtitles/subtitles_overlay.mov',
        '-ss', String(c.start), '-t', dur, '-i', 'out/audio/master_mix.wav',
        '-filter_complex', '[0:v][1:v]overlay=0:0:shortest=1[v]',
        '-map', '[v]', '-map', '2:a:0',
        '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '256k',
        finalMp4,
      ],
      { stdio: 'inherit' }
    );
    fs.unlinkSync(rawMp4);
    console.log(`Built preview clip -> ${finalMp4}`);
  }
}

async function renderFinal(page) {
  const tl = JSON.parse(fs.readFileSync(path.join(ROOT, 'timeline.json'), 'utf8'));
  const fps = tl.meta.fps;
  const dur = tl.meta.dur;
  execFileSync('python3', ['src/audio/sfx_synth.py'], { stdio: 'inherit' });
  execFileSync('python3', ['src/subtitles/malayalam_karaoke.py'], { stdio: 'inherit' });

  const rawMp4 = path.join(ROOT, 'out/final_raw_video.mp4');
  const finalMp4 = path.join(ROOT, 'out/munnar_kundala_valley_reel.mp4');
  await renderRangeToMp4(page, 0.0, dur, fps, rawMp4);

  execFileSync(
    'ffmpeg',
    [
      '-v', 'error', '-y',
      '-i', rawMp4,
      '-i', 'out/subtitles/subtitles_overlay.mov',
      '-i', 'out/audio/master_mix.wav',
      '-filter_complex', '[0:v][1:v]overlay=0:0:shortest=1[v]',
      '-map', '[v]', '-map', '2:a:0',
      '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart',
      finalMp4,
    ],
    { stdio: 'inherit' }
  );
  console.log(`FINAL RENDER COMPLETE -> ${finalMp4}`);
}

(async () => {
  const { srv, port } = await startServer();
  const { browser, page } = await launchBrowser(port, 1080, 1920);
  try {
    if (MODE === 'stills') await renderStills(page);
    else if (MODE === 'preview') await renderPreviews(page);
    else await renderFinal(page);
  } finally {
    await browser.close();
    srv.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
