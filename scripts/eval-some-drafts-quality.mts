/**
 * Kjør: npx tsx scripts/eval-some-drafts-quality.mts [drafts.json] [cms-dir]
 * Samme pipeline som admin «Oppdater kvalitetssperrer» (prepareAdminSomeQualityRefresh).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  buildSomeDraftQualityContext,
  prepareAdminSomeQualityRefresh,
  refreshSomeDraftQualityFields,
} from '@/lib/admin/publishing-studio/some-motor/admin-some-quality-refresh';
import { buildCaseDedupIndex, resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { isSomeQualityGatePassed } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import { threadPartSubstantiallyRepeatsEarlier } from '@/lib/admin/publishing-studio/some-motor/thread-part-guard';
import { buildComposedPublishTexts } from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

type RawDraft = Record<string, unknown>;

function rowFromRaw(raw: RawDraft, index: number): SomeDraftRow {
  const threadRaw = raw.thread_parts;
  const threadParts = Array.isArray(threadRaw)
    ? threadRaw
        .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p, partIndex) => ({
          partIndex: typeof p.partIndex === 'number' ? p.partIndex : partIndex,
          bodyText: String(p.bodyText ?? p.body_text ?? ''),
        }))
    : [];

  return {
    id: String(raw.id ?? `row-${index}`),
    channel: String(raw.channel ?? 'x') as PublishingSomeChannel,
    workflowStatus: String(raw.workflow_status ?? 'draft') as SomeDraftRow['workflowStatus'],
    bodyText: String(raw.body_text ?? ''),
    linkUrl: typeof raw.link_url === 'string' ? raw.link_url : null,
    hashtags: Array.isArray(raw.hashtags) ? raw.hashtags.map(String) : [],
    relatedKind: (raw.related_kind as SomeDraftRow['relatedKind']) ?? null,
    relatedId: typeof raw.related_id === 'string' ? raw.related_id : null,
    relatedTitle: typeof raw.related_title === 'string' ? raw.related_title : null,
    scheduledAt: typeof raw.scheduled_at === 'string' ? raw.scheduled_at : null,
    postizDraftRef: typeof raw.postiz_draft_ref === 'string' ? raw.postiz_draft_ref : null,
    generationFingerprint:
      typeof raw.generation_fingerprint === 'string' ? raw.generation_fingerprint : null,
    autoSourceKind: (raw.auto_source_kind as SomeDraftRow['autoSourceKind']) ?? null,
    internalFactReceipt:
      raw.internal_fact_receipt && typeof raw.internal_fact_receipt === 'object'
        ? (raw.internal_fact_receipt as Record<string, unknown>)
        : {},
    caseKey: typeof raw.case_key === 'string' ? raw.case_key : null,
    threadParts,
    qualityGate: {},
    createdAt: String(raw.created_at ?? ''),
    updatedAt: String(raw.updated_at ?? ''),
  };
}

async function main(): Promise<void> {
  const draftsPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/drafts_7a74.json';
  const cmsDir = process.argv[3] ?? '/tmp/cms-posts/cms';

  const rawList = JSON.parse(await fs.readFile(draftsPath, 'utf8')) as RawDraft[];
  const rows = rawList.map((r, i) => rowFromRaw(r, i));

  const { environment } = await prepareAdminSomeQualityRefresh({ cmsDir });
  const qualityContext = buildSomeDraftQualityContext(rows, environment);
  const { duplicateChannelKeys } = buildCaseDedupIndex(rows, environment.blogSlugToIssueId);

  const results: Array<{
    index: number;
    id: string;
    channel: string;
    title: string | null;
    gateOk: boolean;
    refreshReady: boolean;
    gateReasons: string[];
    parts: number;
    caseKey: string | null;
    duplicateChannel: boolean;
    threadParts: Array<{ partIndex: number; bodyText: string }>;
    publishedTexts: string[];
  }> = [];

  let index = 0;
  for (const draft of rows) {
    index += 1;
    const refreshed = await refreshSomeDraftQualityFields(draft, qualityContext, environment);

    if (!refreshed) {
      results.push({
        index,
        id: draft.id,
        channel: draft.channel,
        title: draft.relatedTitle,
        gateOk: false,
        refreshReady: false,
        gateReasons: ['Ugyldig kanal.'],
        parts: 0,
        caseKey: null,
        duplicateChannel: false,
        threadParts: [],
        publishedTexts: [],
      });
      continue;
    }

    const canonical = resolveCanonicalCaseKey(draft, environment.blogSlugToIssueId) ?? refreshed.case_key;
    const duplicateChannel =
      canonical != null && duplicateChannelKeys.has(`${canonical}|${draft.channel}`);
    const gateOkBase = isSomeQualityGatePassed(refreshed.quality_gate);
    const gateOk = gateOkBase && !duplicateChannel;
    const reasons = Array.isArray((refreshed.quality_gate as { reasons?: string[] }).reasons)
      ? [...((refreshed.quality_gate as { reasons: string[] }).reasons ?? [])]
      : [];
    if (duplicateChannel) {
      reasons.push('Det finnes mer enn ett utkast for samme sak på samme kanal.');
    }

    const publishedTexts =
      refreshed.thread_parts.length >= 2
        ? buildComposedPublishTexts({
            channel: draft.channel,
            threadParts: refreshed.thread_parts,
            bodyText: refreshed.body_text,
            linkUrl: draft.linkUrl,
            hashtags: draft.hashtags,
          })
        : [];

    results.push({
      index,
      id: draft.id,
      channel: draft.channel,
      title: draft.relatedTitle,
      gateOk,
      refreshReady: gateOk && refreshed.thread_parts.length >= 2,
      gateReasons: reasons,
      parts: refreshed.thread_parts.length,
      caseKey: refreshed.case_key,
      duplicateChannel,
      threadParts: refreshed.thread_parts,
      publishedTexts,
    });

    if (draft.linkUrl?.trim()) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  const gatesPassed = results.filter((r) => r.gateOk).length;
  const refreshReady = results.filter((r) => r.refreshReady).length;
  const failed = results.length - gatesPassed;

  const examples = results.filter((r) => {
    if (!r.refreshReady || r.threadParts.length < 2) return false;
    const texts = r.threadParts.map((p) => p.bodyText);
    for (let i = 1; i < texts.length; i += 1) {
      if (threadPartSubstantiallyRepeatsEarlier(texts[i] ?? '', texts.slice(0, i), r.title)) {
        return false;
      }
    }
    return true;
  }).slice(0, 3);

  const lines: string[] = [
    `# SoMe-eval (admin refresh-pipeline): ${results.length} utkast`,
    ``,
    `**Kvalitetssperre bestått:** ${gatesPassed} · **Publiseringsklar (sperre + tråd ≥2):** ${refreshReady} · **Avvist:** ${failed}`,
    `**Duplikat samme kanal:** ${results.filter((r) => r.duplicateChannel).length}`,
    ``,
    `| # | Kanal | Tittel | Sperre | Deler | Første sperregrunn |`,
    `|---|-------|--------|--------|-------|-------------------|`,
    ...results.map(
      (r) =>
        `| ${r.index} | ${r.channel} | ${(r.title ?? '—').replace(/\|/g, '/').slice(0, 32)} | ${r.gateOk ? 'ok' : 'feil'} | ${r.parts} | ${(r.gateOk ? '—' : r.gateReasons.join(' · ')).replace(/\|/g, '/').slice(0, 80)} |`,
    ),
    ``,
    `## Sperregrunner (alle avviste, verbatim)`,
    ``,
    ...results
      .filter((r) => !r.gateOk)
      .flatMap((r) => [
        `### Utkast #${r.index} (${r.channel})`,
        ...r.gateReasons.map((reason) => `- ${reason}`),
        '',
      ]),
    `## Eksempeltråder (komplette, verbatim fra eval)`,
    ``,
  ];

  for (const ex of examples) {
    lines.push(`### Utkast #${ex.index} (${ex.channel}) — ${ex.title ?? ex.id}`);
    ex.publishedTexts.forEach((text, i) => {
      lines.push(`**Publisert del ${i + 1}:** ${text}`);
      lines.push('');
    });
  }

  lines.push(`## Publiserbar tekst (alle som består sperre)`);
  lines.push(``);
  for (const row of results.filter((r) => r.gateOk && r.publishedTexts.length >= 2)) {
    lines.push(`### Utkast #${row.index} (${row.channel})`);
    row.publishedTexts.forEach((text, i) => {
      lines.push(`${i + 1}. ${text}`);
    });
    lines.push('');
  }

  const outPath = '/opt/cursor/artifacts/some-drafts-quality-eval.md';
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, lines.join('\n'), 'utf8');

  console.log(
    JSON.stringify(
      { total: results.length, gatesPassed, refreshReady, failed, outPath },
      null,
      2,
    ),
  );
}

await main();