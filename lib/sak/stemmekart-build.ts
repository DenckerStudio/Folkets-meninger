import type { SakVotering } from '@/lib/alignment/types';
import {
  isInnstillingVoteCase,
  resolveSakProposalAdopted,
  type SakVedtakContext,
} from '@/lib/alignment/sak-vedtak';
import type { SakTreatmentStatus } from '@/lib/sak-status';
import type { VoteringsresultatRow } from '@/lib/sammenlign/votering-results';
import { pickPrimaryVotering } from '@/lib/stortinget-voteringer';
import {
  aggregatePartyStemmekartRows,
  buildStemmekartOptions,
  buildStemmekartTotals,
  stemmekartEmptyMessage,
  type StemmekartBundle,
  type StemmekartOutcomeKind,
  type StemmekartTotals,
  type StemmekartVoteringModel,
  type PartyStemmekartRow,
} from '@/lib/sak/stemmekart';

export function resolveStemmekartOutcome(args: {
  votering: SakVotering | null;
  totals: StemmekartTotals | null;
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}): { kind: StemmekartOutcomeKind; label: string } {
  const { votering, totals, sakVedtak, treatmentStatus } = args;

  if (!votering) {
    if (treatmentStatus === 'pending') {
      return { kind: 'under_behandling', label: 'Under behandling i komité' };
    }
    return { kind: 'ingen_votering', label: 'Ikke votert over ennå' };
  }

  const proposalFromText = resolveSakProposalAdopted(
    sakVedtak.kortvedtak,
    sakVedtak.vedtakstekst,
  );
  const hasElectronic = totals != null && totals.decided > 0;

  if (!hasElectronic) {
    if (votering.vedtatt === true) {
      return { kind: 'vedtatt', label: 'Vedtatt' };
    }
    if (votering.vedtatt === false && treatmentStatus === 'closed') {
      return { kind: 'ikke_vedtatt', label: 'Ikke vedtatt' };
    }
    if (treatmentStatus === 'pending') {
      return { kind: 'under_behandling', label: 'Under behandling i komité' };
    }
    return { kind: 'ingen_votering', label: 'Ikke votert over ennå' };
  }

  const adopted =
    proposalFromText ??
    (votering.vedtatt === true
      ? true
      : votering.vedtatt === false
        ? false
        : totals.for > totals.mot);

  return adopted
    ? { kind: 'vedtatt', label: 'Vedtatt' }
    : { kind: 'ikke_vedtatt', label: 'Ikke vedtatt' };
}

export function buildStemmekartVoteringModel(args: {
  votering: SakVotering;
  partyRows: PartyStemmekartRow[];
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}): StemmekartVoteringModel {
  const { votering, partyRows, sakVedtak, treatmentStatus } = args;
  const totals = buildStemmekartTotals(votering);
  const outcome = resolveStemmekartOutcome({
    votering,
    totals,
    sakVedtak,
    treatmentStatus,
  });

  const vedtakSnippet =
    isInnstillingVoteCase({
      kortvedtak: sakVedtak.kortvedtak,
      vedtakstekst: sakVedtak.vedtakstekst,
      votering,
    }) && sakVedtak.kortvedtak?.trim()
      ? sakVedtak.kortvedtak.trim()
      : null;

  return {
    voteringId: String(votering.votering_id),
    tema: votering.votering_tema?.trim() || 'Votering',
    totals,
    outcome,
    parties: partyRows,
    hasPartyBreakdown: partyRows.length > 0,
    vedtakstekst: vedtakSnippet,
  };
}

export function buildStemmekartBundleFromParts(args: {
  voteringer: SakVotering[];
  rowsByVoteringId: Record<string, VoteringsresultatRow[]>;
  sakVedtak: SakVedtakContext;
  treatmentStatus: SakTreatmentStatus;
}): StemmekartBundle {
  const primary = pickPrimaryVotering(args.voteringer);
  const options = buildStemmekartOptions(args.voteringer, primary);
  const byVoteringId: Record<string, StemmekartVoteringModel> = {};

  for (const option of options) {
    const votering = args.voteringer.find((v) => String(v.votering_id) === option.voteringId);
    if (!votering) continue;
    const rows = args.rowsByVoteringId[option.voteringId] ?? [];
    const partyRows = aggregatePartyStemmekartRows(rows);
    byVoteringId[option.voteringId] = buildStemmekartVoteringModel({
      votering,
      partyRows,
      sakVedtak: args.sakVedtak,
      treatmentStatus: args.treatmentStatus,
    });
  }

  return {
    primaryVoteringId: primary ? String(primary.votering_id) : options[0]?.voteringId ?? null,
    options,
    byVoteringId,
    emptyMessage: stemmekartEmptyMessage(args.voteringer, args.treatmentStatus),
  };
}