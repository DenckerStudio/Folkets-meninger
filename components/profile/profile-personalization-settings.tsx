'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  POLITICAL_KNOWLEDGE_LABELS,
  SIGNUP_USAGE_PURPOSE_LABELS,
  SIGNUP_USAGE_PURPOSES,
  type SignupUsagePurpose,
} from '@/lib/onboarding/signup-profile-config';
import {
  hasAccountPersonalization,
  type UserPersonalization,
} from '@/lib/personalization/user-personalization';
import { cn } from '@/lib/utils';

export function ProfilePersonalizationSettings() {
  const [data, setData] = useState<UserPersonalization | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/user/personalization', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    setData(json.personalization ?? null);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const clearAll = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/user/personalization', { method: 'DELETE' });
      if (!res.ok) {
        setError('Kunne ikke slette personalisering.');
        return;
      }
      setData({
        topic_interests: [],
        political_knowledge: null,
        usage_purposes: [],
        updated_at: null,
      });
      setMessage('Personaliseringssvarene er slettet fra kontoen din.');
    } finally {
      setBusy(false);
    }
  };

  if (!data) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster personalisering …
      </p>
    );
  }

  const hasData = hasAccountPersonalization(data);

  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-foreground">Personalisering</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Temaer, kunnskapsnivå og formål brukes til å tilpasse innholdet på kontoen din. Svar om
          hvordan du fant oss, fylke og alder i registreringen lagres ikke her — de er anonyme
          statistikktall uten kobling til deg.
        </p>
      </div>

      {!hasData ? (
        <p className="text-sm text-muted-foreground">Du har ikke lagret personaliseringssvar ennå.</p>
      ) : (
        <dl className="space-y-3 text-sm">
          <Row label="Temaer">
            {data.topic_interests.length ? data.topic_interests.join(', ') : '—'}
          </Row>
          <Row label="Kunnskap om politikk">
            {data.political_knowledge != null
              ? `${data.political_knowledge} · ${POLITICAL_KNOWLEDGE_LABELS[data.political_knowledge]}`
              : '—'}
          </Row>
          <Row label="Formål">
            {data.usage_purposes.length
              ? data.usage_purposes
                  .map((p) => SIGNUP_USAGE_PURPOSE_LABELS[p as SignupUsagePurpose])
                  .join(', ')
              : '—'}
          </Row>
        </dl>
      )}

      <p className="text-xs text-muted-foreground">
        For å endre svarene, gå gjennom spørsmålene på nytt når vi tilbyr det, eller slett dem
        under. Temaer kan også justeres under Hjertesaker.
      </p>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-foreground" role="status">
          {message}
        </p>
      ) : null}

      <Button
        type="button"
        variant="outline"
        className={cn('min-h-11 rounded-xl', !hasData && 'opacity-50')}
        disabled={busy || !hasData}
        onClick={() => void clearAll()}
      >
        Slett personaliseringssvar
      </Button>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="w-44 shrink-0 font-medium text-muted-foreground">{label}</dt>
      <dd className="text-foreground">{children}</dd>
    </div>
  );
}