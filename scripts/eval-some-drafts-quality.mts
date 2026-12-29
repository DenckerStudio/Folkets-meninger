/**
 * Kjør: npx tsx scripts/eval-some-drafts-quality.mts [drafts.json] [cms-dir]
 * Lokalt CMS-innhold (cms-dir) brukes kun til eval — skal ikke committes.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { buildCaseDedupIndex, resolveCanonicalCaseKey } from '@/lib/admin/publishing-studio/some-motor/canonical-case';
import { composeSomeThreadParts } from '@/lib/admin/publishing-studio/some-motor/compose-thread';
import { verifySomeLinkShowsArticle } from '@/lib/admin/publishing-studio/some-motor/link-verify';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
import type { SomeDraftRow } from '@/lib/admin/publishing-studio/service';

type RawDraft = Record<string, unknown>;

function rowFromRaw(raw: RawDraft, index: number): SomeDraftRow {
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
    threadParts: [],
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

function corpusForDraft(draft: SomeDraftRow, cmsById: Map<string, string>): string {
  const receipt = draft.internalFactReceipt ?? {};
  const cmsId = typeof receipt.cmsId === 'string' ? receipt.cmsId : null;
  if (cmsId && cmsById.has(cmsId)) {
    return cmsById.get(cmsId) ?? draft.bodyText;
  }
  if (draft.relatedKind === 'blog' && draft.relatedId && cmsById.size > 0) {
    for (const text of cmsById.values()) {
      if (text.includes(draft.relatedId)) return text;
    }
  }
  return [draft.relatedTitle, draft.bodyText].filter(Boolean).join('\n\n');
}

async function main(): Promise<void> {
  const draftsPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/drafts_7a74.json';
  const cmsDir = process.argv[3] ?? '/tmp/cms-posts/cms';

  const rawList = JSON.parse(await fs.readFile(draftsPath, 'utf8')) as RawDraft[];
  const rows = rawList.map((r, i) => rowFromRaw(r, i));
  const cmsById = await loadCmsCorpusById(cmsDir);
  const { duplicateCanonicalKeys, duplicateChannelKeys } = buildCaseDedupIndex(rows);

  const results: Array<{
    index: number;
    id: string;
    channel: string;
    title: string | null;
    gateOk: boolean;
    publishReady: boolean;
    gateReasons: string[];
    threadOk: boolean;
    threadFlag: string | null;
    parts: number;
    linkOk: boolean | null;
    duplicateBlocked: boolean;
  }> = [];

  let index = 0;
  for (const draft of rows) {
    index += 1;
    if (!draft.bodyText.trim() && !draft.relatedTitle) {
      results.push({
        index,
        id: draft.id,
        channel: draft.channel,
        title: draft.relatedTitle,
        gateOk: false,
        publishReady: false,
        gateReasons: ['Tomt utkast.'],
        threadOk: false,
        threadFlag: null,
        parts: 0,
        linkOk: null,
        duplicateBlocked: false,
      });
      continue;
    }

    const corpus = corpusForDraft(draft, cmsById);
    const thread = composeSomeThreadParts({
      channel: draft.channel,
      corpus,
      lead: draft.bodyText.trim() || undefined,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
    });

    let linkOk: boolean | null = null;
    if (draft.linkUrl?.trim()) {
      const check = await verifySomeLinkShowsArticle(draft.linkUrl);
      linkOk = check.ok;
      await new Promise((r) => setTimeout(r, 120));
    }

    const canonical = resolveCanonicalCaseKey(draft);
    const channelDup = canonical ? `${canonical}|${draft.channel}` : '';
    const gate = runSomeQualityGates({
      channel: draft.channel,
      bodyText: thread.parts[0]?.bodyText ?? draft.bodyText,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      threadParts: thread.parts,
      generationFingerprint: draft.generationFingerprint,
      caseKey: draft.caseKey,
      canonicalCaseKey: canonical,
      relatedTitle: draft.relatedTitle,
      internalFactReceipt: draft.internalFactReceipt,
      linkReachable: linkOk,
      sourceCorpus: corpus,
    });
    const duplicateBlocked =
      (canonical && duplicateCanonicalKeys.has(canonical)) ||
      (channelDup && duplicateChannelKeys.has(channelDup));

    const reasons = [...gate.reasons];
    if (!thread.ok && thread.flagReason) {
      reasons.push(`Tråd: ${thread.flagReason}`);
    }

    results.push({
      index,
      id: draft.id,
      channel: draft.channel,
      title: draft.relatedTitle,
      gateOk: gate.ok,
      publishReady: gate.ok && thread.ok,
      gateReasons: reasons,
      threadOk: thread.ok,
      threadFlag: thread.flagReason ?? null,
      parts: thread.parts.length,
      linkOk,
      duplicateBlocked,
    });
  }

  const gatesPassed = results.filter((r) => r.gateOk).length;
  const publishReady = results.filter((r) => r.publishReady).length;
  const failed = results.length - gatesPassed;

  const examples = results
    .filter((r) => r.publishReady && r.parts >= 2)
    .slice(0, 3);

  const lines: string[] = [
    `# SoMe-eval: ${results.length} utkast`,
    ``,
    `**Kvalitetssperre bestått (enkeltvis):** ${gatesPassed} · **Publiseringsklar (sperre + tråd):** ${publishReady} · **Avvist:** ${failed}`,
    `**Merk:** ${results.filter((r) => r.duplicateBlocked).length} utkast er også flagget som duplikat blogg/sak på tvers av utkastlisten (sjekkes ved publisering).`,
    ``,
    `| # | Kanal | Tittel | Sperre | Tråd | Lenke |`,
    `|---|-------|--------|--------|------|-------|`,
    ...results.map(
      (r) =>
        `| ${r.index} | ${r.channel} | ${(r.title ?? '—').replace(/\|/g, '/').slice(0, 40)} | ${r.gateOk ? 'ok' : r.gateReasons[0]?.slice(0, 50) ?? 'feil'} | ${r.parts} deler | ${r.linkOk === null ? '—' : r.linkOk ? 'ok' : 'feil'} |`,
    ),
    ``,
    `## Eksempeltråder (komplette)`,
    ``,
  ];

  for (const ex of examples) {
    const draft = rows[ex.index - 1];
    const corpus = corpusForDraft(draft, cmsById);
    const thread = composeSomeThreadParts({
      channel: draft.channel,
      corpus,
      lead: draft.bodyText.trim() || undefined,
      linkUrl: draft.linkUrl,
      hashtags: draft.hashtags,
      generationFingerprint: draft.generationFingerprint,
      internalFactReceipt: draft.internalFactReceipt,
    });
    lines.push(`### Utkast #${ex.index} (${draft.channel}) — ${draft.relatedTitle ?? draft.id}`);
    thread.parts.forEach((p, i) => {
      lines.push(`**Del ${i + 1}:** ${p.bodyText}`);
      lines.push('');
    });
  }

  const outPath = '/opt/cursor/artifacts/some-drafts-quality-eval.md';
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, lines.join('\n'), 'utf8');

  console.log(
    JSON.stringify(
      { total: results.length, gatesPassed, publishReady, failed, outPath },
      null,
      2,
    ),
  );
}

await main();