/**
 * Kjør: npx tsx scripts/replay-llm-thread-gates.mts [raw-llm.json] [drafts.json]
 * Re-kjør kvalitetssperrer på lagrede LLM-tråder (uten ny LLM).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { runSomeQualityGates } from '@/lib/admin/publishing-studio/some-motor/quality-gates';
import {
  buildComposedPublishTexts,
  mirrorBodyTextFromThreadParts,
} from '@/lib/admin/publishing-studio/some-motor/thread-publish-sync';
import type { PublishingSomeChannel } from '@/lib/admin/publishing-studio/channels';
type RawLlmRow = {
  n: number;
  parts: Array<{ partIndex: number; bodyText: string }>;
  ok?: boolean;
  reasons?: string[];
};

type RawDraft = Record<string, unknown>;

async function main(): Promise<void> {
  const rawLlmPath =
    process.argv[2] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/raw-llm_6053.json';
  const draftsPath =
    process.argv[3] ??
    '/home/ubuntu/.cursor/projects/agent-repos-Folkets-meninger/uploads/drafts_7a74.json';

  const llmRows = JSON.parse(await fs.readFile(rawLlmPath, 'utf8')) as RawLlmRow[];
  const draftList = JSON.parse(await fs.readFile(draftsPath, 'utf8')) as RawDraft[];

  const results: Array<{
    index: number;
    channel: string;
    gateOk: boolean;
    oldReasons: string[];
    newReasons: string[];
    publishedTexts: string[];
  }> = [];

  let passed = 0;
  for (const row of llmRows) {
    const draftRaw = draftList[row.n - 1];
    if (!draftRaw) continue;
    const channel = String(draftRaw.channel ?? 'x') as PublishingSomeChannel;
    const linkUrl = typeof draftRaw.link_url === 'string' ? draftRaw.link_url : null;
    const hashtags = Array.isArray(draftRaw.hashtags) ? draftRaw.hashtags.map(String) : [];
    const relatedTitle =
      typeof draftRaw.related_title === 'string' ? draftRaw.related_title : null;
    const generationFingerprint =
      typeof draftRaw.generation_fingerprint === 'string'
        ? draftRaw.generation_fingerprint
        : null;

    const threadParts = row.parts.map((p, i) => ({
      partIndex: typeof p.partIndex === 'number' ? p.partIndex : i,
      bodyText: p.bodyText,
    }));
    const bodyText = mirrorBodyTextFromThreadParts(threadParts);

    const gate = runSomeQualityGates({
      channel,
      bodyText,
      linkUrl,
      hashtags,
      threadParts,
      generationFingerprint,
      relatedTitle,
      linkReachable: true,
      skipSubstanceCheck: false,
    });

    if (gate.ok) passed += 1;

    const publishedTexts =
      threadParts.length >= 2
        ? buildComposedPublishTexts({
            channel,
            threadParts,
            bodyText,
            linkUrl,
            hashtags,
          })
        : [];

    results.push({
      index: row.n,
      channel,
      gateOk: gate.ok,
      oldReasons: row.reasons ?? [],
      newReasons: gate.reasons,
      publishedTexts,
    });
  }

  const lines = [
    `# LLM-tråd replay: ${passed}/${results.length} består nye sperrer`,
    '',
    `| # | Kanal | Ny sperre | Før (eval) | Nå |
|----|-------|-----------|------------|-----|`,
    ...results.map((r) => {
      const now = r.gateOk ? 'ok' : r.newReasons[0]?.slice(0, 50) ?? 'feil';
      const before = r.oldReasons[0]?.slice(0, 40) ?? '—';
      return `| ${r.index} | ${r.channel} | ${r.gateOk ? 'ok' : 'feil'} | ${before.replace(/\|/g, '/')} | ${now.replace(/\|/g, '/')} |`;
    }),
    '',
    '## Detaljerte nye sperregrunner (avvist)',
  ];

  for (const r of results.filter((x) => !x.gateOk)) {
    lines.push(`### #${r.index} (${r.channel})`);
    for (const reason of r.newReasons) lines.push(`- ${reason}`);
    lines.push('');
  }

  lines.push('## Publiserbar tekst (bestått)');
  for (const r of results.filter((x) => x.gateOk)) {
    lines.push(`### #${r.index} (${r.channel})`);
    r.publishedTexts.forEach((t, i) => lines.push(`${i + 1}. ${t}`));
    lines.push('');
  }

  const outPath = '/opt/cursor/artifacts/llm-thread-gate-replay.md';
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, lines.join('\n'), 'utf8');

  console.log(JSON.stringify({ total: results.length, passed, outPath }, null, 2));
}

await main();