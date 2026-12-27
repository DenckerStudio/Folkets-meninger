const GO_TEMPLATE_VARS = [
  'ConfirmationURL',
  'Token',
  'TokenHash',
  'SiteURL',
  'RedirectTo',
  'Email',
  'NewEmail',
  'OldEmail',
] as const;

export type GoTemplateSampleVars = Partial<Record<(typeof GO_TEMPLATE_VARS)[number], string>>;

const DEFAULT_SAMPLES: GoTemplateSampleVars = {
  SiteURL: 'https://www.folkets-meninger.no',
  Email: 'bruker@eksempel.no',
  NewEmail: 'ny@eksempel.no',
  ConfirmationURL:
    'https://supabase.example/auth/v1/verify?token=sample&type=magiclink&redirect_to=https%3A%2F%2Fwww.folkets-meninger.no',
  Token: '012345',
  TokenHash: 'sample-hash',
  RedirectTo: 'https://www.folkets-meninger.no/auth/login',
};

/** Minimal substitution for unit tests (not a full Go template engine). */
export function renderSupabaseEmailTemplateForTest(
  templateHtml: string,
  overrides: GoTemplateSampleVars = {},
): string {
  const vars = { ...DEFAULT_SAMPLES, ...overrides };
  let out = templateHtml;
  for (const key of GO_TEMPLATE_VARS) {
    const value = vars[key] ?? '';
    const dotted = new RegExp(`\\{\\{\\s*\\.${key}\\s*\\}\\}`, 'g');
    out = out.replace(dotted, value);
  }
  return out;
}

/** OTP must appear as one contiguous run (leading zeros preserved), not split across tags. */
export function assertOtpContiguousInHtml(html: string, otp: string): void {
  if (!html.includes(otp)) {
    throw new Error(`Expected rendered HTML to contain contiguous OTP "${otp}"`);
  }
  const splitAcrossTags = new RegExp(
    otp
      .split('')
      .map((d) => `(${d})`)
      .join('[^0-9]{0,20}<[^>]+>[^0-9]{0,20}'),
  );
  if (splitAcrossTags.test(html)) {
    throw new Error(`OTP "${otp}" appears split across HTML elements`);
  }
  const marked = html.match(/data-fm-auth-otp[^>]*>([^<]+)</);
  if (marked && marked[1] !== otp) {
    throw new Error(
      `data-fm-auth-otp block text is "${marked[1]}", expected exactly "${otp}"`,
    );
  }
}

export function assertPlainTextOtpContiguous(text: string, otp: string): void {
  const line = text
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l === otp);
  if (!line) {
    throw new Error(`Plain text should contain OTP "${otp}" alone on a line`);
  }
}