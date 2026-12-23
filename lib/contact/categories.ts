/** Values accepted by POST /api/contact (DB CHECK in `contact_messages`). */
export const CONTACT_MESSAGE_CATEGORY_IDS = [
  'generelt',
  'sporsmal',
  'feil',
  'presse',
  'samarbeid',
  'annet',
] as const;

export type ContactMessageCategoryId = (typeof CONTACT_MESSAGE_CATEGORY_IDS)[number];

const CATEGORY_SET = new Set<string>(CONTACT_MESSAGE_CATEGORY_IDS);

export function isContactMessageCategory(value: string): value is ContactMessageCategoryId {
  return CATEGORY_SET.has(value);
}

export const CONTACT_MESSAGE_CATEGORY_OPTIONS: ReadonlyArray<{
  value: ContactMessageCategoryId;
  label: string;
}> = [
  { value: 'generelt', label: 'Generelt' },
  { value: 'sporsmal', label: 'Spørsmål' },
  { value: 'feil', label: 'Feil eller mangel' },
  { value: 'presse', label: 'Presse' },
  { value: 'samarbeid', label: 'Samarbeid' },
  { value: 'annet', label: 'Annet' },
];

export function contactMessageCategoryLabel(category: ContactMessageCategoryId): string {
  const match = CONTACT_MESSAGE_CATEGORY_OPTIONS.find((item) => item.value === category);
  return match?.label ?? category;
}