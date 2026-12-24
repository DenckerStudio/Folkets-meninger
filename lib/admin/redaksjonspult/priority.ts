import type { EditorialQueueStatus } from '@/lib/admin/redaksjonspult/types';

export function editorialQueuePriorityScore(args: {
  status: EditorialQueueStatus;
  updatedAt: string;
  expired?: boolean;
}): number {
  let score = 50;
  switch (args.status) {
    case 'til_vurdering':
      score += 30;
      break;
    case 'ny':
    case 'utkast':
    case 'flagget':
      score += 20;
      break;
    case 'utløpt':
      score += 35;
      break;
    case 'avvist':
      score += 5;
      break;
    default: {
      const unreachable: never = args.status;
      return unreachable;
    }
  }

  if (args.expired) score += 10;

  const ageHours = (Date.now() - Date.parse(args.updatedAt)) / 3_600_000;
  if (Number.isFinite(ageHours)) {
    if (ageHours < 24) score += 8;
    else if (ageHours < 72) score += 4;
  }

  return Math.min(100, Math.max(0, score));
}