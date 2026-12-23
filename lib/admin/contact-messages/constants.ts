import { CONTACT_MESSAGE_CATEGORY_IDS } from '@/lib/contact/categories';

export const CONTACT_MESSAGE_STATUSES = ['ny', 'lest', 'besvart', 'arkivert'] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];

export const CONTACT_MESSAGE_CATEGORIES = CONTACT_MESSAGE_CATEGORY_IDS;
export type ContactMessageCategory = (typeof CONTACT_MESSAGE_CATEGORIES)[number];

export function isContactMessageStatus(value: unknown): value is ContactMessageStatus {
  return typeof value === 'string' && (CONTACT_MESSAGE_STATUSES as readonly string[]).includes(value);
}

const STATUS_LABELS: Record<ContactMessageStatus, string> = {
  ny: 'Ny',
  lest: 'Lest',
  besvart: 'Besvart',
  arkivert: 'Arkivert',
};

export function contactMessageStatusLabel(status: ContactMessageStatus): string {
  return STATUS_LABELS[status];
}