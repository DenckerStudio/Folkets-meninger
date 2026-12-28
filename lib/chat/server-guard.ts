import { NextResponse } from 'next/server';
import { isAiChatEnabled, isUserLlmAssistEnabled } from '@/lib/product/flags';

export const AI_CHAT_DISABLED_MESSAGE =
  'Chat er midlertidig utilgjengelig. Dette tas opp igjen senere.';

export function aiChatDisabledJsonResponse(): NextResponse {
  return NextResponse.json(
    { error: AI_CHAT_DISABLED_MESSAGE, chat_disabled: true },
    { status: 503 },
  );
}

/** Returnerer 503 når AI-chat er av — ellers null. */
export function blockIfAiChatDisabled(): NextResponse | null {
  if (!isAiChatEnabled()) {
    return aiChatDisabledJsonResponse();
  }
  return null;
}

export const AI_LLM_ASSIST_DISABLED_MESSAGE =
  'AI-hjelp er midlertidig utilgjengelig. Du kan fortsatt skrive og publisere selv.';

export function blockIfUserLlmAssistDisabled(): NextResponse | null {
  if (!isUserLlmAssistEnabled()) {
    return NextResponse.json(
      { error: AI_LLM_ASSIST_DISABLED_MESSAGE, llm_disabled: true },
      { status: 503 },
    );
  }
  return null;
}