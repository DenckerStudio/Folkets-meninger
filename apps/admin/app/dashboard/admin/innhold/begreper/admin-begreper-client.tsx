'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookOpen, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/dashboard/empty-state';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatAliasesForInput } from '@/lib/glossary/aliases';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_CATEGORY_LABELS,
  GLOSSARY_SHORT_DEFINITION_MAX_LENGTH,
  type GlossaryCategory,
} from '@/lib/glossary/constants';
import type { PoliticalGlossaryTermRow } from '@/lib/glossary/types';
import { cn } from '@/lib/utils';

type ActiveFilter = 'all' | 'true' | 'false';
type CategoryFilter = 'all' | GlossaryCategory;

type ListResponse = { items?: PoliticalGlossaryTermRow[]; error?: string };

const emptyForm = {
  term: '',
  aliases: '',
  short_definition: '',
  category: 'stortinget' as GlossaryCategory,
  is_active: true,
};

function buildQuery(input: { q: string; category: CategoryFilter; active: ActiveFilter }): string {
  const params = new URLSearchParams();
  if (input.q.trim()) params.set('q', input.q.trim());
  if (input.category !== 'all') params.set('category', input.category);
  if (input.active !== 'all') params.set('active', input.active);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export default function AdminBegreperClient() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q')?.trim() ?? '';
  const [items, setItems] = useState<PoliticalGlossaryTermRow[]>([]);
  const [search, setSearch] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [activeFilter, setActiveFilter] = useState<ActiveFilter>('all');
  const [error, setError] = useState('');
  const [listPending, startListTransition] = useTransition();
  const [savePending, startSaveTransition] = useTransition();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PoliticalGlossaryTermRow | null>(null);
  const [form, setForm] = useState(emptyForm);

  const [deleteTarget, setDeleteTarget] = useState<PoliticalGlossaryTermRow | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const listPath = useMemo(
    () =>
      buildQuery({
        q: debouncedSearch,
        category: categoryFilter,
        active: activeFilter,
      }),
    [debouncedSearch, categoryFilter, activeFilter],
  );

  const load = useCallback(() => {
    startListTransition(async () => {
      setError('');
      const res = await fetch(`/api/admin/glossary${listPath}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as ListResponse;
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke laste begrepsliste.');
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
    });
  }, [listPath]);

  useEffect(() => {
    load();
  }, [load]);

  const definitionLength = form.short_definition.length;

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setEditorOpen(true);
  };

  const openEdit = (row: PoliticalGlossaryTermRow) => {
    setEditing(row);
    setForm({
      term: row.term,
      aliases: formatAliasesForInput(row.aliases ?? []),
      short_definition: row.short_definition,
      category: row.category,
      is_active: row.is_active,
    });
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (savePending) return;
    setEditorOpen(false);
    setEditing(null);
    setForm(emptyForm);
  };

  const save = () => {
    startSaveTransition(async () => {
      setError('');
      const payload = {
        term: form.term,
        aliases: form.aliases,
        short_definition: form.short_definition,
        category: form.category,
        is_active: form.is_active,
      };
      const res = await fetch(editing ? `/api/admin/glossary/${editing.id}` : '/api/admin/glossary', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke lagre begrep.');
        return;
      }
      setEditorOpen(false);
      setEditing(null);
      setForm(emptyForm);
      load();
    });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeletePending(true);
    setError('');
    try {
      const res = await fetch(`/api/admin/glossary/${deleteTarget.id}`, { method: 'DELETE' });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof data.error === 'string' ? data.error : 'Kunne ikke slette begrep.');
        return;
      }
      setDeleteTarget(null);
      load();
    } finally {
      setDeletePending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-foreground">
            <BookOpen className="h-5 w-5 text-brand" aria-hidden />
            Begrepsliste
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Korte forklaringer på sentrale stortings- og politikkord for tooltips på nettsiden.
          </p>
        </div>
        <Button type="button" className="min-h-11 shrink-0" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" aria-hidden />
          Nytt begrep
        </Button>
      </div>

      <SurfaceCard className="space-y-4 p-4" padded={false}>
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
          <label className="flex min-h-11 flex-1 flex-col gap-1 text-sm text-muted-foreground">
            Søk
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                className="min-h-11 pl-9"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Søk i begrep, slug eller forklaring"
                disabled={listPending}
                autoComplete="off"
              />
            </div>
          </label>
          <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground">
            Kategori
            <Select
              className="min-h-11 w-full sm:w-44"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as CategoryFilter)}
              aria-label="Filtrer på kategori"
            >
              <option value="all">Alle</option>
              {GLOSSARY_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {GLOSSARY_CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex min-h-11 flex-col gap-1 text-sm text-muted-foreground">
            Aktiv
            <Select
              className="min-h-11 w-full sm:w-40"
              value={activeFilter}
              onChange={(event) => setActiveFilter(event.target.value as ActiveFilter)}
              aria-label="Filtrer på aktiv status"
            >
              <option value="all">Alle</option>
              <option value="true">Aktive</option>
              <option value="false">Inaktive</option>
            </Select>
          </label>
        </div>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        {listPending && items.length === 0 ? (
          <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            Laster begreper …
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title="Ingen begreper"
            description="Juster filter eller opprett et nytt begrep."
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((row) => (
              <li key={row.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
                <BegrepSummary row={row} />
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => openEdit(row)}
                  >
                    Rediger
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(row)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                    Slett
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </SurfaceCard>

      <Dialog
        open={editorOpen}
        onClose={closeEditor}
        title={editing ? 'Rediger begrep' : 'Nytt begrep'}
        description="Forklaringen vises i tooltip på nettsiden. Hold den kort og nøytral."
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" className="min-h-11" onClick={closeEditor} disabled={savePending}>
              Avbryt
            </Button>
            <Button type="button" className="min-h-11" onClick={save} disabled={savePending}>
              {savePending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                  Lagrer …
                </>
              ) : (
                'Lagre'
              )}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Begrep</span>
            <Input
              className="min-h-11"
              value={form.term}
              onChange={(event) => setForm((prev) => ({ ...prev, term: event.target.value }))}
              autoComplete="off"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Bøyninger og varianter (kommaseparert)</span>
            <Input
              className="min-h-11"
              value={form.aliases}
              onChange={(event) => setForm((prev) => ({ ...prev, aliases: event.target.value }))}
              placeholder="f.eks. kortvedtaket, kortvedtakene"
              autoComplete="off"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="flex items-center justify-between text-muted-foreground">
              <span>Kort forklaring</span>
              <span
                className={cn(
                  'tabular-nums',
                  definitionLength > GLOSSARY_SHORT_DEFINITION_MAX_LENGTH && 'text-destructive',
                )}
              >
                {definitionLength}/{GLOSSARY_SHORT_DEFINITION_MAX_LENGTH}
              </span>
            </span>
            <Textarea
              className="min-h-[120px]"
              value={form.short_definition}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, short_definition: event.target.value }))
              }
              maxLength={GLOSSARY_SHORT_DEFINITION_MAX_LENGTH}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted-foreground">Kategori</span>
            <Select
              className="min-h-11"
              value={form.category}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, category: event.target.value as GlossaryCategory }))
              }
            >
              {GLOSSARY_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {GLOSSARY_CATEGORY_LABELS[category]}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              className="h-5 w-5 rounded border-border"
              checked={form.is_active}
              onChange={(event) => setForm((prev) => ({ ...prev, is_active: event.target.checked }))}
            />
            Aktiv (vises på nettsiden)
          </label>
        </div>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deletePending) setDeleteTarget(null);
        }}
        title="Slette begrep?"
        description={
          deleteTarget
            ? `«${deleteTarget.term}» fjernes permanent fra listen. Dette kan ikke angres.`
            : undefined
        }
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setDeleteTarget(null)}
              disabled={deletePending}
            >
              Avbryt
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              onClick={confirmDelete}
              disabled={deletePending}
            >
              {deletePending ? 'Sletter …' : 'Slett'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Inaktive begreper vises ikke i det offentlige API-et, men sletting fjerner også admin-data.
        </p>
      </Dialog>
    </div>
  );
}

function BegrepSummary({ row }: { row: PoliticalGlossaryTermRow }) {
  const aliasCount = row.aliases?.length ?? 0;
  return (
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-semibold text-foreground">{row.term}</p>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
          {GLOSSARY_CATEGORY_LABELS[row.category]}
        </span>
        {!row.is_active ? (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">Inaktiv</span>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        {aliasCount} {aliasCount === 1 ? 'bøyning' : 'bøyninger'} · <span className="font-mono">{row.slug}</span>
      </p>
      <p className="text-sm text-muted-foreground line-clamp-2">{row.short_definition}</p>
    </div>
  );
}