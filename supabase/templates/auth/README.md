# Supabase Auth (GoTrue) e-postmaler med 6-sifret OTP

Disse malene gjelder **selvholdt Supabase** (`supabase-folkets` på Coolify, `supabase/gotrue:v2.186.0`).
fm-web sender ikke innloggings-/bekreftelses-OTP; **GoTrue** gjør det via SMTP.

## Maler med `{{ .Token }}` (6 siffer)

| Fil | GoTrue-type | Når den sendes |
| --- | --- | --- |
| `magic_link.html` | `magic_link` | `signInWithOtp` (e-postkode på `/auth/login`) |
| `confirmation.html` | `confirmation` | Registrering når e-postbekreftelse er på |
| `recovery.html` | `recovery` | `resetPasswordForEmail` (glemt passord) |
| `email_change.html` | `email_change` | Endring av e-postadresse |
| `reauthentication.html` | `reauthentication` | Sensitive handlinger (valgfri i prod compose i dag) |

Emnelinjer: [`lib/email/auth-supabase/subjects.ts`](../../../lib/email/auth-supabase/subjects.ts).

`plain/*.txt` er **referanse** for ren tekst (GoTrue v2.186.0 sender kun HTML fra URL-fetch).

**Ikke OTP:** nyhetsbrev, fm-web (`lib/email/nodemailer.ts`), admin SMS.

## fm-web: mal-URL-er (produksjon)

Etter merge til `main` deployer Coolify **fm-web** automatisk. GoTrue henter HTML med
**HTTP GET** fra:

`{base}/gotrue-mailer-templates/<type>.html`

- Eksempel offentlig: `https://www.folkets-meninger.no/gotrue-mailer-templates/magic_link.html`
- Anbefalt internt (Docker): `http://<fm-web-intern-host>:<port>/gotrue-mailer-templates/magic_link.html`

Ruten ligger utenfor `middleware`-matcher; Go-`{{ .Token }}`-syntaks returneres uendret.
Ingen brukerdata, kun statiske filer fra `supabase/templates/auth/`.

Verifiser etter fm-web-deploy (ingen e-post nødvendig):

```bash
curl -sS "https://www.folkets-meninger.no/gotrue-mailer-templates/magic_link.html" | head -5
# Skal inneholde {{ .Token }} litteralt
```

## Lokal utvikling (Supabase CLI)

`supabase/config.toml` bruker `content_path = "./supabase/templates/auth/..."` (fra **repo-roten**,
slik `supabase db start` validerer). Restart lokal Auth og sjekk Mailpit.

## Produksjon — deploy (rekkefølge)

GoTrue **v2.186.0** behandler `GOTRUE_MAILER_TEMPLATES_*` som **URL** (må starte med `http`).
Tom verdi eller inline HTML → innebygd engelsk standardmal.

1. **Merge PR** til `main` og vent til **fm-web**-deploy er ferdig (mal-ruten må finnes).
2. Finn **intern** fm-web-base på Supabase-stackens Docker-nett (Coolify → fm-web →
   «Internal URL» / tjenestenavn, typisk port 3000).
3. Generer utkast (bytt base om nødvendig):

   ```bash
   node scripts/print-gotrue-mailer-env.mjs 'http://<fm-web-internal>:3000'
   ```

4. På **auth**-tjenesten i `supabase-folkets`, sett (minst):
   - `GOTRUE_MAILER_SUBJECTS_CONFIRMATION`
   - `GOTRUE_MAILER_SUBJECTS_MAGIC_LINK`
   - `GOTRUE_MAILER_SUBJECTS_RECOVERY`
   - `GOTRUE_MAILER_SUBJECTS_EMAIL_CHANGE`
   - `GOTRUE_MAILER_TEMPLATES_*` til de tilsvarende **http(s)-URL-ene** fra skriptet
5. **Valgfritt:** `GOTRUE_MAILER_SUBJECTS_REAUTHENTICATION` +
   `GOTRUE_MAILER_TEMPLATES_REAUTHENTICATION` — ikke i live compose i dag.
6. **Restart auth**-containeren (ikke fm-web alene).
7. Fra en vert som auth bruker: `curl -sS "<GOTRUE_MAILER_TEMPLATES_MAGIC_LINK>" | grep -F '{{ .Token }}'`
8. Manuell innlogging med e-postkode i prod når godkjent (sendes reell e-post).

### Rollback

1. Sett `GOTRUE_MAILER_TEMPLATES_CONFIRMATION`, `_MAGIC_LINK`, `_RECOVERY`, `_EMAIL_CHANGE`
   (og evt. `_REAUTHENTICATION`) til **tomme** verdier som før.
2. Restart **auth** — GoTrue faller tilbake til innebygde engelske maler.
3. fm-web kan stå på ny versjon; ubrukte URL-er skader ikke.

## Forhåndsvisning (lokalt)

`node scripts/render-auth-email-preview.mjs` → PNG under `/opt/cursor/artifacts/`.