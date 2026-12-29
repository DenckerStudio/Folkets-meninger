'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { Loader2 } from 'lucide-react';
import {
  readStoredTtsVoice,
  storeTtsVoice,
  TTS_VOICE_OPTIONS,
  type CanoraVoice,
} from '@/lib/tts/voice-preference';
import { cn } from '@/lib/utils';

type TtsPreviewState =
  | { kind: 'loading' }
  | { kind: 'unavailable'; message: string }
  | { kind: 'ready'; src: string; cached: boolean; configured: boolean };

export type AdminSakTtsApiVariant = 'admin' | 'e2e-modernization-4a';

function resolveTtsStatusUrl(
  issueId: string,
  selectedVoice: CanoraVoice,
  variant: AdminSakTtsApiVariant,
): string {
  if (variant === 'e2e-modernization-4a') {
    return '/api/e2e/modernization-4a/tts';
  }
  return `/api/admin/sak-tts?issueId=${encodeURIComponent(issueId)}&voice=${encodeURIComponent(selectedVoice)}`;
}

function resolveTtsRegenerateUrl(variant: AdminSakTtsApiVariant): string {
  return variant === 'e2e-modernization-4a' ? '/api/e2e/modernization-4a/tts' : '/api/admin/sak-tts';
}

export function AdminSakTtsPreview({
  sakId,
  ttsApiVariant = 'admin',
}: {
  sakId: string;
  ttsApiVariant?: AdminSakTtsApiVariant;
}) {
  const [voice, setVoice] = useState<CanoraVoice>(() => readStoredTtsVoice());
  const [state, setState] = useState<TtsPreviewState>({ kind: 'loading' });
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(resolveTtsStatusUrl(sakId, voice, ttsApiVariant));
        const data = (await res.json().catch(() => ({}))) as {
          configured?: boolean;
          cached?: boolean;
          error?: string;
          audioPath?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          setState({
            kind: 'unavailable',
            message: typeof data.error === 'string' ? data.error : 'Opplesning er ikke tilgjengelig.',
          });
          return;
        }
        if (!data.configured) {
          setState({
            kind: 'unavailable',
            message: 'Opplesning er slått av i dette miljøet.',
          });
          return;
        }
        const audioPath =
          typeof data.audioPath === 'string'
            ? data.audioPath
            : `/api/admin/sak-tts/audio?issueId=${encodeURIComponent(sakId)}&voice=${encodeURIComponent(voice)}`;
        setState({
          kind: 'ready',
          src: audioPath,
          cached: Boolean(data.cached),
          configured: true,
        });
      } catch {
        if (!cancelled) {
          setState({ kind: 'unavailable', message: 'Kunne ikke laste forhåndsvisning av opplesning.' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sakId, ttsApiVariant, voice]);

  const regenerate = useCallback(() => {
    startTransition(async () => {
      setMessage('');
      try {
        const res = await fetch(resolveTtsRegenerateUrl(ttsApiVariant), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ issueId: sakId, voice }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          message?: string;
          audioPath?: string;
        };
        if (!res.ok) {
          setMessage(typeof data.error === 'string' ? data.error : 'Kunne ikke generere lyd på nytt.');
          return;
        }
        setMessage(typeof data.message === 'string' ? data.message : 'Ny opplesning er klar.');
        if (typeof data.audioPath === 'string') {
          setState({
            kind: 'ready',
            src: data.audioPath,
            cached: true,
            configured: true,
          });
        }
      } catch {
        setMessage('Kunne ikke generere lyd på nytt.');
      }
    });
  }, [sakId, ttsApiVariant, voice]);

  return (
    <section
      className="rounded-xl border border-border bg-card p-4 shadow-sm"
      aria-label="Forhåndsvis opplesning"
      data-testid="admin-sak-tts-preview"
    >
      <h2 className="text-base font-semibold text-foreground">Forhåndsvis opplesning</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Spiller av eksisterende opplesning for saken. Publiseres ikke automatisk på nettsiden.
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="text-sm text-muted-foreground" htmlFor="admin-sak-tts-voice">
          Stemme
        </label>
        <select
          id="admin-sak-tts-voice"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
          value={voice}
          onChange={(event) => {
            const next = event.target.value as CanoraVoice;
            setVoice(next);
            storeTtsVoice(next);
            setState({ kind: 'loading' });
          }}
        >
          {TTS_VOICE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending || state.kind === 'loading'}
          onClick={regenerate}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted disabled:opacity-50',
          )}
          data-testid="admin-sak-tts-regenerate"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
          Generer på nytt
        </button>
      </div>

      {state.kind === 'loading' ? (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Laster opplesning…
        </p>
      ) : null}

      {state.kind === 'unavailable' ? (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          {state.message}
        </p>
      ) : null}

      {state.kind === 'ready' ? (
        <div className="mt-3 space-y-2">
          <audio
            controls
            className="w-full"
            src={state.src}
            data-testid="admin-sak-tts-audio"
            preload="metadata"
          />
          <p className="text-xs text-muted-foreground">
            {state.cached ? 'Bruker lagret opplesning.' : 'Ingen lagret fil — spiller generert lyd.'}
          </p>
        </div>
      ) : null}

      {message ? (
        <p className="mt-2 text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}