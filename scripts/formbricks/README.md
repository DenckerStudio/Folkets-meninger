# Formbricks drift (fase 1)

## Opprette eller oppdatere undersøkelser (utkast)

```bash
FORMBRICKS_API_KEY=… \
FORMBRICKS_WORKSPACE_ID=… \
node scripts/formbricks/create-phase1-surveys.mjs
```

Skriptet er idempotent: finner eksisterende handlingsklasser og undersøkelser på navn innenfor workspace, oppdaterer ved `--update`, og skriver `lib/formbricks/phase1-deployed.manifest.json` inkrementelt.

- `--update` oppdaterer bare undersøkelser med status `draft` eller `paused`, bevarer spørsmåls-id-er og status.
- Kjør **ikke** mot produksjon uten godkjenning.

Valgfritt: `--close-enps` avslutter engelsk eNPS-eksempelundersøkelse.

### Språk (norsk bokmål)

Popup-tekster som «Required»/«Finish» styres av workspace-språk. Skriptet forsøker å koble en eksisterende **nb/no**-språkressurs via management API. Hvis det ikke lykkes, opprettes surveys uten `languages[]` — sett da default språk til norsk bokmål i Formbricks-grensesnittet.

Knappetekster i undersøkelsen: `buttonLabel` **Send** / **Tilbake** på spørsmål (siste spørsmål = Send).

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