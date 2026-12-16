import { z } from 'zod';
import { evaluateFreshness } from '@/lib/freshness/evaluate';
import type { FreshnessDecisionFacts } from '@/lib/freshness/types';

const isoDateTimeSchema = z
  .string()
  .trim()
  .datetime({ offset: true, message: 'Må være ISO-8601 med tidssone' });

export const freshnessCheckItemSchema = z
  .object({
    kind: z.enum(['issue', 'hearing', 'topic']),
    id: z.string().trim().min(1).max(200),
    last_activity_at: isoDateTimeSchema,
    related_new_item_at: isoDateTimeSchema.nullable().optional(),
    passes_research_threshold: z.boolean().optional(),
    latest_opinion_at: isoDateTimeSchema.nullable().optional(),
  })
  .strict();

export const freshnessCheckBodySchema = z
  .object({
    items: z.array(freshnessCheckItemSchema).min(1).max(100),
  })
  .strict();

export type FreshnessCheckItem = z.infer<typeof freshnessCheckItemSchema>;
export type FreshnessCheckBody = z.infer<typeof freshnessCheckBodySchema>;

export type FreshnessCheckResultItem = {
  id: string;
  allowed: boolean;
  reason: ReturnType<typeof evaluateFreshness>['reason'];
  exception?: ReturnType<typeof evaluateFreshness>['exception'];
};

export function parseFreshnessCheckBody(
  body: unknown,
): { ok: true; input: FreshnessCheckBody } | { ok: false; status: 400; error: string } {
  const parsed = freshnessCheckBodySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, status: 400, error: 'Ugyldig body' };
  }
  return { ok: true, input: parsed.data };
}

export function runFreshnessCheckBatch(
  items: FreshnessCheckItem[],
  now: Date = new Date(),
): FreshnessCheckResultItem[] {
  return items.map((item) => {
    const facts: FreshnessDecisionFacts = {
      last_activity_at: item.last_activity_at,
      related_new_item_at: item.related_new_item_at ?? null,
      passes_research_threshold: item.passes_research_threshold,
      latest_opinion_at: item.latest_opinion_at ?? null,
    };
    const decision = evaluateFreshness(facts, now);
    return {
      id: item.id,
      allowed: decision.allowed,
      reason: decision.reason,
      exception: decision.exception,
    };
  });
}