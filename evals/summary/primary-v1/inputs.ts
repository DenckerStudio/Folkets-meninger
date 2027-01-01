import questions from "./questions.json"
import sources from "./sources.json"

// Keep answer keys, abstention labels and evaluation categories out of inputs.
export const primaryInputs = questions.map(({ id, question, sources: refs }) => ({
  id,
  question,
  documents: Object.fromEntries(refs.map(ref => {
    const { documentId, locator, passage } = sources[ref as keyof typeof sources]
    return [ref, `${documentId} (${locator})\n${passage}`]
  })),
}))
