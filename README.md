# RoxCoach – Hyrox-träningsapp (prototyp)

Öppna `index.html` i webbläsaren (eller kör `python3 -m http.server 8765`). All data sparas lokalt i webbläsaren (localStorage).

## Flöde
1. **Om dig** – kön (styr Hyrox-vikter), ålder, vikt, träningsbakgrund.
2. **Hälsa & skador** – hälsofråga (läkarråd vid behov) + skadeområden med smärtskala 0–10.
   Smärta ≥ 4 byter ut övningar som belastar området, 0–3 ger varningsnotis.
3. **Utrustning** – saknad utrustning ersätts med alternativ.
4. **Tester** – 7 tester (1 km löp, 1000 m rodd, wall balls, burpees, utfall, häng, planka) → nivå 1–5 i fem kategorier.
5. **Mål** – klass, tävlingsdatum, måltid, träningsdagar, minuter per pass.
6. **Planförslag** – prognos vs mål, realism-bedömning, faser (Bas/Bygg/Topp/Nedtrappning), typvecka.

## I appen
- **Idag**: dagens pass, Race Ready-mätare, veckoremsa, veckoutmaning.
- **Passvy**: Lättare/Normal/Tuffare, kort version, byt övning (🔄), logga RPE, känsla och smärta.
  Rapporterad smärta uppdaterar skadeprofilen så kommande pass anpassas.
- **Framsteg**: mätare, statistik, fysisk profil (start vs nu), testhistorik, nivåer och märken.
- **Flera användare**: Profil → Ny användare / Byt användare / Radera. "↺ Börja om" finns även under onboarding.
- **Gamification**: XP, 9 nivåer, veckostreak (75 % av veckans pass), märken, veckoutmaningar, "bossfight"-test var 4:e vecka.

## Träningslogik (kontrollerad mot källor dec 2026)
- Faser: Bas → Bygg → Topp → Nedtrappning (2 veckor för planer ≥ 12 v, annars 1).
- Gradvis stegring vecka för vecka (~+30 % volym över planen, vikter mot 100 % tävlingsvikt), lätt testvecka var 4:e vecka.
- Simuleringar: 2–3 st, 2–3 veckor isär, den sista 3 veckor före start, aldrig i basfasen eller de 2 sista veckorna. Nybörjare: en hel, resten halva.
- 2–3 pass/vecka: lugn distans i basfasen och lugn löpning efter styrkepasset (mot ~80/20).
- Tävlingsvecka: högst två lätta pass (lugnt + openers), vila dagen före.

## Filer
- `js/data.js` – tester, övningar (med skade-/utrustningstaggar och alternativ), nivåer, märken.
- `js/engine.js` – nivåbedömning, prognos, periodisering, passbyggare, XP/streak/mätare.
- `js/app.js` – gränssnitt och händelser.

## Installera på mobilen (PWA)
Appen är en installerbar webbapp: manifest (`manifest.webmanifest`), ikoner (`icons/`) och service worker (`sw.js`) för offline.

- **Testa direkt på samma Wi-Fi:** kör `python3 -m http.server 8765` i mappen och öppna `http://<datorns-IP>:8765` på mobilen.
  Går att lägga på hemskärmen, men offline-läge kräver HTTPS och datorn måste vara igång.
- **Riktig installation:** lägg mappen på en gratis HTTPS-host (t.ex. GitHub Pages eller Netlify).
  - iPhone: öppna i Safari → Dela → *Lägg till på hemskärmen*.
  - Android: Chrome → meny ⋮ → *Installera app* (eller knappen i appen under Profil).
- Höj `VERSION` i `sw.js` när du ändrar filerna.
- Data sparas lokalt per webbadress – byter du adress följer inte datan med (använd Profil → Exportera data).
