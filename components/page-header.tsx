import { cn } from '@/lib/utils';

type PageHeaderProps = {
  title: string;
  description?: string;
  className?: string;
  descriptionClassName?: string;
  /** When true, hides description below the `md` breakpoint (page-specific compact layouts). */
  hideDescriptionOnMobile?: boolean;
  as?: 'h1' | 'h2';
};

export function PageHeader({
  title,
  description,
  className,
  descriptionClassName,
  hideDescriptionOnMobile = false,
  as: Tag = 'h1',
}: PageHeaderProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <Tag className="text-2xl font-bold tracking-tight text-foreground">{title}</Tag>
      {description ? (
        <p
          className={cn(
            'text-muted-foreground',
            hideDescriptionOnMobile && 'max-md:hidden',
            descriptionClassName,
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
