'use client';

import { Monitor, Moon, Sun, Info } from 'lucide-react';
import { CivicRings } from '@/components/icons/civic';
import { ProductTourRestart } from '@/components/onboarding/product-tour-restart';
import { ProfilePersonalizationSettings } from '@/components/profile/profile-personalization-settings';
import {
  type AppPreferences,
  type MotionPreference,
  type ThemeMode,
} from '@/lib/preferences/app-preferences';
import { useAppPreferences } from '@/components/theme-provider';

type OptionCardProps<T extends string> = {
  value: T;
  current: T;
  label: string;
  description?: string;
  icon: React.ReactNode;
  onSelect: (value: T) => void;
};

function OptionCard<T extends string>({
  value,
  current,
  label,
  description,
  icon,
  onSelect,
}: OptionCardProps<T>) {
  const selected = value === current;

  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
        selected
          ? 'border-brand/40 bg-brand/5'
          : 'border-border bg-card hover:bg-muted/50'
      }`}
      aria-pressed={selected}
    >
      <span
        className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          selected ? 'bg-brand text-brand-foreground' : 'bg-muted text-muted-foreground'
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-foreground">{label}</span>
        {description ? <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span> : null}
      </span>
    </button>
  );
}

function PreferenceSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
      <div>
        <h3 className="text-lg font-semibold text-foreground">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  );
}

export function ProfileAppPreferences() {
  const [preferences, setPreferences] = useAppPreferences();

  const update = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  return (
    <div className="space-y-6">
      <ProfilePersonalizationSettings />

      <PreferenceSection
        title="Utseende"
        description="Lagres i nettleseren."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <OptionCard<ThemeMode>
            value="light"
            current={preferences.theme}
            label="Lys"
            icon={<Sun className="h-4 w-4" />}
            onSelect={(theme) => update({ theme })}
          />
          <OptionCard<ThemeMode>
            value="dark"
            current={preferences.theme}
            label="Mørk"
            icon={<Moon className="h-4 w-4" />}
            onSelect={(theme) => update({ theme })}
          />
          <OptionCard<ThemeMode>
            value="system"
            current={preferences.theme}
            label="System"
            description="Følg enhetens innstilling"
            icon={<Monitor className="h-4 w-4" />}
            onSelect={(theme) => update({ theme })}
          />
        </div>
      </PreferenceSection>

      <PreferenceSection
        title="Animasjoner"
        description="Bevegelse og overganger."
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <OptionCard<MotionPreference>
            value="system"
            current={preferences.motion}
            label="System"
            description="Følg enhetens innstilling"
            icon={<Monitor className="h-4 w-4" />}
            onSelect={(motion) => update({ motion })}
          />
          <OptionCard<MotionPreference>
            value="reduce"
            current={preferences.motion}
            label="Redusert"
            description="Mindre animasjon og bevegelse"
            icon={<CivicRings className="h-4 w-4" />}
            onSelect={(motion) => update({ motion })}
          />
          <OptionCard<MotionPreference>
            value="full"
            current={preferences.motion}
            label="Full"
            description="Vis alle animasjoner"
            icon={<CivicRings className="h-4 w-4" />}
            onSelect={(motion) => update({ motion })}
          />
        </div>
      </PreferenceSection>

      <PreferenceSection
        title="Hjelp i saker"
        description="Korte forklaringer på saksgang og termer."
      >
        <label className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 cursor-pointer">
          <input
            type="checkbox"
            checked={preferences.sakTooltips}
            onChange={(e) => update({ sakTooltips: e.target.checked })}
            className="mt-1 h-4 w-4 rounded border-input text-brand focus:ring-brand"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Info className="h-4 w-4 text-brand" />
              Vis hjelpetekster i saker
            </span>
            <span className="mt-1 block text-xs text-muted-foreground">
              Forklarer steg som «Fremmet», «Sendt til komité» og andre begreper på en enkel måte.
            </span>
          </span>
        </label>
      </PreferenceSection>

      <PreferenceSection
        title="Omvisning"
        description="Kort introduksjon til forsiden, saker, avstemninger, søk, varsler og Min side."
      >
        <ProductTourRestart />
      </PreferenceSection>
    </div>
  );
}
