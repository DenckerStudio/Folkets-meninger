/** Shared Supabase credential and PostgREST helpers for Folkets n8n workflows. */

export const FOLKETS_SUPABASE_CRED = 'Folkets Meninger Self-hosted';

export const FOLKETS_SUPABASE_REST = 'https://supabase.heyklever.app/rest/v1';

export const FOLKETS_APP_BASE = 'https://www.folkets-meninger.no';

export const FOLKETS_N8N_BASE = 'https://n8n.heyklever.app';

/** n8n Header Auth (header name X-FM-Webhook-Token) for POST folkets-ai-summary. */
export const FOLKETS_AI_SUMMARY_WEBHOOK_HEADER_CRED = 'FM AI Summary Webhook Token';

/** Separate Header Auth credentials (X-FM-Webhook-Token); never reuse the AI token. */
export const FOLKETS_HEARING_INNSPILL_WEBHOOK_HEADER_CRED = 'FM Hearing Innspill Webhook Token';
export const FOLKETS_PIPELINE_HEALTH_WEBHOOK_HEADER_CRED = 'FM Pipeline Health Webhook Token';

/** Placeholder — live n8n uses the central bge-m3 embed service (`POST …/api/embed`). */
export const FOLKETS_BGE_EMBED_URL = 'http://127.0.0.1:11435/api/embed';

export const FOLKETS_BGE_EMBED_MODEL = 'bge-m3';

export function rpcUrl(name: string): string {
  return `${FOLKETS_SUPABASE_REST}/rpc/${name}`;
}
