import assert from 'node:assert/strict';
import {
  canonicalSourceText, hashSourceText, preparePollQuizDraft, reviewPollQuiz,
  toPublicPollQuiz, gradePollQuiz,
} from './evaluator';

const id=(n:number)=>`00000000-0000-4000-8000-${n.toString(16).padStart(12,'0')}`;
const now=new Date('2027-01-05T12:00:00.000Z');
const sourceText=canonicalSourceText(
  'Forslaget gjelder pilotprosjekt for kommunale busser.\r\nForslaget vil gjelde kommunene som deltar i pilotprosjektet.\r\nForeslått beløp er 15 millioner kroner.',
);
const makeEvidence=(quote:string)=>({sourceId:id(3),start:sourceText.indexOf(quote),
  end:sourceText.indexOf(quote)+quote.length,quote,locator:'Syntetisk kilde, avsnitt'});
const draft={
  schemaVersion:'poll-knowledge-v3',
  pollId:id(1), versionId:id(2), version:1,
  pollSnapshot:{
    track:'stortinget',stortingetIssueId:'200614',
    title:'Syntetisk avstemning om pilotprosjekt',
    neutralSummary:'Dette er en syntetisk fixture, ikke en faktisk politisk sak.',
    sourceUrls:[{label:'Syntetisk case',url:'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200614'}],
  },
  sources:[{
    sourceId:id(3),issueId:'200614',kind:'official_case',sourceIdentity:'200614',
    title:'Syntetisk testtekst – ikke faktiske saksopplysninger',
    url:'https://data.stortinget.no/eksport/sak?sakid=200614&format=json',
    displayUrl:'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200614',
    retrievedAt:'2027-01-05T10:00:00.000Z',
    canonicalText:sourceText,sha256:hashSourceText(sourceText),
  }],
  questions:[
    {
      id:id(4),kind:'proposal_scope',prompt:'Hva gjelder forslaget ifølge kilden?',
      decisionRelevance:'Deltakeren forstår hva tiltaket innebærer.',answerSupport:'exact_phrase',
      options:[
        {id:id(5),text:'Pilotprosjekt for fylkesveier'},
        {id:id(6),text:'Pilotprosjekt for kommunale busser'},
        {id:id(7),text:'Nasjonal togordning'},
      ],
      correctOptionId:id(6),explanation:'Forslaget gjelder spesifikt kommunale busser.',
      evidence:makeEvidence('Forslaget gjelder pilotprosjekt for kommunale busser.'),
    },
    {
      id:id(8),kind:'affected_groups',prompt:'Hvem vil forslaget gjelde?',
      decisionRelevance:'Deltakeren forstår hvilke aktører som berøres.',answerSupport:'exact_phrase',
      options:[
        {id:id(9),text:'Alle fylkeskommuner'},
        {id:id(10),text:'Alle innbyggere direkte'},
        {id:id(11),text:'Kommunene som deltar i pilotprosjektet'},
      ],
      correctOptionId:id(11),explanation:'Forslaget gjelder kommunene som deltar i pilotprosjektet.',
      evidence:makeEvidence('Forslaget vil gjelde kommunene som deltar i pilotprosjektet.'),
    },
    {
      id:id(12),kind:'costs_and_funding',prompt:'Hvor stort foreslått beløp oppgir kilden?',
      decisionRelevance:'Deltakeren forstår størrelsen på foreslått finansiering.',answerSupport:'exact_phrase',
      options:[
        {id:id(13),text:'15 millioner kroner'},
        {id:id(14),text:'5 millioner kroner'},
        {id:id(15),text:'20 millioner kroner'},
      ],
      correctOptionId:id(13),explanation:'Kilden oppgir et foreslått beløp, ikke et endelig vedtak.',
      evidence:makeEvidence('Foreslått beløp er 15 millioner kroner.'),
    },
  ],
};

const prepared=preparePollQuizDraft(draft,now);
assert.ok(prepared.ok);
if(!prepared.ok) throw Error('expected prepared fixture');
assert.match(prepared.bank.bankHash,/^[a-f0-9]{64}$/);
assert.doesNotMatch(JSON.stringify(prepared.bank),/canonicalText/);
const review={
  reviewerUserId:id(30),reviewedAt:'2027-01-05T11:00:00.000Z',expectedBankHash:prepared.bank.bankHash,
  checks:{
    officialSourceBindingVerified:true,exactQuotesVerified:true,factualQuestionsOnly:true,
    eachQuestionDecisionRelevant:true,noHistoricalDateOrVoteTrivia:true,
    noArithmeticOrOutsideKnowledgeRequired:true,necessaryInformationExplainedBeforeQuiz:true,
    eachAnswerAndExplanationEntailedByEvidence:true,consequencesCostsAndUncertaintyAccurate:true,
    oneUnambiguousCorrectAnswer:true,neutralWordingAndDistractors:true,
    accessiblePlainLanguage:true,sourceAvailableToParticipants:true,
  },
};
const approved=reviewPollQuiz(draft,review,now);
assert.ok(approved.ok);
if(!approved.ok) throw Error('expected reviewed fixture');
const bank=approved.reviewedBank;
const projection=toPublicPollQuiz(bank);
assert.deepEqual(Object.keys(projection),['pollId','versionId','questionCount','requiredCorrect','sources','questions']);
assert.equal(projection.requiredCorrect,3);
assert.deepEqual(projection.sources,[{sourceId:draft.sources[0].sourceId,title:draft.sources[0].title,url:draft.sources[0].displayUrl}]);
assert.doesNotMatch(JSON.stringify(projection),/data\.stortinget\.no/);
for (const question of projection.questions) assert.deepEqual(Object.keys(question),['id','prompt','options']);
for (const question of projection.questions) for (const option of question.options) assert.deepEqual(Object.keys(option),['id','text']);
assert.doesNotMatch(JSON.stringify(projection),/correctOptionId|explanation|evidence|quote|bankHash|reviewerUserId|canonicalText|sha256/);

const full={pollId:id(1), versionId:id(2),answers:[{questionId:id(4),optionId:id(6)},
  {questionId:id(8),optionId:id(11)},{questionId:id(12),optionId:id(13)}]};
const pass=gradePollQuiz(bank,full);
assert.ok(pass.ok && pass.passed);
const incorrect=gradePollQuiz(bank,{...full,answers:[{questionId:id(4),optionId:id(5)},...full.answers.slice(1)]});
assert.ok(incorrect.ok && !incorrect.passed);
if(incorrect.ok){
  assert.equal(incorrect.score,2);
  assert.equal(incorrect.feedback[0].correct,false);
  assert.equal(incorrect.feedback[0].correctAnswerText,'Pilotprosjekt for kommunale busser');
  assert.match(incorrect.feedback[0].evidence.quote,/kommunale busser/);
}
for(const invalid of [
  null,{...full,answers:full.answers.slice(0,2)},{...full,answers:[...full.answers,full.answers[0]]},
  {...full,answers:[full.answers[0],full.answers[0],full.answers[2]]},
  {...full,answers:[{questionId:id(88),optionId:id(6)},...full.answers.slice(1)]},
  {...full,answers:[{questionId:id(4),optionId:id(13)},...full.answers.slice(1)]},
  {...full,answers:[{questionId:id(4),optionId:id(99)},...full.answers.slice(1)]},
  {...full,choice:'ja'}, {...full,userId:id(90)},
]) assert.deepEqual(gradePollQuiz(bank,invalid),{ok:false,code:'invalid_submission'});
assert.deepEqual(gradePollQuiz(bank,{...full,pollId:id(99)}),{ok:false,code:'version_mismatch'});
assert.deepEqual(gradePollQuiz(bank,{...full,versionId:id(99)}),{ok:false,code:'version_mismatch'});
const tampered=structuredClone(bank);
tampered.questions[0].correctOptionId=id(5);
assert.deepEqual(gradePollQuiz(tampered,full),{ok:false,code:'invalid_bank'});
assert.throws(()=>toPublicPollQuiz(tampered));

assert.deepEqual(reviewPollQuiz(draft,null,now),{ok:false,code:'review_required'});
assert.deepEqual(reviewPollQuiz(draft,{...review,checks:{...review.checks,factualQuestionsOnly:false}},now),{ok:false,code:'review_required'});
assert.deepEqual(reviewPollQuiz(draft,{...review,expectedBankHash:'f'.repeat(64)},now),{ok:false,code:'review_mismatch'});
assert.deepEqual(reviewPollQuiz(draft,{...review,reviewedAt:'2027-01-05T09:00:00.000Z'},now),{ok:false,code:'review_mismatch'});
const changed=structuredClone(draft);
changed.questions[0].options.reverse();
assert.deepEqual(reviewPollQuiz(changed,review,now),{ok:false,code:'review_mismatch'});
assert.deepEqual(reviewPollQuiz({...draft,pollSnapshot:{...draft.pollSnapshot,title:'En annen avstemning'}},review,now),{ok:false,code:'review_mismatch'});
const wrongQuote=structuredClone(draft);
wrongQuote.questions[0].evidence.start+=1;
assert.equal(preparePollQuizDraft(wrongQuote,now).ok,false);
const falseKey=structuredClone(draft);falseKey.questions[2].correctOptionId=id(14);
assert.equal(preparePollQuizDraft(falseKey,now).ok,false); // "5" is not "15"
const opinion=structuredClone(draft);opinion.questions[0].prompt='Hva mener du om forslaget?';
assert.equal(preparePollQuizDraft(opinion,now).ok,false);
const duplicateOption=structuredClone(draft);
duplicateOption.questions[0].options[0].text='PILOTPROSJEKT FOR KOMMUNALE BUSSER';
assert.equal(preparePollQuizDraft(duplicateOption,now).ok,false);
const reusedId=structuredClone(draft);
reusedId.questions[1].options[0].id=id(5);
assert.equal(preparePollQuizDraft(reusedId,now).ok,false);
for (const source of [
  {...draft.sources[0],issueId:'200615'},
  {...draft.sources[0],sourceIdentity:'200615'},
  {...draft.sources[0],displayUrl:'https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200615'},
  {...draft.sources[0],displayUrl:'https://evil.example/no/Saker-og-publikasjoner/Saker/Sak/?p=200614'},
  {...draft.sources[0],url:'https://data.stortinget.no/eksport/sak?sakid=200615&format=json'},
  {...draft.sources[0],url:'https://data.stortinget.no/eksport/sak?sakid=200614&sakid=200615&format=json'},
  {...draft.sources[0],url:'https://data.stortinget.no.evil.example/eksport/sak?sakid=200614&format=json'},
  {...draft.sources[0],url:'https://example.no/ai-summary'},
  {...draft.sources[0],retrievedAt:'2027-01-06T00:00:00.000Z'},
  {...draft.sources[0],sha256:'e'.repeat(64)},
  {...draft.sources[0],canonicalText:'Ikke samme dokumenttekst.'},
]) assert.equal(preparePollQuizDraft({...draft,sources:[source]},now).ok,false);
const publication={...draft.sources[0],kind:'official_publication',sourceIdentity:'dok8-202627-090s',
  url:'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/',
  displayUrl:'https://www.stortinget.no/no/Saker-og-publikasjoner/Publikasjoner/Representantforslag/2026-2027/dok8-202627-090s/'};
assert.equal(preparePollQuizDraft({...draft,sources:[publication]},now).ok,true);
assert.equal(preparePollQuizDraft({...draft,sources:[{...publication,sourceIdentity:'dok8-202627-091s'}]},now).ok,false);
assert.equal(preparePollQuizDraft({...draft,questions:draft.questions.slice(0,2)},now).ok,false);
assert.equal(preparePollQuizDraft({...draft,pollSnapshot:{...draft.pollSnapshot,stortingetIssueId:'research-topic:synthetic'}},now).ok,false);

const oldTrivia=structuredClone(draft);
oldTrivia.questions[1].kind='date';
oldTrivia.questions[1].prompt='Når ble saken vedtatt i Stortinget?';
assert.deepEqual(preparePollQuizDraft(oldTrivia,now),{ok:false,code:'invalid_shape'});
for(const prompt of ['Når ble saken vedtatt i Stortinget?', 'Ble forslaget vedtatt den 9. april 2026?', 'Hvor mange representanter stemte for forslaget?', 'Når vedtok Stortinget forslaget?']){
  const disguised=structuredClone(draft); disguised.questions[1].prompt=prompt;
  assert.equal(preparePollQuizDraft(disguised,now).ok,false);
}
assert.deepEqual(preparePollQuizDraft({...draft,schemaVersion:'poll-knowledge-v1'},now),{ok:false,code:'invalid_shape'});
assert.deepEqual(preparePollQuizDraft({...draft,schemaVersion:'poll-knowledge-v2'},now),{ok:false,code:'invalid_shape'});
// Important source costs may be explained and asked about directly, but
// users should not calculate percentages/amounts or need prior maths knowledge.
for(const prompt of [
  'Hvis pensjonsgrunnlaget er 500 000 kr, hvor mye mer må arbeidsgiver sette av dersom satsen økes til 4 prosent?',
  'Regn ut den nye kostnaden for arbeidsgiveren.',
  'Rekn ut kor mykje ordninga vil koste.',
  'Beregn økningen i prosent.',
  'Hvor mange prosentpoeng øker satsen?',
  'Hva blir differansen mellom de to beløpene?',
  'Hva blir 4 prosent av 500 000 kroner?',
  'Hva er 2 + 4?',
  'Hva er 5 - 2?',
]) {
  const calculation=structuredClone(draft);calculation.questions[2].prompt=prompt;
  assert.deepEqual(preparePollQuizDraft(calculation,now),{ok:false,code:'invalid_question',questionId:id(12)});
}
for(const missing of ['noArithmeticOrOutsideKnowledgeRequired','necessaryInformationExplainedBeforeQuiz'] as const) {
  const checks:Record<string,boolean>={...review.checks};delete checks[missing];
  assert.deepEqual(reviewPollQuiz(draft,{...review,checks},now),{ok:false,code:'review_required'});
}
const repeatedScope=structuredClone(draft); repeatedScope.questions[1].kind='proposal_mechanism';
assert.deepEqual(preparePollQuizDraft(repeatedScope,now),{ok:false,code:'insufficient_decision_coverage'});
for(const check of ['eachQuestionDecisionRelevant','noHistoricalDateOrVoteTrivia',
  'noArithmeticOrOutsideKnowledgeRequired','necessaryInformationExplainedBeforeQuiz',
  'eachAnswerAndExplanationEntailedByEvidence','consequencesCostsAndUncertaintyAccurate'] as const){
  const checks={...review.checks,[check]:false};
  assert.deepEqual(reviewPollQuiz(draft,{...review,checks},now),{ok:false,code:'review_required'});
}
const paraphrase=structuredClone(draft);
paraphrase.questions[1].answerSupport='editor_verified_paraphrase';
paraphrase.questions[1].options[2].text='Kommuner som blir med i forsøket';
const preparedParaphrase=preparePollQuizDraft(paraphrase,now);
assert.ok(preparedParaphrase.ok);
assert.deepEqual(reviewPollQuiz(paraphrase,null,now),{ok:false,code:'review_required'});
assert.deepEqual(reviewPollQuiz(paraphrase,review,now),{ok:false,code:'review_mismatch'});
if(preparedParaphrase.ok) {
  assert.equal(reviewPollQuiz(paraphrase,{...review,
    expectedBankHash:preparedParaphrase.bank.bankHash},now).ok,true);
}


// A factual answer can be about what is *not* known, not a fabricated cost.
// A future effective date may be decision-relevant; historical trivia is not.
const uncertainty = structuredClone(draft);
const newText = canonicalSourceText(sourceText + '\nDe økonomiske virkningene er ikke tallfestet. Forslaget skal gjelde fra 1. januar 2028.');
uncertainty.sources[0].canonicalText = newText;
uncertainty.sources[0].sha256 = hashSourceText(newText);
const quote = 'De økonomiske virkningene er ikke tallfestet.';
uncertainty.questions[2] = { ...uncertainty.questions[2],
  kind:'tradeoff_uncertainty',prompt:'Kan vi ut fra kilden vite hvor mye ordningen vil koste?',
  decisionRelevance:'Deltakeren skal vite om kostnadene er kjent før en tar stilling.',
  answerSupport:'editor_verified_paraphrase',
  options:[{id:id(13),text:'Nei, beløpet er usikkert'},{id:id(14),text:'Ja, 5 millioner kroner'},{id:id(15),text:'Ja, 20 millioner kroner'}],
  correctOptionId:id(13), explanation:'Kilden tallfester ikke de økonomiske virkningene.',
  evidence:{sourceId:id(3),start:newText.indexOf(quote),end:newText.indexOf(quote)+quote.length,quote,locator:'Syntetisk kilde, avsnitt'}
};
const uncertaintyPrepared = preparePollQuizDraft(uncertainty,now);
assert.ok(uncertaintyPrepared.ok);
if(uncertaintyPrepared.ok){
  assert.equal(reviewPollQuiz(uncertainty,{...review,expectedBankHash:uncertaintyPrepared.bank.bankHash,
    checks:{...review.checks,consequencesCostsAndUncertaintyAccurate:false}},now).ok,false);
  assert.equal(reviewPollQuiz(uncertainty,{...review,expectedBankHash:uncertaintyPrepared.bank.bankHash},now).ok,true);
}
const timing = structuredClone(uncertainty);
const effective = 'Forslaget skal gjelde fra 1. januar 2028.';
timing.questions[2] = { ...timing.questions[2],kind:'practical_effect',
  prompt:'Når vil forslaget begynne å gjelde hvis det vedtas?',
  decisionRelevance:'Tidspunktet avgjør når deltakerne vil omfattes.',
  answerSupport:'exact_phrase',options:[{id:id(13),text:'1. januar 2028'},{id:id(14),text:'1. januar 2027'},{id:id(15),text:'1. januar 2030'}],
  explanation:'Kilden angir dette som foreslått ikrafttredelse, ikke et vedtak.',
  evidence:{sourceId:id(3),start:newText.indexOf(effective),end:newText.indexOf(effective)+effective.length,quote:effective,locator:'Syntetisk kilde, avsnitt'}
};
assert.equal(preparePollQuizDraft(timing,now).ok,true);

console.log('poll knowledge-gate pure evaluator tests passed');
