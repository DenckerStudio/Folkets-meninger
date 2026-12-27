import { CommandSearchDestinationsE2eHarness } from '@/admin-components/command-search-destinations-e2e-harness';
import { isAdminCommandSearchE2eMode } from '@/lib/admin/command-search/e2e-mode';

export default function CommandSearchDestinationsE2ePage() {
  if (!isAdminCommandSearchE2eMode()) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Denne siden er kun tilgjengelig når FM_ADMIN_COMMAND_SEARCH_E2E=1.
      </p>
    );
  }

  return <CommandSearchDestinationsE2eHarness />;
}