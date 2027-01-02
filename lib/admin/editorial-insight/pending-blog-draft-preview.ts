/** Deterministic, read-only first manuscript. This is NOT a CMS draft payload.
 * Only accepts the fresh server-side #707 review, never client-submitted evidence.
 * No generation, persistence, external search, or publication. */
import type { PendingBlogCaseReview } from './pending-case-review';
import type { CreateBlogDraftInput } from '@/lib/blog/service';
import { BLOG_EXCERPT_MAX, BLOG_TITLE_MAX } from '@/lib/blog/text-limits';
import { parseCanonicalDocumentRef } from '@/lib/blog/post-update-document-ref';
import { draftEvidenceSha256 } from '@/lib/polls/draft-evidence-contract';
import { getStortingetSakUrl } from '@/lib/stortinget-horinger';

type Citation = 1 | 2;
type Source = NonNullable<CreateBlogDraftInput['sources']>[number] & {index:Citation};
type CitedText = {text:string; citations:readonly Citation[]};
const flags={reviewRequired:true,canCreateDraft:false,canPublish:false,autoGenerate:false,aiUsed:false} as const;
export type PendingBlogDraftPreview =
  | ({ok:false; reason:'candidate_held'|'source_expired_or_invalid'} & typeof flags)
  | ({
    ok:true;
    mode:'deterministic_manuscript_preview';
    title:string;
    excerpt:CitedText;
    context:CitedText;
    proposals:readonly {text:string; citation:2; quoteSha256:string}[];
    limitations:readonly string[];
    sources:readonly Source[];
    checkedAt:string;
  } & typeof flags);

const SHA=/^[a-f0-9]{64}$/u;
const MAX_REVIEW_AGE=5*60_000;
const invalid=():PendingBlogDraftPreview=>({ok:false,reason:'source_expired_or_invalid',...flags});

export function buildPendingBlogDraftPreview(review:PendingBlogCaseReview,now:Date):PendingBlogDraftPreview {
  if(!review.ok) return {ok:false,reason:'candidate_held',...flags};
  const time=now.getTime(),checked=Date.parse(review.verifiedAt),until=Date.parse(review.validUntil);
  const ref=parseCanonicalDocumentRef(review.reference);
  if(!ref || ref.kind!=='dokument_8' || ref.suffix!=='S' || ref.sessionStart<2000 ||
      ref.sessionEnd!==ref.sessionStart+1 || !Number.isSafeInteger(ref.number) || ref.number<1 ||
      !Number.isFinite(time) || !Number.isFinite(checked) || !Number.isFinite(until) ||
      checked>time || time-checked>MAX_REVIEW_AGE || until<=time || until>checked+86_400_000 ||
      review.reviewRequired!==true || review.canCreateDraft!==false || review.canPublish!==false ||
      review.autoGenerate!==false || review.sourceRole!=='proposer_requests_only' ||
      review.thematicCoverage!=='requires_editorial_review' ||
      !/^[1-9]\d{0,11}$/u.test(review.caseId) ||
      review.candidateEventKey!=='sak-forklart:'+review.caseId ||
      review.officialCaseUrl!==getStortingetSakUrl(review.caseId) ||
      !SHA.test(review.sourceSha256) || !SHA.test(review.caseScopeSha256) ||
      !review.officialTitle.trim() || review.officialTitle.length>500 ||
      /[\u0000-\u001f\u007f]/u.test(review.officialTitle) ||
      review.items.length<1 || review.items.length>24) return invalid();

  // Exact export identity is also bound into every upstream proposal-item ID.
  const exportId='dok8-'+ref.sessionStart+String(ref.sessionEnd).slice(2)+'-'+String(ref.number).padStart(3,'0')+'s';
  // The official index may use a different zero-padding; it must denote the
  // same reference and be identical to the reviewed item identities.
  const url=/^https:\/\/data\.stortinget\.no\/eksport\/publikasjon\?publikasjonid=(dok8-\d{6}-\d{1,4}s)&format=html$/u.exec(review.sourceUrl);
  const normalizedExport=(v:string)=>v.replace(/-(\d+)s$/u,(_,n:string)=>'-'+Number(n)+'s');
  if(!url || normalizedExport(url[1]!)!==normalizedExport(exportId)) return invalid();
  const seen=new Set<string>();
  let previousEnd=-1;
  const proposals: {text:string;citation:2;quoteSha256:string}[]=[];
  for(const item of review.items){
    if(item.atomicity!=='requires_editor_review' || !/^Stortinget ber regjeringen,?\s+\S/u.test(item.quote) ||
        !item.quote.endsWith('.') || item.quote.length>2400 || /[\u0000-\u001f\u007f]/u.test(item.quote) ||
        !Number.isSafeInteger(item.startUtf16) || !Number.isSafeInteger(item.endUtf16) ||
        item.startUtf16<=previousEnd || item.startUtf16<0 || item.endUtf16>250_000 ||
        item.endUtf16-item.startUtf16!==item.quote.length ||
        draftEvidenceSha256(item.quote)!==item.quoteSha256 || seen.has(item.quoteSha256) ||
        item.id!==url[1]+':'+review.sourceSha256+':'+item.quoteSha256) return invalid();
    seen.add(item.quoteSha256);
    previousEnd=item.endUtf16;
    proposals.push({text:item.quote,citation:2,quoteSha256:item.quoteSha256});
  }
  const title='Hva foreslås i '+review.reference+'?';
  const excerpt='Saken er under behandling i Stortinget. Her er hva forslagsstillerne faktisk ber om i originaldokumentet, og hva som ennå ikke er avklart i denne gjennomgangen.';
  if(title.length>BLOG_TITLE_MAX || excerpt.length>BLOG_EXCERPT_MAX) return invalid();
  return {
    ok:true,...flags,mode:'deterministic_manuscript_preview',title,
    excerpt:{text:excerpt,citations:[1,2]},
    context:{text:'Saken er registrert hos Stortinget som «'+review.officialTitle+'». Ved kildekontrollen var saken under behandling. Ordlyden nedenfor er hentet fra '+review.reference+'. Dette er forslagsstillernes anmodninger, ikke vedtatt politikk.',citations:[1,2]},
    proposals,
    limitations:[
      'Denne gjennomgangen fastslår ikke hva som er gjeldende lov, når eventuelle endringer kan tre i kraft eller hva Stortingets endelige beslutning blir.',
      'Dokumentet alene gir ikke et kontrollert grunnlag for å beskrive hvem som berøres, beregne kostnader eller slå fast praktiske virkninger.',
      'Vi har ikke kontrollert uavhengige argumenter for og mot i denne gjennomgangen. Forslagene er heller ikke nødvendigvis avgrenset til ett tiltak per avsnitt.',
    ],
    sources:[
      {index:1,label:'Stortinget – sak '+review.caseId,url:review.officialCaseUrl},
      {index:2,label:'Stortinget – '+review.reference+' (originaldokument)',url:review.sourceUrl},
    ],
    checkedAt:review.verifiedAt,
  };
}
