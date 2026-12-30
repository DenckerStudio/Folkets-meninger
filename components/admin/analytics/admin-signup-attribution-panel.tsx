'use client';

import { useEffect, useState } from 'react';
import type { SignupAttributionAggregates } from '@/lib/admin/analytics/signup-attribution';
import {
  SIGNUP_AGE_GROUP_LABELS,
  SIGNUP_REFERRAL_SOURCE_LABELS,
  type SignupAgeGroup,
  type SignupReferralSource,
} from '@/lib/onboarding/signup-profile-config';
import { countyName } from '@/lib/polls/norway-counties';

export function AdminSignupAttributionPanel() {
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: SignupAttributionAggregates }
  >({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/analytics/signup-attribution', { credentials: 'same-origin' })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('fetch'))))
      .then((data: SignupAttributionAggregates) => {
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === 'loading') {
    return <p className="text-sm text-muted-foreground">Laster anonym registreringsstatistikk …</p>;
  }
  if (state.status === 'error') {
    return (
      <p className="text-sm text-destructive" role="alert">
        Kunne ikke laste anonym registreringsstatistikk.
      </p>
    );
  }

  const { data } = state;

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-base font-semibold text-foreground">Anonym registrering (aggregert)</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Kun tellinger med minst {data.min_group_size} svar vises. Ingen kobling til enkeltbrukere.
        </p>
      </div>
      <AggregateTable
        title="Hvor fant de oss?"
        rows={data.referral_source.map((row) => ({
          label:
            SIGNUP_REFERRAL_SOURCE_LABELS[row.key as SignupReferralSource] ?? row.key,
          count: row.count,
        }))}
      />
      <AggregateTable
        title="Fylke (anonymt)"
        rows={data.fylke_code.map((row) => ({
          label: countyName(row.key) ?? row.key,
          count: row.count,
        }))}
      />
      <AggregateTable
        title="Aldersgruppe (anonym)"
        rows={data.age_group.map((row) => ({
          label: SIGNUP_AGE_GROUP_LABELS[row.key as SignupAgeGroup] ?? row.key,
          count: row.count,
        }))}
      />
    </div>
  );
}

function AggregateTable({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; count: number }[];
}) {
  if (rows.length === 0) {
    return (
      <div>
        <h4 className="text-sm font-medium text-foreground">{title}</h4>
        <p className="text-sm text-muted-foreground">Ingen grupper over minstegrensen ennå.</p>
      </div>
    );
  }

  return (
    <div>
      <h4 className="text-sm font-medium text-foreground">{title}</h4>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.map((row) => (
          <li key={row.label} className="flex justify-between gap-4">
            <span>{row.label}</span>
            <span className="font-mono text-muted-foreground">{row.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}