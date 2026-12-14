'use client';

import { useMemo, useRef, useState, type TransitionStartFunction } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CharacterCountTextarea } from '@/components/ui/character-count-textarea';
import { Dialog } from '@/components/ui/dialog';
import { MarkdownLite } from '@/components/admin/app-future/markdown-lite';
import { ResponsiveEditorSheet } from '@/components/admin/app-future/responsive-editor-sheet';
import { formatWhen } from '@/components/appens-fremtid/format';
import { EmptyState } from '@/components/dashboard/empty-state';
import { changelogDisplayWhen, changelogPublishLabel } from '@/lib/appens-fremtid/changelog';
import {
  CHANGELOG_BODY_MAX,
  CHANGELOG_TITLE_MAX,
  type ChangelogEntry,
} from '@/lib/appens-fremtid/constants';
import { validateChangelogInput } from '@/lib/appens-fremtid/validate';
import { cn } from '@/lib/utils';

const ADMIN_ICON_BTN = 'max-sm:size-11 min-h-11 min-w-11';

type ManualDraft = {
  id: string | null;
  title: string;
  body: string;
  publish: boolean;
};

function emptyManualDraft(): ManualDraft {
  return { id: null, title: '', body: '', publish: false };
}

type PublishedEditorDraft = {
  id: string;
  title: string;
  body: string;
};

export function ChangelogPublishedPanel({
  entries,
  loadError,
  loadFailed,
  pending,
  onReload,
  onChanged,
  onError,
  startTransition,
  toast,
}: {
  entries: ChangelogEntry[];
  loadError: string;
  loadFailed?: boolean;
  pending: boolean;
  onReload: () => void;
  onChanged: () => void;
  onError: (error: string) => void;
  startTransition: TransitionStartFunction;
  toast: (message: string, variant?: 'error') => void;
}) {
  const sorted = useMemo(
    () =>
      entries.slice().sort((a, b) => {
        const aTime = a.publishedAt ?? a.createdAt;
        const bTime = b.publishedAt ?? b.createdAt;
        return bTime.localeCompare(aTime);
      }),
    [entries],
  );

  const [manualSheetOpen, setManualSheetOpen] = useState(false);
  const [manualDraft, setManualDraft] = useState<ManualDraft>(emptyManualDraft);
  const [manualSheetError, setManualSheetError] = useState('');
  const createIdempotencyKey = useRef(crypto.randomUUID());

  const [publishedEditor, setPublishedEditor] = useState<PublishedEditorDraft | null>(null);
  const [publishedSheetError, setPublishedSheetError] = useState('');
  const [unpublishTarget, setUnpublishTarget] = useState<ChangelogEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChangelogEntry | null>(null);

  const manualValidation = validateChangelogInput({
    title: manualDraft.title,
    body: manualDraft.body,
    publish: manualDraft.publish,
  });

  const publishedValidation = validateChangelogInput({
    title: publishedEditor?.title ?? '',
    body: publishedEditor?.body ?? '',
    publish: false,
  });

  const runPublishedAction = (body: Record<string, unknown>, successMessage: string) => {
    startTransition(async () => {
      onError('');
      const res = await fetch('/api/admin/changelog/published', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        const message = data.error ?? 'Handlingen feilet.';
        onError(message);
        toast('Handling feilet', 'error');
        return;
      }
      toast(successMessage);
      setUnpublishTarget(null);
      setPublishedEditor(null);
      onReload();
      onChanged();
    });
  };

  const saveManual = () => {
    if ('error' in manualValidation) {
      setManualSheetError(manualValidation.error);
      onError(manualValidation.error);
      return;
    }
    startTransition(async () => {
      onError('');
      setManualSheetError('');
      const res = await fetch('/api/admin/changelog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: manualValidation.title,
          body: manualValidation.body,
          publish: manualValidation.publish,
          idempotencyKey: createIdempotencyKey.current,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        const message = data.error ?? 'Kunne ikke lagre innlegget.';
        setManualSheetError(message);
        onError(message);
        toast('Lagring feilet', 'error');
        return;
      }
      toast(manualValidation.publish ? 'Endring publisert' : 'Utkast lagret');
      setManualSheetOpen(false);
      onReload();
      onChanged();
    });
  };

  const savePublishedEdit = () => {
    if (!publishedEditor || 'error' in publishedValidation) {
      setPublishedSheetError('error' in publishedValidation ? publishedValidation.error : 'Ugyldig redigering');
      return;
    }
    runPublishedAction(
      {
        action: 'edit',
        id: publishedEditor.id,
        title: publishedValidation.title,
        body: publishedValidation.body,
      },
      'Publisert oppføring oppdatert',
    );
  };

  const remove = () => {
    if (!deleteTarget) return;
    startTransition(async () => {
      onError('');
      const res = await fetch('/api/admin/changelog', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: deleteTarget.id }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(data.error ?? 'Kunne ikke slette innlegget.');
        toast('Sletting feilet', 'error');
        return;
      }
      toast('Innlegg slettet');
      setDeleteTarget(null);
      onReload();
      onChanged();
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Publiserte innlegg på den offentlige siden. Nye PR-utkast behandles under «Upubliserte».
        </p>
        <Button
          type="button"
          size="sm"
          className="min-h-11"
          onClick={() => {
            createIdempotencyKey.current = crypto.randomUUID();
            setManualDraft(emptyManualDraft());
            setManualSheetError('');
            setManualSheetOpen(true);
            onError('');
          }}
          disabled={pending}
        >
          <Plus className="size-3.5" />
          Legg til endring
        </Button>
      </div>

      {loadError ? (
        <p className="text-sm text-destructive" role="alert">
          {loadError}{' '}
          <button type="button" className="min-h-11 underline" onClick={onReload}>
            Prøv igjen
          </button>
        </p>
      ) : null}

      {sorted.length === 0 && !loadError ? (
        loadFailed ? (
          <p className="text-sm text-muted-foreground" role="status">
            Endringsloggen kunne ikke lastes. Bruk «Prøv igjen» over.
          </p>
        ) : (
          <EmptyState compact title="Ingen endringslogg ennå" description="Opprett første innlegg med knappen over." />
        )
      ) : (
        <ul className="space-y-2">
          {sorted.map((entry) => (
            <li key={entry.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 w-full flex-1 sm:w-auto">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="default">{changelogPublishLabel(entry)}</Badge>
                    <span className="text-xs text-muted-foreground">
                      {formatWhen(changelogDisplayWhen(entry))}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-foreground">{entry.title}</h3>
                  <MarkdownLite source={entry.body} className="mt-2 text-muted-foreground" />
                </div>
                <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 max-sm:px-3"
                    disabled={pending}
                    onClick={() => setUnpublishTarget(entry)}
                  >
                    Avpubliser
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={ADMIN_ICON_BTN}
                    disabled={pending}
                    onClick={() => {
                      setPublishedEditor({ id: entry.id, title: entry.title, body: entry.body });
                      setPublishedSheetError('');
                      onError('');
                    }}
                    aria-label={`Rediger «${entry.title}»`}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={ADMIN_ICON_BTN}
                    disabled={pending}
                    onClick={() => setDeleteTarget(entry)}
                    aria-label={`Slett «${entry.title}»`}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ResponsiveEditorSheet
        open={Boolean(publishedEditor)}
        onClose={() => setPublishedEditor(null)}
        title="Rediger publisert oppføring"
        description="Endringen vises på den offentlige siden med samme publiseringsdato."
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" disabled={pending} onClick={() => setPublishedEditor(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending || 'error' in publishedValidation}
              onClick={savePublishedEdit}
            >
              Lagre
            </Button>
          </div>
        }
      >
        {publishedSheetError ? (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {publishedSheetError}
          </p>
        ) : null}
        {publishedEditor ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground" htmlFor="pub-changelog-title">
                Tittel
              </label>
              <input
                id="pub-changelog-title"
                value={publishedEditor.title}
                maxLength={CHANGELOG_TITLE_MAX}
                onChange={(event) =>
                  setPublishedEditor((prev) => (prev ? { ...prev, title: event.target.value } : prev))
                }
                className="min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground" htmlFor="pub-changelog-body">
                Tekst
              </label>
              <CharacterCountTextarea
                id="pub-changelog-body"
                value={publishedEditor.body}
                maxLength={CHANGELOG_BODY_MAX}
                rows={10}
                onChange={(value) =>
                  setPublishedEditor((prev) => (prev ? { ...prev, body: value } : prev))
                }
              />
            </div>
          </div>
        ) : null}
      </ResponsiveEditorSheet>

      <ResponsiveEditorSheet
        open={manualSheetOpen}
        onClose={() => setManualSheetOpen(false)}
        title="Nytt endringslogg-innlegg"
        description="Tittel fungerer som versjon/overskrift."
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                className="size-4 rounded border-border"
                checked={manualDraft.publish}
                onChange={(event) => setManualDraft((prev) => ({ ...prev, publish: event.target.checked }))}
              />
              Publiser med lagring
            </label>
            <Button
              type="button"
              size="sm"
              className="min-h-11"
              disabled={pending || 'error' in manualValidation}
              onClick={saveManual}
            >
              {manualDraft.publish ? 'Publiser' : 'Lagre utkast'}
            </Button>
          </div>
        }
      >
        {manualSheetError ? (
          <p className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {manualSheetError}
          </p>
        ) : null}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground" htmlFor="manual-changelog-title">
              Versjon / tittel
            </label>
            <input
              id="manual-changelog-title"
              value={manualDraft.title}
              maxLength={CHANGELOG_TITLE_MAX}
              onChange={(event) => setManualDraft((prev) => ({ ...prev, title: event.target.value }))}
              className={cn('min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm')}
            />
          </div>
          <CharacterCountTextarea
            id="manual-changelog-body"
            value={manualDraft.body}
            maxLength={CHANGELOG_BODY_MAX}
            rows={8}
            onChange={(value) => setManualDraft((prev) => ({ ...prev, body: value }))}
          />
        </div>
      </ResponsiveEditorSheet>

      <Dialog
        open={Boolean(unpublishTarget)}
        onClose={() => setUnpublishTarget(null)}
        title="Avpublisere innlegg?"
        description="Innlegget skjules på den offentlige Appens fremtid-siden, men beholdes som utkast."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setUnpublishTarget(null)}>
              Avbryt
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="min-h-11"
              disabled={pending}
              onClick={() =>
                unpublishTarget &&
                runPublishedAction({ action: 'unpublish', id: unpublishTarget.id }, 'Avpublisert')
              }
            >
              Avpubliser
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Du avpubliserer <strong className="text-foreground">{unpublishTarget?.title ?? 'dette innlegget'}</strong>.
          Oppføringen flyttes til «Upubliserte» som utkast.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Slette innlegg?"
        description="Innlegget fjernes permanent fra endringsloggen."
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" className="min-h-11" onClick={() => setDeleteTarget(null)}>
              Avbryt
            </Button>
            <Button type="button" variant="destructive" size="sm" className="min-h-11" disabled={pending} onClick={remove}>
              Slett
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted-foreground">
          Du sletter <strong className="text-foreground">{deleteTarget?.title ?? 'dette innlegget'}</strong>.
        </p>
      </Dialog>
    </>
  );
}