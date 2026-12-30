/** Reference-counted body scroll lock for overlays (e.g. product tour). */

let lockCount = 0;
let capturedOverflow = '';

export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  if (lockCount === 0) {
    capturedOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  lockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.body.style.overflow = capturedOverflow;
    }
  };
}

export function resetBodyScrollLockForTests(): void {
  lockCount = 0;
  capturedOverflow = '';
}