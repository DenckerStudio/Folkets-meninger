import type { SiteFeedbackCategory, SiteFeedbackStatus } from '@/lib/admin/site-feedback/constants';

export type SiteFeedbackAdminRow = {
  id: string;
  created_at: string;
  name: string | null;
  email: string;
  category: SiteFeedbackCategory;
  message: string;
  page_path: string | null;
  status: SiteFeedbackStatus;
  handled_at: string | null;
  handled_by: string | null;
};

export type SiteFeedbackListResult = {
  items: SiteFeedbackAdminRow[];
  page: number;
  pageSize: number;
  total: number;
};