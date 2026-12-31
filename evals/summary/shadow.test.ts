import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import test from "node:test"

function run(mode: string, status: number, port = "11434") {
  const result = spawnSync(process.execPath, [
    "--import", "./evals/summary/shadow-mock.mjs", "--import", "tsx",
    "evals/summary/shadow.ts", port, "syntetisk",
  ], { encoding: "utf8", env: { ...process.env, SHADOW_MOCK: mode } })
  assert.equal(result.status, status, result.stderr)
  if (status === 2) return assert.equal(result.stdout, "")
  return JSON.parse(result.stdout)
}

test("dokumentert presisjon, dekning, avståelse og nærmeste rang", () => {
  const ok = run("ok", 0)
  assert.deepEqual(ok.precision, { count: 7, denominator: 7 })
  assert.deepEqual(ok.coverage, ok.precision)
  assert.deepEqual(ok.correctAbstention, { count: 2, denominator: 2 })
  const times = ok.results.map((r: { elapsedMs: number }) => r.elapsedMs).sort((a: number, b: number) => a - b)
  assert.deepEqual(ok.latencyMs, { p50: times[4], p95: times[8] })
  assert.deepEqual(run("wrong", 1).critical, { count: 1, denominator: 9 })
  assert.deepEqual(run("guess", 1).precision, { count: 7, denominator: 8 })
  assert.deepEqual(run("empty", 1).coverage, { count: 0, denominator: 7 })
})

test("avviser ugyldig port og ufullstendige kjøringer uten delrapport", () => {
  run("ok", 2, "11434/annet")
  for (const mode of ["http", "timeout", "cut", "json", "schema"]) run(mode, 2)
})
