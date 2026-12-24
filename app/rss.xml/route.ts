import { blogRssPath } from '@/lib/blog/urls';
import { NextResponse } from 'next/server';

/** Classic `/rss.xml` path — blogg is the primary public RSS surface. */
export function GET(request: Request) {
  return NextResponse.redirect(new URL(blogRssPath(), request.url), 308);
}