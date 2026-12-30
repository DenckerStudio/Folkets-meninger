import { HurtigsporClient } from '@/components/admin/hurtigspor/hurtigspor-client';

export default async function HurtigsporPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const params = await searchParams;
  return <HurtigsporClient initialItemId={params.item ?? null} />;
}