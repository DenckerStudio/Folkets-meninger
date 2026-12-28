import { NextResponse } from 'next/server';
import { isUserByokEnabled } from '@/lib/product/flags';

export const USER_BYOK_DISABLED_MESSAGE =
  'Lagring av egne modellnøkler er midlertidig av. Eksisterende data slettes ikke.';

export function blockIfUserByokDisabled(): NextResponse | null {
  if (isUserByokEnabled()) {
    return null;
  }
  return NextResponse.json(
    { error: USER_BYOK_DISABLED_MESSAGE, byok_disabled: true },
    { status: 503 },
  );
}