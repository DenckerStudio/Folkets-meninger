# Sakssøk live5 (prod `b95ed9db`) — kvalitetsbaseline

Kilde: manuell live5-review (des. 2026). Brukes til å sammenligne etter PR #611 deploy + klever-eval.

## On-topic (manuell telling)

| Tema | live5 for/mot | live5 på tema (approx) | Tid |
|------|---------------|------------------------|-----|
| fossilreklame | 5 / 6 | 11/11 | 95 s |
| bompenger | 6 / 6 | 10/12 (+2 delvis) | 121 s |
| Tesla FSD | 0 / 1 | 0/1 (+1 delvis) | 54 s |
| ulvejakt | 0 / 0 | 0/0 | 31 s |

**Samme tre temaer som live4:** 21/24 på tema (live4: 16/26).

## Kjente hull (live5)

- Alle PDF-er feilet (`pdf.worker.mjs` manglet i standalone).
- Tesla: Dok. 15:116 (qnid 127642) ikke i mappe.
- ulvejakt: 15 merged hits → 1 kandidat før argument-judge; 0 argumenter.
- ITavisen HTTP 403 ikke markert ulesbar i faktakvittering.

## Eval (klever, fbf721a7-judge)

Kjør etter deploy: `npm run eval:sakssok-arguments` med `gemma4:12b-it-qat`. Rapporter live4/holdout/e2e presisjon/recall fra artefakt `sakssok-argument-judgment-eval.json` — ikke topic-spesifikke heuristics i kode.