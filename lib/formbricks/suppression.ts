'use client';

export type FormbricksSuppressionReason =
  | 'embed'
  | 'login'
  | 'onboarding'
  | 'payment'
  | 'voting'
  | 'writing'
  | 'tour';

export type FormbricksSuppressionFlags = Partial<Record<FormbricksSuppressionReason, boolean>>;

let flags: FormbricksSuppressionFlags = {};

const listeners = new Set<() => void>();

export function getFormbricksSuppressionFlags(): FormbricksSuppressionFlags {
  return { ...flags };
}

export function setFormbricksSuppression(patch: FormbricksSuppressionFlags): void {
  flags = { ...flags, ...patch };
  for (const listener of listeners) listener();
}

export function clearFormbricksSuppression(reason: FormbricksSuppressionReason): void {
  if (!(reason in flags)) return;
  const next = { ...flags };
  delete next[reason];
  flags = next;
  for (const listener of listeners) listener();
}

export function subscribeFormbricksSuppression(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isFormbricksSuppressedForAutomaticSurveys(): boolean {
  return Object.values(flags).some(Boolean);
}

export function pathnameBlocksFormbricksAutomatic(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (pathname === '/embed' || pathname.startsWith('/embed/')) return true;
  if (pathname.startsWith('/auth')) return true;
  return false;
}

export function pathnameBlocksFormbricksEntirely(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === '/embed' || pathname.startsWith('/embed/');
}