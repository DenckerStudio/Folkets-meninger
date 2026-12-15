import { postN8nWebhook, triggerN8nWebhook } from '@/lib/n8n/trigger-webhook';
import {
  WAKEUP_REPORT_N8N_WEBHOOK_PATH,
} from '@/lib/research/wakeup-reports/constants';

export type WakeupReportWebhookPayload = {
  request_id: string;
  tema_id: string;
  tema: string;
  signal_ids: string[];
  andel_per_standpunkt: Record<string, number>;
  antall_kommentarer: number;
  engasjement: number;
};

export function getWakeupReportWebhookUrl(): string | null {
  const baseUrl = process.env.N8N_RESEARCH_WEBHOOK_BASE?.replace(/\/+$/, '');
  if (!baseUrl) return null;
  return `${baseUrl}/${WAKEUP_REPORT_N8N_WEBHOOK_PATH}`;
}

export function getWakeupReportWebhookToken(): string | undefined {
  return process.env.N8N_RESEARCH_WEBHOOK_TOKEN?.trim();
}

export function triggerWakeupReportWebhook(payload: WakeupReportWebhookPayload): boolean {
  return triggerN8nWebhook({
    kind: 'wakeup-report',
    url: getWakeupReportWebhookUrl() ?? undefined,
    body: payload,
    webhookToken: getWakeupReportWebhookToken(),
  });
}

export async function postWakeupReportWebhook(
  payload: WakeupReportWebhookPayload,
): Promise<boolean> {
  const url = getWakeupReportWebhookUrl();
  if (!url) return false;
  return postN8nWebhook(
    url,
    payload,
    'wakeup-report',
    undefined,
    undefined,
    getWakeupReportWebhookToken(),
  );
}