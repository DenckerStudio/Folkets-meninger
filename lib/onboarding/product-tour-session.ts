export const PRODUCT_TOUR_INDEX_STORAGE_KEY = 'fm.product-tour.index';

export function readPersistedTourIndex(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PRODUCT_TOUR_INDEX_STORAGE_KEY);
    if (raw == null) return null;
    const n = Number.parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  } catch {
    return null;
  }
}

export function writePersistedTourIndex(index: number) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(PRODUCT_TOUR_INDEX_STORAGE_KEY, String(index));
  } catch {
    // ignore
  }
}

export function clearPersistedTourIndex() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PRODUCT_TOUR_INDEX_STORAGE_KEY);
  } catch {
    // ignore
  }
}