/**
 * Which URL paths Umami may record. Stricter than first-party /api/analytics/collect.
 * Query strings are never sent except `status` (see umami-before-send.ts).
 */

export {
  shouldTrackUmamiPathname,
  UMAMI_NEVER_TRACK_EXACT,
  UMAMI_NEVER_TRACK_PREFIXES,
  UMAMI_QUERY_WHITELIST,
} from '@/lib/analytics/umami-before-send';

import {
  UMAMI_NEVER_TRACK_EXACT,
  UMAMI_NEVER_TRACK_PREFIXES,
  UMAMI_QUERY_WHITELIST,
} from '@/lib/analytics/umami-before-send';

const DASHBOARD_DETAIL_SECTIONS = [
  'sak',
  'avstemninger',
  'politikere',
  'folkets-meninger',
  'horinger',
  'sporsmal',
];

const MASK_SECOND_PREFIXES = ['/del', '/embed', '/dette-snakkes-det-om'];

/** Serialized into the inline before-send handler on window. */
export function buildUmamiBeforeSendInline(): string {
  return `window.__fmUmamiBeforeSend=function(type,payload){try{if(!payload||typeof payload.url!=="string"){return payload;}var origin=window.location.origin;var denyExact=${JSON.stringify([...UMAMI_NEVER_TRACK_EXACT])};var denyPrefix=${JSON.stringify([...UMAMI_NEVER_TRACK_PREFIXES])};var whitelist=${JSON.stringify([...UMAMI_QUERY_WHITELIST])};var detailSections=${JSON.stringify(DASHBOARD_DETAIL_SECTIONS)};var maskSecond=${JSON.stringify(MASK_SECOND_PREFIXES)};var uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;var num=/^\\d{4,}$/;function normPath(p){var t=p.trim();if(!t||t==="/")return"/";var path=t.indexOf("/")===0?t:"/"+t;if(path.length>1&&path.charAt(path.length-1)==="/")path=path.slice(0,-1);return path;}function sensitive(seg){return uuid.test(seg)||num.test(seg)||seg.indexOf("@")!==-1;}function dropPath(path){if(denyExact.indexOf(path)!==-1)return true;for(var i=0;i<denyPrefix.length;i++){var pre=denyPrefix[i];if(path===pre||path.indexOf(pre+"/")===0)return true;}return false;}function maskPath(path){var parts=path.split("/").filter(Boolean);if(parts.length>=3&&parts[0]==="dashboard"&&detailSections.indexOf(parts[1])!==-1){parts[2]="[id]";}for(var m=0;m<maskSecond.length;m++){var mp=maskSecond[m].split("/").filter(Boolean);var ok=parts.length>=mp.length+1;for(var j=0;ok&&j<mp.length;j++){if(parts[j]!==mp[j])ok=false;}if(ok)parts[mp.length]="[id]";}for(var k=0;k<parts.length;k++){if(k>0&&sensitive(parts[k]))parts[k]="[id]";}return parts.length?"/"+parts.join("/"):"/";}function stripQuery(u){var next=new URL(u.toString());var kept=new URLSearchParams();next.searchParams.forEach(function(v,k){if(whitelist.indexOf(k)!==-1)kept.set(k,v);});next.search=kept.toString()?"?"+kept.toString():"";next.hash="";return next.toString();}function pageUrl(raw){var u=new URL(raw,origin);var p=normPath(u.pathname);if(dropPath(p))return false;u.pathname=maskPath(p);return stripQuery(u);}function refUrl(raw){if(!raw)return"";try{var u=new URL(raw);var p=normPath(u.pathname);if(dropPath(p))return"";if(u.origin!==origin)return u.origin;u.pathname=maskPath(p);return stripQuery(u);}catch(e){return"";}}var url=pageUrl(payload.url);if(url===false)return false;payload.url=url;payload.referrer=refUrl(typeof payload.referrer==="string"?payload.referrer:"");return payload;}catch(e){return false;}};`;
}