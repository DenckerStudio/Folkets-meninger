/**
 * Which URL paths Umami may record. Stricter than first-party /api/analytics/collect.
 * Query strings are never sent (data-exclude-search on the tracker).
 */

const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizePathname(pathname: string): string {
  const trimmed = pathname.trim();
  if (!trimmed || trimmed === '/') {
    return '/';
  }
  const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (path.length > 1 && path.endsWith('/')) {
    return path.slice(0, -1);
  }
  return path;
}

function segmentLooksLikeSensitiveId(segment: string): boolean {
  return UUID_SEGMENT.test(segment) || /^\d{4,}$/.test(segment);
}

/** Dashboard list pages without a resource id in the path. */
const UMAMI_ALLOWED_DASHBOARD_EXACT = new Set([
  '/dashboard/utforsk',
  '/dashboard/avstemninger',
  '/dashboard/politikere',
  '/dashboard/representanter',
  '/dashboard/horinger',
  '/dashboard/kalender',
  '/dashboard/saksganger',
  '/dashboard/sporsmal',
  '/dashboard/folkets-meninger',
]);

const UMAMI_NEVER_TRACK_PREFIXES = [
  '/dashboard/admin',
  '/dashboard/min-side',
  '/auth',
  '/profil',
  '/api',
  '/stats',
] as const;

const UMAMI_NEVER_TRACK_EXACT = new Set([
  '/dashboard',
  '/dashboard/chat',
  '/dashboard/valgomat',
  '/dashboard/innsikt',
  '/dashboard/appens-fremtid',
  '/dashboard/stemme-plus',
]);

export function shouldTrackUmamiPathname(rawPathname: string): boolean {
  const pathname = normalizePathname(rawPathname);

  if (UMAMI_NEVER_TRACK_EXACT.has(pathname)) {
    return false;
  }

  for (const prefix of UMAMI_NEVER_TRACK_PREFIXES) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return false;
    }
  }

  if (!pathname.startsWith('/dashboard')) {
    return true;
  }

  if (UMAMI_ALLOWED_DASHBOARD_EXACT.has(pathname)) {
    return true;
  }

  const parts = pathname.split('/').filter(Boolean);
  if (parts.length >= 3 && segmentLooksLikeSensitiveId(parts[2]!)) {
    return false;
  }

  return false;
}

/** Serialized into the inline before-send handler on window. */
export function buildUmamiBeforeSendInline(): string {
  return `window.__fmUmamiBeforeSend=function(type,payload){try{if(!payload||typeof payload.url!=="string"){return payload;}var u=new URL(payload.url,window.location.origin);var p=u.pathname.replace(/\\/+$/,"")||"/";var parts=p.split("/").filter(Boolean);var denyExact=${JSON.stringify([...UMAMI_NEVER_TRACK_EXACT])};if(denyExact.indexOf(p)!==-1){return false;}var denyPrefix=${JSON.stringify([...UMAMI_NEVER_TRACK_PREFIXES])};for(var i=0;i<denyPrefix.length;i++){var pre=denyPrefix[i];if(p===pre||p.indexOf(pre+"/")===0){return false;}}var allowExact=${JSON.stringify([...UMAMI_ALLOWED_DASHBOARD_EXACT])};if(allowExact.indexOf(p)!==-1){return payload;}if(p.indexOf("/dashboard")!==0){return payload;}if(parts.length>=3){var seg=parts[2];var uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;var num=/^\\d{4,}$/;if(uuid.test(seg)||num.test(seg)){return false;}}return false;}catch(e){return false;}};`;
}