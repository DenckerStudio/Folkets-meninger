export type ValgomatAdminView = 'partistandpunkt' | 'pastander';

export const TABS: Array<{ id: ValgomatAdminView; label: string }> = [
  { id: 'partistandpunkt', label: 'Partistandpunkt' },
  { id: 'pastander', label: 'Påstander' },
];

export function parseValgomatAdminView(value: string | null | undefined): ValgomatAdminView {
  return value === 'pastander' ? 'pastander' : 'partistandpunkt';
}