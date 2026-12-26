'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ClipboardPaste, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  EMAIL_OTP_LENGTH,
  applyOtpBackspace,
  applyOtpCellInput,
  cellsToOtp,
  distributeOtpDigits,
  otpToCells,
} from '@/lib/auth/email-otp-cells';

export type EmailOtpInputProps = {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Vis feiltilstand (rist + rød kant). */
  error?: boolean;
  /** Vis suksess (grønn kant) etter bekreftet kode. */
  success?: boolean;
  id?: string;
  autoFocus?: boolean;
};

export function EmailOtpInput({
  value,
  onChange,
  disabled = false,
  error = false,
  success = false,
  id = 'email-otp',
  autoFocus = false,
}: EmailOtpInputProps) {
  const [cells, setCells] = useState(() => otpToCells(value));
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [shake, setShake] = useState(false);
  const [clipboardMessage, setClipboardMessage] = useState<string | null>(null);
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const descId = useId();

  useEffect(() => {
    setCells(otpToCells(value));
  }, [value]);

  useEffect(() => {
    if (!error) {
      return;
    }
    setShake(true);
    const t = window.setTimeout(() => setShake(false), 480);
    return () => window.clearTimeout(t);
  }, [error]);

  const commitCells = useCallback(
    (next: string[], focusIndex: number) => {
      setCells(next);
      onChange(cellsToOtp(next));
      window.requestAnimationFrame(() => {
        if (disabled) {
          return;
        }
        const el = inputsRef.current[focusIndex];
        el?.focus();
        el?.select();
      });
    },
    [disabled, onChange],
  );

  const focusAt = (index: number) => {
    const idx = Math.max(0, Math.min(EMAIL_OTP_LENGTH - 1, index));
    const el = inputsRef.current[idx];
    el?.focus();
    el?.select();
  };

  const applyPaste = (raw: string, startIndex = 0) => {
    const { cells: next, nextFocus } = distributeOtpDigits(raw, startIndex, cells);
    commitCells(next, nextFocus);
    setClipboardMessage(null);
  };

  const handleChange = (index: number, raw: string) => {
    const result = applyOtpCellInput(index, raw, cells);
    if (!result) {
      return;
    }
    commitCells(result.cells, result.nextFocus);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const result = applyOtpBackspace(index, cells);
      commitCells(result.cells, result.nextFocus);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      const next = [...cells];
      next[index] = '';
      commitCells(next, index);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusAt(index - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusAt(index + 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      focusAt(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      focusAt(EMAIL_OTP_LENGTH - 1);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    applyPaste(e.clipboardData.getData('text'), 0);
  };

  const handleBeforeInput = (index: number, e: React.FormEvent<HTMLInputElement>) => {
    const native = e.nativeEvent as InputEvent;
    if (native.inputType !== 'insertFromPaste' && native.inputType !== 'insertReplacementText') {
      return;
    }
    const data = native.data ?? '';
    if (!data.replace(/\D/g, '')) {
      return;
    }
    e.preventDefault();
    applyPaste(data, 0);
  };

  const pasteFromClipboard = async () => {
    setClipboardMessage(null);
    if (!navigator.clipboard?.readText) {
      setClipboardMessage('Nettleseren støtter ikke utklippstavle her. Lim inn manuelt i et felt.');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      if (!text.replace(/\D/g, '')) {
        setClipboardMessage('Fant ingen sifre på utklippstavlen.');
        return;
      }
      applyPaste(text, 0);
    } catch {
      setClipboardMessage('Vi fikk ikke tilgang til utklippstavlen. Tillat liming i nettleseren, eller lim inn i et felt.');
    }
  };

  useEffect(() => {
    if (!autoFocus || disabled) {
      return;
    }
    const t = window.setTimeout(() => focusAt(0), 40);
    return () => window.clearTimeout(t);
  }, [autoFocus, disabled]);

  const locked = disabled;
  const cellClass = (digit: string, isActive: boolean) =>
    cn(
      'h-12 flex-1 min-w-0 basis-0 max-w-11 rounded-xl border bg-card text-center text-base font-semibold tabular-nums text-foreground caret-transparent outline-none transition-colors duration-200',
      'focus-visible:ring-2 focus-visible:ring-brand/30',
      success
        ? 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200'
        : error
          ? 'border-destructive/70 bg-destructive/10 text-destructive'
          : isActive
            ? 'border-brand bg-background'
            : digit
              ? 'border-border bg-background'
              : 'border-border bg-card',
    );

  return (
    <div className="space-y-3">
      <p id={descId} className="sr-only">
        Skriv inn den 6-sifrede koden. Du kan lime inn hele koden i et hvilket som helst felt.
      </p>
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={descId}
        data-email-otp-input=""
        className={cn(
          'flex w-full max-w-full justify-center gap-1 sm:gap-2',
          shake && 'animate-otp-shake',
        )}
      >
        {cells.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputsRef.current[index] = el;
            }}
            id={index === 0 ? id : `${id}-${index + 1}`}
            value={digit}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            disabled={locked}
            aria-label={`Siffer ${index + 1} av ${EMAIL_OTP_LENGTH}`}
            aria-invalid={error}
            data-email-otp-digit={index}
            onFocus={(e) => {
              setActiveIndex(index);
              e.currentTarget.select();
            }}
            onBlur={() => setActiveIndex((prev) => (prev === index ? null : prev))}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            onBeforeInput={(e) => handleBeforeInput(index, e)}
            className={cellClass(digit, activeIndex === index && !locked)}
          />
        ))}
      </div>
      <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => void pasteFromClipboard()}
          disabled={locked}
          data-email-otp-paste=""
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted/50 disabled:opacity-50 sm:shrink-0"
        >
          <ClipboardPaste className="h-4 w-4" aria-hidden />
          Lim inn kode
        </button>
        {clipboardMessage ? (
          <p className="text-sm text-muted-foreground" role="status">
            {clipboardMessage}
          </p>
        ) : null}
        {locked ? (
          <p className="flex items-center justify-center gap-2 text-sm text-muted-foreground sm:justify-end">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Bekrefter …
          </p>
        ) : null}
      </div>
    </div>
  );
}