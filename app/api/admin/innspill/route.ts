import { NextResponse } from 'next/server';
import {
  adminSiteFeedbackApiDeps,
  handleAdminSiteFeedbackGet,
  handleAdminSiteFeedbackPatch,
} from '@/lib/admin/site-feedback/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const result = await handleAdminSiteFeedbackGet(request);
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: Request) {
  const result = await handleAdminSiteFeedbackPatch(request);
  return NextResponse.json(result.body, { status: result.status });
}

export { adminSiteFeedbackApiDeps };