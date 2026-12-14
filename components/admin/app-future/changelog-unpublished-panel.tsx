'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
  type TransitionStartFunction,
} from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { AdminToast, useAdminToast } from '@/components/admin/app-future/admin-toast';
import { MarkdownLite } from '@/components/admin/app-future/markdown-lite';
import { ResponsiveEditorSheet } from '@/components/admin/app-future/responsive-editor-sheet';
import { SectionTabs } from '@/components/appens-fremtid/section-tabs';
import { formatWhen } from '@/components/appens-fremtid/format';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CharacterCountTextarea } from '@/components/ui/character-count-textarea';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/dashboard/empty-state';
import {
  buildMergedChangelogDraft,
  changelogPrNumbers,
  changelogStatusLabel,
} from '@/lib/appens-fremtid/changelog-workflow';
import {
  CHANGELOG_BODY_MAX,
  CHANGELOG_TITLE_MAX,
  type ChangelogEntry,
} from '@/lib/appens-fremtid/constants';
import { validateChangelogInput } from '@/lib/appens-fremtid/validate';
import { cn } from '@/lib/utils';

const VIEW_TABS = [
  { id: 'unpublished', label: 'Upubliserte' },
  { id: 'published', label: 'Publiserte' },
] as const;

type ViewTab = (typeof VIEW_TABS)[number]['id'];

export type PublishedPanelContext = {
  entries: ChangelogEntry[];
  loadError: string;
  reload: () => void;
  pending: boolean;
};

type EditorMode = 'merge' | 'edit' | null;

type EditorDraft = {
  mode: EditorMode;
  ids: string[];
  title: string;
  body: string;
};

function emptyEditor(): EditorDraft {
  return { mode: null, ids: [], title: '', body: '' };
}

function prHref(entry: ChangelogEntry, pr: number): string {
  if (entry.prUrl && entry.sourcePr === pr) return entry.prUrl;
  return `https://github.com/DenckerStudio/Folkets-meninger/pull/${pr}`;
}

export function ChangelogUnpublishedWorkflow({
  pending,
  loadFailed,
  onChanged,
  onError,
  startTransition,
  renderPublished,
}: {
  pending: boolean;
  loadFailed?: boolean;
  onChanged: () => void;
  onError: (error: string) => void;
  startTransition: TransitionStartFunction;
  renderPublished: (ctx: PublishedPanelContext) => ReactNode;
}) {
  const { message, variant, toast } = useAdminToast();
  const [view, setView] = useState<ViewTab>('unpublished');
  const [unpublished, setUnpublished] = useState<ChangelogEntry[]>([]);
  const [unpublishedLoadError, setUnpublishedLoadError] = useState('');
  const [published, setPublished] = useState<ChangelogEntry[]>([]);
  const [publishedLoadError, setPublishedLoadError] = useState('');
  const [publishedLoading, setPublishedLoading] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [editor, setEditor] = useState<EditorDraft>(emptyEditor);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetError, setSheetError] = useState('');
  const [publishTarget, setPublishTarget] = useState<ChangelogEntry | null>(null);
  const [discardTarget, setDiscardTarget] = useState<ChangelogEntry | null>(null);
  const [postponeTarget, setPostponeTarget] = useState<ChangelogEntry | null>(null);
  const [postponeUntil, setPostponeUntil] = useState('');

  const loadUnpublished = useCallback(() => {
    startTransition(async () => {
      const res = await fetch('/api/admin/changelog/unpublished');
      const data = (await res.json().catch(() => ({}))) as {
        entries?: ChangelogEntry[];
        error?: string;
      };
      if (!res.ok) {
        setUnpublishedLoadError(
          typeof data.error === 'string' ? data.error : 'Kunne ikke laste upubliserte oppføringer.',
        );
        setUnpublished([]);
        return;
      }
      setUnpublishedLoadError('');
      setUnpublished(Array.isArray(data.entries) ? data.entries : []);
      setSelected(new Set());
    });
  }, [startTransition]);

  const loadPublished = useCallback(() => {
    startTransition(async () => {
      setPublishedLoading(true);
      const res = await fetch('/api/admin/changelog/published');
      const data = (await res.json().catch(() => ({}))) as {
        entries?: ChangelogEntry[];
        error?: string;
      };
      setPublishedLoading(false);
      if (!res.ok) {
        setPublishedLoadError(
          typeof data.error === 'string' ? data.error : 'Kunne ikke laste publiserte oppføringer.',
        );
        setPublished([]);
        return;
      }
      setPublishedLoadError('');
      setPublished(Array.isArray(data.entries) ? data.entries : []);
    });
  }, [startTransition]);

  useEffect(() => {
    if (view === 'unpublished') {
      loadUnpublished();
    }
  }, [view, loadUnpublished]);

  useEffect(() => {
    if (view === 'published') {
      loadPublished();
    }
  }, [view, loadPublished]);

  const selectedEntries = useMemo(
    () => unpublished.filter((entry) => selected.has(entry.id)),
    [unpublished, selected],
  );

  const validation = validateChangelogInput({
    title: editor.title,
    body: editor.body,
    publish: false,
  });
  const canSaveEditor = !('error' in validation) && !pending && editor.mode != null;

  const toggleSelected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openMergeEditor = () => {
    if (selectedEntries.length < 2) {
      onError('Velg minst to oppføringer å slå sammen.');
      return;
    }
    const draft = buildMergedChangelogDraft(selectedEntries);
    setEditor({
      mode: 'merge',
      ids: selectedEntries.map((e) => e.id),
      title: draft.title,
      body: draft.body,
    });
    setSheetError('');
    setSheetOpen(true);
    onError('');
  };

  const openEditEditor = (entry: ChangelogEntry) => {
    setEditor({
      mode: 'edit',
      ids: [entry.id],
      title: entry.title,
      body: entry.body,
    });
    setSheetError('');
    setSheetOpen(true);
    onError('');
  };

  const runAction = (body: Record<string, unknown>, successMessage: string) => {
    startTransition(async () => {
      onError('');
      const res = await fetch('/api/admin/changelog/unpublished', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        const err = data.error ?? 'Handlingen feilet.';
        onError(err);
        toast('Handling feilet', 'error');
        return;
      }
      toast(successMessage);
      setPublishTarget(null);
      setDiscardTarget(null);
      setPostponeTarget(null);
      setPostponeUntil('');
      setSheetOpen(false);
      setEditor(emptyEditor());
      loadUnpublished();
      onChanged();
    });
  };

  const saveEditor = () => {
    if ('error' in validation || !editor.mode) {
      setSheetError('error' in validation ? validation.error : 'Ugyldig redigering');
      return;
    }
    if (editor.mode === 'merge') {
      runAction(
        {
          action: 'merge',
          ids: editor.ids,
          title: validation.title,
          body: validation.body,
        },
        'Oppføringene er slått sammen',
      );
      return;
    }
    runAction(
      {
        action: 'edit',
        id: editor.ids[0],
        title: validation.title,
        body: validation.body,
      },
      'Oppføring oppdatert',
    );
  };

  const sheetFooter = (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={pending} onClick={() => setSheetOpen(false)}>
        Avbryt
      </Button>
      <Button type="button" size="sm" className="min-h-11" disabled={!canSaveEditor} onClick={saveEditor}>
        {editor.mode === 'merge' ? 'Lagre sammenslåing' : 'Lagre'}
      </Button>
    </div>
  );

  return (
    <div className="space-y-6">
      <SectionTabs items={VIEW_TABS} value={view} onChange={setView} label="Endringslogg-visning" />

      {view === 'published'
        ? renderPublished({
            entries: published,
            loadError: publishedLoadError,
            reload: loadPublished,
            pending: publishedLoading,
          })
        : null}

      {view === 'unpublished' ? (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Oppføringer fra merged PR-er. Publiser manuelt når teksten er klar for brukere.
          </p>

          {unpublishedLoadError ? (
            <p className="text-sm text-destructive" role="alert">
              {unpublishedLoadError}{' '}
              <button type="button" className="underline" onClick={loadUnpublished}>
                Prøv igjen
              </button>
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending || selectedEntries.length < 2}
              onClick={openMergeEditor}
            >
              Slå sammen ({selected.size})
            </Button>
          </div>

          {unpublished.length === 0 && !unpublishedLoadError ? (
            loadFailed ? (
              <p className="text-sm text-muted-foreground" role="status">
                Kunne ikke laste data. Prøv «Prøv igjen» på siden over.
              </p>
            ) : (
              <EmptyState compact title="Ingen upubliserte oppføringer" description="Nye PR-utkast vises her etter merge." />
            )
          ) : (
            <ul className="space-y-2">
              {unpublished.map((entry) => {
                const prs = changelogPrNumbers(entry);
                const mergedWhen = entry.sourcePrMergedAt ?? entry.createdAt;
                return (
                  <li key={entry.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                      <label className="flex min-h-11 items-start gap-3 sm:pt-1">
                        <input
                          type="checkbox"
                          className="mt-1 size-4 rounded border-border"
                          checked={selected.has(entry.id)}
                          onChange={() => toggleSelected(entry.id)}
                          aria-label={`Velg «${entry.title}»`}
                        />
                        <span className="sr-only">Velg oppføring</span>
                      </label>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{changelogStatusLabel(entry.publicationStatus)}</Badge>
                          <span className="text-xs text-muted-foreground">{formatWhen(mergedWhen)}</span>
                          {entry.postponedUntil ? (
                            <span className="text-xs text-muted-foreground">
                              Utsatt til {formatWhen(entry.postponedUntil)}
                            </span>
                          ) : null}
                        </div>
                        <h3 className="mt-2 text-sm font-semibold text-foreground">{entry.title}</h3>
                        <MarkdownLite source={entry.body} className="mt-2 text-muted-foreground" />
                        {prs.length > 0 ? (
                          <p className="mt-2 text-xs text-muted-foreground">
                            PR:{' '}
                            {prs.map((pr, index) => (
                              <span key={pr}>
                                {index > 0 ? ', ' : null}
                                <Link
                                  href={prHref(entry, pr)}
                                  className="text-brand underline-offset-2 hover:underline"
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  #{pr}
                                </Link>
                              </span>
                            ))}
                          </p>
                        ) : null}
                        {entry.reviewNote ? (
                          <p className="mt-2 text-xs text-muted-foreground">Merknad: {entry.reviewNote}</p>
                        ) : null}
                      </div>
                      <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:shrink-0">
                        <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={pending} onClick={() => openEditEditor(entry)}>
                          <Pencil className="size-3.5 sm:mr-1" />
                          <span className="max-sm:sr-only">Rediger</span>
                        </Button>
                        <Button type="button" size="sm" className="min-h-11" disabled={pending} onClick={() => setPublishTarget(entry)}>
                          Publiser
                        </Button>
                        <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={pending} onClick={() => setPostponeTarget(entry)}>
                          Utsett
                        </Button>
                        <Button type="button" variant="ghost" size="sm" className="min-h-11 text-destructive" disabled={pending} onClick={() => setDiscardTarget(entry)}>
                          Forkast
                        </Button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}

      <ResponsiveEditorSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editor.mode === 'merge' ? 'Slå sammen oppføringer' : 'Rediger oppføring'}
        description="Juster tittel og tekst før lagring."
        footer={sheetFooter}
      >
        {sheetError ? (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {sheetError}
          </p>
        ) : null}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground" htmlFor="unpub-changelog-title">
              Tittel
            </label>
            <input
              id="unpub-changelog-title"
              value={editor.title}
              maxLength={CHANGELOG_TITLE_MAX}
              onChange={(event) => setEditor((prev) => ({ ...prev, title: event.target.value }))}
              className={cn(
                'min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-brand/30',
              )}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground" htmlFor="unpub-changelog-body">
              Tekst
            </label>
            <CharacterCountTextarea
              id="unpub-changelog-body"
              value={editor.body}
              maxLength={CHANGELOG_BODY_MAX}
              rows={10}
              onChange={(value) => setEditor((prev) => ({ ...prev, body: value }))}
            />
          </div>
        </div>
      </ResponsiveEditorSheet>

      <Dialog
        open={Boolean(publishTarget)}
        onClose={() => setPublishTarget(null)}
        title="Publisere oppføring?"
        description="Innlegget blir synlig på Appens fremtid for alle brukere."
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setPublishTarget(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending}
              onClick={() => publishTarget && runAction({ action: 'publish', id: publishTarget.id }, 'Publisert')}
            >
              Publiser
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Du publiserer <strong className="text-foreground">{publishTarget?.title ?? 'dette innlegget'}</strong>.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(discardTarget)}
        onClose={() => setDiscardTarget(null)}
        title="Forkaste oppføring?"
        description="Oppføringen skjules fra listen, men slettes ikke fra databasen."
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setDiscardTarget(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="min-h-11"
              disabled={pending}
              onClick={() => discardTarget && runAction({ action: 'discard', id: discardTarget.id }, 'Forkastet')}
            >
              Forkast
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Du forkaster <strong className="text-foreground">{discardTarget?.title ?? 'dette innlegget'}</strong>.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(postponeTarget)}
        onClose={() => setPostponeTarget(null)}
        title="Utsette oppføring?"
        description="Oppføringen blir stående som utsatt til du publiserer eller forkaster den."
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setPostponeTarget(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending}
              onClick={() => {
                if (!postponeTarget) return;
                const until = postponeUntil.trim();
                runAction(
                  {
                    action: 'postpone',
                    id: postponeTarget.id,
                    until: until ? new Date(`${until}T12:00:00.000Z`).toISOString() : null,
                  },
                  'Utsatt',
                );
              }}
            >
              Utsett
            </Button>
          </div>
        }
      >
        <p className="mb-3 text-sm text-muted-foreground">
          Valgfri dato for når oppføringen kan vurderes på nytt:
        </p>
        <input
          type="date"
          className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
          value={postponeUntil}
          onChange={(event) => setPostponeUntil(event.target.value)}
        />
      </Dialog>

      <AdminToast message={message} variant={variant} />
    </div>
  );
}