import { PUBLIC_APP_URL, routes } from '@/lib/routes';
import type { WeeklyNewsletterDraft, WeeklyNewsletterSources } from '@/lib/admin/publishing-studio/weekly-newsletter/types';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sectionBlock(title: string, bodyHtml: string): string {
  return `
    <tr><td style="padding:24px 20px 8px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
      <h2 style="margin:0 0 12px;font-size:18px;line-height:1.35;color:#0f172a;">${escapeHtml(title)}</h2>
      <div style="font-size:15px;line-height:1.55;color:#334155;">${bodyHtml}</div>
    </td></tr>`;
}

export function buildWeeklyNewsletterSubject(sources: WeeklyNewsletterSources): string {
  const sakTitle = sources.ukensSak?.title?.trim();
  if (sakTitle) {
    return `Ukens Folkets Meninger — ${sakTitle.slice(0, 72)}`;
  }
  return 'Ukens Folkets Meninger';
}

export function buildWeeklyNewsletterPreheader(sources: WeeklyNewsletterSources): string {
  return `Sak, søk, folkemening og høringer — ${sources.windowLabel}`.slice(0, 120);
}

export function renderWeeklyNewsletterHtml(sources: WeeklyNewsletterSources): string {
  const blocks: string[] = [];

  if (sources.ukensSak) {
    const row = sources.ukensSak;
    blocks.push(
      sectionBlock(
        '1. Ukens viktigste sak',
        `<p style="margin:0 0 8px;"><strong>${escapeHtml(row.title)}</strong></p>
         <p style="margin:0;">${escapeHtml(row.daysLeftLabel ?? 'Se tidslinje i appen')} · <a href="${escapeHtml(row.href)}" style="color:#1d4ed8;">Åpne saken</a></p>`,
      ),
    );
  } else {
    blocks.push(
      sectionBlock(
        '1. Ukens viktigste sak',
        '<p style="margin:0;">Ingen tydelig avstemning i vinduet denne uken — sjekk <a href="' +
          escapeHtml(`${PUBLIC_APP_URL}${routes.saker}`) +
          '" style="color:#1d4ed8;">sakslisten</a>.</p>',
      ),
    );
  }

  const pages = sources.searchInsight.topPages
    .slice(0, 3)
    .map(
      (p) =>
        `<li>${escapeHtml(p.label)} — ${p.views.toLocaleString('nb-NO')} visninger <span style="color:#64748b;">(${escapeHtml(p.path)})</span></li>`,
    )
    .join('');
  const searches = sources.searchInsight.topSearches
    .slice(0, 3)
    .map((s) => `<li>«${escapeHtml(s.query)}» — ${s.count.toLocaleString('nb-NO')} søk</li>`)
    .join('');

  blocks.push(
    sectionBlock(
      '2. Hva folk lurte på',
      `<p style="margin:0 0 12px;">${escapeHtml(sources.searchInsight.whySummary)}</p>
       <p style="margin:0 0 4px;font-weight:600;">Topp sider</p>
       <ul style="margin:0 0 12px;padding-left:20px;">${pages || '<li>Ingen Rybbit-tall denne uken.</li>'}</ul>
       <p style="margin:0 0 4px;font-weight:600;">Topp søk</p>
       <ul style="margin:0;padding-left:20px;">${searches || '<li>Ingen søkelogg ennå.</li>'}</ul>`,
    ),
  );

  if (sources.ordVsHandling) {
    const o = sources.ordVsHandling;
    blocks.push(
      sectionBlock(
        '3. Ord vs. handling / Fra NRK Debatten',
        `<p style="margin:0 0 8px;"><strong>${escapeHtml(o.title)}</strong></p>
         <p style="margin:0 0 8px;">Utsagn ${escapeHtml(o.statementDate)} · Storting ${escapeHtml(o.voteDate)} (sak ${escapeHtml(o.issueId)})</p>
         <p style="margin:0 0 8px;">${escapeHtml(o.statementSummary)}</p>
         <p style="margin:0;"><a href="${escapeHtml(o.sourceUrl)}" style="color:#1d4ed8;">Kilde</a></p>`,
      ),
    );
  } else {
    blocks.push(
      sectionBlock(
        '3. Ord vs. handling / Fra NRK Debatten',
        '<p style="margin:0;">Ingen verifisert utkast med datoer klart denne uken.</p>',
      ),
    );
  }

  if (sources.folkMener) {
    const f = sources.folkMener;
    const dist =
      f.totalVotes !== null && f.jaPercent !== null
        ? `Nei ${f.neiPercent ?? 0} % · Blank ${f.blankPercent ?? 0} % · Ja ${f.jaPercent} % (${f.totalVotes.toLocaleString('nb-NO')} stemmer)`
        : f.disclaimer;
    blocks.push(
      sectionBlock(
        '4. Hva folk mener',
        `<p style="margin:0 0 8px;"><strong>${escapeHtml(f.title)}</strong></p>
         <p style="margin:0 0 8px;">${escapeHtml(dist)}</p>
         <p style="margin:0;"><a href="${escapeHtml(f.href)}" style="color:#1d4ed8;">Se saken</a></p>`,
      ),
    );
  } else {
    blocks.push(
      sectionBlock(
        '4. Hva folk mener',
        '<p style="margin:0;">Ingen aggregerte stemmer over terskelen denne uken.</p>',
      ),
    );
  }

  const hearingItems = sources.hearings
    .map(
      (h) =>
        `<li><strong>${escapeHtml(h.title)}</strong> — ${escapeHtml(h.deadlineLabel)}${
          h.committee ? ` (${escapeHtml(h.committee)})` : ''
        }${h.skriftligInnspillUrl ? ` · <a href="${escapeHtml(h.skriftligInnspillUrl)}" style="color:#1d4ed8;">Gi innspill</a>` : ''}</li>`,
    )
    .join('');

  blocks.push(
    sectionBlock(
      '5. Høringer med frist snart',
      `<ul style="margin:0;padding-left:20px;">${hearingItems || '<li>Ingen åpne høringer med frist i vinduet.</li>'}</ul>`,
    ),
  );

  return `<!DOCTYPE html>
<html lang="nb">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f8fafc;">
    <tr><td align="center" style="padding:16px 8px;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <tr><td style="padding:24px 20px;background:#1e3a5f;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
          <p style="margin:0;font-size:13px;color:#bfdbfe;letter-spacing:0.04em;text-transform:uppercase;">Folkets Meninger</p>
          <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Ukens Folkets Meninger</h1>
        </td></tr>
        <tr><td style="padding:8px 20px 0;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:13px;color:#64748b;">
          ${escapeHtml(sources.windowLabel)}
        </td></tr>
        ${blocks.join('')}
        <tr><td style="padding:24px 20px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;font-size:12px;line-height:1.5;color:#64748b;border-top:1px solid #e2e8f0;">
          Du mottar dette som utkast i Listmonk — ingenting sendes til abonnenter før manuell godkjenning.
          <a href="${escapeHtml(PUBLIC_APP_URL)}" style="color:#1d4ed8;">folkets-meninger.no</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function buildWeeklyNewsletterDraft(sources: WeeklyNewsletterSources): WeeklyNewsletterDraft {
  const html = renderWeeklyNewsletterHtml(sources);
  return {
    subject: buildWeeklyNewsletterSubject(sources),
    preheader: buildWeeklyNewsletterPreheader(sources),
    html,
    sections: {
      'ukens-sak': Boolean(sources.ukensSak),
      'hva-folk-lurte': true,
      'ord-vs-handling': Boolean(sources.ordVsHandling),
      'hva-folk-mener': Boolean(sources.folkMener),
      horinger: sources.hearings.length > 0,
    },
    sources,
  };
}