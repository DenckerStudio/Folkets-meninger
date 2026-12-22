'use client';

import * as React from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { TtsContentKind } from '@/lib/tts/types';

export type ContentListenKind = TtsContentKind;

type PlayerState = 'idle' | 'checking' | 'unavailable' | 'ready' | 'loading' | 'playing' | 'error';

const SPEED_OPTIONS = [1, 1.25, 1.5] as const;

type ContentListenPlayerProps = {
  kind: ContentListenKind;
  id: string;
  /** e.g. «Lytt til artikkelen» */
  label: string;
  className?: string;
};

function ttsUrl(kind: ContentListenKind, id: string): string {
  const params = new URLSearchParams({ kind, id });
  return `/api/tts?${params.toString()}`;
}

export function ContentListenPlayer({ kind, id, label, className }: ContentListenPlayerProps) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const [state, setState] = React.useState<PlayerState>('checking');
  const [message, setMessage] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [speed, setSpeed] = React.useState<(typeof SPEED_OPTIONS)[number]>(1);

  const src = ttsUrl(kind, id);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(src, { method: 'HEAD' });
        if (cancelled) return;
        if (res.status === 503) {
          setState('unavailable');
          return;
        }
        setState('ready');
      } catch {
        if (!cancelled) setState('unavailable');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [src]);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTime = () => {
      if (!audio.duration || !Number.isFinite(audio.duration)) {
        setProgress(0);
        return;
      }
      setProgress(audio.currentTime / audio.duration);
      setDuration(audio.duration);
    };
    const onLoaded = () => {
      if (audio.duration && Number.isFinite(audio.duration)) {
        setDuration(audio.duration);
      }
    };
    const onEnded = () => setState('ready');
    const onPlay = () => setState('playing');
    const onPause = () => setState((s) => (s === 'playing' ? 'ready' : s));

    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    return () => {
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, []);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (audio) audio.playbackRate = speed;
  }, [speed]);

  if (state === 'checking' || state === 'unavailable') {
    return null;
  }

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (state === 'playing') {
      audio.pause();
      return;
    }
    setMessage(null);
    setState('loading');
    try {
      if (!audio.src) {
        audio.src = src;
      }
      await audio.play();
    } catch {
      setState('error');
      setMessage('Kunne ikke starte opplesningen. Prøv igjen om litt.');
    }
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.indexOf(speed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setSpeed(next);
  };

  const onSeek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !duration) return;
    audio.currentTime = value * duration;
    setProgress(value);
  };

  const busy = state === 'loading';
  const playing = state === 'playing';

  return (
    <section
      aria-label={label}
      className={cn(
        'rounded-2xl border border-border bg-card/80 p-4 shadow-sm',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Volume2 className="size-5 shrink-0 text-brand" aria-hidden />
        <p className="text-sm font-medium text-foreground">{label}</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="min-h-11 gap-2"
          onClick={() => void togglePlay()}
          disabled={busy || state === 'error'}
          aria-pressed={playing}
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : playing ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
          {playing ? 'Pause' : 'Spill av'}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11"
          onClick={cycleSpeed}
          aria-label={`Avspillingshastighet ${speed} ganger`}
        >
          {speed}×
        </Button>
      </div>
      <h2 className="sr-only">{label}</h2>
      <div className="mt-3 flex items-center gap-3">
        <label className="sr-only" htmlFor={`listen-progress-${kind}-${id}`}>
          Fremdrift
        </label>
        <input
          id={`listen-progress-${kind}-${id}`}
          type="range"
          min={0}
          max={1}
          step={0.001}
          value={progress}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="h-2 min-h-11 flex-1 cursor-pointer accent-brand"
          disabled={!duration}
        />
      </div>
      {message ? (
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
      <audio ref={audioRef} preload="none" className="sr-only" />
    </section>
  );
}