'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Bell, CalendarClock, Lock, Mail, Smartphone, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { minSideSectionHref } from '@/lib/min-side/sections';
import { minSideSettingsHref } from '@/lib/min-side/settings';
import {
  FREE_NOTIFICATION_PREFERENCES,
  MAX_MAX_CASE_AGE_DAYS,
  MIN_MAX_CASE_AGE_DAYS,
  type NotificationPreferenceType,
  type NotificationPreferencesV2,
} from '@/lib/notifications/filters';
import { isStemmePlusProductPausedPublic } from '@/lib/product/flags';

const TYPE_OPTIONS: Array<{ id: NotificationPreferenceType; label: string; description: string }> = [
  { id: 'new_case', label: 'Nye saker', description: 'Nye Stortingssaker i temaer og emner du følger.' },
  { id: 'reply_to_opinion', label: 'Svar på mine meninger', description: 'Når noen reagerer på eller svarer på meningene dine.' },
  { id: 'vote_open_close', label: 'Avstemninger åpner/lukker', description: 'Når avstemninger du følger åpner eller lukker.' },
  { id: 'hearing_deadline', label: 'Høringsfrister', description: 'Påminnelser om høringsfrister.' },
];

const FREQUENCY_OPTIONS: Array<{ id: NotificationPreferencesV2['frequency']; label: string; description: string }> = [
  { id: 'realtime', label: 'Med en gang', description: 'Én e-post per varsel.' },
  { id: 'daily', label: 'Daglig sammendrag', description: 'Én e-post per dag.' },
  { id: 'weekly', label: 'Ukentlig sammendrag', description: 'Én e-post per uke.' },
];

type Props = {
  open: boolean;
  onClose: () => void;
};

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return isMobile;
}

function LockedBadge({ href }: { href: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand/20"
    >
      <Lock className="h-3 w-3" aria-hidden />
      Stemme+
    </Link>
  );
}

function Section({
  icon,
  title,
  locked,
  upgradeHref,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  locked?: boolean;
  upgradeHref: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground">{icon}</span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {locked ? <LockedBadge href={upgradeHref} /> : null}
      </div>
      <div className={cn('space-y-2', locked && 'opacity-60')}>{children}</div>
    </section>
  );
}

function ToggleRow({
  id,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className={cn(
        'flex items-start gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
      )}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-[var(--brand,#00205b)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-foreground">{label}</span>
        {description ? <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span> : null}
      </span>
    </label>
  );
}

export function NotificationPreferencesModal({ open, onClose }: Props) {
  const reduced = useReducedMotion();
  const isMobile = useIsMobile();
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const [prefs, setPrefs] = React.useState<NotificationPreferencesV2>(FREE_NOTIFICATION_PREFERENCES);
  const [isPlus, setIsPlus] = React.useState(false);
  const [fullEntitlements, setFullEntitlements] = React.useState(false);
  const [emailOptIn, setEmailOptIn] = React.useState(false);
  const [emailOptInTouched, setEmailOptInTouched] = React.useState(false);
  const [frequencyTouched, setFrequencyTouched] = React.useState(false);
  const [optInColumnAvailable, setOptInColumnAvailable] = React.useState(true);
  const [v2Available, setV2Available] = React.useState(true);
  const stemmePlusPaused = isStemmePlusProductPausedPublic();
  const upgradeHref = stemmePlusPaused
    ? minSideSettingsHref('personvern')
    : minSideSectionHref('stemme-plus');
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setMessage(null);
      try {
        const res = await fetch('/api/notifications/preferences', { cache: 'no-store' });
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setMessage(json.error ?? 'Kunne ikke hente innstillinger');
          return;
        }
        const p = json.preferences ?? {};
        setPrefs({
          skip_finished: p.skip_finished,
          max_case_age_days: p.max_case_age_days,
          enabled_types: p.enabled_types,
          only_followed: p.only_followed,
          channel_in_app: p.channel_in_app,
          channel_push: p.channel_push,
          channel_email: p.channel_email,
          frequency: p.frequency,
        });
        setIsPlus(Boolean(json.stemme_plus));
        setFullEntitlements(Boolean(json.full_notification_entitlements));
        setEmailOptIn(Boolean(json.notification_email_opt_in));
        setEmailOptInTouched(false);
        setFrequencyTouched(false);
        setOptInColumnAvailable(json.notification_email_opt_in_available !== false);
        setV2Available(json.v2_available !== false);
      } catch {
        if (!cancelled) setMessage('Kunne ikke hente innstillinger');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // Move focus into the modal when it opens (Lukk is the first focusable control).
  React.useEffect(() => {
    if (!open) return;
    const id = window.requestAnimationFrame(() => closeBtnRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  const update = <K extends keyof NotificationPreferencesV2>(key: K, value: NotificationPreferencesV2[K]) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
  };

  const toggleType = (id: NotificationPreferenceType, on: boolean) => {
    setPrefs((prev) => ({
      ...prev,
      enabled_types: on ? [...new Set([...prev.enabled_types, id])] : prev.enabled_types.filter((t) => t !== id),
    }));
  };

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const body: Record<string, unknown> = {
        skip_finished: prefs.skip_finished,
        max_case_age_days: prefs.max_case_age_days,
        enabled_types: prefs.enabled_types,
        only_followed: prefs.only_followed,
        channel_in_app: prefs.channel_in_app,
        channel_push: prefs.channel_push,
      };
      if (isPlus) {
        body.channel_email = prefs.channel_email;
        if (frequencyTouched) {
          body.frequency = prefs.frequency;
          body.email_frequency_by_channel = {
            categories: prefs.frequency,
            labels: prefs.frequency,
          };
        }
      } else if (stemmePlusPaused && (emailOptInTouched || frequencyTouched)) {
        if (emailOptInTouched) {
          body.notification_email_opt_in = emailOptIn;
          if (emailOptIn) {
            body.channel_email = true;
          }
        }
        if (frequencyTouched && emailOptIn) {
          body.frequency = prefs.frequency;
        }
      }
      const res = await fetch('/api/notifications/preferences', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error ?? 'Kunne ikke lagre innstillinger');
        return;
      }
      onClose();
    } catch {
      setMessage('Kunne ikke lagre innstillinger');
    } finally {
      setSaving(false);
    }
  };

  const filterLocked = !isPlus && !stemmePlusPaused;
  const canEditEmail = isPlus || (stemmePlusPaused && fullEntitlements);

  const body = (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 py-4">
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3">
          <div>
            <p className="text-xs text-muted-foreground">Din plan</p>
            <p className="text-sm font-semibold text-foreground">{loading ? 'Laster…' : isPlus ? 'Stemme+' : 'Gratis'}</p>
          </div>
          {!loading && !isPlus && !stemmePlusPaused ? (
            <Link
              href={upgradeHref}
              className="inline-flex min-h-11 items-center rounded-xl bg-brand px-3 text-sm font-semibold text-white"
            >
              Oppgrader
            </Link>
          ) : null}
        </div>

        <Section
          icon={<CalendarClock className="h-4 w-4" />}
          title="Gamle og ferdige saker"
          locked={filterLocked}
          upgradeHref={upgradeHref}
        >
          <ToggleRow
            id="np-skip-finished"
            label="Ikke varsle om ferdigbehandlede saker"
            checked={filterLocked ? true : prefs.skip_finished}
            disabled={filterLocked || !v2Available}
            onChange={(v) => update('skip_finished', v)}
          />
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3">
            <span className="text-sm font-medium text-foreground">Ikke varsle om saker eldre enn (dager)</span>
            <div 
              role="button" 
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  // Handle the input change here if needed
                }
              }}
              className="h-11 w-20 rounded-lg border border-border bg-background px-2 text-right text-sm"
            >
              <input
                type="number"
                min={MIN_MAX_CASE_AGE_DAYS}
                max={MAX_MAX_CASE_AGE_DAYS}
                disabled={filterLocked || !v2Available}
                value={filterLocked ? 30 : prefs.max_case_age_days}
                onChange={(e) => update('max_case_age_days', Number(e.target.value) || 30)}
                className="h-full w-full bg-transparent text-right text-sm"
              />
            </div>
          </label>
          {filterLocked ? (
            <p className="text-xs text-muted-foreground">
              Gratis: du får aldri varsler om ferdigbehandlede saker eller saker eldre enn 30 dager.
            </p>
          ) : null}
        </Section>

        <Section
          icon={<Bell className="h-4 w-4" />}
          title="Varseltyper"
          locked={filterLocked}
          upgradeHref={upgradeHref}
        >
          {TYPE_OPTIONS.map((t) => (
            <ToggleRow
              key={t.id}
              id={`np-type-${t.id}`}
              label={t.label}
              description={t.description}
              checked={filterLocked ? true : prefs.enabled_types.includes(t.id)}
              disabled={filterLocked || !v2Available}
              onChange={(v) => toggleType(t.id, v)}
            />
          ))}
        </Section>

        <Section
          icon={<Sparkles className="h-4 w-4" />}
          title="Kun det jeg følger"
          locked={filterLocked}
          upgradeHref={upgradeHref}
        >
          <ToggleRow
            id="np-only-followed"
            label="Kun temaer, partier og saker jeg følger"
            checked={filterLocked ? false : prefs.only_followed}
            disabled={filterLocked || !v2Available}
            onChange={(v) => update('only_followed', v)}
          />
        </Section>

        <Section icon={<Smartphone className="h-4 w-4" />} title="Kanaler" upgradeHref={upgradeHref}>
          <ToggleRow
            id="np-channel-in-app"
            label="I appen"
            disabled={!v2Available}
            checked={prefs.channel_in_app}
            onChange={(v) => update('channel_in_app', v)}
          />
          <ToggleRow
            id="np-channel-push"
            label="Push-varsler"
            disabled={!v2Available}
            checked={prefs.channel_push}
            onChange={(v) => update('channel_push', v)}
          />
          {canEditEmail ? (
            <ToggleRow
              id="np-channel-email"
              label="E-post"
              checked={isPlus ? prefs.channel_email : emailOptIn}
              disabled={!v2Available || (!optInColumnAvailable && !emailOptIn)}
              onChange={(v) => {
                if (isPlus) {
                  update('channel_email', v);
                  return;
                }
                setEmailOptInTouched(true);
                setEmailOptIn(v);
                update('channel_email', v);
              }}
            />
          ) : filterLocked ? (
            <p className="px-1 text-xs text-muted-foreground">
              E-postvarsler er kun for Stemme+.{' '}
              <Link href={upgradeHref} className="font-semibold text-brand hover:underline">
                Oppgrader
              </Link>
            </p>
          ) : null}
        </Section>

        <Section icon={<Mail className="h-4 w-4" />} title="Hvor ofte" upgradeHref={upgradeHref}>
          {filterLocked ? (
            <div className="rounded-xl border border-border bg-muted/40 px-3 py-3">
              <p className="text-sm font-medium text-foreground">Ukentlig i appen</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Gratis brukere får ett samlet varsel i appen hver uke (ingen e-post). Med Stemme+ kan du velge e-post med en gang, daglig eller ukentlig.
              </p>
              <Link href={upgradeHref} className="mt-2 inline-flex text-xs font-semibold text-brand hover:underline">
                Oppgrader til Stemme+
              </Link>
            </div>
          ) : (
            FREQUENCY_OPTIONS.map((f) => (
              <label
                key={f.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 px-3 py-3"
              >
                <input
                  type="radio"
                  name="np-frequency"
                  className="mt-0.5 h-4 w-4"
                  checked={prefs.frequency === f.id}
                  disabled={!v2Available || (!isPlus && !emailOptIn)}
                  onChange={() => {
                    setFrequencyTouched(true);
                    update('frequency', f.id);
                  }}
                />
                <span>
                  <span className="block text-sm font-medium text-foreground">{f.label}</span>
                  <span className="block text-xs text-muted-foreground">{f.description}</span>
                </span>
              </label>
            ))
          )}
        </Section>

        {filterLocked ? (
          <div className="rounded-xl border border-brand/30 bg-brand/5 p-4">
            <p className="text-sm font-semibold text-brand">Få full kontroll med Stemme+</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Filtrer gamle saker, velg varseltyper, kun det du følger, e-post og frekvens.
            </p>
            <Link href={upgradeHref} className="mt-2 inline-flex text-sm font-semibold text-brand hover:underline">
              Se Stemme+
            </Link>
          </div>
        ) : null}
      </div>

      <div className="border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {!loading && !v2Available ? (
          <p className="mb-2 text-xs text-muted-foreground">
            Lagring er ikke tilgjengelig ennå: databasen mangler oppdateringen for de nye innstillingene. Standardvalgene gjelder til da.
          </p>
        ) : null}
        {message ? <p className="mb-2 text-xs text-destructive">{message}</p> : null}
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || loading || !v2Available}
          className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? 'Lagrer…' : 'Lagre'}
        </button>
      </div>
    </div>
  );

  const header = (
    <div className="flex items-center justify-between border-b border-border px-4 py-3">
      <h2 className="text-base font-semibold">Varslingsinnstillinger</h2>
      <button
        ref={closeBtnRef}
        type="button"
        onClick={onClose}
        aria-label="Lukk"
        className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        isMobile ? (
          <motion.div
            key="np-mobile"
            role="dialog"
            aria-modal="true"
            aria-label="Varslingsinnstillinger"
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className="fixed inset-0 z-[95] flex flex-col bg-background pt-[env(safe-area-inset-top,0px)]"
          >
            {header}
            {body}
          </motion.div>
        ) : (
          <motion.div
            key="np-desktop"
            className="fixed inset-0 z-[95] flex items-center justify-center p-4"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <button
              type="button"
              className="absolute inset-0 bg-black/40"
              aria-label="Lukk"
              onClick={onClose}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Varslingsinnstillinger"
              initial={reduced ? false : { opacity: 0, scale: 0.97, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
              transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              className="relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[18px] border border-border/60 bg-card shadow-[0_24px_48px_-12px_rgb(0_0_0/0.3)]"
            >
              {header}
              {body}
            </motion.div>
          </motion.div>
        )
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
