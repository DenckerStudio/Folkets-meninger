import { blogCoverVariant, blogCoverVariantStyle } from '@/lib/blog/cover-variant';
import { cn } from '@/lib/utils';

type BlogCardCoverProps = {
  title: string;
  category: string;
  slug: string;
  size?: 'card' | 'hero';
};

export function BlogCardCover({ title, category, slug, size = 'card' }: BlogCardCoverProps) {
  const variant = blogCoverVariant(slug);
  const style = blogCoverVariantStyle(variant);

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-full w-full flex-col justify-between overflow-hidden p-5',
        style.borderColor && 'border-2',
      )}
      style={{
        backgroundColor: style.backgroundColor,
        color: style.color,
        borderColor: style.borderColor ?? undefined,
      }}
    >
      <p className="text-xs font-semibold uppercase tracking-wide opacity-90">{category}</p>
      <p
        className={cn(
          'line-clamp-4 font-bold leading-snug',
          size === 'hero' ? 'text-2xl' : 'text-lg',
        )}
      >
        {title}
      </p>
      <p className="text-xs font-semibold uppercase tracking-wide opacity-80">Folkets meninger</p>
    </div>
  );
}