'use client';

import { useId, useState } from 'react';
import { Calculator, ExternalLink, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { CONTEXT_MODULE_ANCHOR, pensionContributionExample, type ContextModule } from '@/lib/sak/contextual-module';
import { useContextModuleValidity } from './use-context-module-validity';

const money = (ore: number) => new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 2 }).format(ore / 100) + ' kr';
const date = (value: number) => new Intl.DateTimeFormat('nb-NO', { dateStyle: 'medium', timeZone: 'Europe/Oslo' }).format(value);

export function SakContextualModule({ module }: { module: ContextModule }) {
  const valid = useContextModuleValidity(module.expiresAtMs);
  const { review } = module;
  const [draft, setDraft] = useState(String(review.example));
  const [amount, setAmount] = useState(String(review.example));
  const [invalid, setInvalid] = useState(false);
  const id = useId();
  const result = pensionContributionExample(review, amount);
  function apply() {
    const next = pensionContributionExample(review, draft);
    setInvalid(!next);
    if (next) setAmount(String(next.earnings));
  }
  if (!valid || !result) return null;
  const cards = [
    { label: 'Dagens minimum', rate: review.currentPercent, ore: result.currentOre },
    { label: 'Foreslått minimum hvis det innføres', rate: review.proposedPercent, ore: result.proposedOre },
  ];
  return (
    <section id={CONTEXT_MODULE_ANCHOR} aria-labelledby={id + '-title'} data-fm-rybbit-block="" className="rr-block scroll-mt-below-sak-tabs rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5">
      <div className="space-y-2">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Calculator className="size-4" aria-hidden /> Frivillig regneeksempel</p>
        <h2 id={id + '-title'} className="text-xl font-semibold tracking-tight">Hva betyr dette for meg?</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">Forslag {review.point} i {review.reference} ber regjeringen øke minstesatsen for obligatorisk tjenestepensjon fra 2 til 4 %. Forslaget er ikke vedtatt. Eksempelet viser arbeidsgivers årlige innskudd i en innskuddsordning som omfattes av minstekravet.</p>
      </div>
      <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-3">
        <label htmlFor={id + '-earnings'} className="block text-sm font-medium">Årslønn som inngår i innskuddsgrunnlaget (kr)</label>
        <p id={id + '-help'} className="text-xs text-muted-foreground">500 000 kr er et fiktivt eksempel. Du kan prøve eget eller fiktivt beløp; tallet og beregningen lagres eller sendes ikke.</p>
        <div className="flex flex-wrap gap-2">
          <Input id={id + '-earnings'} type="text" inputMode="numeric" autoComplete="off" value={draft}
            aria-describedby={id + '-help' + (invalid ? ' ' + id + '-error' : '')} aria-invalid={invalid}
            onChange={event => { setDraft(event.target.value); setInvalid(false); }}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); apply(); } }}
            className="min-w-0 flex-1 tabular-nums" />
          <Button type="button" variant="outline" onClick={apply}>Beregn</Button>
        </div>
        {invalid ? <p role="alert" id={id + '-error'} className="text-sm text-destructive">Bruk et helt, ikke-negativt kronebeløp (opptil 12 sifre).</p> : null}
        <Button variant="link" type="button" className="h-auto px-0 text-xs" onClick={() => { setDraft(String(review.example)); setAmount(String(review.example)); setInvalid(false); }}>Tilbakestill eksempel</Button>
      </div>
      <div aria-live="polite" aria-atomic="true" className="space-y-3">
        <p className="text-sm text-muted-foreground">Beregnet grunnlag: <span className="font-medium text-foreground tabular-nums">{money(result.basis * 100)}</span>{result.earnings > result.cap ? ' (avgrenset til 12 G)' : ''}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {cards.map(card => <div key={card.label} className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <p className="text-sm font-medium text-muted-foreground min-h-10">{card.label}</p>
            <p className="text-2xl font-semibold tabular-nums">{money(card.ore)}</p>
            <p className="text-sm font-medium">{card.rate} % av grunnlaget</p>
            <div aria-hidden className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-brand/70" style={{ width: card.rate / review.proposedPercent * 100 + '%' }} /></div>
          </div>)}
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-muted/40 p-4">
          <span className="text-sm font-medium">Forskjell i årlig arbeidsgiverinnskudd ved minstesatsene</span>
          <strong className="text-xl tabular-nums">{money(result.differenceOre)}</strong>
        </div>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">Gjelder dekket privat sektor med innskuddspensjon, fra 0 til 12 G. Hvis ordningen din allerede har en høyere sats, kan endringen være mindre eller ingen. Dette er ikke din lønn etter skatt, pensjonsutbetaling eller en prognose for pensjon. Et eventuelt vedtak om å be regjeringen endre reglene innfører ikke i seg selv en ny minstesats.</p>
      <QuietDisclosure title="Forutsetninger og kilder">
        <p className="text-sm text-muted-foreground">G = {money(review.g * 100)} fra 1. mai 2026; 12 G = {money(result.cap * 100)}. Forutsetter uendret grunnlag og ingen andre regelendringer. Kildesnapshot 2. jan. 2027. Saksstatus kontrollert {date(module.checkedAtMs)}.</p>
        <blockquote className="border-l-2 border-border pl-3 text-sm">{review.quote}</blockquote>
        <ul className="space-y-2 text-sm">
          {[[review.publicationUrl, 'Stortinget – forslagspunkt 8'], [review.governmentUrl, 'Regjeringen – dagens minstekrav'], [review.navUrl, 'NAV – grunnbeløpet']].map(([href, label]) =>
            <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand underline underline-offset-4">{label}<ExternalLink className="size-3" aria-hidden /></a></li>)}
        </ul>
      </QuietDisclosure>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="size-4 shrink-0" aria-hidden /> Regnestykket skjer kun i nettleseren din og påvirker ikke avstemningen.</p>
    </section>
  );
}
