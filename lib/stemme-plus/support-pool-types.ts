export type ActiveSupportPool = {
  goal_id: string;
  title: string;
  description: string | null;
  target_amount_nok: number;
  period_start: string;
  period_end: string | null;
  raised_nok: number;
  percent: number;
  remaining_nok: number;
};