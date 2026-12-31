import { NextResponse } from 'next/server';
import { ensurePoliticalConsent } from '@/lib/consent/require-api';
import { checkRateLimit } from '@/lib/rate-limit';
import { trustedClientIp } from '@/lib/trusted-client-ip';
import { getServerSupabase } from '@/lib/supabase-server';
import { isPublicAvstemningTrack } from '@/lib/polls/public-tracks';
import {
  castPollVote,
  countUserPollVoteReceipts,
  getPublicPollById,
  getPollTotals,
  getPollTotalsByFylke,
  getUserPollVote,
  isPollVotingOpen,
  listOpenPolls,
} from '@/lib/polls/service';
import type { PollChoice } from '@/lib/polls/types';
import {
  preparePollFylkeForViewer,
  redactPollTotalsForViewer,
} from '@/lib/polls/poll-distribution-reveal';

export const dynamic = 'force-dynamic';

function isPollChoice(value: unknown): value is PollChoice {
  return value === 'ja' || value === 'nei' || value === 'blank';
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const pollId = url.searchParams.get('pollId');

  if (!pollId) {
    const polls = await listOpenPolls(40);
    return NextResponse.json({ polls });
  }

  const poll = await getPublicPollById(pollId);
  if (!poll || !isPublicAvstemningTrack(poll.track)) {
    return NextResponse.json({ error: 'Avstemning ikke funnet' }, { status: 404 });
  }

  const supabase = await getServerSupabase();
  const [totals, byFylke] = await Promise.all([
    getPollTotals(pollId, supabase),
    getPollTotalsByFylke(pollId, undefined, supabase),
  ]);

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let hasVoted = false;
  let userVote: PollChoice | null = null;
  if (user) {
    const voteState = await getUserPollVote(user.id, pollId);
    hasVoted = voteState.hasVoted;
    userVote = voteState.vote;
  }

  const votingOpen = isPollVotingOpen(poll);
  const fylkePayload = preparePollFylkeForViewer(byFylke, votingOpen, hasVoted);
  return NextResponse.json({
    poll,
    totals: redactPollTotalsForViewer(totals, votingOpen, hasVoted),
    byFylke: fylkePayload.byFylke,
    fylkeHiddenUntilVote: fylkePayload.hiddenUntilVote,
    hasVoted,
    userVote,
    votingOpen,
  });
}

export async function POST(request: Request) {
  try {
    const supabaseForAuth = await getServerSupabase();
    const {
      data: { user: rateUser },
    } = await supabaseForAuth.auth.getUser();

    const ip = trustedClientIp(request);
    const ipRate = await checkRateLimit(`polls:vote:ip:${ip}`, 10, 60_000);
    if (!ipRate.ok) {
      return NextResponse.json(
        { error: 'For mange forespørsler. Prøv igjen om litt.' },
        {
          status: 429,
          headers: { 'Retry-After': String(ipRate.retryAfterSeconds) },
        },
      );
    }

    if (rateUser) {
      const userRate = await checkRateLimit(`polls:vote:user:${rateUser.id}`, 30, 60_000);
      if (!userRate.ok) {
        return NextResponse.json(
          { error: 'Du stemmer for ofte. Vent litt før du stemmer igjen.' },
          {
            status: 429,
            headers: { 'Retry-After': String(userRate.retryAfterSeconds) },
          },
        );
      }
    }

    const body = await request.json();
    const pollId = typeof body.pollId === 'string' ? body.pollId : null;
    const choice = body.choice;

    if (!pollId || !isPollChoice(choice)) {
      return NextResponse.json({ error: 'Mangler avstemnings-ID eller ugyldig stemme' }, { status: 400 });
    }

    const supabase = await getServerSupabase();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Du må være logget inn for å stemme' }, { status: 401 });
    }

    const consentBlock = await ensurePoliticalConsent(user.id, 'political_storage');
    if (consentBlock) return consentBlock;

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Stemming er ikke konfigurert på serveren' }, { status: 503 });
    }

    const poll = await getPublicPollById(pollId);
    if (!poll || !isPublicAvstemningTrack(poll.track)) {
      return NextResponse.json({ error: 'Avstemning ikke funnet' }, { status: 404 });
    }
    if (!isPollVotingOpen(poll)) {
      return NextResponse.json({ error: 'Stemming er stengt for denne avstemningen' }, { status: 403 });
    }

    const priorVoteCount = await countUserPollVoteReceipts(user.id);
    const totals = await castPollVote({ userId: user.id, pollId, choice });
    return NextResponse.json({
      success: true,
      message: 'Stemme registrert anonymt',
      totals: redactPollTotalsForViewer(totals, isPollVotingOpen(poll), true),
      userVote: choice,
      isFirstVote: priorVoteCount !== null && priorVoteCount === 0,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const combined = message.toLowerCase();
    if (combined.includes('already voted')) {
      return NextResponse.json({ error: 'Du har allerede stemt' }, { status: 409 });
    }
    if (combined.includes('voting closed') || combined.includes('not open')) {
      return NextResponse.json({ error: 'Stemming er stengt for denne avstemningen' }, { status: 403 });
    }
    console.error('Poll vote error:', error);
    return NextResponse.json({ error: 'Kunne ikke registrere stemme' }, { status: 500 });
  }
}
