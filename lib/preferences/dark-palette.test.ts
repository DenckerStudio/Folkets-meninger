import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// Approved B / Grafitt on 2027-01-02. Only the dark tokens may change in this release.
const darkExpected = {
  "brand": "#96baff",
  "brand-foreground": "#111822",
  "brand-accent": "#f895ac",
  "info": "#93baff",
  "info-foreground": "#111822",
  "success": "#79d4ac",
  "success-foreground": "#101d18",
  "warning": "#f5c87e",
  "warning-fill": "#e8ad55",
  "warning-foreground": "#211a12",
  "background": "#101214",
  "foreground": "#f4f6f8",
  "card": "#191C20",
  "card-foreground": "#f4f6f8",
  "popover": "#20242A",
  "popover-foreground": "#f4f6f8",
  "primary": "#96baff",
  "primary-foreground": "#111822",
  "secondary": "#272c32",
  "secondary-foreground": "#f4f6f8",
  "muted": "#252930",
  "muted-foreground": "#b7bfc9",
  "accent": "#2b3037",
  "accent-foreground": "#f4f6f8",
  "destructive": "#ff9dad",
  "destructive-foreground": "#181217",
  "border": "#383f48",
  "input": "#68727f",
  "ring": "#96baff",
  "chart-1": "#91b7ff",
  "chart-2": "#ff9eb5",
  "chart-3": "#76d0b0",
  "chart-4": "#f4c166",
  "chart-5": "#c7adf3",
  "sidebar": "#16191d",
  "sidebar-foreground": "#f4f6f8",
  "sidebar-primary": "#96baff",
  "sidebar-primary-foreground": "#111822",
  "sidebar-accent": "#2b3037",
  "sidebar-accent-foreground": "#f4f6f8",
  "sidebar-border": "#383f48",
  "sidebar-ring": "#96baff"
} as const;
const lightExpected = {
  "brand": "#00205b",
  "brand-foreground": "#ffffff",
  "brand-accent": "#ba0c2f",
  "info": "oklch(0.546 0.245 262.881)",
  "info-foreground": "oklch(0.985 0 0)",
  "success": "oklch(0.508 0.118 165.612)",
  "success-foreground": "oklch(0.985 0 0)",
  "warning": "oklch(0.525 0.155 48)",
  "warning-fill": "oklch(0.769 0.188 70.08)",
  "warning-foreground": "oklch(0.205 0 0)",
  "background": "oklch(0.985 0.004 250)",
  "foreground": "oklch(0.18 0.02 255)",
  "card": "oklch(1 0 0)",
  "card-foreground": "oklch(0.18 0.02 255)",
  "popover": "oklch(1 0 0)",
  "popover-foreground": "oklch(0.18 0.02 255)",
  "primary": "oklch(0.32 0.08 255)",
  "primary-foreground": "oklch(0.985 0 0)",
  "secondary": "oklch(0.96 0.01 250)",
  "secondary-foreground": "oklch(0.28 0.03 255)",
  "muted": "oklch(0.96 0.008 250)",
  "muted-foreground": "oklch(0.45 0.02 255)",
  "accent": "oklch(0.96 0.012 250)",
  "accent-foreground": "oklch(0.28 0.03 255)",
  "destructive": "oklch(0.577 0.245 27.325)",
  "destructive-foreground": "oklch(0.985 0 0)",
  "border": "oklch(0.9 0.01 250)",
  "input": "oklch(0.9 0.01 250)",
  "ring": "oklch(0.45 0.08 255)",
  "chart-1": "oklch(0.87 0 0)",
  "chart-2": "oklch(0.556 0 0)",
  "chart-3": "oklch(0.439 0 0)",
  "chart-4": "oklch(0.371 0 0)",
  "chart-5": "oklch(0.269 0 0)",
  "sidebar": "oklch(0.985 0.004 250)",
  "sidebar-foreground": "oklch(0.18 0.02 255)",
  "sidebar-primary": "oklch(0.32 0.08 255)",
  "sidebar-primary-foreground": "oklch(0.985 0 0)",
  "sidebar-accent": "oklch(0.96 0.012 250)",
  "sidebar-accent-foreground": "oklch(0.28 0.03 255)",
  "sidebar-border": "oklch(0.9 0.01 250)",
  "sidebar-ring": "oklch(0.45 0.08 255)",
  "brand-soft": "color-mix(in oklab, var(--brand) 8%, transparent)",
  "brand-accent-soft": "color-mix(in oklab, var(--brand-accent) 10%, transparent)",
  "overlay": "oklch(0.18 0.02 255)"
} as const;

const css = readFileSync('app/globals.css', 'utf8');
const darkBlock = css.match(/\n\.dark \{([\s\S]*?)\n\}/)?.[1];
const lightBlock = css.match(/\n:root \{([\s\S]*?)\n\}/)?.[1];
assert.ok(darkBlock && lightBlock, 'root and dark theme blocks must exist');
const declarations = (block: string) =>
  Object.fromEntries(Array.from(block.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g), (m) => [m[1], m[2]]));
const dark = declarations(darkBlock);
const light = declarations(lightBlock);

test('B matches the approved 42 dark palette tokens; light tokens are preserved', () => {
  for (const [key, value] of Object.entries(darkExpected)) {
    assert.equal(dark[key], value, `dark --${key}`);
  }
  for (const [key, value] of Object.entries(lightExpected)) {
    assert.equal(light[key], value, `light --${key}`);
  }
  assert.equal(dark['brand-soft'], 'color-mix(in oklab, var(--brand) 14%, transparent)');
  assert.equal(dark['brand-accent-soft'], 'color-mix(in oklab, var(--brand-accent) 14%, transparent)');
  assert.equal(dark.overlay, 'oklch(0 0 0)');
  assert.match(lightBlock, /color-scheme: light;/);
  assert.match(darkBlock, /color-scheme: dark;/);
  assert.doesNotMatch(darkBlock, /forced-color-adjust/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?html\.motion-reduce \*/);
});

type RGB = [number, number, number];
function rgb(hex: string): RGB {
  assert.match(hex, /^#[0-9a-f]{6}$/i);
  return [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((channel) => Number.parseInt(channel, 16) / 255) as RGB;
}
function linear(v: number) { return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
function luminance(value: RGB) {
  const [r, g, b] = value.map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: RGB, b: RGB): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}
function blend(fg: RGB, bg: RGB, opacity: number): RGB {
  return fg.map((channel, i) => channel * opacity + bg[i] * (1 - opacity)) as RGB;
}
function token(name: string): RGB { return rgb(dark[name]); }

const pairs = [
  ["Brødtekst bakgrunn", "foreground", "background", 4.5],
  ["Brødtekst kort", "card-foreground", "card", 4.5],
  ["Popup tekst", "popover-foreground", "popover", 4.5],
  ["Dempet tekst bakgrunn", "muted-foreground", "background", 4.5],
  ["Dempet tekst kort", "muted-foreground", "card", 4.5],
  ["Dempet tekst på dempet flate", "muted-foreground", "muted", 4.5],
  ["Primærknapp tekst", "primary-foreground", "primary", 4.5],
  ["Merkevareknapp tekst", "brand-foreground", "brand", 4.5],
  ["Merkevarelenke kort", "brand", "card", 4.5],
  ["Lenke hover aksent kort", "brand-accent", "card", 4.5],
  ["Sekundærknapp tekst", "secondary-foreground", "secondary", 4.5],
  ["Aktiv tilstand tekst", "accent-foreground", "accent", 4.5],
  ["Sidebar tekst", "sidebar-foreground", "sidebar", 4.5],
  ["Sidebar valgt primær", "sidebar-primary-foreground", "sidebar-primary", 4.5],
  ["Sidebar valgt sekundær", "sidebar-accent-foreground", "sidebar-accent", 4.5],
  ["Feiltekst kort", "destructive", "card", 4.5],
  ["Feilknapp tekst", "destructive-foreground", "destructive", 4.5],
  ["Informasjon fylt status", "info-foreground", "info", 4.5],
  ["Suksess fylt status", "success-foreground", "success", 4.5],
  ["Advarsel fylt status", "warning-foreground", "warning", 4.5],
  ["Advarsel fylt alternativ", "warning-foreground", "warning-fill", 4.5],
  ["Fokus mot bakgrunn", "ring", "background", 3],
  ["Fokus mot kort", "ring", "card", 3],
  ["Feltkant mot kort", "input", "card", 3],
  ["Graf 1 mot kort", "chart-1", "card", 3],
  ["Graf 2 mot kort", "chart-2", "card", 3],
  ["Graf 3 mot kort", "chart-3", "card", 3],
  ["Graf 4 mot kort", "chart-4", "card", 3],
  ["Graf 5 mot kort", "chart-5", "card", 3],
] as const;

// Thresholds from WCAG 2.2 SC 1.4.3 and 1.4.11. Do not round before asserting.
test('all 29 representative B text and meaningful graphical token pairs meet the selected AA thresholds', () => {
  for (const [label, foreground, background, minimum] of pairs) {
    const ratio = contrast(token(foreground), token(background));
    assert.ok(ratio >= minimum, `${label}: ${ratio.toFixed(3)} < ${minimum}`);
  }
});

test('common public controls retain readable opaque/hover/badge/focus states', () => {
  const card = token('card');
  const body = token('background');
  const bgBrand = token('brand');
  const onBrand = token('brand-foreground');
  assert.ok(contrast(onBrand, bgBrand) >= 4.5);
  assert.ok(contrast(onBrand, bgBrand) >= 3, 'enabled switch thumb');
  assert.ok(contrast(rgb('#ffffff'), token('muted')) >= 3, 'disabled switch thumb');
  assert.ok(contrast(rgb('#ffffff'), bgBrand) < 4.5, 'white cannot be used on the light-blue dark brand background');
  assert.ok(contrast(rgb(lightExpected['brand-foreground']), rgb(lightExpected.brand)) >= 4.5);
  // sRGB compositing models representative rendered opacity states on the declared surfaces.
  // The real browser is also tested for theme, focusability and accessibility preferences.
  for (const surface of [card, body]) {
    assert.ok(contrast(onBrand, blend(bgBrand, surface, 0.9)) >= 4.5, 'brand hover /90');
    assert.ok(contrast(token('primary-foreground'), blend(token('primary'), surface, 0.8)) >= 4.5, 'primary /80');
    assert.ok(contrast(bgBrand, blend(bgBrand, surface, 0.1)) >= 4.5, 'brand badge /10');
    assert.ok(contrast(token('brand-accent'), blend(token('brand-accent'), surface, 0.1)) >= 4.5, 'accent badge /10');
    assert.ok(contrast(blend(token('ring'), surface, 0.5), surface) >= 3, 'focus ring /50 against card/background');
  }
});

const brandControls = [
  "app/dashboard/horinger/[id]/comment-form.tsx",
  "app/dashboard/sak/[id]/politician-response-form.tsx",
  "app/profil/[id]/page.tsx",
  "components/appens-fremtid/suggestion-form.tsx",
  "components/horinger/hearing-detail-overview.tsx",
  "components/notifications/notification-preferences-modal.tsx",
  "components/notifications/notifications-bell.tsx",
  "components/politikere/politician-response-dialog.tsx",
  "components/profile-name-settings.tsx",
  "components/profile/profile-app-preferences.tsx",
  "components/profile/profile-hero.tsx",
  "components/profile/profile-interests.tsx",
  "components/profile/profile-notifications.tsx",
  "components/profile/profile-public-settings.tsx",
  "components/sak/knowledge-quiz.tsx",
  "components/sak/similar-issues-section-client.tsx",
  "components/valgomat/valgomat-consent-prompt.tsx",
  "components/valgomat/valgomat-guest-login-cta.tsx"
] as const;
test('repaired public brand controls use the paired foreground token', () => {
  for (const path of brandControls) {
    const source = readFileSync(path, 'utf8');
    assert.match(source, /\bbg-brand\s[^\n"'`]*?\btext-brand-foreground\b/, path);
    assert.doesNotMatch(source, /\bbg-brand\s[^\n"'`]*?\btext-white\b/, path);
  }
  const switchSource = readFileSync('components/profile/profile-notifications.tsx', 'utf8');
  assert.match(switchSource, /emailEnabled \? 'translate-x-5 bg-brand-foreground' : 'translate-x-0 bg-white'/);
});
