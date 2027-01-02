'use client';

import Link from 'next/link';
import { ProfileCard } from '@/components/profile/profile-card';
import type { NotificationFrequency } from '@/lib/notifications/channels';
import { EMAIL_FREQUENCY_UI_OPTIONS } from '@/lib/notifications/frequency-ui';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { isStemmePlusProductPausedPublic } from '@/lib/product/flags';

type ProfileNotificationsProps = {
  emailEnabled: boolean;
  onEmailEnabledChange: (value: boolean) => void;
  frequency: NotificationFrequency;
  onFrequencyChange: (value: NotificationFrequency) => void;
  saving: boolean;
  saveError?: string | null;
  onSave: () => Promise<void>;
  isStemmePlus?: boolean;
};

export function ProfileNotifications({
  emailEnabled,
  onEmailEnabledChange,
  frequency,
  onFrequencyChange,
  saving,
  saveError,
  onSave,
  isStemmePlus = false,
}: ProfileNotificationsProps) {
  const stemmePlusPaused = isStemmePlusProductPausedPublic();
  const canPickRealtime = isStemmePlus || stemmePlusPaused;
  const frequencyDisabled = !emailEnabled;

  return (
    <ProfileCard
      title="Varsler"
      description="E-postvarsler. Bjellen påvirkes ikke."
    >
      <p className="text-sm text-muted-foreground">
        Hjertesaker og emner du følger finner du under{' '}
        <Link href={minSideSectionHref('mine-holdninger')} className="text-brand hover:underline">
          Mine holdninger
        </Link>
        .
      </p>

      <div className="flex items-center justify-between rounded-xl border border-border bg-muted/50 px-4 py-3">
        <div>
          <h4 className="text-sm font-medium text-foreground">E-postvarsler</h4>
          <p className="text-xs text-muted-foreground mt-0.5">
            Hovedbryter for alle e-postvarsler (sanntid og oppsummeringer)
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={emailEnabled}
          onClick={() => onEmailEnabledChange(!emailEnabled)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
            emailEnabled ? 'bg-brand' : 'bg-muted'
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full shadow ring-0 transition ${
              emailEnabled ? 'translate-x-5 bg-brand-foreground' : 'translate-x-0 bg-white'
            }`}
          />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <h4 className="text-sm font-medium text-foreground">Hvor ofte</h4>
        {EMAIL_FREQUENCY_UI_OPTIONS.map((f) => {
          const realtimeLocked = f.id === 'realtime' && !canPickRealtime;
          return (
            <label
              key={f.id}
              className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3"
            >
              <input
                type="radio"
                name="min-side-email-frequency"
                className="mt-0.5 h-4 w-4"
                checked={frequency === f.id}
                disabled={frequencyDisabled || realtimeLocked}
                onChange={() => onFrequencyChange(f.id)}
              />
              <span>
                <span className="block text-sm font-medium text-foreground">
                  {f.label}
                  {realtimeLocked ? ' — Stemme+' : ''}
                </span>
                <span className="block text-xs text-muted-foreground">{f.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      {!isStemmePlus && !stemmePlusPaused ? (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link href={minSideSectionHref('stemme-plus')} className="text-brand hover:underline">
            Stemme+
          </Link>{' '}
          gir sanntidsvarsler, rikere ukentlig oppsummering og smartere hjertesak-varsler.
        </p>
      ) : null}

      {saveError ? (
        <p className="mt-4 text-sm text-destructive" role="alert">
          {saveError}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void onSave()}
        disabled={saving}
        className="min-h-11 mt-4 inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground disabled:opacity-60"
      >
        {saving ? 'Lagrer…' : 'Lagre varsler'}
      </button>
    </ProfileCard>
  );
}