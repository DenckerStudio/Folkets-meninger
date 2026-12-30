export function isElementVisibleForTour(el: Element): boolean {
  const rect = el.getBoundingClientRect();
  const style = window.getComputedStyle(el);
  if (rect.width <= 2 || rect.height <= 2) return false;
  if (style.visibility === 'hidden' || style.display === 'none') return false;
  if (Number(style.opacity) === 0) return false;

  const vw = typeof window === 'undefined' ? 1024 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 768 : window.innerHeight;
  return rect.bottom > 0 && rect.right > 0 && rect.top < vh && rect.left < vw;
}

/** Pick the largest visible element matching any selector in the list (comma-separated). */
export function queryBestTourTarget(selectorList: string): Element | null {
  if (typeof document === 'undefined') return null;
  const parts = selectorList
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const candidates: Element[] = [];
  for (const part of parts) {
    document.querySelectorAll(part).forEach((el) => candidates.push(el));
  }
  const visible = candidates.filter(isElementVisibleForTour);
  if (visible.length === 0) return null;
  return visible.sort((a, b) => {
    const ra = a.getBoundingClientRect();
    const rb = b.getBoundingClientRect();
    return rb.width * rb.height - ra.width * ra.height;
  })[0]!;
}