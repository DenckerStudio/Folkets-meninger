/**
 * Theme-safe CSS color expressions for motion templates (tokens are oklch/hex, not hsl components).
 */
export const ADMIN_THEME_COLOR = {
  background: 'var(--background)',
  border: 'var(--border)',
  brand: 'var(--brand)',
  brandMix35: 'color-mix(in oklab, var(--brand) 35%, transparent)',
  mutedFgMix8: 'color-mix(in oklab, var(--muted-foreground) 8%, transparent)',
  mutedFgMix20: 'color-mix(in oklab, var(--muted-foreground) 20%, transparent)',
} as const;