// Lastes bare i testprosessen. Ingen nettverkstrafikk.
import assert from "node:assert/strict"
import rows from "./example.json" with { type: "json" }

const answers = [
  ...rows.slice(0, 5).map(row => row.answer),
  { value: "1. mars 2031", source: "lov", quote: "Ordningen trer i kraft 1. mars 2031." },
  { value: "ikke_vedtatt", source: "møte", quote: "Stortinget vedtok ikke å avvikle båtruten." },
  null, null,
]
let index = 0
const mode = process.env.SHADOW_MOCK
globalThis.fetch = async (url, options) => {
  assert.equal(url, "http://127.0.0.1:11434/v1/chat/completions")
  assert.equal(options.redirect, "error")
  assert.ok(options.signal instanceof AbortSignal)
  const body = JSON.parse(options.body)
  assert.equal(body.model, "syntetisk")
  assert.deepEqual(Object.keys(JSON.parse(body.messages[1].content)), ["question", "documents"])
  let answer = answers[index++]
  if (mode === "timeout" && index === 2) throw new DOMException("timeout", "TimeoutError")
  if (mode === "http") return new Response(null, { status: 503 })
  if (mode === "wrong" && index === 1) answer = { ...answer, source: "ukjent" }
  if (mode === "guess" && index === 8) answer = answers[0]
  if (mode === "empty") answer = null
  const content = mode === "json" ? "{" : JSON.stringify(mode === "schema" ? {} : { answer })
  return Response.json({ choices: [{
    finish_reason: mode === "cut" ? "length" : "stop",
    message: { role: "assistant", content },
  }] })
}
