import { cn } from '@/lib/utils';

type PageHeaderProps = {
  title: string;
  description?: string;
  className?: string;
  descriptionClassName?: string;
  as?: 'h1' | 'h2';
};

export function PageHeader({
  title,
  description,
  className,
  descriptionClassName,
  as: Tag = 'h1',
}: PageHeaderProps) {
  return (
    <div className={cn('space-y-2', className)}>
      <Tag className="text-2xl font-bold tracking-tight text-foreground max-md:text-xl">{title}</Tag>
      {description ? (
        <p className={cn('text-muted-foreground max-md:hidden', descriptionClassName)}>{description}</p>
      ) : null}
    </div>
  );
}
