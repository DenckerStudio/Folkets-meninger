'use client';

import { useState } from 'react';
import { WeeklyNewsletterBuilder } from '@/components/admin/publishing-studio/weekly-newsletter-builder';
import { ShortLinkCopyButton } from '@/components/admin/publishing-studio/short-link-copy-button';
import type { PublishingStudioCapabilities } from '@/lib/admin/publishing-studio/integration-status';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const E2E_DRAFT_ID = '22222222-2222-4222-8222-222222222222';

type Props = {
  capabilities: PublishingStudioCapabilities;
};

export function PubliseringsstudioFlowE2eHarness({ capabilities }: Props) {
  const [linkUrl, setLinkUrl] = useState('https://www.folkets-meninger.no/blogg/e2e-demo');
  const [postizMessage, setPostizMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sendPostiz = async () => {
    setBusy(true);
    setPostizMessage(null);
    try {
      const res = await fetch(`/api/e2e/publiseringsstudio-flow/some-drafts/${E2E_DRAFT_ID}/postiz`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'draft' }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setPostizMessage(json.error ?? 'Postiz-kall feilet.');
        return;
      }
      setPostizMessage(json.message ?? 'Sendt til Postiz.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8 p-4" lang="nb-NO" data-testid="publiseringsstudio-flow-e2e">
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-foreground">Ukens nyhetsbrev (mal)</h2>
        <WeeklyNewsletterBuilder
          capabilities={{
            ...capabilities,
            newsletter: {
              ...capabilities.newsletter,
              listmonkSyncAvailable: true,
            },
          }}
          apiPaths={{
            weeklyGenerate: '/api/e2e/publiseringsstudio-flow/weekly-newsletter/generate',
            newsletterDrafts: '/api/e2e/publiseringsstudio-flow/newsletter-drafts',
            newsletterDraft: (id) =>
              `/api/e2e/publiseringsstudio-flow/newsletter-drafts/${encodeURIComponent(id)}`,
            weeklyListmonk: '/api/e2e/publiseringsstudio-flow/weekly-newsletter/listmonk-disabled',
          }}
        />
      </section>

      <section className="space-y-3 rounded-xl border border-border p-4">
        <h2 className="text-lg font-semibold text-foreground">SoMe → Postiz (mock)</h2>
        <Button
          type="button"
          className="min-h-11"
          disabled={busy}
          onClick={() => void sendPostiz()}
          data-testid="flow-postiz-send"
        >
          Send godkjent utkast til Postiz
        </Button>
        {postizMessage ? (
          <p className="text-sm text-muted-foreground" role="status" data-testid="flow-postiz-status">
            {postizMessage}
          </p>
        ) : null}
      </section>

      <section className="space-y-3 rounded-xl border border-border p-4">
        <h2 className="text-lg font-semibold text-foreground">Shlink</h2>
        <Input
          value={linkUrl}
          onChange={(event) => setLinkUrl(event.target.value)}
          aria-label="Lenke til kortlenke"
        />
        <ShortLinkCopyButton
          longUrl={linkUrl}
          apiBase="/api/e2e/publiseringsstudio-flow/shlink"
          tags={['e2e', 'publiseringsstudio']}
        />
      </section>
    </div>
  );
}