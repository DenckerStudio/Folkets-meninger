'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import type { User } from '@supabase/supabase-js';
import {
  NAV_PREVIEW_FIXTURE_USER,
  readNavPreviewMode,
  type NavPreviewMode,
} from '@/lib/site/nav-preview-fixture';

function readClientNavPreviewMode(): NavPreviewMode | null {
  if (process.env.NODE_ENV !== 'development' || typeof window === 'undefined') {
    return null;
  }
  return readNavPreviewMode(new URLSearchParams(window.location.search).get('navPreview'));
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navPreview = useSyncExternalStore(
    () => () => {},
    readClientNavPreviewMode,
    () => null,
  );

  useEffect(() => {
    const supabase = getBrowserSupabase();

    supabase.auth.getUser().then(({ data: { user } }) => {
      setUser(user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    const supabase = getBrowserSupabase();
    await supabase.auth.signOut();
  };

  const resolvedUser = useMemo((): User | null => {
    if (navPreview === 'logged-in' || navPreview === 'profile-open') {
      return NAV_PREVIEW_FIXTURE_USER;
    }
    if (navPreview === 'guest') {
      return null;
    }
    return user;
  }, [navPreview, user]);

  const resolvedLoading = navPreview != null ? false : loading;

  return { user: resolvedUser, loading: resolvedLoading, signOut };
}
