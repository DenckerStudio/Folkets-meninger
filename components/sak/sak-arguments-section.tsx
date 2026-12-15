import { SakArgumentsProsCons } from '@/components/sak/sak-arguments-pros-cons';
import type { SakArgumentsBundle } from '@/lib/sak/arguments/types';

export function SakArgumentsSection({ bundle }: { bundle: SakArgumentsBundle }) {
  return <SakArgumentsProsCons bundle={bundle} />;
}