'use client';

import { useEffect } from 'react';

export function AdminPwaRegister() {
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const register = async () => {
      try {
        await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      } catch (err) {
        console.warn('[fm-admin] service worker registration failed', err);
      }
    };

    void register();
  }, []);

  return null;
}