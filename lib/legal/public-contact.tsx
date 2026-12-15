import Link from 'next/link';
import { DATA_CONTROLLER } from '@/lib/legal/controller';

type PublicResponsibleBlockProps = {
  className?: string;
  linkClassName?: string;
};

/** Behandlingsansvarlig med lenke til personvern-kontakt for offentlige sider. */
export function PublicResponsibleBlock({
  className,
  linkClassName = 'font-medium text-brand underline',
}: PublicResponsibleBlockProps) {
  return (
    <p className={className}>
      {DATA_CONTROLLER.responsibleName} er behandlingsansvarlig. Kontakt oss via{' '}
      <Link className={linkClassName} href={DATA_CONTROLLER.privacyContactPath}>
        kontaktskjemaet (personvern)
      </Link>
      .
    </p>
  );
}

type PrivacyInnspillLinkProps = {
  className?: string;
};

export function PrivacyInnspillLink({ className = 'font-medium text-brand underline' }: PrivacyInnspillLinkProps) {
  return (
    <Link className={className} href={DATA_CONTROLLER.privacyContactPath}>
      kontaktskjemaet for personvern
    </Link>
  );
}