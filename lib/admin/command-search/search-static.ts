import {
  adminCommandActions,
  adminHubCommandSearchExtras,
  adminHubSections,
} from '@/lib/admin/nav';
import {
  ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP,
  type AdminCommandSearchHit,
} from '@/lib/admin/command-search/types';

function matchesStatic(label: string, query: string): boolean {
  return label.toLocaleLowerCase('nb-NO').includes(query.toLocaleLowerCase('nb-NO'));
}

export function searchAdminCommandPages(query: string): AdminCommandSearchHit[] {
  const navItems = [
    ...adminHubSections.flatMap((section) =>
      section.items.filter((item) => item.href && item.status === 'active'),
    ),
    ...adminHubCommandSearchExtras.filter((item) => item.href && item.status === 'active'),
  ];

  return navItems
    .filter(
      (item) =>
        matchesStatic(item.title, query) ||
        matchesStatic(item.description, query),
    )
    .slice(0, ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP)
    .map(
      (item): AdminCommandSearchHit => ({
        id: `side:${item.id}`,
        group: 'side',
        title: item.title,
        subtitle: item.description,
        href: item.href!,
      }),
    );
}

export function searchAdminCommandQuickActions(query: string): AdminCommandSearchHit[] {
  return adminCommandActions()
    .filter(
      (action) =>
        matchesStatic(action.label, query) ||
        action.keywords.some((keyword) => matchesStatic(keyword, query)),
    )
    .slice(0, ADMIN_COMMAND_SEARCH_LIMIT_PER_GROUP)
    .map(
      (action): AdminCommandSearchHit => ({
        id: `handling:${action.id}`,
        group: 'handling',
        title: action.label,
        subtitle: 'Snarvei',
        href: action.href,
      }),
    );
}