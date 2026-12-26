import {
  createAboutSuggestion,
  type AboutSuggestion,
  type AboutWrittenPiece,
} from '@/lib/blog/about-suggestions';
import type { AboutEditorialSignals } from '@/lib/blog/about-suggestions-editorial.types';
import {
  politicianTrafficSectionTitle,
  resolvePoliticianTrafficLabelMode,
} from '@/lib/blog/about-suggestions-traffic.shared';

function formatIsoDateOnly(value: string): string {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return trimmed;
  return new Date(parsed).toISOString().slice(0, 10);
}

export function buildEditorialContextDocument(signals: AboutEditorialSignals): string {
  const lines: string[] = [];
  lines.push('Trafikk (Rybbit, 7 dager):');
  for (const row of signals.topPoliticians7.slice(0, 3)) {
    const name = signals.politicianNames.get(row.id) ?? row.id;
    lines.push(`- Politiker ${name} (id ${row.id}): ${row.pageviews} sidevisninger`);
    const media = signals.crossRef.mediaByPolitician.get(row.id) ?? [];
    for (const item of media) {
      lines.push(
        `  - NRK Debatten ${formatIsoDateOnly(item.airDate)}: «${item.episodeTitle}» — tema: ${item.topic}`,
      );
    }
    const sporsmal = signals.crossRef.sporsmalByPolitician.get(row.id) ?? [];
    for (const item of sporsmal) {
      lines.push(
        `  - Stortinget spørsmål ${item.datertDato ?? 'dato ukjent'}: ${item.title}`,
      );
    }
  }
  for (const row of signals.topSaker7.slice(0, 3)) {
    const title = signals.sakTitles.get(row.id) ?? row.id;
    lines.push(`- Sak «${title}» (id ${row.id}): ${row.pageviews} sidevisninger`);
    const stances = signals.crossRef.stanceTotalsByIssue.get(row.id);
    if (stances && stances.total > 0) {
      lines.push(
        `  - Holdninger registrert: enig ${stances.for}, uenig ${stances.against}, ikke interessert ${stances.abstain}`,
      );
    }
    const pollVotes = signals.crossRef.pollVoteTotalsByIssue.get(row.id);
    if (pollVotes && pollVotes > 0) {
      lines.push(`  - Avstemningsstemmer (aggregert): ${pollVotes}`);
    }
    const opinions = signals.crossRef.opinionCountsByIssue.get(row.id);
    if (opinions && opinions > 0) {
      lines.push(`  - Innspill på sak (7 d): ${opinions}`);
    }
    const hearings = signals.crossRef.hearingsByIssue.get(row.id) ?? [];
    for (const hearing of hearings) {
      lines.push(`  - Høring: ${hearing.title}`);
    }
  }

  if (signals.searchLogDataAvailable && signals.topSearchQueries7.length > 0) {
    lines.push('Anonyme søk (7 dager, Supabase):');
    for (const row of signals.topSearchQueries7.slice(0, 5)) {
      lines.push(`- «${row.query}»: ${row.count} søk`);
    }
  }

  return lines.join('\n');
}

type EditorialAngleKey = 'politicians' | 'top_sak' | 'nrk_stortinget';

function buildDeterministicEditorialSuggestion(
  angle: EditorialAngleKey,
  signals: AboutEditorialSignals,
  written: AboutWrittenPiece[],
): AboutSuggestion | null {
  if (angle === 'politicians') {
    const top = signals.topPoliticians7[0] ?? signals.topPoliticians30[0];
    if (!top) return null;
    const name = signals.politicianNames.get(top.id) ?? top.id;
    const labelMode = resolvePoliticianTrafficLabelMode({
      searchLogDataAvailable: signals.searchLogDataAvailable,
      leadingFromSearchLogs:
        signals.searchLogDataAvailable &&
        signals.topSearchQueries7.length > 0 &&
        signals.topPoliticians7.length === 0,
    });
    const title = politicianTrafficSectionTitle(labelMode);
    const media = signals.crossRef.mediaByPolitician.get(top.id)?.[0];
    const sporsmal = signals.crossRef.sporsmalByPolitician.get(top.id)?.[0];
    const facts: string[] = [
      `${name} hadde ${top.pageviews} sidevisninger på profilen i perioden vi måler.`,
    ];
    if (media) {
      facts.push(
        `NRK Debatten ${formatIsoDateOnly(media.airDate)}: «${media.episodeTitle}» (${media.topic}).`,
      );
    }
    if (sporsmal) {
      facts.push(
        `Stortinget: spørsmål datert ${sporsmal.datertDato ?? 'ukjent dato'} med tittel «${sporsmal.title}».`,
      );
    }
    if (!media && !sporsmal) {
      facts.push('Ingen enkelt årsak er bekreftet i dokumentene vi koblet til profilen.');
    } else if (!media || !sporsmal) {
      facts.push('Andre mulige forklaringer er ikke bekreftet utover det som er listet over.');
    }
    return createAboutSuggestion({
      key: `trafikk:politikere:${top.id}`,
      title,
      angle: `Fokuser på ${name}: ${facts.join(' ')}`,
      reason: `Profilen til ${name} troner i trafikkdata siste dager.`,
      source: 'trafikk',
      written,
      provenance: { interestOnly: false },
    });
  }

  if (angle === 'top_sak') {
    const top = signals.topSaker7[0] ?? signals.topSaker30[0];
    if (!top) return null;
    const sakTitle = signals.sakTitles.get(top.id) ?? top.id;
    const stances = signals.crossRef.stanceTotalsByIssue.get(top.id);
    const parts: string[] = [
      `«${sakTitle}» hadde ${top.pageviews} sidevisninger i målt periode.`,
    ];
    if (stances && stances.total > 0) {
      parts.push(
        `Registrerte holdninger: ${stances.for} enig, ${stances.against} uenig, ${stances.abstain} ikke interessert.`,
      );
    } else {
      parts.push('Få eller ingen holdninger er registrert ennå i databasen.');
    }
    const pollVotes = signals.crossRef.pollVoteTotalsByIssue.get(top.id);
    if (pollVotes && pollVotes > 0) {
      parts.push(`Avstemningsstemmer (aggregert): ${pollVotes}.`);
    }
    return createAboutSuggestion({
      key: `trafikk:sak:${top.id}`,
      title: 'Saken flest leser nå – og hva folk mener',
      angle: parts.join(' '),
      reason: `Saken «${sakTitle}» ligger øverst i besøksstatistikken.`,
      source: 'trafikk',
      written,
    });
  }

  const politicianWithMedia = signals.topPoliticians7.find((row) =>
    (signals.crossRef.mediaByPolitician.get(row.id) ?? []).length > 0,
  );
  if (!politicianWithMedia) return null;
  const name = signals.politicianNames.get(politicianWithMedia.id) ?? politicianWithMedia.id;
  const media = signals.crossRef.mediaByPolitician.get(politicianWithMedia.id)![0]!;
  const relatedIssue = signals.topSaker7[0] ?? signals.topSaker30[0];
  const issueTitle = relatedIssue
    ? signals.sakTitles.get(relatedIssue.id) ?? relatedIssue.id
    : null;
  const hearings =
    relatedIssue ? signals.crossRef.hearingsByIssue.get(relatedIssue.id) ?? [] : [];
  const angleParts = [
    `${name} var i NRK Debatten ${formatIsoDateOnly(media.airDate)} («${media.episodeTitle}», tema: ${media.topic}).`,
  ];
  if (issueTitle) {
    angleParts.push(`Saken «${issueTitle}» ligger høyt i besøksdata i samme periode.`);
  }
  for (const hearing of hearings.slice(0, 1)) {
    angleParts.push(`Relatert høring i data: «${hearing.title}».`);
  }
  angleParts.push(
    'Koble kun det som står i disse postene — ikke anta at debatten alene forklarer sakstrafikken hvis kildene ikke sier det.',
  );
  return createAboutSuggestion({
    key: `trafikk:nrk:${politicianWithMedia.id}`,
    title: 'Fra NRK Debatten til Stortinget',
    angle: angleParts.join(' '),
    reason: `Ny Debatten-oppføring ${formatIsoDateOnly(media.airDate)} for ${name}.`,
    source: 'trafikk',
    written,
  });
}

export function buildDeterministicEditorialAboutSuggestions(
  signals: AboutEditorialSignals,
  written: AboutWrittenPiece[],
): AboutSuggestion[] {
  const angles: EditorialAngleKey[] = ['politicians', 'top_sak', 'nrk_stortinget'];
  const suggestions: AboutSuggestion[] = [];
  for (const angle of angles) {
    const item = buildDeterministicEditorialSuggestion(angle, signals, written);
    if (item) suggestions.push(item);
  }
  return suggestions;
}