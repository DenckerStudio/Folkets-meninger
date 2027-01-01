import { cn } from '@/lib/utils';

type ProfileCardProps = {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
};

export function ProfileCard({ title, description, children, className, ariaLabel }: ProfileCardProps) {
  return (
    <section
      aria-label={ariaLabel}
      className={cn(
        'min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6',
        className,
      )}
    >
      {(title || description) && (
        <header>
          {title ? <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">{title}</h3> : null}
          {description ? (
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </header>
      )}
      {children}
    </section>
  );
}
