'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSiteMobileChrome } from '@/components/site/site-mobile-chrome-context';
import { readNavPreviewMode } from '@/lib/site/nav-preview-fixture';

/** Keeps `useSearchParams` off the main mobile nav so the toggle hydrates without suspending. */
export function AppPublicMobileNavPreviewEffects() {
  const searchParams = useSearchParams();
  const navPreview = readNavPreviewMode(searchParams.get('navPreview'));
  const { openProfileMenu, openPublicNav } = useSiteMobileChrome();

  useEffect(() => {
    if (navPreview === 'profile-open') {
      openProfileMenu();
    }
  }, [navPreview, openProfileMenu]);

  useEffect(() => {
    if (navPreview === 'guest' || navPreview === 'logged-in') {
      openPublicNav();
    }
  }, [navPreview, openPublicNav]);

  return null;
}