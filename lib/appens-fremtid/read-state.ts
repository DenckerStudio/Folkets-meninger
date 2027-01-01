import { isRoadmapStatus, isSuggestionAudience, isSuggestionCategory, isSuggestionVote, type ChangelogEntry, type RoadmapItem, type SuggestionRecord } from '@/lib/appens-fremtid/constants';

export type AppFutureAvailability='available'|'unavailable';
export type AppFutureSection='suggestions'|'changelog'|'roadmap';
export type AppFutureReadPayload={
  suggestions:SuggestionRecord[];
  changelog:ChangelogEntry[];
  roadmap:RoadmapItem[];
  availability:Record<AppFutureSection,AppFutureAvailability>;
};
export type AppFutureSectionRead<T>=
  | {status:'loading'}
  | {status:'error';message:string}
  | {status:'ready';items:T[]};
export type AppFutureReadState={
  suggestions:AppFutureSectionRead<SuggestionRecord>;
  changelog:AppFutureSectionRead<ChangelogEntry>;
  roadmap:AppFutureSectionRead<RoadmapItem>;
};

const UNAVAILABLE='Kunne ikke hente opplysningene akkurat nå.';

export function requireCompleteAppFutureRows<T>(raw:unknown, mapped:T[], strict=false):T[] {
  if (strict && (!Array.isArray(raw) || raw.length !== mapped.length)) {
    throw new Error('Appens fremtid: ufullstendig svar fra datakilden.');
  }
  return mapped;
}

/** Additive read contract: successful section arrays remain unchanged.
 * Rejecting or malformed list reads are not genuine empty sections.
 */
export async function loadAppFutureSections(loaders:{
  suggestions:()=>Promise<SuggestionRecord[]>;
  changelog:()=>Promise<ChangelogEntry[]>;
  roadmap:()=>Promise<RoadmapItem[]>;
}):Promise<AppFutureReadPayload> {
  const [suggestions,changelog,roadmap]=await Promise.allSettled([
    Promise.resolve().then(loaders.suggestions),
    Promise.resolve().then(loaders.changelog),
    Promise.resolve().then(loaders.roadmap),
  ]);
  function section<T>(result:PromiseSettledResult<T[]>):{items:T[];availability:AppFutureAvailability} {
    return result.status==='fulfilled' && Array.isArray(result.value)
      ? {items:result.value,availability:'available'}
      : {items:[],availability:'unavailable'};
  }
  const s=section(suggestions), c=section(changelog), r=section(roadmap);
  return {suggestions:s.items,changelog:c.items,roadmap:r.items,availability:{
    suggestions:s.availability,changelog:c.availability,roadmap:r.availability,
  }};
}

export function initialAppFutureRead():AppFutureReadState {
  return {suggestions:{status:'loading'},changelog:{status:'loading'},roadmap:{status:'loading'}};
}

/** Preserve already available sections while retrying unavailable reads. */
export function retryAppFutureRead(state:AppFutureReadState):AppFutureReadState {
  const retry=<T,>(section:AppFutureSectionRead<T>):AppFutureSectionRead<T> =>
    section.status==='ready' ? section : {status:'loading'};
  return {suggestions:retry(state.suggestions),changelog:retry(state.changelog),roadmap:retry(state.roadmap)};
}

function allUnavailable(message=UNAVAILABLE):AppFutureReadState {
  return {suggestions:{status:'error',message},changelog:{status:'error',message},roadmap:{status:'error',message}};
}

function record(value:unknown):Record<string,unknown>|null {
  return value && typeof value==='object' && !Array.isArray(value) ? value as Record<string,unknown> : null;
}

function displayableItems(key:AppFutureSection,items:unknown[]):boolean {
  return items.every(value=>{
    const row=record(value);
    if (!row || typeof row.id !== 'string' || typeof row.title !== 'string' || typeof row.body !== 'string') return false;
    if (key==='suggestions') {
      return isSuggestionCategory(row.category) && isSuggestionAudience(row.audience) &&
        typeof row.upCount==='number' && Number.isSafeInteger(row.upCount) && row.upCount>=0 &&
        typeof row.downCount==='number' && Number.isSafeInteger(row.downCount) && row.downCount>=0 &&
        (row.myVote===null || isSuggestionVote(row.myVote)) && (row.authorName===null || typeof row.authorName==='string');
    }
    if (key==='roadmap') return isRoadmapStatus(row.status) && typeof row.slug==='string' && typeof row.sortOrder==='number' && Number.isFinite(row.sortOrder) && typeof row.createdAt==='string';
    return typeof row.createdAt==='string' && (typeof row.publishedAt==='string' || row.publishedAt===null);
  });
}

export function parseAppFutureRead(ok:boolean, raw:unknown):AppFutureReadState {
  const body=record(raw);
  const error=typeof body?.error==='string' && body.error.trim() ? body.error : null;
  // Older server versions could return a logical error with HTTP 200.
  if (!ok || !body || error) return allUnavailable(error ?? UNAVAILABLE);
  const availability=record(body.availability);
  const hasAvailability=Object.hasOwn(body,'availability');
  function section<T>(key:AppFutureSection):AppFutureSectionRead<T> {
    // Compatibility with a legacy *successful* array payload; malformed
    // or explicitly unavailable new sections must never appear empty.
    const items=body?.[key];
    if ((hasAvailability && availability?.[key] !== 'available') || !Array.isArray(items) || !displayableItems(key,items)) {
      return {status:'error',message:UNAVAILABLE};
    }
    return {status:'ready',items:items as T[]};
  }
  return {suggestions:section('suggestions'),changelog:section('changelog'),roadmap:section('roadmap')};
}

type AppFutureFetcher=(url:string,init:RequestInit)=>Promise<Pick<Response,'ok'|'json'>>;
export async function fetchAppFutureRead(signal:AbortSignal, fetcher:AppFutureFetcher=fetch):Promise<AppFutureReadState> {
  try {
    const response=await fetcher('/api/appens-fremtid',{cache:'no-store',signal});
    return parseAppFutureRead(response.ok,await response.json());
  } catch {
    return allUnavailable();
  }
}
