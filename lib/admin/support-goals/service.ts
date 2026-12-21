import { getServiceSupabase } from '@/lib/supabase';
import type { SupportGoalInput, SupportGoalRow } from '@/lib/admin/support-goals/types';

export async function listSupportGoals(): Promise<SupportGoalRow[]> {
  const service = getServiceSupabase();
  const { data, error } = await service
    .from('support_goals')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as SupportGoalRow[];
}

async function deactivateOtherActiveGoals(exceptId?: string): Promise<void> {
  const service = getServiceSupabase();
  let query = service.from('support_goals').update({ is_active: false }).eq('is_active', true);
  if (exceptId) {
    query = query.neq('id', exceptId);
  }
  const { error } = await query;
  if (error) throw error;
}

export async function createSupportGoal(
  input: SupportGoalInput,
  adminUserId: string,
): Promise<SupportGoalRow> {
  const service = getServiceSupabase();
  if (input.is_active) {
    await deactivateOtherActiveGoals();
  }

  const { data, error } = await service
    .from('support_goals')
    .insert({
      title: input.title,
      description: input.description ?? null,
      target_amount_nok: input.target_amount_nok,
      period_start: input.period_start ?? new Date().toISOString(),
      period_end: input.period_end ?? null,
      is_active: input.is_active ?? false,
      created_by: adminUserId,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as SupportGoalRow;
}

export async function updateSupportGoal(
  id: string,
  input: Partial<SupportGoalInput>,
): Promise<SupportGoalRow> {
  const service = getServiceSupabase();
  if (input.is_active) {
    await deactivateOtherActiveGoals(id);
  }

  const patch: Record<string, unknown> = {};
  if (input.title !== undefined) patch.title = input.title;
  if (input.description !== undefined) patch.description = input.description;
  if (input.target_amount_nok !== undefined) patch.target_amount_nok = input.target_amount_nok;
  if (input.period_start !== undefined) patch.period_start = input.period_start;
  if (input.period_end !== undefined) patch.period_end = input.period_end;
  if (input.is_active !== undefined) patch.is_active = input.is_active;

  const { data, error } = await service
    .from('support_goals')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data as SupportGoalRow;
}

export async function deleteSupportGoal(id: string): Promise<void> {
  const service = getServiceSupabase();
  const { error } = await service.from('support_goals').delete().eq('id', id);
  if (error) throw error;
}