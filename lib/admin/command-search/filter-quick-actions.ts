import { ADMIN_COMMAND_QUICK_ACTIONS } from '@/lib/admin/command-search/quick-actions';
import type { AdminCommandQuickActionId } from '@/lib/admin/command-search/types';
import type { AdminCommandSearchHit } from '@/lib/admin/command-search/types';

function matchesQuickActionQuery(
  label: string,
  keywords: string[],
  query: string,
): boolean {
  const q = query.trim().toLocaleLowerCase('nb-NO');
  if (!q) return false;
  if (label.toLocaleLowerCase('nb-NO').includes(q)) return true;
  return keywords.some((keyword) => keyword.toLocaleLowerCase('nb-NO').includes(q));
}

/** Filtrer hurtighandlinger ved aktivt søk; dropp treff som allerede vises som «handling»-rader. */
export function filterAdminCommandQuickActionsForSearch(
  query: string,
  hits: AdminCommandSearchHit[],
): Array<(typeof ADMIN_COMMAND_QUICK_ACTIONS)[number]> {
  const q = query.trim();
  if (q.length < 2) return [...ADMIN_COMMAND_QUICK_ACTIONS];

  const seenHandlingIds = new Set<string>();
  for (const hit of hits) {
    if (hit.group !== 'handling') continue;
    const suffix = hit.id.startsWith('handling:') ? hit.id.slice('handling:'.length) : hit.id;
    seenHandlingIds.add(suffix);
  }

  return ADMIN_COMMAND_QUICK_ACTIONS.filter((action) => {
    if (!matchesQuickActionQuery(action.label, action.keywords, q)) return false;
    if (seenHandlingIds.has(action.id as AdminCommandQuickActionId)) return false;
    const duplicateTitle = hits.some(
      (hit) => hit.title.toLocaleLowerCase('nb-NO') === action.label.toLocaleLowerCase('nb-NO'),
    );
    return !duplicateTitle;
  });
}