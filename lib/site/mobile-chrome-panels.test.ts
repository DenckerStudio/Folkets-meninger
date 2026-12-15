import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isPanelOpen,
  mobileChromeReducer,
  onlyOnePanelOpen,
} from '@/lib/site/mobile-chrome-panels';

describe('mobileChromeReducer', () => {
  it('opens public nav and closes profile menu', () => {
    const fromProfile = mobileChromeReducer({ panel: 'profileMenu' }, { type: 'OPEN_PUBLIC_NAV' });
    assert.equal(fromProfile.panel, 'publicNav');
    assert.equal(isPanelOpen(fromProfile, 'publicNav'), true);
    assert.equal(isPanelOpen(fromProfile, 'profileMenu'), false);
  });

  it('opens profile menu and closes public nav', () => {
    const fromNav = mobileChromeReducer({ panel: 'publicNav' }, { type: 'OPEN_PROFILE_MENU' });
    assert.equal(fromNav.panel, 'profileMenu');
    assert.equal(isPanelOpen(fromNav, 'profileMenu'), true);
    assert.equal(isPanelOpen(fromNav, 'publicNav'), false);
  });

  it('closes all panels on CLOSE_ALL (navigation)', () => {
    assert.equal(mobileChromeReducer({ panel: 'publicNav' }, { type: 'CLOSE_ALL' }).panel, 'none');
    assert.equal(
      mobileChromeReducer({ panel: 'profileMenu' }, { type: 'CLOSE_ALL' }).panel,
      'none',
    );
  });

  it('keeps at most one overlay panel active', () => {
    let state = mobileChromeReducer({ panel: 'none' }, { type: 'OPEN_PUBLIC_NAV' });
    assert.equal(onlyOnePanelOpen(state), true);
    state = mobileChromeReducer(state, { type: 'OPEN_PROFILE_MENU' });
    assert.equal(state.panel, 'profileMenu');
    assert.equal(onlyOnePanelOpen(state), true);
  });
});