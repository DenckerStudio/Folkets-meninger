import Link from 'next/link';
import { DATA_CONTROLLER } from '@/lib/legal/controller';

type PublicContactEmailProps = {
  className?: string;
};

export function PublicContactEmail({ className }: PublicContactEmailProps) {
  return (
    <a className={className} href={`mailto:${DATA_CONTROLLER.contactEmail}`}>
      {DATA_CONTROLLER.contactEmail}
    </a>
  );
}

type PublicResponsibleBlockProps = {
  className?: string;
  contactClassName?: string;
};

/** Behandlingsansvarlig med navn og e-post for offentlige sider. */
export function PublicResponsibleBlock({
  className,
  contactClassName = 'font-medium text-brand underline',
}: PublicResponsibleBlockProps) {
  return (
    <p className={className}>
      {DATA_CONTROLLER.responsibleName} er behandlingsansvarlig. Kontakt:{' '}
      <PublicContactEmail className={contactClassName} />.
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