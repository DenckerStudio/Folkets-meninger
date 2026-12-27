import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { AuthSupabaseOtpTemplateId } from './subjects';
import { AUTH_SUPABASE_OTP_TEMPLATE_IDS } from './subjects';

export const GOTRUE_MAILER_TEMPLATE_URL_PATH = '/gotrue-mailer-templates';

const TEMPLATE_DIR = path.join(process.cwd(), 'supabase/templates/auth');

export function isAuthSupabaseOtpTemplateFilename(
  filename: string,
): filename is `${AuthSupabaseOtpTemplateId}.html` {
  if (!filename.endsWith('.html')) {
    return false;
  }
  const id = filename.slice(0, -'.html'.length);
  return (AUTH_SUPABASE_OTP_TEMPLATE_IDS as readonly string[]).includes(id);
}

export function authSupabaseOtpTemplatePath(templateId: AuthSupabaseOtpTemplateId): string {
  return path.join(TEMPLATE_DIR, `${templateId}.html`);
}

export async function readAuthSupabaseOtpTemplateHtml(
  templateId: AuthSupabaseOtpTemplateId,
): Promise<string> {
  return readFile(authSupabaseOtpTemplatePath(templateId), 'utf8');
}

export function gotrueMailerTemplatePublicUrl(
  baseUrl: string,
  templateId: AuthSupabaseOtpTemplateId,
): string {
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}${GOTRUE_MAILER_TEMPLATE_URL_PATH}/${templateId}.html`;
}