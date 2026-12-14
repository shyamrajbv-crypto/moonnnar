import React, { useMemo } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import phrasesData from '../data/phrases.json';

interface WordTiming {
  word: string;
  t0: number;
  t1: number;
}

interface PhraseItem {
  text: string;
  words: string[];
  t0: number;
  t1: number;
  f0: number;
  f1: number;
}

interface CaptionChunk {
  text: string;
  f0: number;
  f1: number;
}

export const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const chunks = useMemo<CaptionChunk[]>(() => {
    const out: CaptionChunk[] = [];
    const phrases = (phrasesData as { phrases: PhraseItem[] }).phrases;

    for (const p of phrases) {
      const words = p.words;
      if (words.length <= 3) {
        out.push({ text: p.text, f0: p.f0, f1: p.f1 });
      } else {
        // Split into 2-word chunks evenly across phrase duration
        const mid = Math.ceil(words.length / 2);
        const fMid = Math.round(p.f0 + ((p.f1 - p.f0) * mid) / words.length);
        out.push({
          text: words.slice(0, mid).join(' '),
          f0: p.f0,
          f1: fMid,
        });
        out.push({
          text: words.slice(mid).join(' '),
          f0: fMid,
          f1: p.f1,
        });
      }
    }
    return out;
  }, [fps]);

  const active = chunks.find((c) => frame >= c.f0 && frame < c.f1);
  if (!active) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: '70%',
        transform: 'translateY(-50%)',
        display: 'flex',
        justifyContent: 'center',
        padding: '0 64px',
        pointerEvents: 'none',
        zIndex: 20,
      }}
    >
      <div
        style={{
          fontFamily: '"Noto Sans Malayalam", "Inter", "Arial Black", sans-serif',
          fontWeight: 900,
          fontSize: 68,
          lineHeight: 1.25,
          color: '#FFFFFF',
          textAlign: 'center',
          WebkitTextStroke: '3px #0A0808',
          textShadow:
            '-4px -4px 0 #0A0808, 4px -4px 0 #0A0808, -4px 4px 0 #0A0808, 4px 4px 0 #0A0808, 0 8px 18px rgba(0,0,0,0.65)',
        }}
      >
        {active.text}
      </div>
    </div>
  );
};
