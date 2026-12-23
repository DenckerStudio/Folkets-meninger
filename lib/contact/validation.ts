import { z } from 'zod';
import { CONTACT_MESSAGE_CATEGORY_IDS, isContactMessageCategory } from '@/lib/contact/categories';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const contactPostBodySchema = z.object({
  name: z.string().trim().min(1, 'Oppgi navn.').max(80),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((value) => EMAIL_RE.test(value), 'Oppgi en gyldig e-postadresse.'),
  category: z
    .string()
    .trim()
    .refine(isContactMessageCategory, 'Ugyldig kategori.')
    .default('generelt'),
  subject: z.string().trim().max(200).optional().nullable(),
  message: z.string().trim().min(10, 'Meldingen må være minst 10 tegn.').max(4000),
  page_url: z.string().trim().max(500).optional().nullable(),
  capToken: z.string().min(1),
  company: z.string().optional(),
});

export type ContactPostBody = z.infer<typeof contactPostBodySchema>;