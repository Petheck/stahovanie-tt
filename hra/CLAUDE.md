# Hra PIEŠČANY – pokyny pre AI

> **[VERZIA 01 · Stanica – Letisko](../VERZIA01.md)** je aktuálna hrateľná mapa.
> Detaily dopĺňame iba vo vyznačenej časti Piešťan vrátane základne. Staršie opisy celého mesta sú technický kontext.

Pred prácou na hre si prečítaj **`hra/AI_PREHLAD.md`** (architektúra, pravidlá, testovanie, analýza a plán).

Najdôležitejšie:
- Zdrojáky sú v `hra/dev/src`, `hra/index.html` sa generuje cez `bash hra/dev/build.sh` (needitovať ručne).
- Mapu a geodáta (`098_pdata.js`, `098_border.js`, `098_tdata.js`) **nemeniť a nesťahovať znova**.
- Dáta z Google Maps a snímky zo Street View môžeš používať v súlade s podmienkami Googlu. Žiadne platené assety bez súhlasu (preferuj CC0), nič z GTA.
- „Hotovo“ len po reálnom teste v headless prehliadači (`hra/dev/test`, pozor na pamäťový limit – `VW=800 VH=450`).
- Nikdy nevypínaj overovanie TLS. Zvyšok repozitára (web sťahovacej firmy) nemeniť.
- Komunikácia a texty v hre po slovensky.
