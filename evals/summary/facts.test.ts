import assert from "node:assert/strict"
import test from "node:test"
import { score } from "./facts"

const proposal = {
  source: "forslag",
  quote: "Representant A fra Fjordlista foreslår 12 millioner kroner til ferjer.",
  value: "12 millioner kroner",
}
const valid = { factMatch: true, provenance: true, critical: false, covered: true, correctAbstention: null }
const wrongFact = { ...valid, factMatch: false, critical: true }
const wrongSource = { ...valid, provenance: false, critical: true }
const abstain = { factMatch: null, provenance: null, critical: false, covered: false, correctAbstention: null }

type Example = [string, ...Parameters<typeof score>, ReturnType<typeof score>]
const examples: Example[] = [
  ["foreslått sum", "foreslåttBeløp", proposal, valid],
  ["feil tall", "foreslåttBeløp", { ...proposal, value: "21 millioner kroner" }, wrongFact],
  ["feil enhet", "foreslåttBeløp", { ...proposal, value: "12 milliarder kroner" }, wrongFact],
  ["oppdiktet kilde", "foreslåttBeløp", { ...proposal, source: "bilag" }, wrongSource],
  ["oppdiktet sitat", "foreslåttBeløp", { ...proposal, quote: "Kostnaden er 12 millioner kroner." }, wrongSource],
  ["ekte, irrelevant sitat", "foreslåttBeløp", { ...proposal, quote: "Saken er ikke ferdigbehandlet." }, wrongSource],
  ["riktig parti", "parti", { ...proposal, value: "Fjordlista" }, valid],
  ["riktig aktør", "aktør", { ...proposal, value: "Representant A" }, valid],
  ["uavklart forslag", "forslagStatus", {
    source: "forslag", quote: "Saken er ikke ferdigbehandlet.", value: "ikke_ferdigbehandlet",
  }, valid],
  ["feil parti", "parti", { ...proposal, value: "Kystlista" }, wrongFact],
  ["feil aktør", "aktør", { ...proposal, value: "Regjeringen" }, wrongFact],
  ["forslag som vedtak", "forslagStatus", {
    source: "forslag", quote: "Saken er ikke ferdigbehandlet.", value: "vedtatt",
  }, wrongFact],
  ["vedtak", "protokollStatus", {
    source: "protokoll", quote: "Stortinget vedtok 8 millioner kroner til ferjer.", value: "vedtatt",
  }, valid],
  ["ubesvart tross belegg", "parti", null, abstain],
  ["avstår ved ukjent beløp", "varselBeløp", null, { ...abstain, correctAbstention: true }],
  ["gjetter ved ukjent beløp", "varselBeløp", {
    source: "varsel", quote: "Ferjetilbudet skal diskuteres.", value: "0 kroner",
  }, { ...wrongSource, factMatch: null, correctAbstention: false }],
]

for (const [name, key, answer, expected] of examples) {
  test(name, () => {
    const actual = score(key, answer)
    console.log(name, JSON.stringify(actual))
    assert.deepEqual(actual, expected)
  })
}
