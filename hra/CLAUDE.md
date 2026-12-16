# Hra PIEŠČANY – pokyny pre AI

Pred prácou na hre si prečítaj **`hra/AI_PREHLAD.md`** (architektúra, pravidlá, testovanie, analýza a plán).

Najdôležitejšie:
- Zdrojáky sú v `hra/dev/src`, `hra/index.html` sa generuje cez `bash hra/dev/build.sh` (needitovať ručne).
- Mapu a geodáta (`098_pdata.js`, `098_border.js`, `098_tdata.js`) **nemeniť a nesťahovať znova**.
- Žiadne Google dáta, žiadne platené assety bez súhlasu (preferuj CC0), nič z GTA.
- „Hotovo“ len po reálnom teste v headless prehliadači (`hra/dev/test`, pozor na pamäťový limit – `VW=800 VH=450`).
- Nikdy nevypínaj overovanie TLS. Zvyšok repozitára (web sťahovacej firmy) nemeniť.
- Komunikácia a texty v hre po slovensky.
