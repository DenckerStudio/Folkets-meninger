'use client';

import { MeshGradient } from '@paper-design/shaders-react';
import { cn } from '@/lib/utils';
import { LANDING_MESH_MASK_STYLE } from '@/components/landing-mesh-static';

/** Norwegian flag–inspired palette for Paper Shaders MeshGradient (21st.dev / Paper Design). */
const NORWAY_MESH_COLORS = [
  '#ffffff',
  '#f4d4db',
  '#ba0c2f',
  '#00205b',
  '#d9e4f5',
  '#6b86b5',
];

type LandingMeshWebglProps = {
  className?: string;
};

/** WebGL mesh only — loaded via dynamic import after idle on eligible desktops. */
export function LandingMeshWebgl({ className }: LandingMeshWebglProps) {
  const shellClass = cn('pointer-events-none absolute inset-0', className);

  return (
    <div className={shellClass} style={LANDING_MESH_MASK_STYLE} aria-hidden>
      <MeshGradient
        className="absolute inset-0 h-full w-full"
        colors={NORWAY_MESH_COLORS}
        speed={0.35}
        distortion={0.85}
        swirl={0.28}
        grainMixer={0.12}
        grainOverlay={0.04}
        scale={1.15}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/55 via-background/30 to-transparent" />
    </div>
  );
}