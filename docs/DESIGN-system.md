# Visuell standard for Folkets Meninger

Dette er en gradvis modernisering, ikke en utskifting av komponentbiblioteket. Den nye sakssiden er referanse for leserekkefølge, typografi, luft og nøktern bevegelse.

## Grunnmur

- Bruk de eksisterende semantiske tema-tokenene i `app/globals.css` og `cn()`: `bg-card`, `border-border`, `text-foreground`, `text-muted-foreground`, `text-brand`. Lys og mørk modus skal fungere uten egne hardkodede paletter.
- Foretrekk eksisterende `Button`, `AnimatedTabs`, `Dialog`, `Drawer`, `Skeleton` og `QuietDisclosure` i `components/ui/` fremfor nye lokale kopier.
- Én primær handling per visuell gruppe. Bruk minst 44 CSS-piksler trefflate, synlig tastaturfokus, tydelige feilmeldinger og status som ikke kun uttrykkes med farge.
- Unngå doble sett med faner eller navigasjon til de samme delene. Sakssiden har én samlet, tilgjengelig navigasjonsrad; lenker til innhold beholder dypkobling og språkvalg.
- Bruk tydelig H1, korte sekundære beskrivelser og avstand fremfor en samling tunge kort. Kilder og detaljer er lett tilgjengelige; sekundært innhold kan foldes ut.
- Politiske holdninger behandles nøytralt. Animasjoner og visuelle signaler skal ikke belønne en bestemt mening eller oppfordre brukeren til å stemme uten å forstå saken.

## Bevegelse

- 120–180 ms for hover, fokus og små kontroller; maks ca. 220 ms for en enkel innholdsovergang. Unngå å skjule første meningsfulle innhold bak innlastingsanimasjon.
- Bevar redusert bevegelse via `motion-safe:` / `motion-reduce:` eller eksisterende `usePrefersReducedMotion`. Native disclosure og tastaturnavigasjon skal fungere uten animasjon.
- Bruk eksisterende Motion-bibliotek der en overgang er nyttig. Nexus UI og Wensity kan inspirere valg av faner, kontroller og skeleton, men hent ikke inn komponenter eller lisenser ukritisk. Bruk ingen nye biblioteker uten en klar fordel.

## Gradvis utrulling

1. Sakssiden: tittel, status, kilde, sammendrag, deltakelse og sekundære detaljer.
2. Saker og søk: samme liste-, filter- og tomtilstandsmønster, også på mobil.
3. Avstemninger og høringer: samme handlingsstil, kilde/status og frist; ikke endre stemmelogikken.
4. Diskusjon, profilsider og administrasjon: samme primitive knapper, faner, dialog, kort og tilstander.
5. Verifiser hver avgrenset endring i lys og mørk modus, ved mobilbredde og med redusert bevegelse. Ikke bytt ut fungerende komponenter bare for å endre utseendet.

Ingen politikk-, data- eller publiseringslogikk endres som del av en visuell migrering.
