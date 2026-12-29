export type StoredQualityGate = {
  ok?: boolean;
  reasons?: string[];
  checkedAt?: string;
};

export function isSomeQualityGatePassed(gate: Record<string, unknown> | StoredQualityGate | null | undefined): boolean {
  if (!gate || typeof gate !== 'object' || Array.isArray(gate)) return false;
  if (Object.keys(gate).length === 0) return false;
  if (gate.ok !== true) return false;
  const reasons = gate.reasons;
  if (Array.isArray(reasons) && reasons.length > 0) return false;
  return true;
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