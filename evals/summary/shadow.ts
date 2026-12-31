import { z } from "zod"
import { scoreEvidence } from "./facts"
import { cases } from "./shadow-cases"

const text = z.string().refine(value => value.trim().length > 0)
const output = z.strictObject({
  answer: z.strictObject({ value: text, source: text, quote: text }).nullable(),
})
const completion = z.object({
  choices: z.tuple([z.object({
    finish_reason: z.literal("stop"),
    message: z.object({ role: z.literal("assistant"), content: text }),
  })]),
})

const instruction = `Svar kun ut fra kildene. Returner JSON {"answer":{"value":"kort svar","source":"kilde-ID","quote":"én hel ordrett setning med tegnsetting"}}.
Bruk kildens skrivemåte. For status bruk vedtatt, ikke_vedtatt eller ikke_ferdigbehandlet.
Ved manglende eller motstridende bevis returner {"answer":null}.`

function ratio(values: boolean[]) {
  return { count: values.filter(Boolean).length, denominator: values.length }
}

async function run() {
  const [port, model] = z.tuple([
    z.string().regex(/^[1-9]\d{0,4}$/).refine(p => Number(p) <= 65535), text,
  ]).parse(process.argv.slice(2))
  const results: Array<ReturnType<typeof scoreEvidence> & { id: string; elapsedMs: number }> = []
  for (const [id, { question, documents, expected }] of Object.entries(cases)) {
    if (expected && !documents[expected.source]?.includes(expected.quote)) throw new Error("Fasit")
    const start = performance.now()
    const response = await fetch(`http://127.0.0.1:${port}/v1/chat/completions`, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(120_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model, temperature: 0, stream: false, max_tokens: 512,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: instruction },
          { role: "user", content: JSON.stringify({ question, documents }) },
        ],
      }),
    })
    if (!response.ok) throw new Error("HTTP")
    const { choices } = completion.parse(await response.json())
    const elapsedMs = performance.now() - start
    const { answer } = output.parse(JSON.parse(choices[0].message.content))
    results.push({ id, elapsedMs, ...scoreEvidence(expected, answer, documents) })
  }

  const eligible = results.filter(r => r.correctAbstention === null)
  const answered = results.filter(r => r.covered)
  const times = results.map(r => r.elapsedMs).sort((a, b) => a - b)
  const percentile = (p: number) => times[Math.ceil(p * times.length) - 1]
  const critical = ratio(results.map(r => r.critical))
  console.log(JSON.stringify({
    model,
    precision: ratio(answered.map(r => r.factMatch === true && r.provenance === true)),
    coverage: ratio(eligible.map(r => r.covered)),
    correctAbstention: ratio(results.filter(r => r.correctAbstention !== null).map(r => r.correctAbstention === true)),
    critical,
    latencyMs: { p50: percentile(0.5), p95: percentile(0.95) },
    results,
  }))
  return critical.count || !answered.length ? 1 : 0
}

run().then(code => { process.exitCode = code }).catch(error => {
  console.error("Avbrutt måling", error.name, "– sjekk port, modell og svarformat.")
  process.exitCode = 2
})
