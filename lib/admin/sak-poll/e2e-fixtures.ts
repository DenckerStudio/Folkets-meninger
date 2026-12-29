import type { AdminPollThresholdCandidateRow } from '@/lib/admin/poll-threshold/service';
import type { AdminSakPollIndexRow } from '@/lib/admin/sak-poll-index';
import { routes } from '@/lib/routes';

export const E2E_THRESHOLD_CANDIDATE_ID = 'e2e-threshold-candidate-1';
export const E2E_SAK_POLL_ISSUE_ID = 'e2e-sak-4a-1';

let pollDraftCreated = false;
let pollDraftId = 'e2e-poll-draft-4a-1';

export function e2eResetSakPoll4a(): void {
  pollDraftCreated = false;
  pollDraftId = 'e2e-poll-draft-4a-1';
}

export function e2eThresholdCandidatesFixture(): AdminPollThresholdCandidateRow[] {
  const now = new Date().toISOString();
  return [
    {
      id: E2E_THRESHOLD_CANDIDATE_ID,
      researchTopicId: 'e2e-research-topic-4a',
      title: 'E2E terskelkandidat',
      issueId: E2E_SAK_POLL_ISSUE_ID,
      criteria: [
        {
          id: 'breadth',
          status: 'met',
          label: 'Bredde',
          detail: '3 av minst 3 kilder/tråder',
          value: 3,
        },
      ],
      weightedScore: 42,
      eligible: true,
      visible: true,
      pollDraftId: pollDraftCreated ? pollDraftId : null,
      alertedAt: null,
      updatedAt: now,
      pollGodkjenningHref: pollDraftCreated
        ? '/dashboard/admin/godkjenning?type=avstemningsutkast'
        : null,
      topicHref: routes.adminResearchTopic('e2e-research-topic-4a'),
    },
  ];
}

export function e2eCreateThresholdPollDraft(): {
  created: boolean;
  pollId: string;
  issueId: string;
  adminUrl: string;
  godkjenningUrl: string;
  message: string;
} {
  const created = !pollDraftCreated;
  pollDraftCreated = true;
  return {
    created,
    pollId: pollDraftId,
    issueId: E2E_SAK_POLL_ISSUE_ID,
    adminUrl: routes.adminSakPoll(E2E_SAK_POLL_ISSUE_ID),
    godkjenningUrl: '/dashboard/admin/godkjenning?type=avstemningsutkast',
    message: created
      ? 'Avstemningsutkast opprettet (E2E).'
      : 'Avstemningsutkastet finnes allerede (E2E).',
  };
}

export function e2eSakPollIndexRowsFixture(): AdminSakPollIndexRow[] {
  return [
    {
      issueId: E2E_SAK_POLL_ISSUE_ID,
      issueTitle: 'E2E sak for mobil kortvisning',
      pollId: null,
      pollTitle: null,
      pollStatusLabel: 'ingen',
    },
  ];
}

export function e2eSakTtsFixture(): {
  configured: boolean;
  cached: boolean;
  audioPath: string;
} {
  return {
    configured: true,
    cached: true,
    audioPath: '/api/e2e/modernization-4a/tts-audio',
  };
}