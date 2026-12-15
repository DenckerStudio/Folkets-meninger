import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT,
  DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY,
  parseDashboardSidebarExpanded,
  readDashboardSidebarExpandedFromStorage,
  writeDashboardSidebarExpandedToStorage,
} from '@/lib/dashboard/desktop-sidebar-preference';

describe('desktop sidebar preference', () => {
  it('uses default when localStorage key is missing', () => {
    const map = new Map<string, string>();
    assert.equal(
      readDashboardSidebarExpandedFromStorage((key) => map.get(key) ?? null),
      DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT,
    );
    assert.equal(parseDashboardSidebarExpanded(null), true);
  });

  it('round-trips boolean values', () => {
    const map = new Map<string, string>();
    const getItem = (key: string) => map.get(key) ?? null;
    const setItem = (key: string, value: string) => {
      map.set(key, value);
    };

    writeDashboardSidebarExpandedToStorage(setItem, false);
    assert.equal(map.get(DASHBOARD_DESKTOP_SIDEBAR_STORAGE_KEY), 'false');
    assert.equal(readDashboardSidebarExpandedFromStorage(getItem), false);

    writeDashboardSidebarExpandedToStorage(setItem, true);
    assert.equal(readDashboardSidebarExpandedFromStorage(getItem), true);
  });

  it('falls back to default on invalid JSON or non-boolean', () => {
    assert.equal(parseDashboardSidebarExpanded('not-json'), DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT);
    assert.equal(parseDashboardSidebarExpanded('"yes"'), DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT);
    assert.equal(parseDashboardSidebarExpanded('1'), DASHBOARD_DESKTOP_SIDEBAR_EXPANDED_DEFAULT);
  });
});