# Meranie jazdy v Pieščanoch

## Druhá optimalizácia – LOD budov, Meshopt, KTX2 a Web Workers

Porovnanie od úplného začiatku. V jednom prostredí sa znovu načítali tri zostavy zo samostatných HTML na rovnakom HTTP serveri. Použitý bol ten istý scenár `test/city-cost.js`, štart pri gymnáziu, Porsche Cayman GT4 v boxe (−3597,38, 992,99), 640 × 360, 100 % rozlíšenie, pevný generátor náhodných čísel, Chromium so SwiftShaderom. Pôvodná verzia ešte nemala novú stanicu. Obe optimalizované verzie ju obsahujú. Výsledky staršieho merania nižšie pochádzajú z iných behov.

| Vysoký profil | Začiatok dc169a8 | Prvá úprava 9475cc5 | Druhá úprava |
|---|---:|---:|---:|
| Čas do pripravenia UI (s) | 45,07 | 36,05 | 37,97 |
| Volania kreslenia pešo | 1 398 | 538 | 563 |
| Trojuholníky pešo | 6 500 451 | 2 371 980 | 2 196 785 |
| Volania po nastúpení | 1 394 | 510 | 527 |
| Trojuholníky po nastúpení | 6 242 142 | 2 341 606 | 2 144 074 |
| Nastúpenie s jedným krokom simulácie (ms) | 21,2 | 11,3 | 16,5 |
| Synchronizované vykreslenie po nastúpení (ms) | 8 081,4 | 5 633,4 | 4 999,4 |
| Priemer 600 krokov simulácie (ms) | 4,22 | 2,25 | 2,21 |
| P99 simulácie (ms) | 13,6 | 6,7 | 14,6 |
| Najdlhší krok simulácie (ms) | 28,6 | 22,8 | 30,4 |

Menšie sektory budov pridali oproti prvej úprave 17 volaní v aute, ale ušetrili 197 532 trojuholníkov. Tri úrovne detailu boli v teste aktívne súčasne. Počet sektorov s plným, stredným a vzdialeným detailom bol 4, 8 a 33 pri poslednej aktualizácii. Krátke špičky CPU pretrvávajú. Časy nastúpenia sú jednotlivé vzorky.

| Nízky profil, 100 synchronizovaných snímok | Začiatok dc169a8 | Prvá úprava 9475cc5 | Druhá úprava |
|---|---:|---:|---:|
| Čas do pripravenia UI (s) | 26,32 | 28,72 | 28,83 |
| Volania po nastúpení | 362 | 327 | 332 |
| Trojuholníky po nastúpení | 1 453 187 | 1 106 429 | 902 352 |
| Priemer FPS | 1,110 | 1,435 | 1,251 |
| 1 % low FPS | 0,921 | 1,094 | 1,058 |
| Najdlhšia snímka (ms) | 1 086,3 | 914,2 | 945,4 |

Tabuľky uvádzajú posledný beh každej konfigurácie. Nízky profil pôvodnej verzie a oba profily druhej úpravy sme zopakovali samostatne. Pri prvom nízkom meraní začiatku bežala aj kompresia textúr (1,100 FPS, 1 % low 0,862). Priebežná druhá úprava pred pridaním záložného JS dekódera dosiahla 1,482 FPS, 1 % low 1,155 a maximum 866 ms. Vysoký profil vtedy štartoval 33,10 s a simulácia trvala v priemere 1,93 ms. Na finálnej verzii sa oproti prvej úprave nepotvrdil stabilný nárast FPS. Softvérové vykresľovanie zdieľa CPU s ostatnými procesmi. Rozdiely počítadiel geometrie sú presvedčivejšie než malé rozdiely časov. Test čaká na readPixels a pri 100 snímkach je 1 % low jediná najpomalšia snímka. Vysoký profil meria iba dve vykreslenia. Bez fyzickej GPU sa nedá potvrdiť 60 FPS pri 1080p, čas GPU ani VRAM.

### Kontroly konečnej zostavy

- Štyri prejazdy po 3 553 m k letisku a späť, 18 952 krokov simulácie. JS po GC postupne 145, 146, 146, 146 MB. Počet geometrií 714, 820, 821, 821. Textúr bolo vždy 152. V porovnaní s historickou skúškou nižšie obsahuje táto zostava aj stanicu. Tieto počty nemerajú spotrebu VRAM.
- Chôdza a dážď prešli v oboch režimoch, so štyrmi KTX2 textúrami aj pri zakázaných workeroch s JPEG zálohou. Testy vozidiel, oboch dekóderov, multiplayera a účtov prešli.

### Prenášané dáta

- Modely áut vrátane dekóderov po gzip úrovne 4 klesli z 2 510 733 na 1 610 736 bajtov. Herný modul servera mal postupne 9 194 641, 9 232 087 a 8 333 928 bajtov po gzip. Posledné veľkosti zahŕňajú aj záložný JS dekóder doplnený pred posledným meraním.
- Štyri zdrojové JPEG majú spolu 3 253 265 bajtov. KTX2 s mipmapami majú 976 096 bajtov. Prvý štart s KTX2 navyše načíta 562 272 bajtov transkodéra Basis a moduly loadera. JPEG ostávajú na serveri pre záložnú cestu. Nízky profil PBR nepoužíva.
- `CHECK_ASSETS=1 PROFILE=high node test/city-cost.js` overil worker vozidiel, štyri komprimované textúry, rozsahy LOD, jazdu, výstup a WebGL. Kontrola pôvodných zostáv používa BASELINE=1 bez CHECK_ASSETS. Na meranie FPS nastav SAMPLES=100 s nízkym profilom.

## Prvá optimalizácia – pôvodné merania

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
