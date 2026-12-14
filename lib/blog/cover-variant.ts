export type BlogCoverVariant = 0 | 1 | 2;

/** Stable visual variant from slug (sum of char codes mod 3). Empty slug → 0. */
export function blogCoverVariant(slug: string): BlogCoverVariant {
  if (!slug) return 0;
  let sum = 0;
  for (let i = 0; i < slug.length; i++) {
    sum += slug.charCodeAt(i);
  }
  return (sum % 3) as BlogCoverVariant;
}

export type BlogCoverVariantStyle = {
  backgroundColor: string;
  color: string;
  borderColor: string | null;
};

export function blogCoverVariantStyle(variant: BlogCoverVariant): BlogCoverVariantStyle {
  switch (variant) {
    case 0:
      return { backgroundColor: '#00205b', color: '#ffffff', borderColor: null };
    case 1:
      return { backgroundColor: '#ba0c2f', color: '#ffffff', borderColor: null };
    case 2:
      return { backgroundColor: '#ffffff', color: '#00205b', borderColor: '#00205b' };
    default: {
      const _exhaustive: never = variant;
      return _exhaustive;
    }
  }
}