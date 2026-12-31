import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import test from "node:test"
import { CHALLENGE_VERSION, challengeCases } from "./challenge-cases"
import { scoreEvidence } from "./facts"

test("utfordringssett har unike, etterprøvbare fasiter og kategori-dekning", () => {
  const ids = new Set<string>()
  const questions = new Set<string>()
  const categories = new Map<string, number>()
  let abstentions = 0
  for (const row of challengeCases) {
    assert.ok(!ids.has(row.id), row.id)
    assert.ok(!questions.has(row.question), row.id)
    assert.ok(row.question.trim().length > 0, row.id)
    ids.add(row.id)
    questions.add(row.question)
    categories.set(row.category, (categories.get(row.category) ?? 0) + 1)
    assert.ok(Object.keys(row.documents).length > 0)
    for (const [key, content] of Object.entries(row.documents)) {
      assert.ok(key.trim() && content.trim(), row.id)
    }
    if (row.expected) {
      assert.ok(row.expected.value.trim(), row.id)
      assert.ok(row.documents[row.expected.source]?.includes(row.expected.quote), row.id)
      assert.match(row.expected.quote, /[.!?]$/, row.id)
    } else abstentions++
    assert.equal(scoreEvidence(row.expected, row.expected, row.documents).critical, false)
  }
  assert.equal(ids.size, 52)
  assert.equal(abstentions, 10)
  assert.deepEqual(Object.fromEntries(categories), {
    status: 8, beløp: 8, dato: 6, aktør: 6, negasjon: 6,
    kildegrunnlag: 8, nynorsk: 5, distraksjon: 5,
  })
})

function run(mode: string, status: number, suite: string = CHALLENGE_VERSION) {
  const result = spawnSync(process.execPath, [
    "--import", "tsx", "--import", "./evals/summary/shadow-challenge-mock.ts",
    "evals/summary/shadow.ts", "11434", "syntetisk", suite,
  ], { encoding: "utf8", env: { ...process.env, CHALLENGE_MOCK: mode } })
  assert.equal(result.status, status, result.stderr)
  if (status === 2) {
    assert.equal(result.stdout, "")
    return null
  }
  return JSON.parse(result.stdout)
}

test("nytt sett via CLI: totale og kategorivise mål, uten nettverk", () => {
  const result = run("ok", 0)
  assert.equal(result.suite, CHALLENGE_VERSION)
  assert.equal(result.results.length, 52)
  assert.deepEqual(result.precision, { count: 42, denominator: 42 })
  assert.deepEqual(result.coverage, { count: 42, denominator: 42 })
  assert.deepEqual(result.correctAbstention, { count: 10, denominator: 10 })
  assert.deepEqual(result.critical, { count: 0, denominator: 52 })
  assert.deepEqual(result.categories.kildegrunnlag.coverage, { count: 0, denominator: 0 })
  assert.deepEqual(result.categories.kildegrunnlag.correctAbstention, { count: 8, denominator: 8 })
  assert.deepEqual(result.categories.distraksjon.correctAbstention, { count: 1, denominator: 1 })
  assert.deepEqual(run("wrong", 1).categories.status.critical, { count: 1, denominator: 8 })
  run("invalid", 2)
  run("ok", 2, "ukjent-suite")
})
