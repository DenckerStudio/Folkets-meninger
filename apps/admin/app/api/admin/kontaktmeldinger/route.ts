import { NextResponse } from 'next/server';
import {
  handleAdminContactMessageGet,
  handleAdminContactMessagePatch,
} from '@/lib/admin/contact-messages/api';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const result = await handleAdminContactMessageGet(request);
  return NextResponse.json(result.body, { status: result.status });
}

export async function PATCH(request: Request) {
  const result = await handleAdminContactMessagePatch(request);
  return NextResponse.json(result.body, { status: result.status });
}