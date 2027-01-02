import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { presentPollJourneyBackground, pollJourneyLinks, readPublishedPollClaim } from './poll-journey';

const overview = 'Sakens omfang: Dette er et syntetisk eksempel med et forslag. (Kilde: Fiktiv kilde, avsnitt 1).';
const pro = 'Argument for – Forslag: Dette er et argument for dette forslaget. (Kilde: Fiktiv kilde, avsnitt 2).';
const con = 'Argument mot – Medieomtale: Dette er et argument mot dette forslaget. (Kilde: Fiktiv kilde, avsnitt 3).';
const full = [overview,pro,con].join('\n\n');
test('split explicit complete published labels without removing status or citations',()=>{
  assert.deepEqual(presentPollJourneyBackground(full),{
    overview:[overview], forArguments:[pro.slice('Argument for – '.length)],
    againstArguments:[con.slice('Argument mot – '.length)],hasArguments:true,
  });
  assert.deepEqual(readPublishedPollClaim(con.slice('Argument mot – '.length)), {status:'Medieomtale',statement:'Dette er et argument mot dette forslaget.',attribution:'Fiktiv kilde, avsnitt 3'});
  for(const value of ['For: A; Mot: B', [overview,pro].join('\n\n'), [overview,pro,con,'Unlabeled statement'].join('\n\n'), [overview,pro,con.replace('(Kilde: Fiktiv kilde, avsnitt 3).','')].join('\n\n'), [pro,con].join('\n\n')]){
    assert.deepEqual(presentPollJourneyBackground(value),{overview:[value],forArguments:[],againstArguments:[],hasArguments:false});
  }
  assert.deepEqual(presentPollJourneyBackground(full,true),{overview:[full],forArguments:[],againstArguments:[],hasArguments:false});
  assert.deepEqual(presentPollJourneyBackground('  '),{overview:[],forArguments:[],againstArguments:[],hasArguments:false});
});
test('only available sections get one direct navigation link',()=>{
  assert.deepEqual(pollJourneyLinks({hasBackground:true,hasArguments:true,hasKnowledge:false,votingOpen:true}).map(x=>x.label),['Oversikt','Argumenter','Stem']);
  assert.deepEqual(pollJourneyLinks({hasBackground:true,hasArguments:false,hasKnowledge:false,votingOpen:false}).map(x=>x.label),['Oversikt','Resultat']);
  assert.deepEqual(pollJourneyLinks({hasBackground:false,hasArguments:false,hasKnowledge:false,votingOpen:true}).map(x=>x.label),['Stem']);
});
test('real public route keeps actual ballot, redaction and retired/historical behavior; no prototype gate',()=>{
  const page=readFileSync('app/dashboard/avstemninger/[id]/page.tsx','utf8');
  assert.match(page,/getPublicPollById/);
  assert.match(page,/hasKnowledge: false/);
  assert.match(page,/redactPollTotalsForViewer\(totals, votingOpen, voteState\.hasVoted\)/);
  assert.match(page,/preparePollFylkeForViewer\(byFylke, votingOpen, voteState\.hasVoted\)/);
  assert.match(page,/HistoricalPollBackground summary=\{poll\.neutralSummary\}/);
  assert.match(page,/<PollBallot[\s\S]*refreshAfterVote/);assert.ok(page.indexOf('<PollJourneyBackgroundSections')<page.indexOf('<PollBallot'));
  assert.doesNotMatch(page,/knowledge-gate|KnowledgeQuiz|SyntheticPollJourney|reviewedBank/);
  const ballot=readFileSync('components/polls/poll-ballot.tsx','utf8');
  assert.match(ballot,/refreshAfterVote = false/);
  assert.ok(ballot.indexOf('if (!res.ok)')<ballot.indexOf('setUserVote(choice)'));
  assert.ok(ballot.indexOf('setUserVote(choice)')<ballot.indexOf('if (refreshAfterVote) router.refresh()'));
  assert.match(ballot,/fetch\('\/api\/polls', \{/);
  const fixture=readFileSync('app/poll-journey-e2e/page.tsx','utf8');
  assert.match(fixture,/FM_POLL_JOURNEY_E2E_PAGE !== '1'\) notFound/);
});
