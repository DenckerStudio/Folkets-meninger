'use client';

import { useState } from 'react';
import { Mail } from 'lucide-react';
import Link from 'next/link';
import { routes } from '@/lib/routes';

type Status = 'idle' | 'submitting' | 'success' | 'error';

export function NewsletterForm() {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [company, setCompany] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'submitting') return;

    setStatus('submitting');
    setError('');

    const res = await fetch('/api/newsletter/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, consent, company }),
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
    setEmail('');
    setConsent(false);
    setCompany('');
  };

  if (status === 'success') {
    return (
      <div className="rounded-2xl border border-[#00205b]/12 bg-white p-8 text-center sm:p-10">
        <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#00205b]/[0.06] text-[#00205b]">
          <Mail className="h-6 w-6" aria-hidden />
        </div>
        <h2 className="text-xl font-bold text-[#001433]">Sjekk innboksen din</h2>
        <p className="mt-2 text-base leading-relaxed text-[#001433]/65">{successMessage}</p>
        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-[#00205b]/15 bg-white px-5 py-2.5 text-sm font-semibold text-[#00205b] transition-colors hover:border-[#00205b]/40"
        >
          Meld på en annen adresse
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative rounded-2xl border border-[#00205b]/12 bg-white p-6 sm:p-8 space-y-5"
      noValidate
    >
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
        <label htmlFor="newsletter-email" className="block text-sm font-medium text-[#001433]">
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
          className="mt-2 min-h-11 w-full rounded-xl border border-[#00205b]/15 bg-white px-4 text-base text-[#001433] placeholder:text-[#001433]/40 focus:border-[#00205b]/40 focus:outline-none focus:ring-2 focus:ring-[#00205b]/15"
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
          className="mt-1 h-5 w-5 shrink-0 rounded border-[#00205b]/20"
          required
        />
        <label htmlFor="newsletter-consent" className="text-sm leading-relaxed text-[#001433]/75">
          Jeg samtykker til å motta nyhetsbrev på e-post fra Folkets Meninger, og har lest{' '}
          <Link href={routes.personvern} className="font-medium text-[#00205b] underline-offset-2 hover:underline">
            personvernerklæringen
          </Link>
          .
        </label>
      </div>

      {error ? (
        <p className="text-sm text-[#ba0c2f]" role="alert">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[#00205b] px-6 py-3 text-base font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60"
      >
        {status === 'submitting' ? 'Sender …' : 'Meld meg på'}
      </button>
    </form>
  );
}