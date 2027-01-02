'use client';

import { useState, useSyncExternalStore } from 'react';
import { ArrowRight, BookOpen, CheckCircle2 } from 'lucide-react';
import { SurfaceCard } from '@/components/dashboard/surface-card';
import { Button } from '@/components/ui/button';
import { QuietDisclosure } from '@/components/ui/quiet-disclosure';
import { PollJourneyBackgroundSections } from '@/components/polls/poll-journey-background';
import { PollJourneyNav } from '@/components/polls/poll-journey-nav';
import { PollBallotDistributionBar, PollBallotDistributionBarDisplay } from '@/components/polls/poll-ballot-distribution-bar';
import { PollResultView } from '@/components/polls/poll-result-view';
import { pollChoiceLabel } from '@/lib/polls/labels';
import type { PollChoice, PollFylkeTotals } from '@/lib/polls/types';
import { POLL_JOURNEY_ANCHORS, pollJourneyLinks, presentPollJourneyBackground } from '@/lib/polls/poll-journey';

const exampleSummary = [
  'Gjeldende regel: Biblioteket i eksempelet stenger klokken 16 på hverdager. (Kilde: Fiktivt saksnotat, avsnitt 1).',
  'Forslag: To kvelder i uken skal biblioteket holde åpent til klokken 19 med bemanning. Forslaget er ikke vedtatt. (Kilde: Fiktivt saksnotat, avsnitt 2).',
  'Sakens omfang: Tiltaket kan gjøre det enklere for elever og arbeidstakere å bruke biblioteket etter skole og jobb. Forslaget skal finansieres innenfor eksisterende kulturbudsjett; omprioriteringens konsekvenser er ikke beregnet. (Kilde: Fiktivt saksnotat, avsnitt 3).',
  'Argument for – Forslag: Lengre åpningstid kan gi flere mulighet til å bruke biblioteket. (Kilde: Fiktivt saksnotat, avsnitt 4).',
  'Argument mot – Forslag: Bemanning om kvelden kan kreve at andre kulturtilbud omprioriteres. (Kilde: Fiktivt saksnotat, avsnitt 5).',
].join('\n\n');
const questions = [
  {
    prompt: 'Hva vil forslaget konkret endre dersom det innføres?',
    options: ['Biblioteket får lengre bemannet åpningstid to kvelder i uken.', 'Biblioteket blir døgnåpent uten bemanning.', 'Alle andre kulturtilbud må avvikles.'],
    correct: 0,
    explanation: 'Forslaget gjelder to bemannede kvelder i uken. Det endrer ikke automatisk andre åpningstider eller legger ned andre kulturtilbud.',
    source: 'Fiktivt saksnotat, avsnitt 2',
  },
  {
    prompt: 'Hvem kan få særlig nytte av endringen?',
    options: ['Bare ansatte ved biblioteket.', 'Elever og arbeidstakere som trenger tilgang etter skole eller jobb.', 'Bare personer som allerede bruker biblioteket på dagtid.'],
    correct: 1,
    explanation: 'Formålet er å gjøre biblioteket lettere tilgjengelig etter skole og jobb. Det kan komme flere grupper til gode, men bruken er ikke garantert.',
    source: 'Fiktivt saksnotat, avsnitt 3–4',
  },
  {
    prompt: 'Hva vet vi om de økonomiske konsekvensene?',
    options: ['Forslaget er garantert kostnadsfritt.', 'Alle andre kulturtilbud vil få mindre penger.', 'Det foreslås finansiert innenfor kulturbudsjettet, men konsekvensene av omprioritering er ikke beregnet.'],
    correct: 2,
    explanation: 'Det er foreslått finansiering innenfor eksisterende budsjett. Det betyr ikke at tiltaket er kostnadsfritt eller at et bestemt annet tilbud må reduseres.',
    source: 'Fiktivt saksnotat, avsnitt 3 og 5',
  },
] as const;

const sampleCountyRows: PollFylkeTotals[] = [
  { code:'03', name:'Oslo', ja:4, nei:2, blank:1, total:7, sufficientData:true },
  { code:'46', name:'Vestland', ja:2, nei:3, blank:1, total:6, sufficientData:true },
  { code:'32', name:'Akershus', ja:null, nei:null, blank:null, total:2, sufficientData:false },
];

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export function SyntheticPollJourney({ scenario }: { scenario: 'review' | 'legacy' | 'closed' | 'missing' }) {
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const [step, setStep] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [passed, setPassed] = useState(false);
  const [vote, setVote] = useState<PollChoice | null>(null);
  const question = questions[step];
  const correct = answer === question.correct;
  const open = scenario !== 'closed';
  const hasQuiz = scenario === 'review';
  const background = presentPollJourneyBackground(scenario === 'missing' ? '' : scenario === 'legacy' ? 'En eldre, publisert bakgrunn uten egne dokumenterte argumenter.' : exampleSummary);
  const nav = pollJourneyLinks({ hasBackground: background.overview.length > 0, hasArguments: background.hasArguments, hasKnowledge: hasQuiz, votingOpen: open });
  const shownResults = Boolean(vote) || !open;
  const totals = shownResults ? { ja: 7, nei: 6, blank: 2, total: 15 } : { ja: 0, nei: 0, blank: 0, total: 15 };
  return (
    <div data-testid="poll-journey-fixture" data-hydrated={hydrated} data-fm-rybbit-block="" className="rr-block mx-auto max-w-3xl space-y-5 p-4 pb-20 sm:space-y-6 sm:p-6">
      <SurfaceCard padded={false} className="space-y-3 p-4 sm:p-6">
        <p className="inline-flex rounded-full border border-border bg-muted/30 px-3 py-1 text-xs font-medium">Designutkast · syntetiske data</p>
        <h1 className="text-2xl font-bold tracking-tight">Bør biblioteket holde åpent to kvelder ekstra i uken?</h1>
        <p className="text-sm text-muted-foreground">Fiktiv sak og demonstrasjon av stemmeflyten. Ingen reell avstemning, stemme, kilde eller fylkesstatistikk.</p>
      </SurfaceCard>
      <PollJourneyNav links={nav} />
      <PollJourneyBackgroundSections background={background} sources={background.overview.length ? <QuietDisclosure title="Fiktivt saksnotat – les før testen"><p className="text-sm leading-relaxed text-muted-foreground">Dette er kun en syntetisk kilde: avsnittene 1–5 er gjengitt i oversikten og argumentene ovenfor. Ingen ekstern eller virkelig kilde er knyttet til eksempelet.</p></QuietDisclosure> : undefined} />
      {hasQuiz ? <section id={POLL_JOURNEY_ANCHORS.knowledge} aria-labelledby="synthetic-quiz" className="scroll-mt-[calc(var(--site-header-height)+3.5rem)]">
        <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
          <div className="flex items-center gap-2"><BookOpen aria-hidden className="size-5 text-muted-foreground" /><h2 id="synthetic-quiz" className="text-lg font-semibold tracking-tight">Kunnskap før du stemmer</h2></div>
          <p className="text-sm text-muted-foreground">Les bakgrunn og argumenter først. Dette er en åpen kunnskapstest om saken – ingen politisk fasit.</p>
          <a href={'#'+POLL_JOURNEY_ANCHORS.overview} className="inline-flex min-h-11 items-center text-sm font-medium text-brand underline">Tilbake til saksgrunnlaget</a>
          {passed ? <div role="status" className="space-y-3 rounded-xl bg-muted/30 p-4"><p className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-5" aria-hidden /> Alle tre spørsmål gjennomgått</p><p className="text-sm text-muted-foreground">Du kan nå prøve den simulerte stemmeseddelen.</p><a href={'#'+POLL_JOURNEY_ANCHORS.ballot} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand">Gå til stemme <ArrowRight aria-hidden className="size-4" /></a></div> : <>
            <div className="flex justify-between text-xs text-muted-foreground"><span>Spørsmål {step+1} av {questions.length}</span><span>{step} gjennomgått</span></div>
            <div aria-hidden className="grid grid-cols-3 gap-1">{questions.map((_,index)=><span key={index} className={'h-1.5 rounded-full '+(index<=step?'bg-brand':'bg-muted')} />)}</div>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-base font-semibold">{question.prompt}</legend>
              {question.options.map((option,index)=><label key={index} className={'flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed '+(answer===index?'border-brand bg-muted/30':'border-border')}>
                <input type="radio" name="synthetic-answer" checked={answer===index} disabled={checked} onChange={()=>setAnswer(index)} className="mt-1 accent-brand" />{option}
              </label>)}
            </fieldset>
            {!checked ? <Button type="button" disabled={answer===null} onClick={()=>setChecked(true)} className="min-h-11 w-full sm:w-auto">Sjekk svar</Button> : <div role="status" className="space-y-3 rounded-xl border border-border bg-muted/30 p-4">
              <p className="font-semibold">{correct?'Riktig – les forklaringen':'Ikke helt – les forklaringen'}</p>
              <p className="text-sm leading-relaxed">{question.explanation}</p>
              <p className="text-xs text-muted-foreground">Grunnlag: {question.source}</p>
              <Button type="button" className="min-h-11 w-full sm:w-auto" onClick={()=>{if(correct){if(step===questions.length-1)setPassed(true);else setStep(step+1);}setAnswer(null);setChecked(false);}}>{correct ? step===questions.length-1?'Fullfør testen':'Neste spørsmål':'Prøv igjen'}</Button>
            </div>}
          </>}
        </SurfaceCard>
      </section> : null}
      <section id={POLL_JOURNEY_ANCHORS.ballot} aria-label={open?'Stem og resultat':'Resultat'} className="scroll-mt-[calc(var(--site-header-height)+3.5rem)] space-y-4">
        <SurfaceCard padded={false} className="space-y-4 p-4 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight">{open?'Hva mener du?':'Eksempel på resultat'}</h2>
          <p className="text-sm text-muted-foreground">Demonstrasjon: Ja, nei eller blankt er likeverdige valg. Ingen stemme sendes eller lagres.</p>
          {hasQuiz && !passed ? <p className="rounded-xl bg-muted/30 p-3 text-sm text-muted-foreground">Gjennomgå kunnskapsspørsmålene før du prøver stemmeseddelen i dette designutkastet.</p> : null}
          {open ? <PollBallotDistributionBar totals={totals} votingOpen userVote={vote} disabled={hasQuiz&&!passed} onVote={setVote} /> : <PollBallotDistributionBarDisplay totals={totals} votingOpen={false} hasVoted={false} />}
          {vote ? <p role="status" className="text-sm font-medium">Simulert valg: {pollChoiceLabel(vote)}. Ingen reell stemme er registrert.</p> : null}
          {shownResults ? <p className="text-xs text-muted-foreground">Resultatet er et fast, fiktivt eksempel – ikke en måling av brukere eller befolkningen.</p> : null}
        </SurfaceCard>
        <SurfaceCard padded={false} className="space-y-3 p-4 sm:p-6">
          <h2 className="text-base font-semibold">Fiktivt resultat per fylke</h2>
          <PollResultView byFylke={shownResults ? sampleCountyRows : []} hiddenUntilVote={!shownResults} />
        </SurfaceCard>
      </section>
    </div>
  );
}
