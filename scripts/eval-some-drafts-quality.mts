/**
 * Kjør: npx tsx scripts/eval-some-drafts-quality.mts [drafts.json] [cms-dir]
 * Samme pipeline som «Oppdater kvalitetssperrer» / refresh (lenke, dedup per kanal, tråd, sperrer).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import { buildBlogSlugToIssueIdFromCmsDir } from '@/lib/admin/publishing-studio/some-motor/blog-issue-map';
import { buildCaseDedupIndex } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { isSomeQualityGatePassed } from '@/lib/admin/publishing-studio/some-motor/quality-gate-pass';
import {
  rebuildSomeDraftQualityFields,
  resolveSourceCorpusForDraft,
} from '@/lib/admin/publishing-studio/some-motor/some-draft-refresh';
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

async function loadCmsCorpusById(cmsDir: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  let files: string[];
  try {
    files = await fs.readdir(cmsDir);
  } catch {
    return out;
  }
  for (const file of files) {
    if (!file.endsWith('.md')) continue;
    const id = file.replace(/\.md$/, '');
    const text = await fs.readFile(path.join(cmsDir, file), 'utf8');
    out.set(id, text);
  }
  return out;
}

function enrichCorpus(draft: SomeDraftRow, cmsById: Map<string, string>, cmsBySlug: Map<string, string>): string {
  const receipt = draft.internalFactReceipt ?? {};
  const cmsId = typeof receipt.cmsId === 'string' ? receipt.cmsId : null;
  if (cmsId && cmsById.has(cmsId)) {
    return cmsById.get(cmsId) ?? resolveSourceCorpusForDraft(draft, cmsBySlug);
  }
  return resolveSourceCorpusForDraft(draft, cmsBySlug);
}

async function main(): Promise<void> {
  const draftsPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/drafts_7a74.json';
  const cmsDir = process.argv[3] ?? '/tmp/cms-posts/cms';

  const rawList = JSON.parse(await fs.readFile(draftsPath, 'utf8')) as RawDraft[];
  const rows = rawList.map((r, i) => rowFromRaw(r, i));
  const [cmsById, blogSlugToIssueId] = await Promise.all([
    loadCmsCorpusById(cmsDir),
    buildBlogSlugToIssueIdFromCmsDir(cmsDir),
  ]);
  const cmsBySlug = new Map<string, string>();
  for (const [id, text] of cmsById) {
    cmsBySlug.set(id, text);
    const slugMatch = /^slug:\s*['"]?([^'"\n]+)['"]?\s*$/im.exec(text);
    if (slugMatch?.[1]) cmsBySlug.set(slugMatch[1].trim(), text);
  }

  const qualityContext = {
    allDrafts: rows,
    blogSlugToIssueId,
    jobChannelRows: [] as Array<{ caseKey: string; channel: string; status: string }>,
  };
  const { duplicateChannelKeys } = buildCaseDedupIndex(rows, blogSlugToIssueId);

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
  }> = [];

  let index = 0;
  for (const draft of rows) {
    index += 1;
    const corpus = enrichCorpus(draft, cmsById, cmsBySlug);
    const refreshed = await rebuildSomeDraftQualityFields(draft, qualityContext, {
      corpus,
      regenerateThread: true,
    });

    if (!refreshed) {
      results.push({
        index,
        id: draft.id,
        channel: draft.channel,
        title: draft.relatedTitle,
        gateOk: false,
        refreshReady: false,
        gateReasons: ['Ugyldig kanal eller tomt utkast.'],
        parts: 0,
        caseKey: null,
        duplicateChannel: false,
        threadParts: [],
      });
      continue;
    }

    const gate = refreshed.quality_gate as { ok?: boolean; reasons?: string[] };
    const gateOk = isSomeQualityGatePassed(refreshed.quality_gate);
    const duplicateChannel =
      refreshed.case_key != null &&
      duplicateChannelKeys.has(`${refreshed.case_key}|${draft.channel}`);
  const reasons = Array.isArray(gate.reasons) ? [...gate.reasons] : [];
    if (duplicateChannel) {
      reasons.push('Samme sak på samme kanal finnes i flere utkast.');
    }

    results.push({
      index,
      id: draft.id,
      channel: draft.channel,
      title: draft.relatedTitle,
      gateOk: gateOk && !duplicateChannel,
      refreshReady: gateOk && !duplicateChannel && refreshed.thread_parts.length >= 2,
      gateReasons: reasons,
      parts: refreshed.thread_parts.length,
      caseKey: refreshed.case_key,
      duplicateChannel,
      threadParts: refreshed.thread_parts,
    });

    if (draft.linkUrl?.trim()) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  const gatesPassed = results.filter((r) => r.gateOk).length;
  const refreshReady = results.filter((r) => r.refreshReady).length;
  const failed = results.length - gatesPassed;

  const examples = results
    .filter((r) => r.refreshReady)
    .filter((r) => {
      const p2 = r.threadParts[1]?.bodyText ?? '';
      return p2.length > 0 && !/^Representantforslag om/i.test(p2);
    })
    .slice(0, 3);

  const lines: string[] = [
    `# SoMe-eval (refresh-pipeline): ${results.length} utkast`,
    ``,
    `**Kvalitetssperre bestått (inkl. dedup per kanal):** ${gatesPassed} · **Publiseringsklar (sperre + tråd ≥2):** ${refreshReady} · **Avvist:** ${failed}`,
    `**Duplikat samme kanal:** ${results.filter((r) => r.duplicateChannel).length} utkast.`,
    ``,
    `| # | Kanal | Tittel | Sperre | Deler | case_key |`,
    `|---|-------|--------|--------|-------|----------|`,
    ...results.map(
      (r) =>
        `| ${r.index} | ${r.channel} | ${(r.title ?? '—').replace(/\|/g, '/').slice(0, 36)} | ${r.gateOk ? 'ok' : r.gateReasons[0]?.slice(0, 44) ?? 'feil'} | ${r.parts} | ${r.caseKey ?? '—'} |`,
    ),
    ``,
    `## Eksempeltråder (komplette)`,
    ``,
  ];

  for (const ex of examples) {
    lines.push(`### Utkast #${ex.index} (${ex.channel}) — ${ex.title ?? ex.id}`);
    ex.threadParts.forEach((p, i) => {
      lines.push(`**Del ${i + 1}:** ${p.bodyText}`);
      lines.push('');
    });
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