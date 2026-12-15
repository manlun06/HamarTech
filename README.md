# HamarTech:Spill

Nettside for HamarTech, et skoleprosjekt om spill, teknologi og kreativitet. Prosjektet bruker React, TypeScript, Vite, React Leaflet og en liten Node.js-server.

## Kjør lokalt

Installer Node.js 24 LTS eller nyere, åpne denne mappen i terminalen og kjør:

```sh
npm ci
npm run dev
```

Vite viser adressen til utviklingssiden i terminalen. Denne varianten bruker Node-serverens API for konto og interesseregistrering. For å starte den samlede Node-versjonen etter bygging:

```sh
npm run build
npm start
```

## GitHub Pages

Repositoryet bygger og publiserer en statisk reservevisning automatisk når du sender en commit til `main`. I GitHub velger du **Settings → Pages → Build and deployment → GitHub Actions** hvis Pages ikke allerede er aktivert.

Pages-versjonen inneholder program, aktivitetssøk, filtre, favoritter og kart. Den bruker ikke Node-serveren, så konto, innlogging og interesseregistrering er slått av der. Ingen brukerinformasjon sendes eller lagres i reservevisningen. Kartbilder og OpenStreetMap-fliser trenger internett.

## Arrangementinformasjon

Oppmøtestedet er Hamar Kulturhus, 2. etasje, Torggata 100, 2317 Hamar. Datoer og klokkeslett i programmet er foreløpige forslag og må bekreftes før de regnes som et faktisk arrangement. Interesseregistrering er ikke en billett eller plassreservasjon.

## Webhotell med Node

`server.mjs` starter Node-serveren og kan brukes av et Node-webhotell som støtter ES-moduler. `app.js` er en kompatibilitetsstartfil for paneler som krever dette filnavnet. Følg `README-PUBLISERING.txt` for feilsøking av serveroppsett.

## Bygg

```sh
npm ci
npm run build
```

Bygde filer legges i `dist/`. `npm test` kjører prosjektets tester.

## Nedlastinger

- [Last ned den oppdaterte nettsiden uten Node.js](nedlastinger/HamarTech-nettside-oppdatert-uten-Node.zip). Pakk ut ZIP-filen og åpne `index.html` i nettleseren. Eksterne bilder og kart trenger internett.
- [Last ned dokumentasjon og refleksjon](nedlastinger/HamarTech-dokumentasjon-og-refleksjon.docx).

Konto i den lokale forhåndsvisningen lagres bare i nettleseren på enheten. Billettsalg og betaling er ikke koblet til denne pakken.
