HAMARTECH:SPILL — PUBLISERING

GITHUB PAGES (STATISK RESERVEVISNING)
1. Push prosjektet til GitHub-branch main.
2. I repositoryet åpner du Settings → Pages.
3. Velg GitHub Actions under Build and deployment hvis det ikke allerede er valgt.
4. Følg byggingen under Actions. Når den er grønn, viser Pages-adressen under Settings → Pages.

Workflowen bygger selv med npm ci og publiserer dist/. Ikke last opp node_modules eller .npm-cache.
GitHub Pages kjører ikke Node-serveren. Program, søk, filtre, favoritter og kart fungerer, mens konto, innlogging og interesseregistrering er deaktivert. Ingen brukerkontoer eller registreringer lagres der.

NODE-WEBHOTELL
For et webhotell som støtter Node, velg server.mjs som startfil. Hvis panelet bare godtar app.js, kan den filen brukes som kompatibilitetsstart. Last opp app.js, server.mjs, package.json, package-lock.json og dist/; kjør npm ci i appmappen hvis panelet tilbyr terminal. La webhotellet sette PORT-miljøvariabelen.

Hvis webhotellet rapporterer MODULE_NOT_FOUND for app.js eller server.mjs, er startfilen eller opplastingsmappen feil: feilmeldingen må vise at filen mangler i public_html. Sammenlign startfilens fulle sti i Node-panelet med faktisk opplastingsmappe.

STED OG PROGRAM
Oppmøtestedet er Hamar Kulturhus, 2. etasje, Torggata 100, 2317 Hamar — ikke Hamar bibliotek i et annet bygg. Datoer og klokkeslett er foreløpige forslag. En interesse er ikke en plassreservasjon eller billett.
