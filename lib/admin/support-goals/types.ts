export type SupportGoalRow = {
  id: string;
  title: string;
  description: string | null;
  target_amount_nok: number;
  period_start: string;
  period_end: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type SupportGoalInput = {
  title: string;
  description?: string | null;
  target_amount_nok: number;
  period_start?: string;
  period_end?: string | null;
  is_active?: boolean;
};