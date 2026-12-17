# Meranie jazdy v Pieščanoch

Porovnanie s `dc169a8`. Chromium, softvérový WebGL SwiftShader, 640 × 360, DPR 1, pevné rozlíšenie 100 %, automatika vypnutá. Prehliadač používal lokálne Three.js 0.160.0 a cannon-es 0.20.0. Každý výsledok je z jedného behu. Na tomto stroji nebola dostupná hardvérová grafika.

## Chôdza a nastúpenie

`SAMPLES=100 node test/city-cost.js` v priečinku dev pri nastavenom GAME_URL, pred úpravami s BASELINE=1. Hráč sa pohybuje 60 krokov pri gymnáziu, nastúpi do Porsche Cayman GT4 pri námestí SNP na súradniciach (−3597,38, 992,99), drží plyn 600 krokov a vystúpi. Počas prvých 100 krokov za volantom sa meria aj vykreslenie. Test čaká na dokončenie každej snímky cez readPixels. Simulácia má pevný krok 1/60 s.

| Nízky profil | Pôvodná verzia | Po úpravách |
|---|---:|---:|
| Štart po pripravenie UI (s) | 27,01 | 25,94 |
| Volania kreslenia pešo | 409 | 349 |
| Trojuholníky pešo | 1 508 728 | 1 175 120 |
| Volania kreslenia po nastúpení | 362 | 326 |
| Trojuholníky po nastúpení | 1 453 187 | 1 114 201 |
| Nastúpenie vrátane prvého kroku bez kreslenia (ms) | 20,9 | 11,7 |
| Priemer FPS | 1,073 | 1,200 |
| 1 % low FPS | 0,851 | 0,952 |
| Najdlhšia synchronizovaná snímka (ms) | 1 175,1 | 1 050,1 |

Pri sto snímkach tvorí 1 % low jediná najpomalšia snímka. Test zachytáva začiatok rozjazdu. Neukazuje plynulosť celej trasy na fyzickej GPU.

## Rýchly presun

`VW=640 VH=360 FRAMES=3600 SPEED=45 RENDER_EVERY=0 node test/prof.js` s rovnakým nastavením INIT ako nízky profil v city-cost.js. Profiler posúva auto po vypočítanej trase cez mesto 2,7 km. Meria čas práce v g.frame, bez WebGL. Prvý bod po 150 krokoch bol (−3528, 972), posledný (−2032, 805).

| Čas aktualizácie (ms) | Pôvodná verzia | Po úpravách |
|---|---:|---:|
| Priemer | 3,66 | 2,30 |
| Medián | 3,2 | 1,9 |
| P95 | 5,9 | 4,2 |
| P99 | 14,6 | 10,0 |
| Maximum | 43,6 | 33,1 |
| Fyzika P95 | 2,8 | 1,8 |
| Fyzika maximum | 24,6 | 26,6 |

Merania zachytávajú priebežnú optimalizáciu pred posledným zlúčením výstupného shaderu, doplnením tieňov sieťových hráčov a úpravami HUD, svetiel a kolízií stromov. Priemerný čas aktualizácie nemožno prepočítať na FPS. Ojedinelé špičky fyziky zostávajú. Na vyhodnotenie cieľa 60 FPS treba zopakovať jazdu na RTX 3060 pri 1920 × 1080 bez nútenej synchronizácie.

## Záťažová skúška konečnej verzie

`node test/city-route.js` presúval Audi A7 po GPS od gymnázia pri námestí SNP k bráne letiska a späť, dvakrát v každom smere. Každý úsek meral 3 553 m. Spolu 18 952 krokov, približne 316 sekúnd simulácie pri 45 m/s a 12 vzoriek kreslenia. Test nastavuje polohu a rýchlosť auta, aby držal trasu aj cez prekážky. Overuje presuny sveta a fyziku okolia. Samostatný test `fleet.js` overuje jazdné vlastnosti na izolovanej trati.

| Po úseku | JS po GC (MB) | Geometrie WebGL | Textúry WebGL | Maximum fyzikálnych telies |
|---|---:|---:|---:|---:|
| 1 | 142 | 647 | 141 | 2 590 |
| 2 | 143 | 736 | 141 | 2 586 |
| 3 | 143 | 736 | 141 | 2 585 |
| 4 | 143 | 736 | 141 | 2 586 |

Po prvej spiatočnej ceste sa počty ustálili. Pri každom prejazde sa naplnil zásobník 48 kolíznych telies stromov. Auto ostalo ovládané, bez NPC a bez chyby WebGL. Ide o krátku záťažovú skúšku. Údaje z JS haldy nezahŕňajú celú RAM procesu ani VRAM.

## Vysoký profil, konečná verzia oproti dc169a8

`PROFILE=high node test/city-cost.js` s BASELINE=1 pre pôvodný build. Rovnaké miesto a model ako pri nízkom profile. Vzorky kreslenia zahŕňajú všetky priechody vrátane postprocesu. Bez série sto snímok sa nevyhodnocuje FPS.

| Metrika | Pôvodná verzia | Konečná verzia |
|---|---:|---:|
| Štart po pripravenie UI (s) | 50,46 | 33,07 |
| Volania kreslenia pešo | 1 398 | 510 |
| Trojuholníky pešo | 6 500 451 | 2 091 927 |
| Volania kreslenia po nastúpení | 1 394 | 514 |
| Trojuholníky po nastúpení | 6 242 142 | 2 153 563 |
| Nastúpenie vrátane prvého kroku bez kreslenia (ms) | 25,6 | 13,1 |
| Synchronizované vykreslenie po nastúpení (ms) | 9 847,9 | 5 451,5 |
| Priemer z 600 aktualizácií bez vykresľovania (ms) | 5,41 | 2,09 |
| Najdlhšia aktualizácia (ms) | 30,9 | 25,2 |

Čas synchronizovaného vykreslenia zahŕňa prácu CPU aj softvérové vykresľovanie a čakanie na čítanie pixela. Samostatný čas GPU sa týmto postupom nedá určiť.

## Zlúčenie stanice

Číselné porovnania vyššie boli vykonané pred zlúčením samostatnej zmeny stanice `cfa528a`. V porovnávaných zostavách bola preto rovnaká mapa. Stanica zostáva v odovzdanej verzii.

Kontrola zlúčeného buildu na vysokom profile prešla vrátane nástupu, jazdy a výstupu. Po štarte za 37,44 s mala snímka pešo 538 volaní a 2 371 980 trojuholníkov, po nastúpení 510 volaní a 2 341 606 trojuholníkov. Oba serverové testy prešli aj po zlúčení.
