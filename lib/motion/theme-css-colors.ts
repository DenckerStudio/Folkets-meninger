/**
 * Inline color strings for 21st-adapted UI. Tokens are full colors (hex/oklch) — never wrap in hsl().
 */

export function colorMix(token: string, percent: number): string {
  return `color-mix(in oklab, var(${token}) ${percent}%, transparent)`;
}

export const motionCss = {
  brand: 'var(--brand)',
  brandAccent: 'var(--brand-accent)',
  background: 'var(--background)',
  border: 'var(--border)',
  card: 'var(--card)',
  foreground: 'var(--foreground)',
  muted: 'var(--muted)',
  mutedForeground: 'var(--muted-foreground)',
  primary: 'var(--primary)',
  primaryForeground: 'var(--primary-foreground)',
  brandSoft: colorMix('--brand', 35),
  brandBorderGlow: colorMix('--brand-accent', 55),
  foreground12: colorMix('--foreground', 12),
  foreground5: colorMix('--foreground', 5),
  foreground6: colorMix('--foreground', 6),
  foreground16: colorMix('--foreground', 16),
  borderMuted: colorMix('--border', 60),
  mutedFill: colorMix('--muted', 80),
  cardFill: colorMix('--card', 92),
  primary18: colorMix('--primary', 18),
  primary40: colorMix('--primary', 40),
} as const;