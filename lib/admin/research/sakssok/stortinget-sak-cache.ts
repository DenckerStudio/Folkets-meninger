import type { SakssokJobSearchContext } from '@/lib/admin/research/sakssok/search-context';
import type { StortingetSak, StortingetSakDetail } from '@/lib/stortinget';

export function cachedStortingetSakerListe(
  ctx: SakssokJobSearchContext,
  sessionId: string,
  loader: () => Promise<StortingetSak[]>,
): Promise<StortingetSak[]> {
  if (!ctx.stortingetSakerBySession) {
    ctx.stortingetSakerBySession = new Map();
  }
  let pending = ctx.stortingetSakerBySession.get(sessionId);
  if (!pending) {
    pending = loader();
    ctx.stortingetSakerBySession.set(sessionId, pending);
  }
  return pending;
}

export function cachedStortingetSakDetail(
  ctx: SakssokJobSearchContext,
  sakId: string,
  loader: () => Promise<StortingetSakDetail | null>,
): Promise<StortingetSakDetail | null> {
  if (!ctx.stortingetSakDetailById) {
    ctx.stortingetSakDetailById = new Map();
  }
  let pending = ctx.stortingetSakDetailById.get(sakId);
  if (!pending) {
    pending = loader();
    ctx.stortingetSakDetailById.set(sakId, pending);
  }
  return pending;
}