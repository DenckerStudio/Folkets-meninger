import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import {
  applyAppPreferencesToDocument,
  DEFAULT_APP_PREFERENCES,
  isAppPreferences,
  type AppPreferences,
} from '@/lib/preferences/app-preferences';
import { PREFERENCE_KEYS } from '@/lib/preferences/keys';
import { THEME_INIT_SCRIPT } from '@/lib/preferences/theme-init-script';

type RootState = {
  classes: Set<string>;
  dataset: Record<string, string>;
  classList: { toggle(name: string, force: boolean): void };
};

function rootState(): RootState {
  const classes = new Set<string>();
  return {
    classes,
    dataset: {},
    classList: {
      toggle(name, force) {
        if (force) classes.add(name);
        else classes.delete(name);
      },
    },
  };
}

function matchMediaFactory(dark: boolean, reduce: boolean) {
  return (query: string) => ({ matches: query.includes('color-scheme') ? dark : reduce });
}

function initialState(path: string, mediaDark: boolean, raw: string | null, blocked = false) {
  const root = rootState();
  runInNewContext(THEME_INIT_SCRIPT, {
    window: { location: { pathname: path }, matchMedia: matchMediaFactory(mediaDark, true) },
    localStorage: {
      getItem: (key: string) => {
        assert.equal(key, PREFERENCE_KEYS.app.preferences);
        if (blocked) throw new Error('storage blocked');
        return raw;
      },
    },
    document: { documentElement: root },
  });
  return root;
}

function hydratedState(path: string, mediaDark: boolean, prefs: AppPreferences) {
  const root = rootState();
  const scope = globalThis as unknown as Record<string, unknown>;
  const savedWindow = scope.window;
  const savedDocument = scope.document;
  scope.window = { matchMedia: matchMediaFactory(mediaDark, true) };
  scope.document = { documentElement: root };
  try {
    applyAppPreferencesToDocument(prefs, { pathname: path });
  } finally {
    if (savedWindow === undefined) delete scope.window;
    else scope.window = savedWindow;
    if (savedDocument === undefined) delete scope.document;
    else scope.document = savedDocument;
  }
  return root;
}

for (const path of ['/', '/dashboard', '/om-oss', '/innspill', '/stemme-plus', '/blogg', '/blogg/artikkel']) {
  for (const mediaDark of [false, true]) {
    for (const theme of ['light', 'dark', 'system'] as const) {
      const prefs: AppPreferences = { theme, motion: 'full', sakTooltips: false };
      const initial = initialState(path, mediaDark, JSON.stringify(prefs));
      const hydrated = hydratedState(path, mediaDark, prefs);
      assert.deepEqual([...initial.classes], [...hydrated.classes], `same class before/after hydration: ${path},${theme},${mediaDark}`);
      assert.deepEqual(initial.dataset, hydrated.dataset);
      if (path === '/') {
        assert.equal(initial.classes.has('dark'), theme === 'dark' || (theme === 'system' && mediaDark));
        assert.equal(initial.dataset.theme, theme);
        assert.equal(initial.dataset.landingLight, 'false');
      }
    }
  }
}

for (const raw of [null, '{', 'null', '{}', '{"theme":"dark"}', '{"theme":"invalid","motion":"full","sakTooltips":true}']) {
  const candidate = (() => { try { return raw ? JSON.parse(raw) : null; } catch { return null; } })();
  assert.equal(isAppPreferences(candidate), false);
  const initial = initialState('/', true, raw);
  const hydrated = hydratedState('/', true, DEFAULT_APP_PREFERENCES);
  assert.equal(initial.classes.has('dark'), true, 'invalid storage follows dark system before paint');
  assert.deepEqual([...initial.classes], [...hydrated.classes]);
  assert.deepEqual(initial.dataset, hydrated.dataset);
}

const blocked = initialState('/', true, null, true);
assert.equal(blocked.classes.has('dark'), true, 'blocked localStorage follows system');
assert.equal(blocked.classes.has('motion-reduce'), true);
assert.equal(blocked.dataset.theme, 'system');

console.log('preferences/theme-init-script.test.ts: ok');
