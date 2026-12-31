// Test process only. Each response is prewritten gold (or a deliberate failure).
import assert from "node:assert/strict"
import { challengeCases } from "./challenge-cases"

let index = 0
globalThis.fetch = async (url, options) => {
  assert.equal(url, "http://127.0.0.1:11434/v1/chat/completions")
  assert.equal(options?.redirect, "error")
  assert.ok(options?.signal instanceof AbortSignal)
  assert.equal(typeof options?.body, "string")
  const body = JSON.parse(options.body as string)
  assert.equal(body.model, "syntetisk")
  const row = challengeCases[index++]
  assert.ok(row, "Unexpected extra request")
  // The answer, category, and ID must never be supplied to the model.
  assert.deepEqual(JSON.parse(body.messages[1].content), {
    question: row.question, documents: row.documents,
  })
  let answer = row.expected
  if (process.env.CHALLENGE_MOCK === "wrong" && index === 1 && answer) {
    answer = { ...answer, source: "feil" }
  }
  if (process.env.CHALLENGE_MOCK === "invalid" && index === 2) {
    return Response.json({ choices: [] })
  }
  return Response.json({ choices: [{
    finish_reason: "stop",
    message: { role: "assistant", content: JSON.stringify({ answer }) },
  }] })
}
