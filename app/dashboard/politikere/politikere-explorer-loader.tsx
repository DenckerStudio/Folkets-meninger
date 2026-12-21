import { getPolitikereOversikt } from '@/lib/politikere-oversikt-load';
import PolitikereExplorer from './politikere-explorer';

export async function PolitikereExplorerLoader() {
  const politikere = await getPolitikereOversikt();
  return <PolitikereExplorer politikere={politikere} />;
}