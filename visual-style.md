---
name: "Munnar Kundala Valley Railway (1902–1924) Documentary Style"
version: "2.0"
format: "1080x1920 vertical 9:16 @ 30fps (75.651s)"
skills_applied:
  - openmontage-visual-style
  - openmontage-flux-best-practices
  - openmontage-ltx2
  - parallax-doc
  - cinematic-film
  - lemo-opuscar
  - opus-video-studio
  - news-documentary-video
  - narrator-ai-cli
style_prompt_short: "Dark, atmospheric 35mm historical documentary film shot in overcast mist across early-1900s Munnar tea highlands, blending photorealistic period reconstruction with subtle Unreal-grade environmental depth."
style_prompt_full: "Authentic 35mm historical documentary photograph and cinema still, early 1900s colonial South India Western Ghats Munnar highlands, overcast misty morning sky diffused through low stratus clouds, muted deep olive-emerald terraced tea plantations, wet red-brown terracotta mud, mossy weathered granite stone, dark soot-stained iron rails, period-accurate attire, Kodak Vision3 250D color science, subtle natural grain, high micro-contrast, f/2.8 shallow depth of field, raw photorealism."
colors:
  primary:
    - name: "Deep Tea Olive"
      hex: "#1E3318"
      role: "Terraced Munnar hillside foliage and shadowed ridges"
    - name: "Wet Red-Brown Earth"
      hex: "#3D2B1F"
      role: "Muddy monorail path, wet embankment soil, landslide banks"
    - name: "Overcast Highland Mist"
      hex: "#8E9AA0"
      role: "Low cloud deck, diffused atmospheric haze, depth separation"
  accent:
    - name: "Archival Brass & Sepia Light"
      hex: "#D9B684"
      role: "Low-angle diffused dawn break, brass locomotive fittings, active Malayalam karaoke word"
    - name: "Monsoon Storm Slate"
      hex: "#2A3138"
      role: "1924 Great Flood dark sky, rain-lashed trestle chasm"
typography:
  subtitles: "Noto Sans Malayalam Bold (Segment-Zero 1–2 word punchy center-lower safe-zone captions, 12px dark outline + blurred shadow, zero opaque boxes)"
  era_watermark: "Noto Sans Malayalam 34px subtle outlined historical header at y=240"
banned_elements:
  - "cartoon shapes, stick figures, pill characters, cel shading, comic speech bubbles"
  - "neon colors, oversaturated greens, purple AI glow"
  - "garbled text, watermarks, modern vehicles, modern clothing in 1902-1924 scenes"
---

# Munnar Historical Documentary — Cinematography & Pipeline Spec

1. **Keyframe Stage (`SG161222/RealVisXL_V5.0` + `madebyollin/sdxl-vae-fp16-fix`, fp16)**:
   - Renders 17 voice-locked `768x1344` vertical keyframes grounded in historical Kundala Valley Railway records (1902 bullock-drawn Ewing monorail with asymmetrical small steel flanged rail wheel + large spoked mud balance wheel, 1908 narrow-gauge 0-4-2T steam locomotive, Top Station–Kottakudi 5km aerial ropeway, 1924 Great Flood `99-le Vellappokkam` trestle collapse, and modern Munnar Tata Tea Regional Office / Aluminium Bridge / Top Station ruins).
2. **Motion Stage (`Lightricks/LTX-Video-0.9.5` I2V + `opus-video-studio` RGB Color-Match + `Depth-Anything-V2-Large` 3D Parallax)**:
   - Encodes motion prompts with 4-bit quantized T5, unloads T5 completely so LTX-Video transformer + VAE run comfortably inside Google Colab free T4 (`15 GB VRAM`, `12.7 GB System RAM`).
   - Pins Frame 0 of each shot to the photorealistic RealVisXL keyframe via `LTXImageToVideoPipeline`, then runs RGB mean/std `color_match` back to the keyframe to prevent AI saturation drift.
   - Seamless automatic fallback / hybrid 3D parallax camera motion powered by `depth-anything/Depth-Anything-V2-Large-hf`.
3. **Finishing, Audio & Captions**:
   - Exact millisecond lock to `timeline.json` (`75.651s @ 30fps`), `src/audio/sfx_synth.py` historical Foley + `assets/audio/trainmoonnar.mp3` (-14 LUFS), and `src/subtitles/malayalam_karaoke.py` Segment-Zero outlined Malayalam captions.
