'use client';

import { useRef, useState } from 'react';
import {
  CapWidgetField,
  type CapWidgetFieldHandle,
} from '@/components/cap/cap-widget-field';
import { Mail } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { trackNewsletterSubscribe } from '@/lib/analytics/newsletter-subscribe';
import { cn } from '@/lib/utils';

type Status = 'idle' | 'submitting' | 'success' | 'error';

type NewsletterFormProps = {
  variant?: 'default' | 'inline';
  /** Umami `source` for vellykket påmelding. */
  trackingSource?: string;
  className?: string;
};

export function NewsletterForm({
  variant = 'default',
  trackingSource = 'newsletter_page',
  className,
}: NewsletterFormProps) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const capRef = useRef<CapWidgetFieldHandle>(null);
  const inline = variant === 'inline';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'submitting') return;

    setStatus('submitting');
    setError('');

    const capToken = await capRef.current?.solveForToken();
    if (!capToken) {
      setStatus('error');
      setError('Bekreft at du er et menneske før du melder deg på.');
      return;
    }

    const res = await fetch('/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, consent, company, capToken }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      message?: string;
    };

    if (!res.ok) {
      setStatus('error');
      setError(data.error || 'Kunne ikke registrere påmeldingen. Prøv igjen.');
      return;
    }

    setSuccessMessage(
      data.message ||
        'Hvis adressen kan brukes, får du en e-post med bekreftelseslenke innen kort tid.',
    );
    setStatus('success');
    trackNewsletterSubscribe(trackingSource);
    setEmail('');
    setConsent(false);
    setCompany('');
  };

  if (status === 'success') {
    return (
      <div
        className={cn(
          inline
            ? 'rounded-xl border border-border bg-card p-4 sm:p-5 text-center'
            : 'rounded-2xl border border-[#00205b]/12 bg-white p-8 text-center sm:p-10',
          className,
        )}
      >
        <div
          className={cn(
            'mx-auto mb-3 inline-flex items-center justify-center rounded-full',
            inline
              ? 'h-10 w-10 bg-brand/10 text-brand'
              : 'mb-4 h-12 w-12 bg-[#00205b]/[0.06] text-[#00205b]',
          )}
        >
          <Mail className={inline ? 'h-5 w-5' : 'h-6 w-6'} aria-hidden />
        </div>
        <h2
          className={cn(
            'font-bold text-foreground',
            inline ? 'text-lg' : 'text-xl text-[#001433]',
          )}
        >
          Sjekk innboksen din
        </h2>
        <p
          className={cn(
            'mt-2 text-base leading-relaxed',
            inline ? 'text-muted-foreground' : 'text-[#001433]/65',
          )}
        >
          {successMessage}
        </p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className={cn(
            'mt-4 inline-flex min-h-11 items-center justify-center rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors',
            inline
              ? 'border-border bg-background text-foreground hover:bg-muted'
              : 'border-[#00205b]/15 bg-white text-[#00205b] hover:border-[#00205b]/40',
          )}
        >
          Meld på en annen adresse
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        inline
          ? 'space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5'
          : 'relative space-y-5 rounded-2xl border border-[#00205b]/12 bg-white p-6 sm:p-8',
        className,
      )}
      noValidate
    >
      {inline ? (
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">Nyhetsbrev</h2>
          <p className="text-sm text-muted-foreground">
            Få oversikt over nye saker og innlegg på e-post. Du kan melde deg av når som helst.
          </p>
        </div>
      ) : null}

      <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden" aria-hidden>
        <label htmlFor="newsletter-company">Bedrift</label>
        <input
          id="newsletter-company"
          name="company"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </div>

      <div>
        <label
          htmlFor="newsletter-email"
          className={cn(
            'block text-sm font-medium',
            inline ? 'text-foreground' : 'text-[#001433]',
          )}
        >
          E-post
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={cn(
            'mt-2 min-h-11 w-full rounded-xl border px-4 text-base focus:outline-none focus:ring-2',
            inline
              ? 'border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-brand/40 focus:ring-brand/15'
              : 'border-[#00205b]/15 bg-white text-[#001433] placeholder:text-[#001433]/40 focus:border-[#00205b]/40 focus:ring-[#00205b]/15',
          )}
          placeholder="din@epost.no"
        />
      </div>

      <div className="flex gap-3">
        <input
          id="newsletter-consent"
          name="consent"
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          className={cn(
            'mt-1 h-5 w-5 shrink-0 rounded',
            inline ? 'border-border' : 'border-[#00205b]/20',
          )}
          required
        />
        <label
          htmlFor="newsletter-consent"
          className={cn(
            'text-sm leading-relaxed',
            inline ? 'text-muted-foreground' : 'text-[#001433]/75',
          )}
        >
          Jeg samtykker til å motta nyhetsbrev på e-post fra Folkets Meninger, og har lest{' '}
          <Link
            href={routes.personvern}
            className={cn(
              'font-medium underline-offset-2 hover:underline',
              inline ? 'text-brand' : 'text-[#00205b]',
            )}
          >
            personvernerklæringen
          </Link>
          .
        </label>
      </div>

      <CapWidgetField ref={capRef} action="newsletter" />

      {error ? (
        <p className={cn('text-sm', inline ? 'text-destructive' : 'text-[#ba0c2f]')} role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className={cn(
          'inline-flex min-h-11 w-full items-center justify-center rounded-full px-6 py-3 text-base font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60',
          inline ? 'bg-brand' : 'bg-[#00205b]',
        )}
      >
        {status === 'submitting' ? 'Sender …' : 'Meld meg på'}
      </button>
    </form>
  );
}