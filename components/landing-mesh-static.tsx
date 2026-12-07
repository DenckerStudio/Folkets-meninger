import type { CSSProperties } from 'react';
import { cn } from '@/lib/utils';

/** Fade mesh into page background over the lower ~40% of the hero (not an overlay). */
export const LANDING_MESH_MASK_STYLE: CSSProperties = {
  WebkitMaskImage: 'linear-gradient(to bottom, #000 0%, #000 52%, transparent 100%)',
  maskImage: 'linear-gradient(to bottom, #000 0%, #000 52%, transparent 100%)',
  WebkitMaskSize: '100% 100%',
  maskSize: '100% 100%',
  WebkitMaskRepeat: 'no-repeat',
  maskRepeat: 'no-repeat',
};

type LandingMeshStaticProps = {
  className?: string;
};

/** Static CSS mesh — no WebGL; used on mobile and as first paint on desktop. */
export function LandingMeshStatic({ className }: LandingMeshStaticProps) {
  const shellClass = cn('pointer-events-none absolute inset-0', className);

  return (
    <div className={shellClass} style={LANDING_MESH_MASK_STYLE} aria-hidden>
      <div className="absolute inset-0 bg-background" />
      <div className="absolute -top-[25%] -left-[20%] h-[75%] w-[60%] rounded-full bg-[#ba0c2f]/25 blur-[100px]" />
      <div className="absolute top-[5%] -right-[15%] h-[65%] w-[55%] rounded-full bg-[#00205b]/22 blur-[110px]" />
      <div className="absolute bottom-[-20%] left-[15%] h-[55%] w-[50%] rounded-full bg-[#00205b]/15 blur-[120px]" />
      <div className="absolute top-[30%] left-[30%] h-[45%] w-[45%] rounded-full bg-background/85 blur-[90px]" />
    </div>
  );
}