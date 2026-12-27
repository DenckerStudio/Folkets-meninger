import type { ReactNode } from 'react';
import { AdminPlacementOpsToolsSection } from '@/components/admin/ops-tools/admin-placement-ops-tools-section';

export default function AdminResearchLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <AdminPlacementOpsToolsSection
        placement="research"
        title="AI-minne (Hindsight)"
        description="Søk i og legg til felles AI-minne for produkt og redaksjon."
      />
    </>
  );
}