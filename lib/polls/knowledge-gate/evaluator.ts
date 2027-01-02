/**
 * Server-side, pure prototype for a future versioned poll knowledge gate.
 * Not integrated with routes, vote RPCs, or the legacy optional knowledge quiz.
 * Store reviewedBank only in the restricted server store. Public responses use
 * toPublicPollQuiz, never a spread of the private reviewed bank.
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const POLL_KNOWLEDGE_QUESTION_COUNT = 3;
export const POLL_KNOWLEDGE_MAX_RECEIPT_HOURS = 24;
const SCHEMA_VERSION = 'poll-knowledge-v3' as const;

const opaqueId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
const issueId = z.string().regex(/^[1-9]\d{0,11}$/);
const sha256Hex = z.string().regex(/^[0-9a-f]{64}$/);
const utcDate = z.string().refine(value => {
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
});
const text = (min: number, max: number) =>
  z.string().min(min).max(max).refine(value => value.trim() === value && value.trim().length >= min);

function safeHttps(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      !url.hash && !/\s/.test(raw) ? url : null;
  } catch {
    return null;
  }
}

const https = text(10, 2_048).refine(value => safeHttps(value) !== null);

const pollSnapshotSchema = z.object({
  track: z.literal('stortinget'),
  stortingetIssueId: issueId,
  title: text(5, 300),
  neutralSummary: text(10, 6_000),
  sourceUrls: z.array(z.object({ label: text(1, 200).optional(), url: https }).strict()).min(1).max(12),
}).strict();

const sourceSchema = z.object({
  sourceId: opaqueId,
  issueId,
  kind: z.enum(['official_case', 'official_publication']),
  sourceIdentity: text(1, 120),
  title: text(4, 1_200),
  url: https,
  displayUrl: https,
  retrievedAt: utcDate,
  canonicalText: z.string().min(12).max(250_000),
  sha256: sha256Hex,
}).strict();

const optionSchema = z.object({ id: opaqueId, text: text(1, 180) }).strict();
const questionSchema = z.object({
  id: opaqueId,
  // A learner must understand the choice, not recall parliamentary trivia.
  kind: z.enum(['proposal_scope', 'proposal_mechanism', 'affected_groups',
    'practical_effect', 'status_quo', 'costs_and_funding', 'tradeoff_uncertainty']),
  decisionRelevance: text(12, 300),
  answerSupport: z.enum(['exact_phrase', 'editor_verified_paraphrase']),
  prompt: text(12, 300),
  options: z.array(optionSchema).length(3),
  correctOptionId: opaqueId,
  explanation: text(12, 500),
  evidence: z.object({
    sourceId: opaqueId,
    start: z.number().int().nonnegative(),
    end: z.number().int().positive(),
    quote: text(12, 600),
    locator: text(1, 200),
  }).strict(),
}).strict();

const draftSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  pollId: opaqueId,
  versionId: opaqueId,
  version: z.number().int().positive().max(2_147_483_647),
  pollSnapshot: pollSnapshotSchema,
  sources: z.array(sourceSchema).min(1).max(8),
  questions: z.array(questionSchema).length(POLL_KNOWLEDGE_QUESTION_COUNT),
}).strict();

const reviewSchema = z.object({
  // Account identity must come from the authenticated admin session at integration time.
  reviewerUserId: z.string().uuid(),
  reviewedAt: utcDate,
  expectedBankHash: sha256Hex,
  checks: z.object({
    officialSourceBindingVerified: z.literal(true),
    exactQuotesVerified: z.literal(true),
    factualQuestionsOnly: z.literal(true),
    eachQuestionDecisionRelevant: z.literal(true),
    noHistoricalDateOrVoteTrivia: z.literal(true),
    noArithmeticOrOutsideKnowledgeRequired: z.literal(true),
    necessaryInformationExplainedBeforeQuiz: z.literal(true),
    eachAnswerAndExplanationEntailedByEvidence: z.literal(true),
    consequencesCostsAndUncertaintyAccurate: z.literal(true),
    oneUnambiguousCorrectAnswer: z.literal(true),
    neutralWordingAndDistractors: z.literal(true),
    accessiblePlainLanguage: z.literal(true),
    sourceAvailableToParticipants: z.literal(true),
  }).strict(),
}).strict();

type DraftInput = z.infer<typeof draftSchema>;
type PollSnapshot = z.infer<typeof pollSnapshotSchema>;
type PrivateQuestion = z.infer<typeof questionSchema>;
type SourceSnapshot = z.infer<typeof sourceSchema>;
type ReviewAttestation = z.infer<typeof reviewSchema>;
type SourceManifest = Omit<SourceSnapshot, 'canonicalText'>;
type PreparedBank = {
  schemaVersion: typeof SCHEMA_VERSION;
  pollId: string;
  versionId: string;
  version: number;
  pollSnapshot: PollSnapshot;
  pollContentHash: string;
  sourceManifest: SourceManifest[];
  questions: PrivateQuestion[];
  bankHash: string;
};
export type ReviewedBank = PreparedBank & { review: ReviewAttestation };

type PrepareFailureCode =
  | 'invalid_shape' | 'source_hash_mismatch' | 'source_identity_mismatch'
  | 'duplicate_id' | 'invalid_question' | 'quote_mismatch' | 'ambiguous_options' | 'insufficient_decision_coverage';
type PrepareResult =
  | { ok: true; bank: PreparedBank }
  | { ok: false; code: PrepareFailureCode; questionId?: string };
type ReviewResult =
  | { ok: true; reviewedBank: ReviewedBank }
  | { ok: false; code: PrepareFailureCode | 'review_required' | 'review_mismatch'; questionId?: string };

export function canonicalSourceText(raw: string): string {
  // Offsets are UTF-16 code units into this exact canonical string; never into
  // a generated summary. Verification adapters must pin the actual official source.
  return raw.replace(/\r\n?/g, '\n').normalize('NFC');
}

export function hashSourceText(canonical: string): string {
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function stableJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  const object = value as Record<string, unknown>;
  return '{' + Object.keys(object).filter(key => object[key] !== undefined).sort()
    .map(key => JSON.stringify(key) + ':' + stableJson(object[key])).join(',') + '}';
}

function digest(value: unknown): string {
  return hashSourceText(stableJson(value));
}

/** This checks shape/identity, not the remote source's truth. The future
 * privileged source verifier must obtain the official material and verify its
 * exact case-to-publication reference independently before review. */
function sourceMatchesCase(source: SourceSnapshot, caseId: string): boolean {
  if (source.issueId !== caseId) return false;
  const url = safeHttps(source.url);
  const display = safeHttps(source.displayUrl);
  if (!url || !display || !['www.stortinget.no','stortinget.no'].includes(display.hostname)) return false;
  if (source.kind === 'official_case') {
    const displayPath = display.pathname.toLowerCase().replace(/\/+$/, '');
    return displayPath === '/no/saker-og-publikasjoner/saker/sak' &&
      display.searchParams.getAll('p').length === 1 && display.searchParams.get('p') === caseId &&
      [...display.searchParams.keys()].every(key => key === 'p') &&
      source.sourceIdentity === caseId &&
      url.hostname === 'data.stortinget.no' && url.pathname === '/eksport/sak' &&
      url.searchParams.getAll('sakid').length === 1 && url.searchParams.get('sakid') === caseId &&
      url.searchParams.getAll('format').length === 1 && url.searchParams.get('format') === 'json' &&
      [...url.searchParams.keys()].every(key => key === 'sakid' || key === 'format');
  }
  return ['www.stortinget.no','stortinget.no'].includes(url.hostname) && !url.search && !display.search &&
    url.pathname.toLowerCase().replace(/\/+$/, '') === display.pathname.toLowerCase().replace(/\/+$/, '') &&
    /^(?:dok8|prop|prp|inns|vedtak|meld|dok)-[a-z0-9][a-z0-9-]{1,100}$/i.test(source.sourceIdentity) &&
    url.pathname.toLowerCase().startsWith('/no/saker-og-publikasjoner/publikasjoner/') &&
    url.pathname.toLowerCase().replace(/\/+$/, '').split('/').pop() === source.sourceIdentity.toLowerCase();
}

function comparable(raw: string): string {
  return raw.normalize('NFC').replace(/\s+/gu,' ').trim().toLocaleLowerCase('nb-NO');
}

/** Distinguish own words/numbers, e.g. 5 vs 15. This is intentionally
 * conservative and does not prove semantic or causal support. */
function containsWholePhrase(haystack: string, needle: string): boolean {
  const hay = comparable(haystack);
  const option = comparable(needle);
  if (!option) return false;
  let offset = 0;
  while (offset <= hay.length - option.length) {
    const index = hay.indexOf(option, offset);
    if (index < 0) return false;
    const before = index > 0 ? hay[index - 1] : '';
    const after = hay[index + option.length] ?? '';
    const startsWord = /^[\p{L}\p{N}]/u.test(option);
    const endsWord = /[\p{L}\p{N}]$/u.test(option);
    if ((!startsWord || !/[\p{L}\p{N}]/u.test(before)) &&
        (!endsWord || !/[\p{L}\p{N}]/u.test(after))) return true;
    offset = index + 1;
  }
  return false;
}

const ideologicalPrompt = /(?:hva\s+mener\s+du|er\s+du\s+enig|synes\s+du|hvilket\s+parti\s+(?:støtter|foretrekker)\s+du|hvordan\s+(?:ville|vil)\s+du\s+stemme|(?:du|vi)\s+bør\s+stemme|stem\s+(?:ja|nei|blank)\b|riktig\s+politisk\s+valg)/iu;
// Narrow examples of historical recall. Do not reject implementation dates
// or costs that directly affect the actual proposal. A human review covers
// paraphrased trivia, relevance and the difference between fact/prediction.
const historicalTriviaPrompt = /(?:^|[.!?]\s*)(?:(?:når|hvilken dato|hvilket år)\s+(?:(?:ble|blei)\b[^?]{0,180}\b(?:vedtatt|nedstemt|avvist|behandlet|votert)\b|(?:vedtok|stemte|voterte)\b)|(?:hvor mange|hvilket antall)\s+(?:representanter|stemmer)\b[^?]{0,140}\b(?:stemte|for|mot)\b|(?:ble|blei)\s+[^?]{1,180}\b(?:vedtatt|nedstemt|avvist)\s+(?:den\s+)?\d{1,2}[.\/]?)/iu;
// Narrow lexical barriers for explicit calculation tasks. They are not a
// substitute for reviewing plain-language decision comprehension. Directly
// explained source amounts and qualitative effects remain permitted.
const arithmeticInstruction = /(?:^|[.!?]\s*)(?:beregn|berekn|regn ut|rekn ut|kalkuler)\b|\b(?:regn(?:e)?|rekn(?:e)?)\s+ut\b|\b(?:hvor|kor)\s+mange\s+prosentpoeng\b|\b(?:hva|kva)\s+(?:er|blir|vert)\s+(?:summen|differansen|produktet|kvotienten)\b/iu;
const relativeAmountQuestion = /\b(?:hvor|kor)\s+(?:mye|mykje|mange)\s+(?:mer|meir|mindre)\b/iu;
const conditionalAmount = /\b(?:hvis|dersom|aukes|økes|øker|reduseres|reduserast|dobles|doblast)\b/iu;
const numericOperationQuestion = /\b(?:hva|kva)\s+(?:er|blir|vert)\s+\d[\d .,]*\s*(?:[+×÷*−-]|(?:prosent|%)\s+av)\s*\d/u;
function requiresExplicitArithmetic(prompt: string): boolean {
  const normalized = prompt.toLocaleLowerCase('nb-NO');
  return arithmeticInstruction.test(prompt) || numericOperationQuestion.test(normalized) ||
    (relativeAmountQuestion.test(prompt) && /\d/u.test(prompt) && conditionalAmount.test(prompt));
}
const ambiguousOption = /^(?:alle|ingen)\s+av\s+(?:de\s+)?(?:ovennevnte|alternativene|svarene)$/iu;

export function preparePollQuizDraft(input: unknown, now = new Date()): PrepareResult {
  const parsed = draftSchema.safeParse(input);
  if (!parsed.success || !Number.isFinite(now.getTime())) return { ok: false, code:'invalid_shape' };
  const draft: DraftInput = parsed.data;
  // Three distinct decision dimensions, not simply three source quotes.
  // Tags alone do not establish relevance; an editor must attest below.
  const kinds = new Set(draft.questions.map(question => question.kind));
  const choice = kinds.has('proposal_scope') || kinds.has('proposal_mechanism');
  const impact = kinds.has('practical_effect') || kinds.has('status_quo') ||
    kinds.has('costs_and_funding') || kinds.has('tradeoff_uncertainty');
  if (!choice || !kinds.has('affected_groups') || !impact) {
    return { ok: false, code: 'insufficient_decision_coverage' };
  }
  const sourceById = new Map<string, SourceSnapshot>();
  const sourceIdentities = new Set<string>();
  if (draft.pollId === draft.versionId) return { ok:false, code:'duplicate_id' };
  for (const source of draft.sources) {
    const identity = `${source.kind}:${source.sourceIdentity}`;
    if (sourceById.has(source.sourceId) || source.sourceId === draft.pollId || source.sourceId === draft.versionId ||
        sourceIdentities.has(identity)) return { ok:false, code:'duplicate_id' };
    sourceIdentities.add(identity);
    if (!sourceMatchesCase(source,draft.pollSnapshot.stortingetIssueId) || Date.parse(source.retrievedAt) > now.getTime()) {
      return { ok:false, code:'source_identity_mismatch' };
    }
    if (source.canonicalText !== canonicalSourceText(source.canonicalText) ||
        source.sha256 !== hashSourceText(source.canonicalText)) return { ok:false, code:'source_hash_mismatch' };
    sourceById.set(source.sourceId,source);
  }
  const usedIds = new Set<string>([draft.pollId,draft.versionId,...sourceById.keys()]);
  const usedPrompts = new Set<string>();
  for (const question of draft.questions) {
    const failure = (code: PrepareFailureCode): PrepareResult => ({ ok:false, code, questionId:question.id });
    if (usedIds.has(question.id) || usedPrompts.has(comparable(question.prompt))) return failure('duplicate_id');
    usedIds.add(question.id);
    usedPrompts.add(comparable(question.prompt));
    if (ideologicalPrompt.test(question.prompt) || ideologicalPrompt.test(question.explanation) || ideologicalPrompt.test(question.decisionRelevance)) return failure('invalid_question');
    if (historicalTriviaPrompt.test(question.prompt) || requiresExplicitArithmetic(question.prompt)) return failure('invalid_question');
    const optionTexts = new Set<string>();
    for (const option of question.options) {
      if (usedIds.has(option.id) || option.id === question.id) return failure('duplicate_id');
      usedIds.add(option.id);
      if (optionTexts.has(comparable(option.text)) || ambiguousOption.test(option.text)) return failure('ambiguous_options');
      optionTexts.add(comparable(option.text));
    }
    const answer = question.options.find(option => option.id === question.correctOptionId);
    const source = sourceById.get(question.evidence.sourceId);
    if (!answer) return failure('invalid_question');
    if (!source || question.evidence.end <= question.evidence.start ||
        question.evidence.end > source.canonicalText.length ||
        source.canonicalText.slice(question.evidence.start,question.evidence.end) !== question.evidence.quote) {
      return failure('quote_mismatch');
    }
    // Exact answers preserve the previous conservative check. A paraphrase is
    // a candidate for HUMAN entailment review, not a validated factual answer.
    // It may explain the practical significance of a quoted provision.
    if (question.answerSupport === 'exact_phrase' &&
        !containsWholePhrase(question.evidence.quote,answer.text)) return failure('quote_mismatch');
    if (question.options.some(option => option.id !== answer.id && containsWholePhrase(question.evidence.quote,option.text))) {
      return failure('ambiguous_options');
    }
  }
  // Do not copy full official text into the bank; retain checked quote + hash,
  // exact identity and locator. Source text can be reproduced from the verified
  // public source in the future review adapter, not reconstructed from AI.
  const sourceManifest = draft.sources.map(({canonicalText: _text,...source}) => {
    void _text;
    return source;
  });
  const prepared = {
    schemaVersion: draft.schemaVersion,
    pollId: draft.pollId, versionId: draft.versionId, version: draft.version,
    pollSnapshot: draft.pollSnapshot, pollContentHash: digest(draft.pollSnapshot),
    sourceManifest, questions: draft.questions,
  };
  return { ok:true, bank:{...prepared, bankHash:digest(prepared)} };
}

/** Always rerun draft validation when accepting the review attestation. A
 * lexical check is not a factual/neutrality judgment; the human reviewer
 * confirms each answer and explanation (including paraphrases), decision
 * relevance, consequences/uncertainty, distractors and accessible sources.
 * All necessary information must be explained before the quiz; no calculation
 * or prior school/subject knowledge may be required. */
export function reviewPollQuiz(
  draft: unknown, attestation: unknown, now = new Date(),
): ReviewResult {
  const prepared = preparePollQuizDraft(draft,now);
  if (!prepared.ok) return prepared;
  const review = reviewSchema.safeParse(attestation);
  if (!review.success) return { ok:false, code:'review_required' };
  if (review.data.expectedBankHash !== prepared.bank.bankHash ||
      Date.parse(review.data.reviewedAt) > now.getTime() ||
      prepared.bank.sourceManifest.some(source => Date.parse(source.retrievedAt) > Date.parse(review.data.reviewedAt))) {
    return { ok:false, code:'review_mismatch' };
  }
  return { ok:true, reviewedBank:{...prepared.bank, review:review.data} };
}

export type PublicPollQuiz = {
  pollId: string;
  versionId: string;
  questionCount: 3;
  requiredCorrect: 3;
  sources: Array<{ sourceId: string; title: string; url: string }>;
  questions: Array<{ id: string; prompt: string; options: Array<{id:string;text:string}> }>;
};

/** Deliberate allow-list. Source links assist open-book reading. No correctness,
 * explanations, quotes, answer-position conventions, hash or reviewer details. */
function bankIntact(bank: ReviewedBank): boolean {
  try {
    const { bankHash, review, ...prepared } = bank;
    return prepared.schemaVersion === SCHEMA_VERSION && prepared.questions.length === POLL_KNOWLEDGE_QUESTION_COUNT &&
      digest(prepared.pollSnapshot) === prepared.pollContentHash && digest(prepared) === bankHash &&
      review.expectedBankHash === bankHash && reviewSchema.safeParse(review).success;
  } catch {
    return false;
  }
}

export function toPublicPollQuiz(bank: ReviewedBank): PublicPollQuiz {
  if (!bankIntact(bank)) throw new Error('Invalid reviewed poll knowledge bank');
  return {
    pollId: bank.pollId, versionId: bank.versionId,
    questionCount: POLL_KNOWLEDGE_QUESTION_COUNT,
    requiredCorrect: POLL_KNOWLEDGE_QUESTION_COUNT,
    sources: bank.sourceManifest.map(({sourceId,title,displayUrl}) => ({sourceId,title,url:displayUrl})),
    questions: bank.questions.map(({id,prompt,options}) => ({
      id,prompt,options:options.map(option => ({id:option.id,text:option.text})),
    })),
  };
}

const submissionSchema = z.object({
  pollId: opaqueId,
  versionId: opaqueId,
  answers: z.array(z.object({ questionId:opaqueId, optionId:opaqueId }).strict()).length(POLL_KNOWLEDGE_QUESTION_COUNT),
}).strict();
type GradeResult =
  | { ok: false; code:'invalid_submission' | 'version_mismatch' | 'invalid_bank' }
  | {
      ok:true; passed:boolean; score:number; total:number;
      feedback:Array<{ questionId:string; correct:boolean; explanation:string; correctAnswerText:string;
        evidence:{ title:string; url:string; quote:string; locator:string } }>;
    };

/** Full valid submission only. Feedback serves education and retry, not ranking.
 * No user ID, vote choice, persistence, token, score storage, or receipt creation. */
export function gradePollQuiz(bank: ReviewedBank, raw: unknown): GradeResult {
  if (!bankIntact(bank)) return { ok:false, code:'invalid_bank' };
  const parsed = submissionSchema.safeParse(raw);
  if (!parsed.success) return { ok:false, code:'invalid_submission' };
  const submission = parsed.data;
  if (submission.pollId !== bank.pollId || submission.versionId !== bank.versionId) {
    return { ok:false, code:'version_mismatch' };
  }
  const answersById = new Map(submission.answers.map(answer => [answer.questionId,answer.optionId]));
  if (answersById.size !== POLL_KNOWLEDGE_QUESTION_COUNT ||
      bank.questions.some(question => !question.options.some(option => option.id === answersById.get(question.id)))) {
    return { ok:false, code:'invalid_submission' };
  }
  const feedback: Extract<GradeResult,{ok:true}>['feedback'] = [];
  for (const question of bank.questions) {
    const answer = question.options.find(option => option.id === question.correctOptionId);
    const source = bank.sourceManifest.find(item => item.sourceId === question.evidence.sourceId);
    if (!source || !answer) return { ok:false, code:'invalid_submission' };
    feedback.push({
      questionId:question.id,
      correct:answersById.get(question.id) === question.correctOptionId,
      explanation:question.explanation,
      correctAnswerText:answer.text,
      evidence:{title:source.title,url:source.displayUrl,quote:question.evidence.quote,locator:question.evidence.locator},
    });
  }
  const score = feedback.filter(item => item.correct).length;
  return { ok:true, passed:score === POLL_KNOWLEDGE_QUESTION_COUNT, score,
    total:POLL_KNOWLEDGE_QUESTION_COUNT, feedback };
}
