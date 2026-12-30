# Formbricks drift (fase 1)

## Opprette eller oppdatere undersøkelser (utkast)

```bash
FORMBRICKS_API_KEY=… \
FORMBRICKS_WORKSPACE_ID=… \
node scripts/formbricks/create-phase1-surveys.mjs
```

Skriptet er idempotent: finner eksisterende handlingsklasser og undersøkelser på navn, oppdaterer ved behov, og skriver `lib/formbricks/phase1-deployed.manifest.json` inkrementelt.

Kjør **ikke** mot produksjon uten godkjenning. Aktiver undersøkelser manuelt i Formbricks etter merge.

Valgfritt: `--close-enps` avslutter engelsk eNPS-eksempelundersøkelse.

## Slette svar eldre enn 12 måneder

Personvernerklæringen forutsetter at enkeltstående Formbricks-svar slettes senest etter 12 måneder.

**Alternativ A (anbefalt om tilgjengelig):** Sett tilsvarende retention i Formbricks-instillinger på self-hostet instans.

**Alternativ B:** Planlegg månedlig kjøring i Coolify (scheduled task) på en sikker runner med `FORMBRICKS_API_KEY`:

```bash
FORMBRICKS_API_KEY=… \
FORMBRICKS_WORKSPACE_ID=… \
node scripts/formbricks/purge-responses-older-than-12m.mjs --dry-run
# Fjern --dry-run når loggen ser riktig ut
```

Skriptet lister svar via management API og sletter enkeltvise svar eldre enn 12 måneder. API-nøkkel logges aldri.