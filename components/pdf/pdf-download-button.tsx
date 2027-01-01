'use client';

import * as React from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseContentDispositionFilename } from '@/lib/pdf/filename';

type PdfDownloadButtonProps = {
  /** GET URL for public PDFs */
  href?: string;
  /** POST handler for private PDFs (e.g. høringsutkast) */
  onDownload?: () => Promise<Response>;
  label?: string;
  className?: string;
  buttonClassName?: string;
  disabled?: boolean;
};

export function PdfDownloadButton({
  href,
  onDownload,
  label = 'Last ned PDF',
  className,
  buttonClassName,
  disabled = false,
}: PdfDownloadButtonProps) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const triggerDownload = React.useCallback(
    async (res: Response) => {
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || 'Kunne ikke laste ned PDF.');
      }
      const blob = await res.blob();
      const filename =
        parseContentDispositionFilename(res.headers.get('Content-Disposition')) ??
        'folkets-meninger.pdf';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    },
    [],
  );

  const handleClick = async () => {
    if (loading || disabled) return;
    setLoading(true);
    setError(null);
    try {
      if (onDownload) {
        const res = await onDownload();
        await triggerDownload(res);
        return;
      }
      if (!href) {
        setError('PDF-lenke mangler');
        return;
      }
      const res = await fetch(href);
      await triggerDownload(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kunne ikke laste ned PDF.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={cn('inline-flex flex-col items-start gap-1', className)}>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={disabled || loading}
        aria-busy={loading}
        className={cn('inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm text-brand transition-colors hover:bg-brand/10 hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand', buttonClassName)}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
        ) : (
          <FileDown className="h-4 w-4 shrink-0" aria-hidden />
        )}
        {loading ? 'Laster ned …' : label}
      </button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}