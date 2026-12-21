export function formatNokAmount(nok: number): string {
  return `${nok.toLocaleString('nb-NO')} kr`;
}

export function formatSupportPoolAmountLine(raisedNok: number, targetNok: number): string {
  return `${formatNokAmount(raisedNok)} / ${formatNokAmount(targetNok)}`;
}

export function formatSupportPoolPercent(percent: number): string {
  const display = Math.round(percent * 10) / 10;
  const text =
    Number.isInteger(display) ? String(display) : display.toLocaleString('nb-NO', { maximumFractionDigits: 1 });
  return `${text} %`;
}

/** Visual fill height is clamped 0–100 %; label may exceed 100 %. */
export function visualFillPercent(percent: number): number {
  if (!Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, percent));
}

export function supportPoolRemainingMessage(remainingNok: number, percent: number): string {
  if (percent >= 100 || remainingNok <= 0) {
    return 'Målet er nådd!';
  }
  return `Mangler ${formatNokAmount(remainingNok)} for å nå målet.`;
}