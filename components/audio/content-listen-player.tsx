'use client';

import * as React from 'react';
import { Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  computePlaybackProgress,
  formatPlaybackClock,
  readAudioTiming,
} from '@/lib/audio/playback-progress';
import { applyPlaybackSpeed } from '@/lib/audio/playback-speed';
import {
  shouldRunProgressLoopWhilePlaying,
  waitForAudioMetadata,
} from '@/lib/audio/wait-for-audio-metadata';

import type { TtsContentKind } from '@/lib/tts/types';
import {
  readStoredTtsVoice,
  storeTtsVoice,
  TTS_VOICE_OPTIONS,
  type CanoraVoice,
} from '@/lib/tts/voice-preference';

export type ContentListenKind = TtsContentKind;

type PlayerState = 'idle' | 'ready' | 'loading' | 'playing' | 'error';

/** Standard 0,9× er roligere; 1× matcher «vanlig» tempo etter Piper length_scale. */
const SPEED_OPTIONS = [0.9, 1, 1.25, 1.5] as const;
const DEFAULT_PLAYBACK_SPEED: (typeof SPEED_OPTIONS)[number] = 0.9;

type ContentListenPlayerProps = {
  kind: ContentListenKind;
  id: string;
  /** e.g. «Lytt til saken» */
  label: string;
  className?: string;
};

function ttsUrl(kind: ContentListenKind, id: string, voice: CanoraVoice): string {
  const params = new URLSearchParams({ kind, id, voice });
  return `/api/tts?${params.toString()}`;
}

async function readTtsErrorMessage(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as { error?: string };
    if (typeof json.error === 'string' && json.error.trim()) {
      return json.error.trim();
    }
  } catch {
    /* ignore */
  }
  return 'Opplesning er ikke tilgjengelig akkurat nå';
}

export function ContentListenPlayer({ kind, id, label, className }: ContentListenPlayerProps) {
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = React.useRef<string | null>(null);
  const progressRef = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);
  const [state, setState] = React.useState<PlayerState>('idle');
  const [hasAudio, setHasAudio] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState(0);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [speed, setSpeed] = React.useState<(typeof SPEED_OPTIONS)[number]>(DEFAULT_PLAYBACK_SPEED);
  const speedRef = React.useRef<(typeof SPEED_OPTIONS)[number]>(DEFAULT_PLAYBACK_SPEED);
  const [voice, setVoice] = React.useState<CanoraVoice>(() => readStoredTtsVoice());
  const [sourceGeneration, setSourceGeneration] = React.useState(0);

  const src = React.useMemo(() => ttsUrl(kind, id, voice), [kind, id, voice]);

  React.useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const applyCurrentPlaybackSpeed = React.useCallback(() => {
    const audio = audioRef.current;
    if (audio) applyPlaybackSpeed(audio, speedRef.current);
  }, []);

  const revokeObjectUrl = React.useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const syncFromAudio = React.useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const timing = readAudioTiming(audio);
    const nextProgress = computePlaybackProgress(timing, progressRef.current);
    progressRef.current = nextProgress;
    setProgress(nextProgress);
    setCurrentTime(timing.currentTime);
    if (timing.duration != null) {
      setDuration(timing.duration);
    }
  }, []);

  const stopProgressLoop = React.useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startProgressLoop = React.useCallback(() => {
    stopProgressLoop();
    const tick = () => {
      syncFromAudio();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopProgressLoop, syncFromAudio]);

  React.useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return undefined;

    const onTiming = () => syncFromAudio();
    const onLoadedMetadata = () => {
      applyCurrentPlaybackSpeed();
      syncFromAudio();
    };
    const onEnded = () => {
      stopProgressLoop();
      syncFromAudio();
      setState('ready');
    };
    const onPlay = () => {
      applyCurrentPlaybackSpeed();
      setState('playing');
      startProgressLoop();
    };
    const onPause = () => {
      stopProgressLoop();
      syncFromAudio();
      setState((s) => (s === 'playing' ? 'ready' : s));
    };

    audio.addEventListener('timeupdate', onTiming);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('durationchange', onTiming);
    audio.addEventListener('progress', onTiming);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);

    syncFromAudio();
    if (shouldRunProgressLoopWhilePlaying(audio)) {
      startProgressLoop();
    }

    return () => {
      stopProgressLoop();
      audio.removeEventListener('timeupdate', onTiming);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('durationchange', onTiming);
      audio.removeEventListener('progress', onTiming);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
    };
  }, [applyCurrentPlaybackSpeed, startProgressLoop, stopProgressLoop, syncFromAudio]);

  React.useEffect(() => {
    applyCurrentPlaybackSpeed();
  }, [speed, applyCurrentPlaybackSpeed]);

  React.useEffect(
    () => () => {
      stopProgressLoop();
      revokeObjectUrl();
    },
    [revokeObjectUrl, stopProgressLoop],
  );

  const resetLoadedAudio = React.useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    stopProgressLoop();
    revokeObjectUrl();
    progressRef.current = 0;
    setProgress(0);
    setCurrentTime(0);
    setDuration(0);
    setHasAudio(false);
    setMessage(null);
    setState('idle');
    setSourceGeneration((g) => g + 1);
  }, [revokeObjectUrl, stopProgressLoop]);

  React.useEffect(() => {
    resetLoadedAudio();
  }, [kind, id, voice, resetLoadedAudio]);

  const onVoiceChange = (next: CanoraVoice) => {
    if (next === voice) return;
    setVoice(next);
    storeTtsVoice(next);
  };

  const ensureAudioLoaded = async (): Promise<boolean> => {
    const audio = audioRef.current;
    if (!audio) return false;
    if (hasAudio && audio.src) return true;

    setMessage(null);
    setState('loading');

    const generationAtFetch = sourceGeneration;
    const res = await fetch(src);
    if (generationAtFetch !== sourceGeneration) {
      return false;
    }
    if (!res.ok) {
      setState('error');
      setMessage(await readTtsErrorMessage(res));
      return false;
    }

    const blob = await res.blob();
    if (generationAtFetch !== sourceGeneration) {
      return false;
    }
    revokeObjectUrl();
    const objectUrl = URL.createObjectURL(blob);
    objectUrlRef.current = objectUrl;
    audio.preload = 'auto';
    applyCurrentPlaybackSpeed();
    audio.src = objectUrl;
    applyCurrentPlaybackSpeed();
    try {
      await waitForAudioMetadata(audio);
    } catch {
      revokeObjectUrl();
      audio.removeAttribute('src');
      setState('error');
      setMessage('Kunne ikke laste opplesningen. Prøv igjen om litt.');
      return false;
    }
    applyCurrentPlaybackSpeed();
    syncFromAudio();
    setHasAudio(true);
    return true;
  };

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (state === 'playing') {
      audio.pause();
      return;
    }

    try {
      const loaded = await ensureAudioLoaded();
      if (!loaded) {
        stopProgressLoop();
        return;
      }
      setState('loading');
      applyCurrentPlaybackSpeed();
      await audio.play();
      syncFromAudio();
      startProgressLoop();
      setState('playing');
    } catch {
      stopProgressLoop();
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
    progressRef.current = value;
    setProgress(value);
    setCurrentTime(value * duration);
  };

  const busy = state === 'loading';
  const playing = state === 'playing';
  const durationLabel = duration > 0 ? formatPlaybackClock(duration) : '–:––';
  const elapsedLabel = formatPlaybackClock(currentTime);
  const playLabel = playing ? 'Pause' : busy ? 'Laster…' : label;

  return (
    <section
      aria-label={label}
      className={cn(
        'max-w-full rounded-2xl border border-border bg-card/80 p-4 shadow-sm',
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-3">
        <Volume2 className="size-5 shrink-0 text-brand" aria-hidden />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="min-h-11 max-w-full gap-2"
          onClick={() => void togglePlay()}
          disabled={busy || state === 'error'}
          aria-pressed={playing}
        >
          {busy ? (
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
          ) : playing ? (
            <Pause className="size-4 shrink-0" aria-hidden />
          ) : (
            <Play className="size-4 shrink-0" aria-hidden />
          )}
          <span className="truncate">{playLabel}</span>
        </Button>
        <fieldset className="flex flex-wrap items-center gap-1.5 border-0 p-0">
          <legend className="sr-only">Velg stemme</legend>
          {TTS_VOICE_OPTIONS.map((option) => {
            const selected = voice === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                variant={selected ? 'default' : 'outline'}
                size="sm"
                className="min-h-11 px-3"
                aria-pressed={selected}
                onClick={() => onVoiceChange(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
        </fieldset>
        {hasAudio ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={cycleSpeed}
            aria-label={`Avspillingshastighet ${speed.toString().replace('.', ',')} ganger`}
          >
            {speed.toString().replace('.', ',')}×
          </Button>
        ) : null}
      </div>
      <h2 className="sr-only">{label}</h2>
      <div className="mt-3 flex min-w-0 items-center gap-3">
        <span className="w-10 shrink-0 tabular-nums text-xs text-muted-foreground" aria-hidden>
          {elapsedLabel}
        </span>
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
          className="h-2 min-h-11 min-w-0 flex-1 cursor-pointer accent-brand"
          disabled={!duration}
          aria-valuemin={0}
          aria-valuemax={duration > 0 ? duration : 1}
          aria-valuenow={currentTime}
          aria-valuetext={`${elapsedLabel} av ${durationLabel}`}
        />
        <span className="w-10 shrink-0 text-right tabular-nums text-xs text-muted-foreground" aria-hidden>
          {durationLabel}
        </span>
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