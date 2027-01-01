import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import test from "node:test"
import { z } from "zod"
import { scoreEvidence } from "./facts"
import { primaryInputs } from "./primary-v1/inputs"
import rawQuestions from "./primary-v1/questions.json"
import rawSources from "./primary-v1/sources.json"
import rawGold from "./primary-v1/gold.json"

const text = z.string().trim().min(1)
const ref = z.string().regex(/^[a-z]\d+$/)
const id = z.string().regex(/^P\d{2}$/)
const categories = ["forslag", "negasjon", "vedtak", "aktør", "beløp", "enhet",
  "dato", "ikraft", "stemmetall", "grunnlag"] as const
const questions = z.array(z.strictObject({
  id, category: z.enum(categories), question: text, sources: z.array(ref).min(1),
})).parse(rawQuestions)
const sources = z.record(ref, z.strictObject({
  documentId: text, locator: text, retrieved: z.literal("2027-01-01"),
  url: z.url(), passage: text.max(200),
})).parse(rawSources)
const gold = z.record(id, z.union([
  z.strictObject({ value: text, source: ref, quote: text }),
  z.strictObject({ constructed: z.literal(true), abstain: z.enum(["missing", "conflict"]) }),
])).parse(rawGold)

test("primary-v1: kildehenvisninger og kontrollert kildesnapshot", () => {
  const snapshot = readFileSync("evals/summary/primary-v1/sources.json", "utf8").replaceAll("\r\n", "\n")
  assert.equal(createHash("sha256").update(snapshot).digest("hex"),
    "0f6b7a2150b7b17804ff721e9d407719582a8992c8338dd3c37fb32ff01e11d2")
  const urls = new Set<string>()
  for (const { documentId, locator, url, passage } of Object.values(sources)) {
    urls.add(url)
    const base = "https://data.stortinget.no/eksport/"
    if (documentId.startsWith("votering-")) {
      assert.match(url, /^https:\/\/data\.stortinget\.no\/eksport\/voteringer\?sakid=\d+&format=json$/)
      const [field] = Object.keys(JSON.parse(`{${passage}}`))
      assert.match(field, /^(antall_for|antall_mot|vedtatt|votering_tema)$/)
      assert.equal(locator, `sak_votering_liste / ${documentId.slice(9)} / ${field}`)
    } else if (documentId.startsWith("Prop.")) {
      const paths: Record<string, string> = {
        "Prop. 107 S (2024–2025)": "107-s-20242025/id3095253",
        "Prop. 129 L (2024–2025)": "129-l-20242025/id3096403",
        "Prop. 143 S (2024–2025)": "143-s-20242025/id3100552",
      }
      assert.ok(paths[documentId])
      assert.equal(url, `https://www.regjeringen.no/no/dokumenter/prop.-${paths[documentId]}/`)
    } else {
      assert.match(documentId, /^(inns|vedtak|dok8)-202425-\d{3}[sl]?$/)
      assert.equal(url, `${base}publikasjon?publikasjonid=${documentId}&format=html`)
    }
  }
  assert.equal(urls.size, 21)
})

test("primary-v1: én fasit per spørsmål, eksakt belegg og eksplisitt avståelse", () => {
  assert.equal(questions.length, 35)
  assert.equal(new Set(questions.map(q => q.question)).size, questions.length)
  assert.deepEqual(questions.map(q => q.id).sort(), Object.keys(gold).sort())
  assert.deepEqual(new Set(questions.map(q => q.category)), new Set(categories))
  assert.deepEqual(new Set(questions.flatMap(q => q.sources)), new Set(Object.keys(sources)))
  const withheld: string[] = []
  for (const [index, q] of questions.entries()) {
    const input = primaryInputs[index]
    assert.deepEqual(Object.keys(input), ["id", "question", "documents"])
    assert.equal(input.id, q.id)
    assert.deepEqual(Object.keys(input.documents), q.sources)
    const answer = gold[q.id]
    if ("abstain" in answer) {
      withheld.push(answer.abstain)
      assert.equal(q.category, "grunnlag")
      if (answer.abstain === "conflict") assert.ok(q.sources.length >= 2)
      assert.ok(scoreEvidence(null, null, input.documents).correctAbstention)
      const source = q.sources[0]
      assert.ok(scoreEvidence(null, { value: "gjetning", source, quote: sources[source].passage }, input.documents).critical)
    } else {
      assert.notEqual(q.category, "grunnlag")
      assert.ok(q.sources.includes(answer.source))
      assert.equal(answer.quote, sources[answer.source].passage)
      assert.ok(answer.quote.includes(answer.value), q.id)
      assert.ok(scoreEvidence(answer, answer, input.documents).provenance)
      assert.ok(scoreEvidence(answer, { ...answer, source: "ukjent" }, input.documents).critical)
    }
  }
  assert.deepEqual(withheld.sort(), ["conflict", "missing", "missing", "missing"])
})
