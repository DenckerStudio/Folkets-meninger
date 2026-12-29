import { isVagueSomeBody } from '@/lib/admin/publishing-studio/some-motor/blog-some-corpus';

const PROPOSER_RE =
  /\b(MDG|FrP|Høyre|SV|Rødt|Sp|Arbeiderpartiet|regjeringen|komitéen|representantforslag|prop\.|melding|justisdepartementet|klima- og miljødepartementet)\b/i;

const LAW_DEFINITION_ONLY_RE =
  /^.{0,120}(vareførselsloven|tollagerloven).{0,200}\.$/i;

export function rejectThinOrUnclearSomePost(body: string, relatedTitle?: string | null): string | null {
  const text = body.replace(/\s+/g, ' ').trim();
  if (!text) return 'Tom tekst.';
  const concreteProposal =
    PROPOSER_RE.test(text) &&
    text.length >= 75 &&
    /\b(forslag|forbud|tilrår|høring|innstilling|behandling)\b/i.test(text);
  if (!concreteProposal && isVagueSomeBody(text, relatedTitle)) {
    return 'Teksten sier for lite om hvem som foreslår hva og hva saken gjelder.';
  }
  if (LAW_DEFINITION_ONLY_RE.test(text) && !/\b(temu|shein|toll|ekspress|netthandel|representantforslag)\b/i.test(text)) {
    return 'Teksten forklarer bare en lov, ikke den konkrete saken.';
  }
  const hearingContext =
    /^høring om/i.test(relatedTitle ?? text) &&
    /\b(høring|høringsfrist|frist|innspill)\b/i.test(text);
  const institutionalActor =
    /\b(regjeringen|stortinget)\s+(vedtar|foreslår|åpner|behandler|hører)\b/i.test(text);
  if (
    !PROPOSER_RE.test(text) &&
    !/\b(stortinget|komiteen)\s+(skal|tilrår|åpner)\b/i.test(text) &&
    !hearingContext &&
    !institutionalActor
  ) {
    return 'Teksten sier ikke tydelig hvem som står bak forslaget eller høringen.';
  }
  if (/^representantforslag om/i.test(text) && text.length < 90 && !PROPOSER_RE.test(text)) {
    return 'Teksten navngir ikke avsender eller innhold i forslaget.';
  }
  if (/\bdermed\b/i.test(text) && !/\b(før|etter|innen|frist|til og med)\s+\d{1,2}\./i.test(text)) {
    return 'Teksten refererer til «dermed» uten å forklare tidsrom eller sammenheng.';
  }
  return null;
}