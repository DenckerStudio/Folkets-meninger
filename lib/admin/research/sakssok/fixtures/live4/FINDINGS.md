# Funn fra live Sakssøk etter PR #608 (live4)

Deploy: fm-admin 83ocak2xejbpf09scjvnh4pj, Coolify-deploy 77a6z29km4ozua1ewgdpugse ferdig 2026-12-30 02:23 (UTC+1).
Container SOURCE_COMMIT=68dad912d48ef74abb1edf3b06fe355b0e68de0d. Status running:healthy.
Sjekkoppgaven w8rdt3goijvun1ldmcfxxqtr er satt tilbake til `echo noop` og er fortsatt deaktivert.

Nye søk startet i UI med bot-innlogging. Ingen utkast, ingen publisering.

| Tema | live4-id | Opprettet (UTC) |
|---|---|---|
| forbud mot fossilreklame | 39322e9e-e1df-4839-8b57-b6ae8f9331af | 2026-12-30T01:24:53Z |
| bompenger | a35cf65c-0310-45e8-a971-2090c22d7bd3 | 2026-12-30T01:26:03Z |
| Tesla FSD godkjenning i Norge | 9ab7c720-2720-4c93-bdca-7373be7bb69e | 2026-12-30T01:27:34Z |

Hvert søk ga én ny saksmappe. Ingen nye Tesla-duplikater i denne kjøringen.

## Sammenligning med live3

| Tema | live3 for/mot | live4 for/mot | DNS-oppslag feilet live3 → live4 |
|---|---|---|---|
| fossilreklame | 2 / 5 | 2 / 6 | 5 → 0 |
| bompenger | 0 / 1 | 6 / 5 | 6 → 0 |
| Tesla FSD | 0 / 0 | 2 / 5 | 5 → 0 |

«DNS-oppslag feilet» finnes ikke i noen av de tre live4-JSON-ene. Henting av vanlige HTML-sider og Stortingets publikasjoner lykkes.

## Statuslinje

Deterministisk og i samsvar med tallene:

- fossilreklame: «Kildene viser ulike syn på «forbud mot fossilreklame» (2 verifiserte argumenter for og 6 mot).»
- bompenger: «Kildene viser ulike syn på «bompenger» (6 verifiserte argumenter for og 5 mot).»
- Tesla: «Kildene viser ulike syn på «Tesla FSD godkjenning i Norge» (2 verifiserte argumenter for og 5 mot).»

live3 hadde for fossilreklame en ensidig formulering («det kreves et forbud»), og for bompenger/Tesla en teknisk linje om antall utsagn. Det er rettet. For Tesla er linjen likevel misvisende i innhold, fordi argumentene ikke handler om godkjenning av Tesla FSD (se under).

## Kilder

### fossilreklame — bra
Faktakvitteringen har Dokument 8:12 S (2026–2027) og Innst. 120 S (2026–2027), som er saken om forbud mot reklame for fossil energi. Argumentene er hentet derfra og er på tema. «Formålet bryter altså grunnleggende med Norges klimaforpliktelser i Parisavtalen» står i Dokument 8:12 og gjelder formålet med fossilreklame.

Vedlegg-PDF-en inns-202627-120s-vedlegg.pdf feiler nå med «DOMMatrix is not defined» (pdf_error), ikke DNS. HTML-utgaven av samme innstilling ble lest, så innholdet mangler ikke av den grunn.

Irrelevante Storting-dokumenter ble hentet (Dokument 8:176 S om nyttårsfeiring, Innst. 225 S om digital suverenitet, referat 17.11.2026 om selvbestemt livsavslutning, referat 08.06.2026 om politiloven og bustøttelova), men de er ikke med i faktakvitteringen. Filteret etter fulltekst fjernet dem fra saksmappe/kvittering. De brukte likevel hentebudsjett.

### bompenger — klart bedre, men noen «for»-argumenter er om veiprosjektet
live3 hadde ingen relevante Storting-dokumenter. live4 har flere på tema: Innst. 218 S (E6 Ulsberg–Melhus), Innst. 281 S (Sollihøgda), Innst. 240 S (rv. 4), Innst. 222 S (Nordøyvegen), Dokument 8:169 S, referat 28.04.2026, samt Lovdata-forskrifter om bompenger og Vegvesenets side om kilometerbaserte bompenger.

Svakheter:
- Tre av seks «for»-argumenter handler om nytten av veiprosjektet, ikke om bompenger: «E6 Ulsberg–Melhus er en viktig del av hovedtransportåren…», «Ny E16 under Sollihøgda fjerner en flaskehals…», «Ny E16 vil ikke minst gi en tryggere vei.»
- To Lovdata-titler viser fortsatt `&#xa0;` («over 3&#xa0;500 kg»).
- Innst. 57 S (trygge skoleveier) og Dokument 8:130 S (Svalbard) ble hentet, men er ikke i kvitteringen.

### Tesla FSD — fortsatt for svakt
Faktakvitteringen har bare:
- Statens vegvesen, «Avanserte førerstøttesystemer» (generell side, ikke Tesla FSD-godkjenning)
- ITavisen, «Sverige har godkjent Tesla TAD – norske politikere er «bekymret»» (HTTP 403, 49 tegn)
- Motor.no, «EU godkjenner Teslas selvkjørings-system»

Argumentene for/mot er i hovedsak generelle utsagn om førerstøttesystemer fra Vegvesen-siden, ikke om hvorvidt Tesla FSD bør godkjennes i Norge. Statuslinjen sier derfor «ulike syn» på et spørsmål kildene ikke egentlig besvarer.

Relevant Storting-kilde som mangler helt:
- Skriftlig spørsmål, Dokument nr. 15:116 (2026–2027), innlevert 08.10.2026, besvart 16.10.2026: Jørgen H. Kristiansen (KrF) til samferdselsministeren om Tesla FSD (Supervised), norske innspill til EU og nasjonal anerkjennelse. Svar fra Kamzy Gunaratnam: Norge avventer EUs beslutning og forholder seg til EØS.
- URL: https://www.stortinget.no/no/Saker-og-publikasjoner/Sporsmal/Skriftlige-sporsmal-og-svar/Skriftlig-sporsmal/?qnid=127642
- Strengen qnid / Skriftlig spørsmål finnes ikke i tesla.json. Dokumentet ble ikke hentet.

Storting-delsøket logget 12 treff før filter og lagret hit_count 4 etter filter. De hentede Storting-URL-ene som ligger i fetch_diagnostics er ikke om Tesla FSD: Innst. 205 S (utvisningsreform), Innst. 115 S (EU-medlemskap), Innst. 99 L (datasenter), Innst. 439 L (sjøfolk), Innst. 396 S (solkraft), Dokument 8:3 S (klima), Dokument 8:17 S (solceller), Innst. 159 S (ALS), Dokument 8:96 S (klimakrav kjøretøy), Innst. 350 L (alternativt drivstoff), Dokument 8:1 S (næringspolitikk), Dokument 8:31 S, og referater/voteringer uten Tesla/FSD. Etter sammenslåing var det 8 treff, og lokal AI beholdt 3, som er de tre kildene over. Ingen av de irrelevante Storting-dokumentene ligger i kvitteringen.

## Ble relevante Storting-dokumenter tapt på grunn av hentebudsjettet?

Ikke påvist.

- fossilreklame og bompenger har de relevante Storting-dokumentene i saksmappe og kvittering.
- For Tesla ble budsjettet brukt på irrelevante Storting-publikasjoner, men det relevante dokumentet som er funnet manuelt er et skriftlig spørsmål (Dokument 15), ikke en innstilling eller et representantforslag. Det ble ikke hentet i det hele tatt. Det peker på at skriftlige spørsmål ikke blir funnet, ikke på at et allerede funnet relevant dokument ble droppet fordi budsjettet var brukt opp.
- Uthentede irrelevante katalogdokumenter ble fjernet før kvitteringen, så de lekket ikke inn i saksmappe.

## Det som fortsatt bør rettes

1. Tesla FSD: finn skriftlige spørsmål på Stortinget når temaet er behandlet der, særlig Dokument nr. 15:116 (2026–2027). Ikke la generelle sider om førerstøttesystemer bære både for- og mot-argumentene.
2. Ikke kall kildene «ulike syn» på Tesla FSD-godkjenning når argumentene bare gjelder førerstøtte generelt.
3. Bompenger: ikke klassifiser nytten av et veiprosjekt som argument for bompenger.
4. PDF-parseren feiler med «DOMMatrix is not defined» i containeren. For fossilreklame fantes HTML-alternativ, men PDF-vedlegg blir uleselige.
5. Dekod `&#xa0;` i Lovdata-titler.
6. Prioriteringen av Storting-katalogtreff (+6) bruker hentebudsjett på dokumenter som senere blir filtrert bort. Det ga ikke dokumentert tap av relevante dokumenter i denne kjøringen, men det er fortsatt sløsing.

## Filer

- fossilreklame.json, bompenger.json, tesla.json
- *-started.png, *-full.png, *-arguments.png, 00-start.png
- summary.json, compare.txt
