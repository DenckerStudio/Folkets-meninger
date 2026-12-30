# Formbricks drift (fase 1)

## Opprette eller oppdatere undersøkelser (utkast)

```bash
FORMBRICKS_API_KEY=… \
FORMBRICKS_WORKSPACE_ID=… \
node scripts/formbricks/create-phase1-surveys.mjs
```

Skriptet er idempotent: finner eksisterende handlingsklasser og undersøkelser på navn innenfor workspace, oppdaterer ved `--update`, og skriver `lib/formbricks/phase1-deployed.manifest.json` inkrementelt.

- `--update` oppdaterer bare undersøkelser med status `draft` eller `paused`. Aktive undersøkelser hoppes alltid over (ingen recreate).
- Kjør **ikke** mot produksjon uten godkjenning.

Valgfritt: `--close-enps` avslutter engelsk eNPS-eksempelundersøkelse.

### Språk (norsk bokmål)

**default-language-only** (standard når ingen survey har nb i `languages[]`): norsk tekst i `default`-felter, uten `languages[]` på body. Eksplisitt: `--default-language-only` / `--no-default-language-only`.

Når nb finnes på en eksisterende survey kopierer skriptet `languages[]` (Formbricks 6.2.0 har ikke `/management/languages`). Uten nb og med `--no-default-language-only` stopper skriptet med feilmelding.

`productOverwrites` settes til **Påkrevd** / **Send** der API støtter det. Nettleseren kaller `setLanguage` bare når `NEXT_PUBLIC_FORMBRICKS_SDK_SET_LANGUAGE=1`; ellers oversettes innebygd engelsk i modal via `modal-ui-nb`.

Knappetekster på spørsmål: `buttonLabel` **Neste** / **Send**, `backButtonLabel` **Tilbake** per spørsmål. Avslutningskort uten `buttonLabel` (API krever lenke). `singleUse`: `{ enabled: false, isEncrypted: true }`.

`--dry-run` validerer og logger planlagte endringer uten POST/PUT eller manifest-skriving.

### Validering

```bash
node --test scripts/formbricks/create-phase1-surveys.validation.test.mjs
node --test scripts/formbricks/purge-old-responses-core.test.mjs
```

## Daglig sletting av svar eldre enn 12 måneder

Personvernerklæringen forutsetter at enkeltstående svar slettes senest etter tolv måneder.

### Anbefalt: Coolify scheduled task (daglig)

| Felt | Verdi |
|------|--------|
| Tidssone | Europe/Oslo |
| Cron | `30 3 * * *` (kl. 03:30 hver natt) |
| Kommando | `curl -fsS -H "x-cron-secret: $CRON_SECRET" "https://www.folkets-meninger.no/api/cron/formbricks-purge-responses"` |

Bruk samme `CRON_SECRET` som andre fm-web cron-ruter. `FORMBRICKS_API_KEY` må ligge i app-miljøet (aldri i cron-URL).

Prøvekjøring uten sletting:

```bash
curl -fsS -H "x-cron-secret: $CRON_SECRET" \
  "https://www.folkets-meninger.no/api/cron/formbricks-purge-responses?dryRun=1"
```

### Manuelt fra repo (ved feilsøking)

```bash
FORMBRICKS_API_KEY=… \
FORMBRICKS_WORKSPACE_ID=… \
node scripts/formbricks/purge-responses-older-than-12m.mjs --dry-run
```

Algoritmen henter alltid `skip=0` på nytt etter sletting til ingen gamle svar gjenstår på første side.