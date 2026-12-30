import { haystackIncludesToken } from '@/lib/admin/research/sakssok/subject-matter';
import { expandTopicTermsForProposition } from '@/lib/admin/research/sakssok/proposition-anchor';

const GENERIC_DRIVER_ASSISTANCE =
  /\b(førerstøttesystem(?:er)?|førerstøtte|driver\s*assistance|adas|avanserte\s+førerstøttesystemer)\b/i;

const ROAD_PROJECT_MARKERS =
  /\b(e6\b|e16\b|hovedtransportåren|flaskehals|veiprosjekt|trafikksikkerhet|framkommelighet|tryggere\s+vei)\b/i;

const TOLL_MARKERS = /\b(bompenge|bompenger|bomstasjon|bompengesats|autopass|bomselskap)\b/i;

function normalizedHaystack(text: string): string {
  return text.toLowerCase().normalize('NFKC');
}

function quoteMatchesTerm(quote: string, term: string): boolean {
  return haystackIncludesToken(normalizedHaystack(quote), term.toLowerCase());
}

function distinctivePropositionTerms(
  argumentProposition: string,
  problemStatement: string,
): string[] {
  const fromProblem = expandTopicTermsForProposition(problemStatement);
  const prop = argumentProposition
    .toLowerCase()
    .replace(/[?!.:,«»"']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const combined = new Set([...fromProblem, ...prop]);
  return [...combined].filter((t) => t.length >= 4);
}

function propositionAboutTeslaFsd(proposition: string, problem: string): boolean {
  const hay = `${proposition} ${problem}`.toLowerCase();
  return /\b(tesla|fsd|selvkjøring|full\s*self|supervised)\b/i.test(hay);
}

function propositionAboutBompenger(proposition: string, problem: string): boolean {
  const hay = `${proposition} ${problem}`.toLowerCase();
  return /\b(bompenge|bompenger|veipakke)\b/i.test(hay);
}

/** Argument-sitat må gjelde proposisjonen — ikke bare generell førerstøtte eller veinedbygging. */
export function argumentQuoteAddressesProposition(input: {
  quote: string;
  argumentProposition: string;
  problemStatement: string;
}): boolean {
  const quote = input.quote.trim();
  if (quote.length < 25) return false;

  const aboutTesla = propositionAboutTeslaFsd(input.argumentProposition, input.problemStatement);
  const aboutBompenger = propositionAboutBompenger(
    input.argumentProposition,
    input.problemStatement,
  );
  if (!aboutTesla && !aboutBompenger) {
    return true;
  }

  const terms = distinctivePropositionTerms(input.argumentProposition, input.problemStatement);
  const topicHit = terms.some((t) => quoteMatchesTerm(quote, t));
  if (!topicHit) return false;

  if (aboutTesla) {
    if (GENERIC_DRIVER_ASSISTANCE.test(quote)) {
      const specific =
        /\b(tesla|fsd|selvkjøring|full\s*self|supervised|typegodkjen|godkjenning|tad)\b/i.test(
          quote,
        );
      if (!specific) return false;
    }
  }

  if (aboutBompenger) {
    if (ROAD_PROJECT_MARKERS.test(quote) && !TOLL_MARKERS.test(quote)) {
      return false;
    }
  }

  return true;
}