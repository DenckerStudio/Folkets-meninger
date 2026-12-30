/** Minimal Ollama /api/generate helpers (prod blog drafts; mirrors eval harness shape). */

export type OllamaGeneratePayload = {
  response?: string;
  thinking?: string;
  eval_count?: number;
  done_reason?: string;
};

export function resolveOllamaGenerateText(payload: OllamaGeneratePayload): string {
  const response = (payload.response ?? '').trim();
  if (response) return response;
  return (payload.thinking ?? '').trim();
}

export function resolveOllamaThinkFlag(envKey: string, defaultThink = false): boolean {
  const raw = process.env[envKey];
  if (raw === undefined || raw === '') return defaultThink;
  const v = raw.trim().toLowerCase();
  if (v === '1' || v === 'true' || v === 'yes') return true;
  if (v === '0' || v === 'false' || v === 'no') return false;
  return defaultThink;
}

export function buildOllamaGenerateBody(args: {
  model: string;
  prompt: string;
  think: boolean;
  stream?: boolean;
  numPredict?: number;
  temperature?: number;
  formatJson?: boolean;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: args.model,
    prompt: args.prompt,
    stream: args.stream ?? false,
    think: args.think,
  };
  if (args.formatJson) {
    body.format = 'json';
  }
  const options: Record<string, number> = {};
  if (args.numPredict !== undefined) options.num_predict = args.numPredict;
  if (args.temperature !== undefined) options.temperature = args.temperature;
  if (Object.keys(options).length > 0) body.options = options;
  return body;
}

export function ollamaEmptyResponseError(label: string, payload: OllamaGeneratePayload): Error {
  const evalCount = payload.eval_count ?? 'n/a';
  const doneReason = payload.done_reason ?? 'n/a';
  return new Error(`${label} empty response (eval_count=${evalCount}, done_reason=${doneReason})`);
}