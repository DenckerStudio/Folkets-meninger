import type { ContactMessageCategory, ContactMessageStatus } from '@/lib/admin/contact-messages/constants';

export type ContactMessageAdminRow = {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  email: string;
  category: ContactMessageCategory;
  subject: string | null;
  message: string;
  page_url: string | null;
  status: ContactMessageStatus;
  admin_notes: string | null;
};

export type ContactMessageListResult = {
  items: ContactMessageAdminRow[];
  page: number;
  pageSize: number;
  total: number;
};