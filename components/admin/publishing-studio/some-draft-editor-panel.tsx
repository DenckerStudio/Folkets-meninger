'use client';

import {
  useId,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { ChevronDown, Loader2, MoreHorizontal, XCircle } from 'lucide-react';
import Link from 'next/link';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { SomeChannelPreviewCard } from '@/components/admin/publishing-studio/some-channel-preview';
import { ShortLinkCopyButton } from '@/components/admin/publishing-studio/short-link-copy-button';
import { StudioActionStatus } from '@/components/admin/publishing-studio/studio-action-status';
import { WorkflowStatusBadge } from '@/components/admin/publishing-studio/workflow-status-badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SomeChannelIcon } from '@/components/admin/publishing-studio/some-channel-icon';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  SOME_CHANNEL_LABELS,
  type PublishingSomeChannel,
} from '@/lib/admin/publishing-studio/channels';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import {
  fullTextOfSomeDraft,
  someDraftDisplayStatus,
  someDraftInboxStatusLabel,
} from '@/lib/admin/publishing-studio/some-drafts-inbox';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';
import { publiseringsstudioApprovalHref } from '@/lib/admin/publishing-studio/navigation';
import type { ParsedEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import { cn } from '@/lib/utils';

export type SomeDraftFormState = {
  channel: PublishingSomeChannel;
  bodyText: string;
  threadParts: Array<{ partIndex: number; bodyText: string }>;
  linkUrl: string;
  hashtagsText: string;
  scheduledAtLocal: string;
  relatedTitle: string;
  relatedKind: SomeDraftRow['relatedKind'];
  relatedId: string;
};

type Props = {
  selectedSome: SomeDraftRow;
  caseChannelDrafts?: SomeDraftRow[];
  onSelectCaseChannelDraft?: (draft: SomeDraftRow) => void;
  someForm: SomeDraftFormState;
  setSomeForm: Dispatch<SetStateAction<SomeDraftFormState>>;
  someChannelOptions: PublishingSomeChannel[];
  composedSome: string;
  lengthInfo: { status: 'ok' | 'warn' | 'over'; length: number; limit: number };
  linkCheck: { ok: boolean; message: string };
  hashtagCheck: { ok: boolean; message: string };
  selectedSomeFactReceipt: ParsedEditorialFactReceipt;
  busy: boolean;
  someTableMissing: boolean;
  someExternallyApproved: boolean;
  capabilities: PublishingStudioCapabilities;
  somePostsTodayOslo: number;
  postizCalendarConfigured: boolean;
  message: string | null;
  messageTone: 'success' | 'error' | 'info';
  collapsibleExtras?: boolean;
  compactActions?: boolean;
  onSave: () => void;
  onSubmitForApproval: () => void;
  onSaveAndSubmit?: () => void;
  onPublishCase?: () => void;
  onSendToPostiz: () => void;
  onReject: () => void;
  /** Raised z-index when the editor sits inside the mobile bottom sheet. */
  dropdownInSheet?: boolean;
};

function CollapsibleBlock({
  title,
  defaultOpen = false,
  children,
  testId,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
  testId?: string;
}) {
  return (
    <details
      className="rounded-lg border border-border bg-muted/20"
      data-testid={testId}
      open={defaultOpen}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </summary>
      <div className="border-t border-border px-3 pb-3 pt-2">{children}</div>
    </details>
  );
}

function EditorActionButtons({
  compactActions,
  busy,
  someTableMissing,
  selectedSome,
  someExternallyApproved,
  capabilities,
  dropdownInSheet,
  onSave,
  onSubmitForApproval,
  onSaveAndSubmit,
  onPublishCase,
  onSendToPostiz,
  onReject,
}: Pick<
  Props,
  | 'compactActions'
  | 'busy'
  | 'someTableMissing'
  | 'selectedSome'
  | 'someExternallyApproved'
  | 'capabilities'
  | 'dropdownInSheet'
  | 'onSave'
  | 'onSubmitForApproval'
  | 'onSaveAndSubmit'
  | 'onPublishCase'
  | 'onSendToPostiz'
  | 'onReject'
>) {
  const primaryIsApproval =
    selectedSome.workflowStatus !== 'til_godkjenning' &&
    selectedSome.workflowStatus !== 'godkjent';

  const primaryAction = primaryIsApproval ? (onSaveAndSubmit ?? onSubmitForApproval) : onSave;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        className={cn('min-h-11', compactActions ? 'flex-1 sm:flex-none' : '')}
        disabled={busy || someTableMissing}
        onClick={primaryAction}
        data-testid="some-draft-editor-primary"
      >
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
        {primaryIsApproval ? 'Send til utkastkø' : 'Lagre utkast'}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-border bg-card px-2 text-foreground hover:bg-muted"
          aria-label="Flere handlinger"
          data-testid="some-draft-editor-overflow"
        >
          <MoreHorizontal className="size-5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="min-w-[14rem]"
          positionerClassName={dropdownInSheet ? 'z-[70]' : undefined}
        >
          <DropdownMenuItem
            disabled={busy || someTableMissing}
            onClick={() => (primaryIsApproval ? onSave() : onSubmitForApproval())}
          >
            {primaryIsApproval ? 'Lagre utkast' : 'Send til utkastkø'}
          </DropdownMenuItem>
          {selectedSome.workflowStatus === 'til_godkjenning' ? (
            <DropdownMenuItem
              onClick={() => {
                window.location.href = publiseringsstudioApprovalHref({ type: 'publisering', item: `some-utkast:${selectedSome.id}` });
              }}
            >
              Åpne i utkastkøen
            </DropdownMenuItem>
          ) : null}
          {capabilities.some.postizSyncAvailable ? (
            <DropdownMenuItem
              disabled={busy || someTableMissing || !someExternallyApproved}
              onClick={onSendToPostiz}
            >
              Send som utkast til Postiz
            </DropdownMenuItem>
          ) : null}
          {capabilities.some.postizAdminUrl ? (
            <DropdownMenuItem
              onClick={() => window.open(capabilities.some.postizAdminUrl!, '_blank', 'noopener,noreferrer')}
            >
              Åpne Postiz
            </DropdownMenuItem>
          ) : null}
          {onPublishCase ? (
            <DropdownMenuItem disabled={busy || someTableMissing} onClick={onPublishCase}>
              Publiser sak (X + Bluesky)…
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            variant="destructive"
            disabled={busy || someTableMissing}
            onClick={onReject}
          >
            Avvis utkast
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function SomeDraftEditorPanel({
  selectedSome,
  caseChannelDrafts = [],
  onSelectCaseChannelDraft,
  someForm,
  setSomeForm,
  someChannelOptions,
  composedSome,
  lengthInfo,
  linkCheck,
  hashtagCheck,
  selectedSomeFactReceipt,
  busy,
  someTableMissing,
  someExternallyApproved,
  capabilities,
  somePostsTodayOslo,
  postizCalendarConfigured,
  message,
  messageTone,
  collapsibleExtras = true,
  compactActions = true,
  onSave,
  onSubmitForApproval,
  onSaveAndSubmit,
  onPublishCase,
  onSendToPostiz,
  onReject,
  dropdownInSheet = false,
}: Props) {
  // Desktop and mobile editors can be mounted simultaneously; never share label IDs.
  const fieldId = useId();
  const displayStatus = someDraftDisplayStatus(selectedSome);
  const statusLabel = someDraftInboxStatusLabel(displayStatus);
  const fullText = fullTextOfSomeDraft(selectedSome);

  const fields = (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={`${fieldId}-some-channel`} className="text-sm font-medium text-foreground">
              Kanal
            </label>
            <select
              id={`${fieldId}-some-channel`}
              className="flex min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm"
              value={someForm.channel}
              onChange={(event) =>
                setSomeForm((prev) => ({
                  ...prev,
                  channel: event.target.value as PublishingSomeChannel,
                }))
              }
            >
              {someChannelOptions.map((channel) => (
                <option key={channel} value={channel}>
                  {SOME_CHANNEL_LABELS[channel]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-3">
            <p className="text-sm font-medium text-foreground">Tråd (publiseres som skrevet)</p>
            {someForm.threadParts.map((part, index) => (
              <div key={part.partIndex} className="space-y-2">
                <label
                  htmlFor={index === 0 ? `${fieldId}-some-body` : `${fieldId}-some-thread-${part.partIndex}`}
                  className="text-xs font-medium text-muted-foreground"
                >
                  Del {index + 1}
                </label>
                <Textarea
                  id={index === 0 ? `${fieldId}-some-body` : `${fieldId}-some-thread-${part.partIndex}`}
                  rows={index === 0 ? 6 : 5}
                  value={part.bodyText}
                  onChange={(event) =>
                    setSomeForm((prev) => {
                      const threadParts = prev.threadParts.map((p, i) =>
                        i === index ? { ...p, bodyText: event.target.value } : p,
                      );
                      const bodyText =
                        index === 0
                          ? event.target.value
                          : (threadParts[0]?.bodyText ?? prev.bodyText);
                      return { ...prev, threadParts, bodyText };
                    })
                  }
                />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <label htmlFor={`${fieldId}-some-link`} className="text-sm font-medium text-foreground">
              Lenke til sak eller artikkel
            </label>
            <Input
              id={`${fieldId}-some-link`}
              value={someForm.linkUrl}
              onChange={(event) =>
                setSomeForm((prev) => ({ ...prev, linkUrl: event.target.value }))
              }
            />
            <p className={cn('text-xs', linkCheck.ok ? 'text-muted-foreground' : 'text-destructive')}>
              {linkCheck.message}
            </p>
            <ShortLinkCopyButton
              longUrl={someForm.linkUrl}
              tags={['some', 'publiseringsstudio']}
              disabled={busy || !linkCheck.ok}
              onShortUrl={(shortUrl) => setSomeForm((prev) => ({ ...prev, linkUrl: shortUrl }))}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor={`${fieldId}-some-tags`} className="text-sm font-medium text-foreground">
              Emneknagger
            </label>
            <Input
              id={`${fieldId}-some-tags`}
              value={someForm.hashtagsText}
              onChange={(event) =>
                setSomeForm((prev) => ({ ...prev, hashtagsText: event.target.value }))
              }
              placeholder="#folketsmeninger #stortinget"
            />
            <p
              className={cn('text-xs', hashtagCheck.ok ? 'text-muted-foreground' : 'text-destructive')}
            >
              {hashtagCheck.message}
            </p>
          </div>
          {postizCalendarConfigured && somePostsTodayOslo >= 1 ? (
            <p className="text-sm text-muted-foreground">
              {somePostsTodayOslo === 1
                ? 'Det finnes allerede 1 SoMe-innlegg publisert eller planlagt i dag (Europe/Oslo).'
                : `Det finnes allerede ${somePostsTodayOslo} SoMe-innlegg i dag (Europe/Oslo).`}
            </p>
          ) : null}
          <div className="space-y-2">
            <label htmlFor={`${fieldId}-some-schedule`} className="text-sm font-medium text-foreground">
              Planlagt tid (Europe/Oslo)
            </label>
            <Input
              id={`${fieldId}-some-schedule`}
              type="datetime-local"
              value={someForm.scheduledAtLocal}
              onChange={(event) =>
                setSomeForm((prev) => ({
                  ...prev,
                  scheduledAtLocal: event.target.value,
                }))
              }
            />
          </div>
          <h4 className="text-sm font-medium text-foreground">Kobling til innhold</h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              aria-label="Koblingstype"
              value={someForm.relatedKind ?? ''}
              placeholder="blog eller sak"
              onChange={(event) => {
                const value = event.target.value.trim();
                setSomeForm((prev) => ({
                  ...prev,
                  relatedKind: value === 'blog' || value === 'sak' ? value : null,
                }));
              }}
            />
            <Input
              aria-label="Koblings-id"
              value={someForm.relatedId}
              onChange={(event) =>
                setSomeForm((prev) => ({ ...prev, relatedId: event.target.value }))
              }
            />
          </div>
          <Input
            aria-label="Tittel på koblet innhold"
            value={someForm.relatedTitle}
            onChange={(event) =>
              setSomeForm((prev) => ({ ...prev, relatedTitle: event.target.value }))
            }
          />
          <EditorActionButtons
            compactActions={compactActions}
            busy={busy}
            someTableMissing={someTableMissing}
            selectedSome={selectedSome}
            someExternallyApproved={someExternallyApproved}
            capabilities={capabilities}
            dropdownInSheet={dropdownInSheet}
            onSave={onSave}
            onSubmitForApproval={onSubmitForApproval}
            onSaveAndSubmit={onSaveAndSubmit}
            onPublishCase={onPublishCase}
            onSendToPostiz={onSendToPostiz}
            onReject={onReject}
          />
          {!capabilities.some.postizSyncAvailable ? (
            <p className="text-xs text-destructive">Postiz-synk mangler i miljøet.</p>
          ) : null}
          {message ? (
            <StudioActionStatus message={message} tone={messageTone} className="md:hidden" />
          ) : null}
          {!someExternallyApproved ? (
            <p className="text-xs text-muted-foreground">
              Postiz-knapper aktiveres etter godkjenning i{' '}
              <Link href={publiseringsstudioApprovalHref()} className="text-brand underline">
                utkastkøen
              </Link>
              .
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Ingenting sendes til Postiz uten at du trykker en av Postiz-knappene over.
            </p>
          )}
        </div>
        {collapsibleExtras ? (
          <CollapsibleBlock title="Forhåndsvisning kanal" testId="some-draft-preview-collapsible">
            <SomeChannelPreviewCard
              channel={someForm.channel}
              composedText={composedSome}
              lengthStatus={lengthInfo.status}
              length={lengthInfo.length}
              limit={lengthInfo.limit}
            />
          </CollapsibleBlock>
        ) : (
          <CollapsibleBlock title="Forhåndsvisning kanal" testId="some-draft-preview-collapsible">
            <SomeChannelPreviewCard
              channel={someForm.channel}
              composedText={composedSome}
              lengthStatus={lengthInfo.status}
              length={lengthInfo.length}
              limit={lengthInfo.limit}
            />
          </CollapsibleBlock>
        )}
      </div>
      {collapsibleExtras ? (
        <CollapsibleBlock title="Intern faktakvittering" testId="some-draft-fact-receipt-collapsible">
          <RedaksjonspultFaktakvitteringPanel parsed={selectedSomeFactReceipt} className="mt-1" />
        </CollapsibleBlock>
      ) : (
        <CollapsibleBlock title="Intern faktakvittering" testId="some-draft-fact-receipt-collapsible">
          <RedaksjonspultFaktakvitteringPanel parsed={selectedSomeFactReceipt} className="mt-1" />
        </CollapsibleBlock>
      )}
    </>
  );

  const channelSwitcher =
    caseChannelDrafts.length > 1 && onSelectCaseChannelDraft ? (
      <div
        className="flex flex-wrap gap-1.5"
        role="toolbar"
        aria-label="Kanalvarianter for saken"
        data-testid="some-draft-case-channel-switcher"
      >
        {caseChannelDrafts.map((draft) => {
          const active = draft.id === selectedSome.id;
          return (
            <button
              key={draft.id}
              type="button"
              className={cn(
                'inline-flex min-h-9 items-center gap-1 rounded-full border px-2.5 text-xs font-medium',
                active
                  ? 'border-brand bg-brand/10 text-brand'
                  : 'border-border bg-card text-muted-foreground',
              )}
              aria-pressed={active}
              onClick={() => onSelectCaseChannelDraft(draft)}
            >
              <SomeChannelIcon channel={draft.channel} size="sm" />
              {SOME_CHANNEL_LABELS[draft.channel]}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <div className="space-y-4" data-testid="some-draft-editor-panel">
      <header className="space-y-2 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <WorkflowStatusBadge status={selectedSome.workflowStatus} scheduledAt={selectedSome.scheduledAt} />
          <span className="text-muted-foreground">{statusLabel}</span>
        </div>
        {channelSwitcher}
        {collapsibleExtras ? (
          <p className="line-clamp-4 whitespace-pre-wrap text-sm text-foreground">{fullText}</p>
        ) : null}
      </header>
      {fields}
    </div>
  );
}