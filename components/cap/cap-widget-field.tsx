'use client';

import '@/types/cap-window';

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { cn } from '@/lib/utils';

import 'cap-widget/src/cap.css';

type CapWidgetElement = HTMLElement & {
  token: string | null;
  tokenValue: string | null;
  solve: () => Promise<{ success: boolean; token: string }>;
  reset: () => void;
};

export type CapWidgetFieldHandle = {
  solveForToken: () => Promise<string | null>;
  reset: () => void;
};

type CapWidgetFieldProps = {
  action: string;
  className?: string;
};

let capScriptPromise: Promise<void> | null = null;

function loadCapWidgetScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.resolve();
  }
  if (capScriptPromise) {
    return capScriptPromise;
  }
  window.CAP_CUSTOM_WASM_URL = `${window.location.origin}/api/cap/wasm`;
  capScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-fm-cap-widget]');
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('cap script failed')), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = '/api/cap/widget';
    script.async = true;
    script.dataset.fmCapWidget = 'true';
    script.addEventListener('load', () => {
      script.dataset.loaded = 'true';
      resolve();
    }, { once: true });
    script.addEventListener('error', () => reject(new Error('cap script failed')), { once: true });
    document.head.appendChild(script);
  });
  return capScriptPromise;
}

export const CapWidgetField = forwardRef<CapWidgetFieldHandle, CapWidgetFieldProps>(
  function CapWidgetField({ action, className }, ref) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const widgetRef = useRef<CapWidgetElement | null>(null);
    const [loadError, setLoadError] = useState(false);

    useEffect(() => {
      let cancelled = false;
      const host = hostRef.current;
      if (!host) {
        return;
      }

      loadCapWidgetScript()
        .then(() => {
          if (cancelled) {
            return;
          }
          host.replaceChildren();
          const widget = document.createElement('cap-widget') as CapWidgetElement;
          widget.setAttribute('data-cap-api-endpoint', '/api/cap/');
          widget.setAttribute('data-cap-action', action);
          widget.setAttribute('data-cap-i18n-initial-state', 'Bekreft at du er et menneske');
          widget.setAttribute('data-cap-i18n-verifying-label', 'Verifiserer …');
          widget.setAttribute('data-cap-i18n-solved-label', 'Bekreftet');
          widget.setAttribute('data-cap-i18n-error-label', 'Verifisering feilet');
          widget.setAttribute('data-cap-i18n-verify-aria-label', 'Bekreft at du er et menneske');
          widget.setAttribute(
            'data-cap-i18n-verifying-aria-label',
            'Verifiserer at du er et menneske',
          );
          widget.setAttribute('data-cap-i18n-verified-aria-label', 'Verifisert som menneske');
          host.appendChild(widget);
          widgetRef.current = widget;
        })
        .catch(() => {
          if (!cancelled) {
            setLoadError(true);
          }
        });

      return () => {
        cancelled = true;
        widgetRef.current = null;
        host.replaceChildren();
      };
    }, [action]);

    useImperativeHandle(ref, () => ({
      async solveForToken() {
        const widget = widgetRef.current;
        if (!widget) {
          return null;
        }
        const cached = widget.token ?? widget.tokenValue;
        if (cached) {
          return cached;
        }
        const result = await widget.solve();
        return result.success ? result.token : null;
      },
      reset() {
        widgetRef.current?.reset();
      },
    }));

    return (
      <div className={cn('space-y-1', className)}>
        <div ref={hostRef} />
        {loadError ? (
          <p className="text-sm text-destructive" role="alert">
            Kunne ikke laste menneske-verifisering. Oppdater siden og prøv igjen.
          </p>
        ) : null}
      </div>
    );
  },
);