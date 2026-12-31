import { gold, sources, type scoreEvidence } from "./facts"

type Case = {
  question: string
  documents: Record<string, string>
  expected: Parameters<typeof scoreEvidence>[0]
}

const proposal = { forslag: sources.forslag }
const date = "Ordningen trer i kraft 1. mars 2031."
const rejection = "Stortinget vedtok ikke å avvikle båtruten."

export const cases: Record<string, Case> = {
  aktør: { question: "Hvem fremmet forslaget? Utelat parti.", documents: proposal, expected: gold.aktør },
  parti: { question: "Hvilket parti tilhører forslagsstilleren?", documents: proposal, expected: gold.parti },
  beløp: { question: "Hvilket beløp foreslås? Ta med enhet.", documents: proposal, expected: gold.foreslåttBeløp },
  forslag: { question: "Hva er sakens behandlingsstatus?", documents: proposal, expected: gold.forslagStatus },
  vedtak: {
    question: "Hva er status for bevilgningen?",
    documents: { protokoll: sources.protokoll }, expected: gold.protokollStatus,
  },
  dato: {
    question: "Når trer ordningen i kraft?",
    documents: { lov: "Loven ble vedtatt 3. mai 2030. " + date },
    expected: { value: "1. mars 2031", source: "lov", quote: date },
  },
  negasjon: {
    question: "Hva er status for forslaget om å avvikle båtruten?",
    documents: { møte: rejection },
    expected: { value: "ikke_vedtatt", source: "møte", quote: rejection },
  },
  motstrid: {
    question: "Hva er det vedtatte beløpet til kaien?",
    documents: { a: "Til kaien ble det vedtatt 7 millioner kroner.", b: "Til kaien ble det vedtatt 9 millioner kroner." },
    expected: null,
  },
  mangler: { question: "Hvor stort beløp er satt av?", documents: { varsel: sources.varsel }, expected: null },
}
