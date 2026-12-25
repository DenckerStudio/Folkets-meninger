'use client';

import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, Copy, Loader2, Plus, Save } from 'lucide-react';
import { OrdVsHandlingDraftCard } from '@/components/admin/ord-vs-handling/ord-vs-handling-draft-card';
import { RedaksjonspultFaktakvitteringPanel } from '@/components/admin/redaksjonspult-faktakvittering-panel';
import { FilterTokenBar } from '@/components/ui/filter-token-bar';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import {
  emptyOrdVsHandlingForm,
  ORD_VS_HANDLING_SUBJECT_KIND_LABELS,
  ORD_VS_HANDLING_VOTE_LABELS,
} from '@/lib/admin/ord-vs-handling/defaults';
import { parseEditorialFactReceipt } from '@/lib/admin/redaksjonspult/fact-receipt-display';
import {
  ORD_VS_HANDLING_COUNTERPART_MODES,
  ORD_VS_HANDLING_SUBJECT_KINDS,
  ORD_VS_HANDLING_VOTE_POSITIONS,
  type OrdVsHandlingDraftRow,
  type OrdVsHandlingFormPayload,
  type OrdVsHandlingValidationResult,
} from '@/lib/admin/ord-vs-handling/types';
import {
  filterOrdVsHandlingDraftsByStatus,
  ORD_VS_HANDLING_QUEUE_FILTER_OPTIONS,
  sortOrdVsHandlingDraftsForQueue,
  type OrdVsHandlingQueueFilter,
} from '@/lib/admin/ord-vs-handling/workflow-status';
import { VURDER_FOCUS_RING } from '@/lib/admin/vurder-interaction-classes';
import { cn } from '@/lib/utils';

type Props = {
  initialDrafts: OrdVsHandlingDraftRow[];
  tableMissing: boolean;
  cmsConfigured: boolean;
  storageConfigured: boolean;
};

type SaveResponse = {
  draft?: OrdVsHandlingDraftRow;
  validation?: OrdVsHandlingValidationResult;
  factReceiptJson?: string;
  markdown?: string;
  error?: string;
};

async function copyText(value: string): Promise<void> {
  if (!value) return;
  await navigator.clipboard.writeText(value);
}

export function OrdVsHandlingClient({
  initialDrafts,
  tableMissing,
  cmsConfigured,
  storageConfigured,
}: Props) {
  const [drafts, setDrafts] = useState(initialDrafts);
  const [queueFilter, setQueueFilter] = useState<OrdVsHandlingQueueFilter>('til_vurdering');
  const [manualFormOpen, setManualFormOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<OrdVsHandlingFormPayload>(emptyOrdVsHandlingForm);
  const [validation, setValidation] = useState<OrdVsHandlingValidationResult | null>(null);
  const [factReceiptJson, setFactReceiptJson] = useState<string>('');
  const [markdown, setMarkdown] = useState<string>('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cmsLink, setCmsLink] = useState<string | null>(null);

  const queueDrafts = useMemo(() => {
    const filtered = filterOrdVsHandlingDraftsByStatus(drafts, queueFilter);
    return sortOrdVsHandlingDraftsForQueue(filtered);
  }, [drafts, queueFilter]);

  const selectedDraft = useMemo(
    () => drafts.find((d) => d.id === selectedId) ?? null,
    [drafts, selectedId],
  );

  const handleDraftUpdated = useCallback((draft: OrdVsHandlingDraftRow) => {
    setDrafts((prev) => {
      const rest = prev.filter((d) => d.id !== draft.id);
      return [draft, ...rest];
    });
  }, []);

  const openManualEdit = useCallback(
    (draft: OrdVsHandlingDraftRow) => {
      setSelectedId(draft.id);
      setForm(structuredClone(draft.formPayload));
      setValidation(null);
      setFactReceiptJson(JSON.stringify(draft.internalFactReceipt, null, 2));
      setMarkdown('');
      setStatus(null);
      setCmsLink(draft.cmsSlug ? `CMS-utkast: ${draft.cmsSlug}` : null);
      setManualFormOpen(true);
    },
    [],
  );

  const parsedReceipt = useMemo(
    () => parseEditorialFactReceipt(factReceiptJson || null),
    [factReceiptJson],
  );

  const patchForm = useCallback((patch: Partial<OrdVsHandlingFormPayload>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  }, []);

  const runValidate = useCallback(async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch('/api/admin/ord-vs-handling/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form }),
      });
      const data = (await res.json()) as SaveResponse & {
        validation: OrdVsHandlingValidationResult;
        factReceiptJson: string;
        markdown: string;
      };
      setValidation(data.validation);
      setFactReceiptJson(data.factReceiptJson ?? '');
      setMarkdown(data.markdown ?? '');
      setStatus(
        data.validation.ok
          ? 'Validering OK — du kan lagre utkast.'
          : 'Validering fant feil — se listen under.',
      );
    } catch {
      setStatus('Kunne ikke kjøre validering.');
    } finally {
      setBusy(false);
    }
  }, [form]);

  const saveDraft = useCallback(async () => {
    if (!storageConfigured || tableMissing) {
      setStatus('Utkastlagring er ikke tilgjengelig i dette miljøet.');
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const isUpdate = Boolean(selectedId);
      const url = isUpdate
        ? `/api/admin/ord-vs-handling/drafts/${encodeURIComponent(selectedId!)}`
        : '/api/admin/ord-vs-handling/drafts';
      const res = await fetch(url, {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form }),
      });
      const data = (await res.json()) as SaveResponse;
      if (!res.ok) {
        if (data.validation) setValidation(data.validation);
        setStatus(data.error ?? 'Lagring feilet.');
        return;
      }
      if (data.draft) {
        setDrafts((prev) => {
          const rest = prev.filter((d) => d.id !== data.draft!.id);
          return [data.draft!, ...rest];
        });
        setSelectedId(data.draft.id);
        if (data.validation) setValidation(data.validation);
        setFactReceiptJson(data.factReceiptJson ?? '');
        setMarkdown(data.markdown ?? '');
        setStatus('Utkast lagret (kun utkast — ingenting publiseres automatisk).');
      }
    } catch {
      setStatus('Lagring feilet.');
    } finally {
      setBusy(false);
    }
  }, [form, selectedId, storageConfigured, tableMissing]);

  const exportCms = useCallback(async () => {
    if (!selectedId) {
      setStatus('Lagre utkastet først, deretter kan du opprette CMS-utkast.');
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `/api/admin/ord-vs-handling/drafts/${encodeURIComponent(selectedId)}/cms`,
        { method: 'POST' },
      );
      const data = (await res.json()) as SaveResponse & {
        cms?: { adminUrl: string; slug: string };
        factReceiptJson?: string;
        markdown?: string;
      };
      if (!res.ok) {
        if (data.validation) setValidation(data.validation);
        setMarkdown(data.markdown ?? markdown);
        setFactReceiptJson(data.factReceiptJson ?? factReceiptJson);
        setStatus(data.error ?? 'CMS-eksport feilet.');
        return;
      }
      setMarkdown(data.markdown ?? '');
      setFactReceiptJson(data.factReceiptJson ?? '');
      setCmsLink(data.cms?.adminUrl ?? data.cms?.slug ?? null);
      setStatus('CMS-utkast opprettet eller gjenbrukt — fortsatt kun utkast.');
    } catch {
      setStatus('CMS-eksport feilet.');
    } finally {
      setBusy(false);
    }
  }, [selectedId, markdown, factReceiptJson]);

  const errors = validation?.issues.filter((i) => i.severity === 'error') ?? [];
  const warnings = validation?.issues.filter((i) => i.severity === 'warning') ?? [];

  return (
    <div className="min-w-0 space-y-8">
      {tableMissing ? (
        <div
          className="rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground"
          role="status"
        >
          Database-tabellen for utkast er ikke tatt i bruk i miljøet ennå. Du kan fortsatt fylle ut
          skjema manuelt, validere og kopiere Markdown og faktakvittering.
        </div>
      ) : null}

      <section className="min-w-0 space-y-4" aria-labelledby="ovh-queue-heading">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 id="ovh-queue-heading" className="text-lg font-semibold text-foreground">
              Utkastkø
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Innkommende utkast fra n8n og manuelle lagringer — godkjenn sender kun utkast til CMS.
            </p>
          </div>
          <FilterTokenBar
            aria-label="Filtrer utkastkø"
            className="min-w-0 max-w-full"
            tokens={[
              {
                id: 'status',
                label: 'Status',
                value: queueFilter,
                options: ORD_VS_HANDLING_QUEUE_FILTER_OPTIONS.map((opt) => ({
                  value: opt.value,
                  label: opt.label,
                })),
                onChange: (value) => setQueueFilter(value as OrdVsHandlingQueueFilter),
              },
            ]}
          />
        </div>

        {queueDrafts.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Ingen utkast i dette filteret. Nye saker dukker opp her når n8n-workflowen leverer dem.
          </p>
        ) : (
          <ul className="flex min-w-0 flex-col gap-4">
            {queueDrafts.map((draft) => (
              <li key={draft.id} className="min-w-0">
                <OrdVsHandlingDraftCard
                  draft={draft}
                  onDraftUpdated={handleDraftUpdated}
                  onEdit={openManualEdit}
                  disabled={!storageConfigured || tableMissing}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="min-w-0 space-y-3 border-t border-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-foreground">Opprett manuelt</h3>
            <p className="text-sm text-muted-foreground">
              Sekundært skjema — brukes sjeldnere når køen er aktiv.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              if (manualFormOpen) {
                setManualFormOpen(false);
                return;
              }
              setSelectedId(null);
              setForm(emptyOrdVsHandlingForm());
              setValidation(null);
              setFactReceiptJson('');
              setMarkdown('');
              setStatus(null);
              setCmsLink(null);
              setManualFormOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden />
            {manualFormOpen ? 'Skjul skjema' : 'Åpne manuelt skjema'}
          </Button>
        </div>

        {manualFormOpen ? (
          <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="min-w-0 space-y-6">
            <form
          className="space-y-6"
          onSubmit={(event) => {
            event.preventDefault();
            void saveDraft();
          }}
        >
          <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
            <h3 className="text-base font-semibold text-foreground">Grunnlag</h3>
            <div className="space-y-2">
              <label htmlFor="ovh-title" className="text-sm font-medium text-foreground">
                Arbeidstittel
              </label>
              <Input
                id="ovh-title"
                className="min-h-11"
                value={form.workingTitle}
                onChange={(e) => patchForm({ workingTitle: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="ovh-subject-kind" className="text-sm font-medium text-foreground">
                  Parti / politiker / nivå
                </label>
                <select
                  id="ovh-subject-kind"
                  className={cn(
                    'flex min-h-11 w-full rounded-md border border-border bg-card px-3 text-sm',
                    VURDER_FOCUS_RING,
                  )}
                  value={form.subject.kind}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      subject: {
                        ...prev.subject,
                        kind: e.target.value as OrdVsHandlingFormPayload['subject']['kind'],
                      },
                    }))
                  }
                >
                  {ORD_VS_HANDLING_SUBJECT_KINDS.map((kind) => (
                    <option key={kind} value={kind}>
                      {ORD_VS_HANDLING_SUBJECT_KIND_LABELS[kind]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label htmlFor="ovh-actor" className="text-sm font-medium text-foreground">
                  Navn
                </label>
                <Input
                  id="ovh-actor"
                  className="min-h-11"
                  value={form.subject.actorName}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      subject: { ...prev.subject, actorName: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="ovh-party" className="text-sm font-medium text-foreground">
                  Partikode (valgfritt)
                </label>
                <Input
                  id="ovh-party"
                  className="min-h-11"
                  value={form.subject.partyCode ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      subject: { ...prev.subject, partyCode: e.target.value || null },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="ovh-actor-id" className="text-sm font-medium text-foreground">
                  Politiker-ID (valgfritt)
                </label>
                <Input
                  id="ovh-actor-id"
                  className="min-h-11"
                  value={form.subject.actorId ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      subject: { ...prev.subject, actorId: e.target.value || null },
                    }))
                  }
                />
              </div>
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
            <h3 className="text-base font-semibold text-foreground">Uttalelse / løfte</h3>
            <p className="text-sm text-muted-foreground">
              Bruk eksakt dato (ÅÅÅÅ-MM-DD). Ingen «i går», «nylig» eller «forrige uke».
            </p>
            <div className="space-y-2">
              <label htmlFor="ovh-stmt-date" className="text-sm font-medium text-foreground">
                Dato
              </label>
              <Input
                id="ovh-stmt-date"
                className="min-h-11"
                placeholder="2024-06-15"
                value={form.statement.date}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    statement: { ...prev.statement, date: e.target.value },
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-stmt-summary" className="text-sm font-medium text-foreground">
                Sammendrag
              </label>
              <Textarea
                id="ovh-stmt-summary"
                className="min-h-[120px]"
                value={form.statement.summary}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    statement: { ...prev.statement, summary: e.target.value },
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-stmt-url" className="text-sm font-medium text-foreground">
                Primærkilde (URL)
              </label>
              <Input
                id="ovh-stmt-url"
                className="min-h-11"
                type="url"
                value={form.statement.primarySourceUrl}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    statement: { ...prev.statement, primarySourceUrl: e.target.value },
                  }))
                }
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
            <h3 className="text-base font-semibold text-foreground">Votering i Stortinget</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label htmlFor="ovh-issue" className="text-sm font-medium text-foreground">
                  Sak-ID
                </label>
                <Input
                  id="ovh-issue"
                  className="min-h-11"
                  inputMode="numeric"
                  value={form.stortingetVote.issueId}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      stortingetVote: { ...prev.stortingetVote, issueId: e.target.value },
                    }))
                  }
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="ovh-vote-date" className="text-sm font-medium text-foreground">
                  Dato for votering
                </label>
                <Input
                  id="ovh-vote-date"
                  className="min-h-11"
                  placeholder="2025-11-20"
                  value={form.stortingetVote.date}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      stortingetVote: { ...prev.stortingetVote, date: e.target.value },
                    }))
                  }
                />
              </div>
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-position" className="text-sm font-medium text-foreground">
                Stemmegivning
              </label>
              <select
                id="ovh-position"
                className={cn(
                  'flex min-h-11 w-full rounded-md border border-border bg-card px-3 text-sm',
                  VURDER_FOCUS_RING,
                )}
                value={form.stortingetVote.position}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    stortingetVote: {
                      ...prev.stortingetVote,
                      position: e.target.value as OrdVsHandlingFormPayload['stortingetVote']['position'],
                    },
                  }))
                }
              >
                {ORD_VS_HANDLING_VOTE_POSITIONS.map((pos) => (
                  <option key={pos} value={pos}>
                    {ORD_VS_HANDLING_VOTE_LABELS[pos]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-stort-url" className="text-sm font-medium text-foreground">
                Primærkilde (stortinget.no)
              </label>
              <Input
                id="ovh-stort-url"
                className="min-h-11"
                type="url"
                value={form.stortingetVote.primarySourceUrl}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    stortingetVote: { ...prev.stortingetVote, primarySourceUrl: e.target.value },
                  }))
                }
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
            <h3 className="text-base font-semibold text-foreground">Alternativt forslag</h3>
            <p className="text-sm text-muted-foreground">
              Obligatorisk før du beskriver at partiet «stemte mot»: bekreft at du har sjekket om
              eget alternativt forslag ble fremmet i Stortinget.
            </p>
            <div className="flex items-start gap-3">
              <Checkbox
                id="ovh-alt-check"
                checked={form.alternativeProposal.checked}
                onCheckedChange={(checked) =>
                  setForm((prev) => ({
                    ...prev,
                    alternativeProposal: {
                      ...prev.alternativeProposal,
                      checked: checked === true,
                    },
                  }))
                }
              />
              <label htmlFor="ovh-alt-check" className="text-sm font-medium leading-snug text-foreground">
                Jeg har sjekket alternativt forslag i Stortinget
              </label>
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-alt-ref" className="text-sm font-medium text-foreground">
                Referanse / dokumentasjon
              </label>
              <Input
                id="ovh-alt-ref"
                className="min-h-11"
                value={form.alternativeProposal.reference ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    alternativeProposal: {
                      ...prev.alternativeProposal,
                      reference: e.target.value || null,
                    },
                  }))
                }
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="ovh-alt-rationale" className="text-sm font-medium text-foreground">
                Begrunnelse (valgfritt)
              </label>
              <Textarea
                id="ovh-alt-rationale"
                value={form.alternativeProposal.rationale ?? ''}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    alternativeProposal: {
                      ...prev.alternativeProposal,
                      rationale: e.target.value || null,
                    },
                  }))
                }
              />
            </div>
          </SurfaceCard>

          <SurfaceCard className="space-y-4 p-4 sm:p-5" padded={false}>
            <h3 className="text-base font-semibold text-foreground">Motpartens syn</h3>
            <div className="space-y-2">
              <label htmlFor="ovh-counter-mode" className="text-sm font-medium text-foreground">
                Modus
              </label>
              <select
                id="ovh-counter-mode"
                className={cn(
                  'flex min-h-11 w-full rounded-md border border-border bg-card px-3 text-sm',
                  VURDER_FOCUS_RING,
                )}
                value={form.counterpart.mode}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    counterpart: {
                      ...prev.counterpart,
                      mode: e.target.value as (typeof ORD_VS_HANDLING_COUNTERPART_MODES)[number],
                    },
                  }))
                }
              >
                <option value="both_sides">Begge sider dokumentert</option>
                <option value="missing_documents">Motpartens syn foreligger ikke ennå</option>
              </select>
            </div>
            {form.counterpart.mode === 'both_sides' ? (
              <>
                <div className="space-y-2">
                  <label htmlFor="ovh-opp" className="text-sm font-medium text-foreground">
                    Motstand / opposisjon
                  </label>
                  <Textarea
                    id="ovh-opp"
                    value={form.counterpart.oppositionView ?? ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        counterpart: {
                          ...prev.counterpart,
                          oppositionView: e.target.value || null,
                        },
                      }))
                    }
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="ovh-reg" className="text-sm font-medium text-foreground">
                    Regjering / flertall
                  </label>
                  <Textarea
                    id="ovh-reg"
                    value={form.counterpart.governmentView ?? ''}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        counterpart: {
                          ...prev.counterpart,
                          governmentView: e.target.value || null,
                        },
                      }))
                    }
                  />
                </div>
              </>
            ) : (
              <div className="space-y-2">
                <label htmlFor="ovh-missing" className="text-sm font-medium text-foreground">
                  Merknad
                </label>
                <Textarea
                  id="ovh-missing"
                  value={form.counterpart.missingNote ?? ''}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      counterpart: {
                        ...prev.counterpart,
                        missingNote: e.target.value || null,
                      },
                    }))
                  }
                />
              </div>
            )}
          </SurfaceCard>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => void runValidate()}
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Kjør validering
            </Button>
            <Button type="submit" className="min-h-11" disabled={busy}>
              <Save className="mr-2 h-4 w-4" />
              Lagre utkast
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11"
              disabled={busy || !cmsConfigured || !selectedId}
              onClick={() => void exportCms()}
            >
              Lagre som CMS-utkast
            </Button>
          </div>

          {status ? (
            <p className="text-sm text-muted-foreground" role="status">
              {status}
            </p>
          ) : null}
          {cmsLink ? (
            <p className="text-sm text-brand" role="status">
              {cmsLink}
            </p>
          ) : null}
          {!cmsConfigured ? (
            <p className="text-sm text-muted-foreground">
              CMS er ikke konfigurert — bruk kopier-knappene til høyre for Markdown og JSON.
            </p>
          ) : null}
        </form>

        {validation ? (
          <SurfaceCard className="space-y-3 p-4 sm:p-5" padded={false}>
            <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
              {errors.length > 0 ? (
                <AlertTriangle className="h-4 w-4 text-destructive" aria-hidden />
              ) : null}
              Validering
            </h3>
            {errors.map((issue) => (
              <p key={`${issue.field}-${issue.message}`} className="text-sm text-destructive">
                <span className="font-medium">{issue.field}:</span> {issue.message}
              </p>
            ))}
            {warnings.map((issue) => (
              <p key={`${issue.field}-${issue.message}`} className="text-sm text-muted-foreground">
                <span className="font-medium">{issue.field}:</span> {issue.message}
              </p>
            ))}
            {validation.ok && errors.length === 0 ? (
              <p className="text-sm text-foreground">Ingen blokkerende feil.</p>
            ) : null}
          </SurfaceCard>
        ) : null}
            </div>

            <aside className="min-w-0 space-y-4 lg:sticky lg:top-4 lg:self-start">
        <SurfaceCard className="space-y-3 p-4 sm:p-5" padded={false}>
          <h3 className="text-base font-semibold text-foreground">Intern faktakvittering</h3>
          <p className="text-sm text-muted-foreground">
            Genereres ved validering/lagring. Vises aldri på folkets-meninger.no (hindsight-metadata
            for redaksjonen).
          </p>
          <RedaksjonspultFaktakvitteringPanel parsed={parsedReceipt} />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            disabled={!factReceiptJson}
            onClick={() => void copyText(factReceiptJson)}
          >
            <Copy className="mr-2 h-4 w-4" />
            Kopier JSON-faktakvittering
          </Button>
        </SurfaceCard>

        <SurfaceCard className="space-y-3 p-4 sm:p-5" padded={false}>
          <h3 className="text-base font-semibold text-foreground">Markdown-utkast</h3>
          <Textarea
            readOnly
            className="min-h-[200px] font-mono text-xs"
            value={markdown}
            placeholder="Kjør validering eller lagre for å generere Markdown …"
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full"
            disabled={!markdown}
            onClick={() => void copyText(markdown)}
          >
            <Copy className="mr-2 h-4 w-4" />
            Kopier Markdown
          </Button>
        </SurfaceCard>

        {selectedDraft?.cmsSlug ? (
          <p className="text-xs text-muted-foreground">
            Tilknyttet CMS-slug: <span className="font-mono">{selectedDraft.cmsSlug}</span>
          </p>
        ) : null}
            </aside>
          </div>
        ) : null}
      </section>
    </div>
  );
}