import { getPolitikereOversikt } from '@/lib/stortinget';
import PolitikereExplorer from './politikere-explorer';

export async function PolitikereExplorerLoader() {
  const politikere = await getPolitikereOversikt();
  return <PolitikereExplorer politikere={politikere} />;
}