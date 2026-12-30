import type { ProductTourPlacement } from '@/lib/onboarding/product-tour-config';

export type PopoverRect = { top: number; left: number; width: number; height: number };

const GAP = 16;
const MARGIN = 16;

function rectsOverlap(a: PopoverRect, b: PopoverRect): boolean {
  return !(
    a.left + a.width < b.left ||
    b.left + b.width < a.left ||
    a.top + a.height < b.top ||
    b.top + b.height < a.top
  );
}

function placeForSide(
  target: PopoverRect,
  size: { width: number; height: number },
  side: ProductTourPlacement,
): { top: number; left: number } {
  switch (side) {
    case 'right':
      return { top: target.top, left: target.left + target.width + GAP };
    case 'left':
      return { top: target.top, left: target.left - size.width - GAP };
    case 'bottom':
      return {
        top: target.top + target.height + GAP,
        left: target.left + target.width / 2 - size.width / 2,
      };
    case 'top':
      return {
        top: target.top - size.height - GAP,
        left: target.left + target.width / 2 - size.width / 2,
      };
    default: {
      const exhaustive: never = side;
      throw new Error(`Unknown placement: ${exhaustive}`);
    }
  }
}

function clampToViewport(
  top: number,
  left: number,
  size: { width: number; height: number },
  vw: number,
  vh: number,
): { top: number; left: number } {
  return {
    top: Math.min(Math.max(MARGIN, top), vh - size.height - MARGIN),
    left: Math.min(Math.max(MARGIN, left), vw - size.width - MARGIN),
  };
}

function candidateOrder(
  preferred: ProductTourPlacement,
  preferSideOnDesktop: boolean,
): ProductTourPlacement[] {
  const sides: ProductTourPlacement[] = preferSideOnDesktop
    ? ['right', 'left', 'top', 'bottom']
    : ['top', 'bottom', 'right', 'left'];
  const rest = sides.filter((s) => s !== preferred);
  return [preferred, ...rest];
}

/** Collision-aware popover position (flip order, then shift within viewport). */
export function computePopoverPosition(options: {
  target: PopoverRect | null;
  size: { width: number; height: number };
  placement: ProductTourPlacement;
  viewport: { width: number; height: number };
  avoidTargetOverlap: boolean;
  preferSideOnDesktop: boolean;
}): { top: number; left: number } {
  const { target, size, placement, viewport, avoidTargetOverlap, preferSideOnDesktop } = options;
  const { width: vw, height: vh } = viewport;

  if (!target) {
    return clampToViewport((vh - size.height) / 2, (vw - size.width) / 2, size, vw, vh);
  }

  const order = candidateOrder(placement, preferSideOnDesktop);
  let best: { top: number; left: number } | null = null;

  for (const side of order) {
    const raw = placeForSide(target, size, side);
    const clamped = clampToViewport(raw.top, raw.left, size, vw, vh);
    const popRect: PopoverRect = {
      top: clamped.top,
      left: clamped.left,
      width: size.width,
      height: size.height,
    };
    const overlaps = rectsOverlap(popRect, target);
    if (!avoidTargetOverlap || !overlaps) {
      return clamped;
    }
    if (!best) best = clamped;
  }

  if (best) {
    const popRect: PopoverRect = {
      top: best.top,
      left: best.left,
      width: size.width,
      height: size.height,
    };
    if (avoidTargetOverlap && rectsOverlap(popRect, target)) {
      const above = target.top - size.height - GAP;
      if (above >= MARGIN) {
        return clampToViewport(above, (vw - size.width) / 2, size, vw, vh);
      }
      return clampToViewport(
        Math.min(vh - size.height - MARGIN, target.top + target.height + GAP * 2),
        (vw - size.width) / 2,
        size,
        vw,
        vh,
      );
    }
    return best;
  }

  return clampToViewport(target.top + target.height + GAP, MARGIN, size, vw, vh);
}