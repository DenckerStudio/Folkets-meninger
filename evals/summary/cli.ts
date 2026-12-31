import { readFileSync } from "node:fs"
import { z } from "zod"
import { gold, score } from "./facts"

const keys = Object.keys(gold) as (keyof typeof gold)[]
const text = z.string().refine(value => value.trim().length > 0)
const schema = z.array(z.strictObject({
  key: z.enum(keys),
  answer: z.strictObject({ value: text, source: text, quote: text }).nullable(),
}))

function ratio(flags: (boolean | null)[]) {
  return { count: flags.filter(Boolean).length, denominator: flags.filter(v => v !== null).length }
}

function run(path: string) {
  const parsed = schema.safeParse(JSON.parse(readFileSync(path, "utf8")))
  if (!parsed.success) {
    console.error("Ugyldig format", parsed.error.issues.map(issue => issue.path.join(".")))
    return 2
  }
  const rows = parsed.data
  const missing = keys.filter(key => !rows.some(row => row.key === key))
  const duplicates = keys.filter(key => rows.filter(row => row.key === key).length > 1)
  if (missing.length || duplicates.length) {
    console.error(JSON.stringify({ missing, duplicates }))
    return 2
  }

  const results = rows.map(({ key, answer }) => ({ key, ...score(key, answer) }))
  const eligible = results.filter(r => gold[r.key] !== null)
  const critical = ratio(results.map(r => r.critical))
  console.log(JSON.stringify({
    factMatch: ratio(results.map(r => r.factMatch)),
    provenance: ratio(results.map(r => r.provenance)),
    coverage: ratio(eligible.map(r => r.covered)),
    documentedCorrect: ratio(eligible.map(r => r.factMatch === true && r.provenance === true)),
    correctAbstention: ratio(results.map(r => r.correctAbstention)),
    critical,
    results,
  }, null, 2))
  return critical.count ? 1 : 0
}

if (process.argv.length !== 3) {
  console.error("Bruk npm run eval:summary -- <fil.json>")
  process.exitCode = 2
} else {
  try {
    process.exitCode = run(process.argv[2])
  } catch (error) {
    if (!(error instanceof SyntaxError) && !(error instanceof Error && "code" in error)) throw error
    console.error("Kunne ikke lese JSON-filen")
    process.exitCode = 2
  }
}
