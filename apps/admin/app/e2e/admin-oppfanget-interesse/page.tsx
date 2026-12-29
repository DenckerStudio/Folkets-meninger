import { notFound } from 'next/navigation';
import { AdminOppfangetInteresseE2eHarness } from '@/admin-components/admin-oppfanget-interesse-e2e-harness';
import { isOppfangetInteresseE2eMode } from '@/lib/admin/oppfanget/interesse-signaler/e2e-mode';

export const dynamic = 'force-dynamic';

export default function AdminOppfangetInteresseE2ePage() {
  if (!isOppfangetInteresseE2eMode()) {
    notFound();
  }
  return <AdminOppfangetInteresseE2eHarness />;
}