import { useEffect, useState } from 'react';
import { speak, speakScript, speechSupported, stopSpeaking } from '../lib/speech.ts';
import { IconPlay, IconStop } from './icons.tsx';
import { Button, selectClass } from './ui.tsx';

const Unsupported = () => (
  <span className="text-xs text-ink-muted">Trình duyệt không hỗ trợ đọc. Hãy dùng Chrome hoặc Edge.</span>
);

export function SpeakButton({ text, lang, label = 'Nghe' }: { text: string; lang: string; label?: string }) {
  useEffect(() => stopSpeaking, []);
  if (!speechSupported) return <Unsupported />;
  return (
    <Button variant="secondary" onClick={() => speak(text, lang)}>
      <IconPlay size={16} /> {label}
    </Button>
  );
}

function readPlays(key?: string): number {
  if (!key) return 0;
  try {
    return Number(sessionStorage.getItem(key) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function writePlays(key: string | undefined, n: number) {
  if (!key) return;
  try {
    sessionStorage.setItem(key, String(n));
  } catch {
    // Storage blocked: the limit then only holds until the page reloads.
  }
}

/**
 * Plays a listening script with one voice per speaker. With `maxPlays` (exam
 * mode, like the real TOEIC) the recording can only be played that many times.
 */
export function ListenPlayer({
  script,
  lang,
  maxPlays,
  storageKey,
}: {
  script: string;
  lang: string;
  maxPlays?: number;
  storageKey?: string;
}) {
  const [plays, setPlays] = useState(() => readPlays(storageKey));
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(0.95);
  useEffect(() => stopSpeaking, []);

  if (!speechSupported) return <Unsupported />;
  const left = maxPlays === undefined ? null : Math.max(0, maxPlays - plays);

  const play = () => {
    if (!speakScript(script, lang, rate, () => setPlaying(false))) return;
    setPlaying(true);
    setPlays(plays + 1);
    writePlays(storageKey, plays + 1);
  };
  const stop = () => {
    stopSpeaking();
    setPlaying(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {playing ? (
        <Button variant="secondary" onClick={stop}>
          <IconStop size={16} /> Dừng
        </Button>
      ) : (
        <Button variant="secondary" onClick={play} disabled={left === 0}>
          <IconPlay size={16} /> {plays > 0 && left === null ? 'Nghe lại' : 'Nghe'}
        </Button>
      )}
      {left === null ? (
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          Tốc độ
          <select className={selectClass} value={rate} onChange={(e) => setRate(Number(e.target.value))}>
            <option value={0.8}>Chậm</option>
            <option value={0.95}>Vừa</option>
            <option value={1.05}>Như thi thật</option>
          </select>
        </label>
      ) : (
        <span className="text-sm text-ink-soft">
          {left > 0 ? `Còn ${left} lượt nghe` : 'Đã hết lượt nghe'}
        </span>
      )}
    </div>
  );
}
