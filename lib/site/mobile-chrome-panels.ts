export type MobileChromePanel = 'none' | 'publicNav' | 'profileMenu';

export type MobileChromeState = {
  panel: MobileChromePanel;
};

export type MobileChromeAction =
  | { type: 'OPEN_PUBLIC_NAV' }
  | { type: 'OPEN_PROFILE_MENU' }
  | { type: 'CLOSE_ALL' }
  | { type: 'TOGGLE_PUBLIC_NAV' };

export function mobileChromeReducer(
  state: MobileChromeState,
  action: MobileChromeAction,
): MobileChromeState {
  switch (action.type) {
    case 'OPEN_PUBLIC_NAV':
      return { panel: 'publicNav' };
    case 'OPEN_PROFILE_MENU':
      return { panel: 'profileMenu' };
    case 'CLOSE_ALL':
      return { panel: 'none' };
    case 'TOGGLE_PUBLIC_NAV':
      return { panel: state.panel === 'publicNav' ? 'none' : 'publicNav' };
    default: {
      const _exhaustive: never = action;
      return state;
    }
  }
}

export function isPanelOpen(state: MobileChromeState, panel: Exclude<MobileChromePanel, 'none'>): boolean {
  return state.panel === panel;
}

export function onlyOnePanelOpen(state: MobileChromeState): boolean {
  return state.panel === 'none' || state.panel === 'publicNav' || state.panel === 'profileMenu';
}