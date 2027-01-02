'use client';

import { useEffect, useState } from 'react';
import { ProfileNameSettings } from '@/components/profile-name-settings';
import { ProfileInterestFeed } from '@/components/profile/profile-interest-feed';
import { ProfileCard } from '@/components/profile/profile-card';
import { INTEREST_AREAS } from '@/lib/onboarding';
import type { StanceSignals } from '@/lib/stances/types';

type ProfileInterestsProps = {
  interestCategories: string[];
  onCategoriesChange: (next: string[]) => void;
  interestLabels: string[];
  onLabelsChange: (next: string[]) => void;
  saving: boolean;
  labelsSaving: boolean;
  onSave: () => Promise<void>;
  onLabelsSave: () => Promise<void>;
};

export function ProfileInterests({
  interestCategories,
  onCategoriesChange,
  interestLabels,
  onLabelsChange,
  saving,
  labelsSaving,
  onSave,
  onLabelsSave,
}: ProfileInterestsProps) {
  const [popularLabels, setPopularLabels] = useState<string[]>([]);
  const [customLabel, setCustomLabel] = useState('');
  const [stanceSignals, setStanceSignals] = useState<StanceSignals>({ categories: [], labels: [] });

  useEffect(() => {
    fetch('/api/ai-summary/labels', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (Array.isArray(json.labels)) setPopularLabels(json.labels);
      })
      .catch(() => {});

    fetch('/api/user/stance-signals', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => {
        if (json && typeof json === 'object') {
          setStanceSignals({
            categories: Array.isArray(json.categories) ? json.categories : [],
            labels: Array.isArray(json.labels) ? json.labels : [],
          });
        }
      })
      .catch(() => {});
  }, []);

  const addCustomLabel = () => {
    const trimmed = customLabel.trim();
    if (!trimmed) return;
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    if (!interestLabels.includes(formatted)) {
      onLabelsChange([...interestLabels, formatted]);
    }
    setCustomLabel('');
  };

  return (
    <div className="space-y-6">
      <ProfileInterestFeed
        key={`${interestCategories.join('\u0001')}::${interestLabels.join('\u0001')}`}
        interestCategories={interestCategories}
        interestLabels={interestLabels}
      />
      <div id="velg-hjertesaker" className="scroll-mt-24 space-y-6">
      <ProfileNameSettings />
      {(stanceSignals.categories.length > 0 || stanceSignals.labels.length > 0) && (
        <ProfileCard
          title="Forslag fra dine holdninger"
          description="Basert på saker du har markert som enig eller uenig. Legg til som hjertesaker med ett klikk."
        >
          {stanceSignals.categories.length > 0 ? (
            <div className="mb-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
                Komitéområder
              </p>
              <div className="flex flex-wrap gap-2">
                {stanceSignals.categories.map((signal) => {
                  const active = interestCategories.includes(signal.value);
                  return (
                    <button
                      key={signal.value}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? interestCategories.filter((c) => c !== signal.value)
                          : [...new Set([...interestCategories, signal.value])];
                        onCategoriesChange(next);
                      }}
                      className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-colors ${
                        active
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-card text-foreground border-border hover:border-muted-foreground/40'
                      }`}
                    >
                      {signal.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
          {stanceSignals.labels.length > 0 ? (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-2">
                Emner
              </p>
              <div className="flex flex-wrap gap-2">
                {stanceSignals.labels.map((signal) => {
                  const active = interestLabels.includes(signal.value);
                  return (
                    <button
                      key={signal.value}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? interestLabels.filter((l) => l !== signal.value)
                          : [...interestLabels, signal.value];
                        onLabelsChange(next);
                      }}
                      className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-colors ${
                        active
                          ? 'bg-brand text-brand-foreground border-brand'
                          : 'bg-card text-foreground border-border hover:border-muted-foreground/40'
                      }`}
                    >
                      {signal.value}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </ProfileCard>
      )}
      <ProfileCard
        title="Interesseområder"
        description="Saksområder du vil følge."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {INTEREST_AREAS.map((cat) => (
            <label
              key={cat}
              className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3 cursor-pointer hover:bg-muted/50 transition-colors"
            >
              <span className="text-sm font-medium text-foreground">{cat}</span>
              <input
                type="checkbox"
                checked={interestCategories.includes(cat)}
                onChange={(e) => {
                  const next = e.target.checked
                    ? [...new Set([...interestCategories, cat])]
                    : interestCategories.filter((c) => c !== cat);
                  onCategoriesChange(next);
                }}
                className="h-4 w-4 rounded border-border text-brand focus:ring-brand"
              />
            </label>
          ))}
        </div>
        <button
          type="button"
          onClick={() => void onSave()}
          disabled={saving}
          className="min-h-11 inline-flex items-center px-4 py-2 rounded-lg bg-brand text-brand-foreground text-sm font-medium hover:bg-brand/90 disabled:opacity-60"
        >
          {saving ? 'Lagrer…' : 'Lagre interesseområder'}
        </button>
      </ProfileCard>

      <ProfileCard
        title="Emner"
        description="Varsler når nye saker får disse emneordene."
      >
        {popularLabels.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {popularLabels.slice(0, 24).map((label) => {
              const active = interestLabels.includes(label);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    const next = active
                      ? interestLabels.filter((l) => l !== label)
                      : [...interestLabels, label];
                    onLabelsChange(next);
                  }}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium border transition-colors ${
                    active
                      ? 'bg-brand text-brand-foreground border-brand'
                      : 'bg-card text-foreground border-border hover:border-border'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex gap-2 mb-4">
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustomLabel();
              }
            }}
            placeholder="Legg til eget emne…"
            className="min-h-11 flex-1 rounded-lg border border-border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={addCustomLabel}
            className="min-h-11 rounded-lg border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted/50"
          >
            Legg til
          </button>
        </div>

        {interestLabels.length > 0 && (
          <p className="text-sm text-muted-foreground mb-4">
            Abonnerer på: {interestLabels.join(', ')}
          </p>
        )}

        <button
          type="button"
          onClick={() => void onLabelsSave()}
          disabled={labelsSaving}
          className="min-h-11 inline-flex items-center px-4 py-2 rounded-lg bg-brand text-brand-foreground text-sm font-medium hover:bg-brand/90 disabled:opacity-60"
        >
          {labelsSaving ? 'Lagrer…' : 'Lagre emner'}
        </button>
      </ProfileCard>
      </div>
    </div>
  );
}
