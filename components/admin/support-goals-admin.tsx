'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { SupportPoolHeart } from '@/components/stemme-plus/support-pool-heart';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ActiveSupportPool } from '@/lib/stemme-plus/support-pool-types';

type SupportGoal = {
  id: string;
  title: string;
  description: string | null;
  target_amount_nok: number;
  period_start: string;
  period_end: string | null;
  is_active: boolean;
};

const emptyForm = {
  title: '',
  description: '',
  target_amount_nok: '48000',
  period_start: '',
  period_end: '',
  is_active: false,
};

function toPreviewPool(goal: SupportGoal, raisedNok: number): ActiveSupportPool {
  const percent =
    goal.target_amount_nok > 0
      ? Math.round((raisedNok / goal.target_amount_nok) * 1000) / 10
      : 0;
  return {
    goal_id: goal.id,
    title: goal.title,
    description: goal.description,
    target_amount_nok: goal.target_amount_nok,
    period_start: goal.period_start,
    period_end: goal.period_end,
    raised_nok: raisedNok,
    percent,
    remaining_nok: Math.max(goal.target_amount_nok - raisedNok, 0),
  };
}

export function SupportGoalsAdmin() {
  const [goals, setGoals] = useState<SupportGoal[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [previewRaised, setPreviewRaised] = useState('24000');
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(async () => {
      const res = await fetch('/api/admin/support-goals', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke hente støttemål');
        return;
      }
      setGoals(Array.isArray(data.goals) ? data.goals : []);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const editingGoal = useMemo(
    () => goals.find((goal) => goal.id === editingId) ?? null,
    [editingId, goals],
  );

  const previewGoal = editingGoal ?? goals.find((g) => g.is_active) ?? goals[0] ?? null;
  const previewRaisedNok = Number.parseInt(previewRaised, 10);
  const previewPool =
    previewGoal && Number.isFinite(previewRaisedNok) && previewRaisedNok >= 0
      ? toPreviewPool(previewGoal, previewRaisedNok)
      : null;

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
  };

  const startEdit = (goal: SupportGoal) => {
    setEditingId(goal.id);
    setForm({
      title: goal.title,
      description: goal.description ?? '',
      target_amount_nok: String(goal.target_amount_nok),
      period_start: goal.period_start ? goal.period_start.slice(0, 16) : '',
      period_end: goal.period_end ? goal.period_end.slice(0, 16) : '',
      is_active: goal.is_active,
    });
  };

  const save = () => {
    const target = Number.parseInt(form.target_amount_nok, 10);
    if (!form.title.trim() || !Number.isInteger(target) || target <= 0) {
      setError('Fyll inn tittel og gyldig målbeløp i hele kroner.');
      return;
    }

    startTransition(async () => {
      setError('');
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        target_amount_nok: target,
        period_start: form.period_start ? new Date(form.period_start).toISOString() : undefined,
        period_end: form.period_end ? new Date(form.period_end).toISOString() : null,
        is_active: form.is_active,
      };

      const res = await fetch(
        editingId ? `/api/admin/support-goals/${editingId}` : '/api/admin/support-goals',
        {
          method: editingId ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke lagre støttemål');
        return;
      }
      resetForm();
      load();
    });
  };

  const remove = (id: string, title: string) => {
    if (!window.confirm(`Slette støttemålet «${title}»? Dette kan ikke angres.`)) {
      return;
    }
    startTransition(async () => {
      setError('');
      const res = await fetch(`/api/admin/support-goals/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke slette støttemål');
        return;
      }
      if (editingId === id) {
        resetForm();
      }
      load();
    });
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Opprett og administrer aktivt støttemål. Kun ett mål kan være aktivt om gangen.
      </p>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <form
        className="space-y-3 rounded-xl border border-border bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <h3 className="text-sm font-semibold text-foreground">
          {editingId ? 'Rediger støttemål' : 'Nytt støttemål'}
        </h3>
        <Input
          value={form.title}
          onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
          placeholder="Tittel"
          className="min-h-11"
          required
        />
        <textarea
          value={form.description}
          onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          placeholder="Kort beskrivelse (valgfritt)"
          className="min-h-[88px] w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <Input
          type="number"
          min={1}
          step={1}
          value={form.target_amount_nok}
          onChange={(e) => setForm((f) => ({ ...f, target_amount_nok: e.target.value }))}
          placeholder="Målbeløp (kr)"
          className="min-h-11"
          required
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Periode start</label>
            <Input
              type="datetime-local"
              value={form.period_start}
              onChange={(e) => setForm((f) => ({ ...f, period_start: e.target.value }))}
              className="min-h-11"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-muted-foreground">Periode slutt (valgfritt)</label>
            <Input
              type="datetime-local"
              value={form.period_end}
              onChange={(e) => setForm((f) => ({ ...f, period_end: e.target.value }))}
              className="min-h-11"
            />
          </div>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.is_active}
            onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
          />
          Aktivt mål (vises på nettsiden)
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="min-h-11" disabled={pending}>
            {editingId ? 'Lagre endringer' : 'Opprett mål'}
          </Button>
          {editingId ? (
            <Button type="button" variant="outline" className="min-h-11" onClick={resetForm}>
              Avbryt
            </Button>
          ) : null}
        </div>
      </form>

      <ul className="space-y-2">
        {goals.map((goal) => (
          <li
            key={goal.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
          >
            <div>
              <p className="text-sm font-medium text-foreground">
                {goal.title}{' '}
                {goal.is_active ? (
                  <span className="text-xs font-normal text-brand">(aktiv)</span>
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {goal.target_amount_nok.toLocaleString('nb-NO')} kr
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="min-h-11 px-2 text-xs font-medium text-brand hover:underline"
                onClick={() => startEdit(goal)}
              >
                Rediger
              </button>
              <button
                type="button"
                className="min-h-11 px-2 text-xs font-medium text-destructive hover:underline"
                onClick={() => remove(goal.id, goal.title)}
              >
                Slett
              </button>
            </div>
          </li>
        ))}
      </ul>

      {previewGoal ? (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Forhåndsvisning</h3>
          <div className="max-w-md">
            <label className="mb-1 block text-xs text-muted-foreground">
              Simulert innsamlet beløp (kr)
            </label>
            <Input
              type="number"
              min={0}
              step={1}
              value={previewRaised}
              onChange={(e) => setPreviewRaised(e.target.value)}
              className="mb-3 min-h-11"
            />
            {previewPool ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Simulert beløp — kun forhåndsvisning i skjemaet, ikke faktiske innbetalinger.
                </p>
                <SupportPoolHeart pool={previewPool} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}