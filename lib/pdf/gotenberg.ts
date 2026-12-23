import { GOTENBERG_TIMEOUT_MS, PDF_UNAVAILABLE_MESSAGE, getGotenbergBaseUrl } from '@/lib/pdf/config';

export type GotenbergPdfResult =
  | { ok: true; pdf: Uint8Array }
  | { ok: false; status: 503; message: string };

export async function convertHtmlToPdf(html: string): Promise<GotenbergPdfResult> {
  const baseUrl = getGotenbergBaseUrl();
  if (!baseUrl) {
    return { ok: false, status: 503, message: PDF_UNAVAILABLE_MESSAGE };
  }

  const form = new FormData();
  form.append('files', new Blob([html], { type: 'text/html; charset=utf-8' }), 'index.html');
  form.append('preferCssPageSize', 'true');
  form.append('printBackground', 'true');
  form.append('marginTop', '0');
  form.append('marginBottom', '0');
  form.append('marginLeft', '0');
  form.append('marginRight', '0');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GOTENBERG_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/forms/chromium/convert/html`, {
      method: 'POST',
      body: form,
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: 503, message: PDF_UNAVAILABLE_MESSAGE };
    }
    const buffer = await res.arrayBuffer();
    if (!buffer.byteLength) {
      return { ok: false, status: 503, message: PDF_UNAVAILABLE_MESSAGE };
    }
    return { ok: true, pdf: new Uint8Array(buffer) };
  } catch {
    return { ok: false, status: 503, message: PDF_UNAVAILABLE_MESSAGE };
  } finally {
    clearTimeout(timeout);
  }
}