import assert from 'node:assert/strict';
import { getPublicSupabaseAnonKey } from '@/lib/supabase-public-env';

const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

try {
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert.equal(getPublicSupabaseAnonKey(), '');

  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = '  publishable-key  ';
  assert.equal(getPublicSupabaseAnonKey(), 'publishable-key');

  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ' anon-key ';
  assert.equal(getPublicSupabaseAnonKey(), 'anon-key');
} finally {
  if (prevAnon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
  if (prevPub === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
}

console.log('lib/supabase-public-env.test.ts: ok');