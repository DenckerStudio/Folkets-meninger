'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
} from 'react';
import { mobileChromeReducer, type MobileChromePanel } from '@/lib/site/mobile-chrome-panels';
import { useCloseMobileMenuOnPathname } from '@/lib/site/use-close-mobile-menu-on-pathname';

type SiteMobileChromeContextValue = {
  publicNavOpen: boolean;
  profileMenuOpen: boolean;
  openPublicNav: () => void;
  closePublicNav: () => void;
  togglePublicNav: () => void;
  openProfileMenu: () => void;
  closeProfileMenu: () => void;
  closeAllPanels: () => void;
  notifyProfileMenuOpenChange: (open: boolean) => void;
};

const SiteMobileChromeContext = createContext<SiteMobileChromeContextValue | null>(null);

export function useSiteMobileChrome() {
  const ctx = useContext(SiteMobileChromeContext);
  if (!ctx) {
    throw new Error('useSiteMobileChrome must be used within SiteMobileChromeProvider');
  }
  return ctx;
}

export function useSiteMobileChromeOptional() {
  return useContext(SiteMobileChromeContext);
}

export function SiteMobileChromeProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(mobileChromeReducer, { panel: 'none' as MobileChromePanel });

  const closeAllPanels = useCallback(() => dispatch({ type: 'CLOSE_ALL' }), []);
  useCloseMobileMenuOnPathname(closeAllPanels);

  const openPublicNav = useCallback(() => dispatch({ type: 'OPEN_PUBLIC_NAV' }), []);
  const closePublicNav = closeAllPanels;
  const togglePublicNav = useCallback(() => dispatch({ type: 'TOGGLE_PUBLIC_NAV' }), []);
  const openProfileMenu = useCallback(() => dispatch({ type: 'OPEN_PROFILE_MENU' }), []);
  const closeProfileMenu = closeAllPanels;

  const notifyProfileMenuOpenChange = useCallback((open: boolean) => {
    if (open) dispatch({ type: 'OPEN_PROFILE_MENU' });
    else dispatch({ type: 'CLOSE_ALL' });
  }, []);

  const value = useMemo(
    (): SiteMobileChromeContextValue => ({
      publicNavOpen: state.panel === 'publicNav',
      profileMenuOpen: state.panel === 'profileMenu',
      openPublicNav,
      closePublicNav,
      togglePublicNav,
      openProfileMenu,
      closeProfileMenu,
      closeAllPanels,
      notifyProfileMenuOpenChange,
    }),
    [
      state.panel,
      openPublicNav,
      closePublicNav,
      togglePublicNav,
      openProfileMenu,
      closeProfileMenu,
      closeAllPanels,
      notifyProfileMenuOpenChange,
    ],
  );

  return (
    <SiteMobileChromeContext.Provider value={value}>{children}</SiteMobileChromeContext.Provider>
  );
}