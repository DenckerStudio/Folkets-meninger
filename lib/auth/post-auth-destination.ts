import type { User } from '@supabase/supabase-js';
import { nextPathDefersOnboarding } from '@/lib/auth/stance-save-login';
import { onboardingPathWithNext, shouldStartSignupOnboarding } from '@/lib/onboarding';

/** Where to send the user immediately after a successful sign-in. */
export function resolvePostAuthDestination(
  user: Pick<User, 'user_metadata'> & { created_at?: string | null },
  nextPath: string,
): string {
  if (shouldStartSignupOnboarding(user) && !nextPathDefersOnboarding(nextPath)) {
    return onboardingPathWithNext(nextPath);
  }
  return nextPath;
}