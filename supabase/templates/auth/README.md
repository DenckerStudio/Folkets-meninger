# Supabase Auth (GoTrue) e-postmaler med 6-sifret OTP

Disse malene gjelder **selvholdt Supabase** (`supabase-folkets` på Coolify). fm-web
sender ikke innloggings-/bekreftelses-OTP selv; **GoTrue** gjør det via SMTP.

## Maler med `{{ .Token }}` (6 siffer)

| Fil | GoTrue-type | Når den sendes |
| --- | --- | --- |
| `magic_link.html` | `magic_link` | `signInWithOtp` (e-postkode på `/auth/login`) |
| `confirmation.html` | `confirmation` | Registrering når e-postbekreftelse er på |
| `recovery.html` | `recovery` | `resetPasswordForEmail` (glemt passord) |
| `email_change.html` | `email_change` | Endring av e-postadresse |
| `reauthentication.html` | `reauthentication` | Sensitive handlinger som krever reautentisering |

Emnelinjer og mapping til miljøvariabler ligger i
[`lib/email/auth-supabase/subjects.ts`](../../../lib/email/auth-supabase/subjects.ts).

`plain/*.txt` er **referanse** for ren tekst (GoTrue sender i dag kun HTML fra
`content_path` / `GOTRUE_MAILER_TEMPLATES_*`). Ved behov kan de brukes i en fremtidig
Send Email-hook.

**Ikke OTP:** nyhetsbrev-bekreftelse (`lib/newsletter/confirmation-email-content.ts`),
velkomst-/varslingspost fra fm-web (`lib/email/nodemailer.ts`), admin SMS (telefon).

## Lokal utvikling (Supabase CLI)

`supabase/config.toml` peker `content_path` hit. Etter endring: restart lokal Auth
(f.eks. `supabase stop` / `supabase start`) og sjekk utsendelser i Mailpit.

## Produksjon (Coolify `supabase-folkets`)

Malene i git brukes **ikke** automatisk på prod. Coolify Expert må:

1. Les HTML fra `supabase/templates/auth/<type>.html` etter merge.
2. Oppdatere **auth**-tjenesten (GoTrue) med emne + HTML-innhold:
   - `GOTRUE_MAILER_SUBJECTS_<TYPE>` (se tabell under)
   - `GOTRUE_MAILER_TEMPLATES_<TYPE>` — hele HTML-strengen (én linje eller flerlinje
     i compose, avhengig av stack)
3. **Restart** auth-containeren (ikke bare fm-web).
4. Verifiser med en test-innlogging på staging eller egen e-post — **ikke** i CI.

Alternativt: mount malene som filer og sett env til fil-URL hvis stacken støtter det
(se [GoTrue README](https://github.com/supabase/auth/blob/master/README.md)).

### Emnevariabler (prod)

| Mal | `GOTRUE_MAILER_SUBJECTS_*` |
| --- | --- |
| `magic_link` | `GOTRUE_MAILER_SUBJECTS_MAGIC_LINK` |
| `confirmation` | `GOTRUE_MAILER_SUBJECTS_CONFIRMATION` |
| `recovery` | `GOTRUE_MAILER_SUBJECTS_RECOVERY` |
| `email_change` | `GOTRUE_MAILER_SUBJECTS_EMAIL_CHANGE` |
| `reauthentication` | `GOTRUE_MAILER_SUBJECTS_REAUTHENTICATION` |

Tilsvarende `GOTRUE_MAILER_TEMPLATES_*` for HTML.

Kjør `node scripts/print-gotrue-mailer-env.mjs` fra repo-roten for et utkast til
env-blokk (innhold fra filene, ingen hemmeligheter).

**Obs:** Eksisterende prod-verdier for disse variablene ligger i Coolify, ikke i repo.
Diff mot git etter merge.

### Verifisering på prod

- Innlogging med e-postkode: stor, sammenhengende `012345`-blokk øverst, norsk emne.
- Glemt passord: fortsatt gyldig `{{ .ConfirmationURL }}` i tillegg til kode.
- `enable_confirmations` / `GOTRUE_MAILER_AUTOCONFIRM` styrer om `confirmation` sendes.

## Forhåndsvisning

`node scripts/render-auth-email-preview.mjs` skriver PNG til `/opt/cursor/artifacts/`
(eksempelkode `654321`).