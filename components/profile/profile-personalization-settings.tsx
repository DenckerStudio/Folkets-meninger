'use client';

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  POLITICAL_KNOWLEDGE_LABELS,
  POLITICAL_KNOWLEDGE_MAX,
  POLITICAL_KNOWLEDGE_MIN,
  SIGNUP_TOPIC_OPTIONS,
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
  const [draft, setDraft] = useState<UserPersonalization | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/user/personalization', { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    const personalization = json.personalization ?? null;
    setData(personalization);
    setDraft(personalization);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startEdit = () => {
    if (data) {
      setDraft({ ...data });
      setEditing(true);
      setMessage('');
      setError('');
    }
  };

  const cancelEdit = () => {
    setDraft(data);
    setEditing(false);
    setError('');
  };

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await fetch('/api/user/personalization', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic_interests: draft.topic_interests,
          political_knowledge: draft.political_knowledge,
          usage_purposes: draft.usage_purposes,
        }),
      });
      if (!res.ok) {
        setError('Kunne ikke lagre personalisering.');
        return;
      }
      const json = await res.json();
      setData(json.personalization ?? draft);
      setDraft(json.personalization ?? draft);
      setEditing(false);
      setMessage('Personalisering er oppdatert.');
    } finally {
      setBusy(false);
    }
  };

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
      const empty = {
        topic_interests: [],
        political_knowledge: null,
        usage_purposes: [],
        updated_at: null,
      };
      setData(empty);
      setDraft(empty);
      setEditing(false);
      setMessage('Personaliseringssvarene er slettet fra kontoen din.');
    } finally {
      setBusy(false);
    }
  };

  if (!data || !draft) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Laster personalisering …
      </p>
    );
  }

  const hasData = hasAccountPersonalization(data);
  const view = editing ? draft : data;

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

      {!hasData && !editing ? (
        <p className="text-sm text-muted-foreground">Du har ikke lagret personaliseringssvar ennå.</p>
      ) : null}

      {editing ? (
        <div className="space-y-5 text-sm">
          <Field label="Temaer">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SIGNUP_TOPIC_OPTIONS.map((topic) => (
                <ToggleChip
                  key={topic}
                  active={draft.topic_interests.includes(topic)}
                  label={topic}
                  onClick={() =>
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            topic_interests: prev.topic_interests.includes(topic)
                              ? prev.topic_interests.filter((t) => t !== topic)
                              : [...prev.topic_interests, topic],
                          }
                        : prev,
                    )
                  }
                />
              ))}
            </div>
          </Field>
          <Field label="Kunnskap om politikk">
            <div className="grid max-w-md grid-cols-5 gap-2">
              {Array.from({ length: POLITICAL_KNOWLEDGE_MAX - POLITICAL_KNOWLEDGE_MIN + 1 }, (_, i) => {
                const value = i + POLITICAL_KNOWLEDGE_MIN;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={draft.political_knowledge === value}
                    onClick={() =>
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              political_knowledge:
                                prev.political_knowledge === value ? null : value,
                            }
                          : prev,
                      )
                    }
                    className={cn(
                      'min-h-11 rounded-xl border text-xs font-semibold',
                      draft.political_knowledge === value
                        ? 'border-brand bg-brand/10 text-brand'
                        : 'border-border bg-card',
                    )}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {draft.political_knowledge != null
                ? POLITICAL_KNOWLEDGE_LABELS[draft.political_knowledge]
                : 'Ingen valgt'}
            </p>
          </Field>
          <Field label="Formål">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SIGNUP_USAGE_PURPOSES.map((purpose) => (
                <ToggleChip
                  key={purpose}
                  active={draft.usage_purposes.includes(purpose)}
                  label={SIGNUP_USAGE_PURPOSE_LABELS[purpose]}
                  onClick={() =>
                    setDraft((prev) =>
                      prev
                        ? {
                            ...prev,
                            usage_purposes: prev.usage_purposes.includes(purpose)
                              ? prev.usage_purposes.filter((p) => p !== purpose)
                              : [...prev.usage_purposes, purpose],
                          }
                        : prev,
                    )
                  }
                />
              ))}
            </div>
          </Field>
        </div>
      ) : hasData ? (
        <dl className="space-y-3 text-sm">
          <Row label="Temaer">
            {view.topic_interests.length ? view.topic_interests.join(', ') : '—'}
          </Row>
          <Row label="Kunnskap om politikk">
            {view.political_knowledge != null
              ? `${view.political_knowledge} · ${POLITICAL_KNOWLEDGE_LABELS[view.political_knowledge]}`
              : '—'}
          </Row>
          <Row label="Formål">
            {view.usage_purposes.length
              ? view.usage_purposes
                  .map((p) => SIGNUP_USAGE_PURPOSE_LABELS[p as SignupUsagePurpose])
                  .join(', ')
              : '—'}
          </Row>
        </dl>
      ) : null}

      <p className="text-xs text-muted-foreground">
        Du kan se, endre og slette disse svarene her. Temaer du følger under Hjertesaker påvirkes
        bare når du lagrer temaer her (vi fjerner ikke eksisterende hjertesaker automatisk).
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

      <div className="flex flex-wrap gap-2">
        {editing ? (
          <>
            <Button
              type="button"
              className="min-h-11 rounded-xl bg-brand text-brand-foreground hover:bg-brand/90"
              disabled={busy}
              onClick={() => void save()}
            >
              Lagre
            </Button>
            <Button type="button" variant="outline" className="min-h-11 rounded-xl" disabled={busy} onClick={cancelEdit}>
              Avbryt
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" className="min-h-11 rounded-xl" disabled={busy} onClick={startEdit}>
            Endre svar
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className={cn('min-h-11 rounded-xl', !hasData && 'opacity-50')}
          disabled={busy || !hasData}
          onClick={() => void clearAll()}
        >
          Slett personaliseringssvar
        </Button>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="font-medium text-foreground">{label}</p>
      {children}
    </div>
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

function ToggleChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm font-medium transition-colors',
        active ? 'border-brand bg-brand/10 text-foreground' : 'border-border bg-card hover:bg-muted/50',
      )}
    >
      <span>{label}</span>
      {active ? <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" aria-hidden /> : null}
    </button>
  );
}