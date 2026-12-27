import { NextResponse } from 'next/server';
import {
  isStemmePlusProductPaused,
  STEMME_PLUS_PURCHASES_BLOCKED_MESSAGE,
} from '@/lib/product/flags';

export function blockIfStemmePlusPurchasesPaused(): NextResponse | null {
  if (!isStemmePlusProductPaused()) {
    return null;
  }
  return NextResponse.json(
    { error: STEMME_PLUS_PURCHASES_BLOCKED_MESSAGE, stemme_plus_paused: true },
    { status: 503 },
  );
}