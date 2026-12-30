export type StoredQualityGate = {
  ok?: boolean;
  reasons?: string[];
  checkedAt?: string;
};

export function isSomeQualityGateStored(
  gate: Record<string, unknown> | StoredQualityGate | null | undefined,
): boolean {
  if (!gate || typeof gate !== 'object' || Array.isArray(gate)) return false;
  return Object.keys(gate).length > 0;
}

export function isSomeQualityGateUnknown(
  gate: Record<string, unknown> | StoredQualityGate | null | undefined,
): boolean {
  return !isSomeQualityGateStored(gate);
}

export function isSomeQualityGatePassed(gate: Record<string, unknown> | StoredQualityGate | null | undefined): boolean {
  if (!isSomeQualityGateStored(gate)) return false;
  if (gate!.ok !== true) return false;
  const reasons = gate!.reasons;
  if (Array.isArray(reasons) && reasons.length > 0) return false;
  return true;
}

/** Gate was evaluated and did not pass (excludes legacy/unknown with no stored result). */
export function isSomeQualityGateExplicitlyFailed(
  gate: Record<string, unknown> | StoredQualityGate | null | undefined,
): boolean {
  if (!isSomeQualityGateStored(gate)) return false;
  return !isSomeQualityGatePassed(gate);
}

export function qualityGateReasons(gate: Record<string, unknown> | null | undefined): string[] {
  if (!gate || typeof gate !== 'object') return ['Kvalitetssperre er ikke kjørt.'];
  const reasons = gate.reasons;
  if (Array.isArray(reasons) && reasons.every((r) => typeof r === 'string')) {
    return reasons.length > 0 ? reasons : ['Kvalitetssperre feilet uten detaljer.'];
  }
  if (gate.ok !== true) return ['Kvalitetssperre er ikke kjørt.'];
  return [];
}