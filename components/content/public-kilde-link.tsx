import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import {
  resolvePublicKildeLink,
  type ResolvedPublicKildeLink,
} from '@/lib/sources/public-kilde-link';
import { cn } from '@/lib/utils';

type PublicKildeLinkProps = {
  label: string;
  issueId?: string | null;
  hearingId?: string | null;
  storedUrl?: string | null;
  className?: string;
  linkClassName?: string;
};

function KildeAnchor({
  link,
  label,
  className,
}: {
  link: ResolvedPublicKildeLink;
  label: string;
  className?: string;
}) {
  const merged =
    'inline-flex min-h-11 items-center gap-1 font-medium text-brand hover:underline ' +
    (className ?? '');
  if (link.external) {
    return (
      <a href={link.href} target="_blank" rel="noopener noreferrer" className={merged}>
        {label}
        <span className="sr-only"> (åpnes i ny fane)</span>
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      </a>
    );
  }
  return (
    <Link href={link.href} className={merged}>
      {label}
    </Link>
  );
}

export function PublicKildeLink({
  label,
  issueId,
  hearingId,
  storedUrl,
  className,
  linkClassName,
}: PublicKildeLinkProps) {
  const link = resolvePublicKildeLink({ issueId, hearingId, storedUrl });
  if (!link) {
    return <span className={cn('text-sm text-muted-foreground', className)}>{label}</span>;
  }

  return (
    <p className={cn('text-sm', className)}>
      <span className="text-muted-foreground">Kilde: </span>
      <KildeAnchor link={link} label={label} className={linkClassName} />
    </p>
  );
}