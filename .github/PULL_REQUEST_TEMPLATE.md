## Beskrivelse

<!-- Kort hva som endres og hvorfor. -->

Roadmap: ingen

Changelog: skip

### Roadmap og Changelog (påkrevd for produkt-PR-er)

Fyll ut linjene over etter hver merge. n8n leser dem etter merge og oppdaterer **Appens fremtid**.

**Roadmap:** `ingen` eller kommaseparerte slug-er fra veikartet (små bokstaver, bindestrek). Valgfritt per slug: `slug -> ferdig` (standard ved merge), `pagar` eller `planlagt`.

**Changelog-tittel:** valgfri linje `Changelog-tittel: …` (4–80 tegn). Uten den: første setning i Changelog-teksten, ellers PR-tittelen uten `feat:`/`fix:`-prefiks.

**Changelog:** `skip` eller kort, brukervendt tekst på bokmål (10–2000 tegn). Publiseres automatisk ved merge når ikke `skip` (interne PR-er hoppes over — se `shouldSkipChangelog` i `docs/app-future-pr-ingest.md`).

**Bruk `skip` / `ingen` når PR-en ikke skal påvirke Appens fremtid**, for eksempel:

- titler som starter med `lokal-ai:` eller `[lokal-ai]`
- `docs:`, `chore:`, `ci:`, `test:` i tittel, eller branch `lokal-ai/`
- kun endringer i dokumentasjon, migrasjoner, tester, admin, workflows, evals, scripts eller `.github/`

**Ikke** i Changelog-teksten: commit-SHA, RPC-navn, migrasjonsfiler eller annen intern sjargong. Skriv ikke «AI».