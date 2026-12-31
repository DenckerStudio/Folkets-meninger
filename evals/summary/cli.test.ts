import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"
import rows from "./example.json"

test("CLI skiller kritiske feil, manglende dekning og ugyldige rader", t => {
  const dir = mkdtempSync(join(tmpdir(), "summary-"))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, "answers.json")
  function check(input: unknown, status: number) {
    writeFileSync(path, JSON.stringify(input))
    const result = spawnSync(process.execPath, ["--import", "tsx", "evals/summary/cli.ts", path], { encoding: "utf8" })
    assert.equal(result.status, status, result.stderr)
    if (status === 2) return assert.equal(result.stdout, "")
    return JSON.parse(result.stdout)
  }

  const ok = check(rows, 0)
  assert.deepEqual(ok.documentedCorrect, { count: 5, denominator: 5 })
  assert.deepEqual(ok.correctAbstention, { count: 1, denominator: 1 })
  const partial = check(rows.map(row => row.key === "parti" ? { ...row, answer: null } : row), 0)
  assert.deepEqual(partial.coverage, { count: 4, denominator: 5 })
  assert.deepEqual(partial.factMatch, { count: 4, denominator: 4 })
  assert.deepEqual(partial.correctAbstention, ok.correctAbstention)
  const bad = check(rows.map(row => row.key === "parti"
    ? { ...row, answer: { ...row.answer, source: "ukjent" } } : row), 1)
  assert.deepEqual(bad.critical, { count: 1, denominator: 6 })
  assert.deepEqual(bad.provenance, { count: 4, denominator: 5 })
  assert.deepEqual(bad.documentedCorrect, { count: 4, denominator: 5 })
  assert.deepEqual(bad.factMatch, ok.factMatch)
  check(rows.slice(0, -1), 2)
  check([...rows, rows[0]], 2)
  check([...rows.slice(0, -1), { key: "ukjent", answer: null }], 2)
  check([...rows.slice(0, -1), { key: "varselBeløp" }], 2)
})
