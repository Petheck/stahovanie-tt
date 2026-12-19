# Pieščany City – optimalizácia po e4c29bd

Cieľom je plynulá jazda v profile Balanced pri zachovaní obrazu. Časy a porovnanie s predchádzajúcimi verziami sú v [meraniach](MERANIA.md). Testy nepridávajú do hry žiadny merací kód.

## Rozhodnutia v 15 oblastiach

| Oblasť | Stav | Postup a dôvod |
|---|---|---|
| 1. Fyzika mimo hlavného vlákna | Prototyp, bez nasadenia | Samostatný Cannon svet so štyrmi kolesami a rovinou v skutočnom Web Workeri. Pri požiadavke na výsledok toho istého kroku stúpla latencia. Úplná migrácia hry, synchronizácia kontaktov a predikcia by vyžadovali ďalšie testy. V hre ostal pevný krok 1/60 s, najviac päť krokov na snímku. |
| 2. Zdieľaná pamäť | Prototyp | Merané prenosné a zdieľané dvojité buffery Float64 so sekvenciou a Atomics. Bežný HTTP server v teste nemal cross-origin isolation. Hlavičky COOP a COEP sú len na lokálnom serveri prototypu. Klient zachováva pôvodné spracovanie modelov vo workeri aj záložnú cestu. |
| 3. Statické kolízie | Nasadené | Zachovaná 8 m mriežka. Vnútorný krok spracúva len pohyblivé telesá. Boxy budov, plotov, obrubníkov a mobiliára menia osem vrcholov na mieste. Nepotrebné boxy zostávajú v zásobníkoch mimo mriežky, takže sa nemenia indexy sveta. |
| 4. PVS | Čiastočne | Vopred pripravené hranice sektorov a podskupín. Bez databázy zakrytia medzi bunkami. Pri pohľade z kabíny, z mosta a z výšky by vzorky zo stredu ulice neboli spoľahlivým dôkazom zakrytia. |
| 5. Viditeľnosť | Čiastočne | Dvojstupňové testy oblastí vo frustume a výber inštancií kríkov vrátane rezervy na pohyb listov. Žiadne Hi-Z ani GPU otázky na zakrytie. Objekt za stenou môže zostať v dávke. |
| 6. Nočné svetlo | Čiastočne | Výška terénu, odtieň, intenzita a parametre žiary sa počítajú pri prvom výbere lampy. Udržiava sa krátky zoradený zoznam s rovnakým poradím pri zhode. Vždy sa čítajú živé polohy svietidiel. Zhoditeľné lampy nemajú pevnú svetelnú mapu. |
| 7. Materiály a dávky | Nasadené | Three.js BatchedMesh pre kompatibilné nepriehľadné časti ciest a plotov, podľa materiálu, vrstiev, poradia, tieňov a sektora. Bez WEBGL_multi_draw ostávajú pôvodné meshe. Zachované existujúce KTX2, Meshopt, UV aj materiály. |
| 8. Predpríprava | Čiastočne pri načítaní | Spoločné dávky v 2 048 m sektoroch a delenie veľkých dlaždíc na 128 m časti vznikajú po prispôsobení terénu. Výber závisí od rozšírenia prehliadača. Žiadny nový binárny súbor ani trvalá vyrovnávacia pamäť. |
| 9. Rozpočet snímky | Nasadené pre vizuálne úlohy | Fasády a maska trávy zdieľajú mäkký termín 2,5 ms od začiatku snímky. Limity na pokračovanie sú 0,35–1,25 ms a 0,25–1 ms. Každý generátor dokončí aspoň jeden diel. Krytý je postup práce, nie pevné maximum času jedného dielu. Kolízie ani vstup sa neodkladajú. |
| 10. Alokácie | Nasadené | Recyklácia kolíznych vrcholov, vektorov a kvaterniónov auta, vstupného poľa, callbacku pre animáciu, výberu svietidiel a dát detailov pri obrubníkoch. V slučke naďalej alokuje napríklad Cannon pri spracovaní kontaktov. |
| 11. Streaming | Čiastočne | Zachovaný existujúci predstih podľa rýchlosti 0,55 s a hysterézia LOD. Detaily pri obrubníkoch využívajú mriežku 64 m a transformácie z predchádzajúceho výberu, vrátane kontroly pri naplnení kapacity. Bez novej závislosti od GPS. |
| 12. Odozva | Čiastočne | Pripravená stupnica a prvky HUD pred prvým nastúpením. Test klávesnice sleduje čas po návrat z renderovania. Zachovaný high-performance, fyzikálna zotrvačnosť aj ovládanie. |
| 13. WASM SIMD | Po meraní bez nasadenia | Pri 4 096 dvojrozmerných boxoch ušetril izolovaný test na už zabalených dátach okolo 0,0016 ms na dávku. Nezahŕňa balenie dát ani úplnú kolíziu. |
| 14. Multiplayer | Nasadené | WebSocket pri zmene vyšle stav a zopakuje ho pre ochranný interval servera. Potom najviac raz za sekundu pri úplnej zhode. Vynechá preťažený socket, nebuduje frontu. Opakovane využíva množinu ID. Formát správ, účty, server aj úložisko ostávajú rovnaké. |
| 15. GPU | Nasadené | Výber jemných častí dávok podľa kamery, spoločné matice listov a konárov, aktualizácia iba použitej časti bufferov pri obrubníkoch. Bez ďalšieho priechodu na hĺbku alebo odrazy. Bez zmeny rozlíšenia či vyhladzovania. |

## Kontroly pri údržbe

- Pri aktualizácii cannon-es skontrolovať World.internalStep, Box a RaycastVehicle. Interný pohľad na svet preberá ostatné vlastnosti z pôvodného sveta. Verejný zoznam telies, prepínanie kolíznej matice a odosielanie udalostí zostávajú na pôvodnom svete. Zoznam pre integráciu sa obnovuje pred každým krokom vrátane spiacich a kinematických telies. Testy pokrývajú kontakty, väzbu, spánok, prebudenie aj vybratie a vrátenie telesa.
- Pri zmene formátu dlaždíc skontrolovať zhodu atribútov a súradnicový priestor. Viditeľnosť a vzdialenosť určuje pôvodná dlaždica. Jemné časti iba spresňujú výber v zábere. Po zostavení dávky sa pôvodné polia uvoľnia. Automatické skúšky prípadov bez Web Workerov a bez rozšírenia sú v environment.js.
- Pri testovaní grafiky používať rovnaké nastavenie FIXED_PARKING na oboch verziách. Ďalšie objekty Three.js spotrebujú náhodné čísla pri tvorbe UUID. Izolovaný generátor v testoch udržuje rovnaké autá v pozadí. Bežná hra ostáva náhodná.

## Zopakovanie

Použitý Node 24, Playwright 1.62.1 a Chromium 156. V priečinku hra spusti build a lokálny server. Pre benchmark nechaj server bežať v samostatnom termináli.

```bash
bash dev/build.sh
python3 -m http.server 3001 --bind 127.0.0.1
```

Z priečinka hra/dev s nainštalovanými balíkmi projektu a dostupným modulom playwright spusti nasledujúce príkazy. Cestu k Chromiu uprav podľa systému. Staršie HTML sa počas porovnania podáva z toho istého servera so zhodnými assetmi.

```bash
export CHROMIUM=/usr/bin/chromium GAME_URL=http://127.0.0.1:3001/
export VW=1920 VH=1080 FRAMES=6000 SPEED=45 RENDER_EVERY=0 FIXED_PARKING=1
bash test/compare.sh e4c29bd 3
node test/contact-solver.js
node test/moving-step.js
node test/wheel.js
node test/gutter.js
node test/presence.js
node --test test/career.js
node test/worker-latency.js
node test/crash.js
node test/fleet.js
node test/environment.js
NO_WORKERS=1 NO_MULTI_DRAW=1 node test/environment.js
LEGS=8 node test/city-route.js
node test/response.js
DESYNC=1 node test/response.js
PROBE_ENTRY=1 node test/city-cost.js
TRACE=out/trace.json OUTJSON=out/traced.json node test/prof.js
node test/trace-summary.js out/trace.json
node test/spikes.js out/traced.json
PROFILE_DIR=out/profile node test/prof.js
(cd ../server && npm test)
```

Príkaz compare.sh vykoná tri samostatné dvojice behov. V porovnaní sa berie medián z jednotlivých štatistík, percentá vychádzajú z nezaokrúhlených časov uložených v protokoloch. P95 a P99 používajú najbližšie poradie zaokrúhlené nahor. Voliteľný test WASM má návod na inštaláciu wabt v test/wasm-bounds.js. Údaje z profilovania, snímania vstupov a synchronizovaného čítania pixelov vyhodnocuj oddelene.
