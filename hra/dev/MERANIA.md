# Meranie jazdy v Pieščanoch

## Verzia 01 · Karoséria, obrubníky a dojazd

Kontrolný beh na de0085e a opakovanie s novým správaním áut v Chromiu. Test road-contact.js používa všetkých deväť modelov v samostatnom fyzikálnom svete s rovnakými kontaktmi, gravitáciou a krokom 1/60 s. Výšky prekážok sú zvolené pre test. Bežný chodník v hre je 8 cm nad vizuálnym asfaltom, vozovka je o niekoľko centimetrov vyššie než fyzikálna rovina. Ostrovčeky stanice majú 15 cm.

| Skúška | Pred | Po |
|---|---:|---:|
| Prejazd cez 12,5 cm hranu, 43,2 km/h s plynom | 0/9 | 9/9 |
| Prejazd cez 15 cm hranu, 79,2 km/h s plynom | 2/9 | 9/9 |
| Najvyššie nadvihnutie stredu auta pri náraze do 55 cm prekážky pri 100,8 km/h | 1,804 m | 0,015 m |
| Maximálny náklon pri rovnakom náraze | 37,1° | 1,1° |
| Rýchlosť po 5 s bez plynu z 50 km/h | 44,04–44,39 km/h | 32,64–32,90 km/h |
| Po 10 s | 38,58–39,17 km/h | 17,76–18,08 km/h |
| Po 20 s | 28,92–29,78 km/h | 0 km/h |

Pri náraze do stojaceho auta v rýchlosti 115,2 km/h sa stred vozidiel nadvihol najviac o 1 mm. Pri teste 55 cm prekážky v rýchlosti 162 km/h zostalo všetkých deväť áut pred prekážkou. Pri skúške áut sa sleduje aj kontakt kolies s povrchom. Pri stanici dva zvislé lúče overujú šikmý ostrovček pri pergole. Prvý zasiahne dlažbu a druhý nad voľnou vozovkou minie jej pôdorys. Test crash.js kontroluje pád a zhasnutie lampy, zvalenie značky, zachovanie laku, geometrie a zdravia auta a neprítomnosť otrasu kamery pri náraze.

### Trasa Stanica – Letisko

[Google Maps](https://www.google.com/maps/dir/?api=1&origin=48.595705,17.816994&destination=48.618212,17.831487&travelmode=driving) pri kontrole ukázali 3,7 km cez Žilinskú/61. Herná GPS medzi štartom a bránou počíta 3 791 m. Koncové body a vedenie trás sa môžu líšiť. Street View pri kontrole nesprístupnil panorámy. Na orientačné porovnanie slúžili [zábery stanice](../referencie/stanica/) a [fotografia civilného terminálu](https://commons.wikimedia.org/wiki/File:Terminal_Pie%C5%A1%C5%A5any.jpg). Z fotografií sa neurčovala výška obrubníkov.

Pri zapnutom DISTRICT sa auto posúva po bodoch GPS pri 45 m/s a test zaznamenáva kontakty karosérie so stromami a obrubníkmi. Ide o kontrolu priechodnosti stredu trasy. Nenahrádza jazdu v každom jazdnom pruhu.

```sh
# V hra/dev s nastavenými CHROMIUM a GAME_URL
node test/road-contact.js
FIXED_PARKING=1 node test/crash.js
FIXED_PARKING=1 DISTRICT=1 LEGS=2 node test/city-route.js
```

Na zostave 650745e s aktualizovaným letiskom kontrola oboma smermi prešla bez kontaktu karosérie s kmeňom alebo obrubníkom za 2 × 5 055 krokov. V oblasti verzie 01 sa pri zostavení scény presunulo 174 stromov z vozovky alebo jej okraja na voľné miesta pozdĺž ulíc. Polohy sú odvodené z geometrie ciest, nejde o geodeticky overené polohy stromov. Zdrojové mapové dáta zostali zachované.

| Pred úpravou | Po úprave |
|---|---|
| ![Kmene na vozovke](merania/zilinska-pred.jpg) | ![Uvoľnená cesta](merania/zilinska-po.jpg) |


## Optimalizácia enginu z e4c29bd na 663a351

[Technické zmeny, rozhodnutia v 15 oblastiach a príkazy na zopakovanie](OPTIMALIZACIA.md)

**Medián priemerov simulácie klesol o 25,5 % a P99 o 19,5 %.** Nástup vrátane prvého kroku klesol na 5,6 ms. V každom behu zostali 3 až 4 kroky nad 16,67 ms. Bez fyzickej GPU sa nedá potvrdiť 60 FPS, 1 % low, 0,1 % low, VRAM ani čas GPU na RTX 3060.

### Metóda a výsledky

Chromium 156.0.8078.79, Playwright 1.62.1, SwiftShader, lokálne HTTP, nové kontexty, 1920 × 1080, Balanced, seed 12345. Hlavná scéna a render targety majú rovnaké rozmery. Tri samostatné behy každej verzie bez súbežných benchmarkov. FIXED_PARKING=1 v oboch verziách izoluje náhodný výber vozidiel od tvorby UUID v Three.js. Pred úpravami sa zmeral aj e4c29bd s pôvodným generátorom, vtedy vyšlo v aute 294 volaní a 870 048 trojuholníkov. Pri izolovanom výbere bolo v pozadí iné auto. Testy porovnávajú zhodnú scénu.

`prof.js` meria 6 000 krokov po 1/60 s, Audi A7 55 TFSI, riadený presun po GPS 45 m/s, približne 4,5 km zo 14,76 km trasy. `city-cost.js` používa Porsche Cayman GT4 pri gymnáziu, x = −3597,383, z = 992,990. Rozjazd má 600 krokov. V diagnostickom behu prvý kontakt s iným vozidlom v kroku 89 pri 10,329 m/s v oboch verziách. Kreslenie je samostatné. Z času simulácie sa nepočíta FPS.

Časy v ms okrem načítania. V hranatých zátvorkách je rozsah troch behov. Úspora vychádza z mediánov. Prvý stĺpec uvádza historické merania vysokej kvality podľa zadania. Staršie medzivýsledky c8a0eb5 a 20775b1 sú nižšie, pôvodné časy pred všetkými optimalizáciami chýbajú.

| Ukazovateľ | Pôvodná vysoká kvalita | e4c29bd | 663a351 | Úspora |
|---|---:|---:|---:|---:|
| Jazda, priemer | — | 1,00642 [0,98037–1,02428] | 0,74972 [0,73032–0,76587] | 25,5 % |
| P50 | — | 0,8 | 0,6 | 25,0 % |
| P95 | — | 1,9 [1,9–2] | 1,6 [1,5–1,7] | 15,8 % |
| P99 | — | 4,1 [4–4,6] | 3,3 [2,9–3,5] | 19,5 % |
| P99,9 | — | 16,3 [16,3–17,5] | 15,9 [14,7–15,9] | 2,5 % |
| Maximum behu | — | 27,2 [22,7–53,1] | 28,6 [20,3–30,3] | −5,1 % |
| Nad 8,33 ms | — | 29 [28–34] | 23 [19–24] | 20,7 % |
| Nad 16,67 ms | — | 6 [5–9] | 3 [3–4] | 50,0 % |
| Nad 33,33 ms | — | 0 [0–1] | 0 | — |
| Nástup | — | 10,1 [9,2–13] | 5,6 [5–6] | 44,6 % |
| Náraz v kroku 89 | — | 3,4 [3,4–3,6] | 3,3 [3,1–3,4] | 2,9 % |
| Rozjazd, priemer | — | 1,112 [1,02633–1,2565] | 0,88217 [0,87383–0,886] | 20,7 % |
| Rozjazd, P99 | — | 3,6 [3–5,3] | 3,2 [2,8–3,2] | 11,1 % |
| Rozjazd, maximum | — | 9 [5,7–37,7] | 5,5 [5,3–6,3] | 38,9 % |
| Načítanie v sekundách | — | 23,25 [23,12–23,31] | 25,39 [24,09–25,65] | −9,2 % |
| Volania v aute | 1 394 | 294 | 223 | 24,1 % |
| Trojuholníky v aute | 6 242 142 | 868 662 | 708 009 | 18,5 % |
| Volania pešo | 1 398 | 348 | 270 | 22,4 % |
| Trojuholníky pešo | 6 500 451 | 997 371 | 789 718 | 20,8 % |

### Kde zostáva práca

Výlučné časy z frame-cost.js, priemer cez 18 000 krokov na verziu. Maximum je jednotlivý zaznamenaný čas vrátane prípadného prerušenia vlákna. Maximá nesčítavať. Vzorky pod prahom 0,049 ms sa v exporte počítajú ako nula. Presnosť časovača je obmedzená, malé rozdiely môžu byť šum.

| Časť | Pred, ms | Po, ms | Najviac po, ms |
|---|---:|---:|---:|
| Kontakty | 0,09296 | 0,09637 | 15,6 |
| Riešič | 0,06386 | 0,06632 | 15,5 |
| Zvyšok kroku fyziky | 0,25344 | 0,05322 | 15,6 |
| Mesto | 0,04333 | 0,04716 | 16,5 |
| Široká fáza | 0,03817 | 0,03829 | 15,5 |
| HUD | 0,03488 | 0,03042 | 15,6 |
| Vozidlá | 0,03301 | 0,02747 | 4,2 |
| Pozemky | 0,02754 | 0,02420 | 12,5 |
| Fasády | 0,01974 | 0,01994 | 14,3 |
| Kamera | 0,02073 | 0,01582 | 11,5 |
| Tráva | 0,01433 | 0,01318 | 4,5 |
| Pevný krok vozidiel | 0,01291 | 0,01211 | 11,5 |
| Detaily obrubníkov | 0,02578 | 0,00646 | 0,6 |

Najhorší finálny krok trval 30,3 ms, z toho 21 ms v plots.refresh. V inom behu pripadlo 19,4 ms na minimapu. V8 pri samostatnom profilovaní často vzorkoval physRay a test prekrytia ov. Profil obsahuje aj réžiu merania a serializácie výsledkov. Samostatný čas lúčov kolies nebol izolovaný.

Cloud mal päť dostupných CPU s kvótou štyroch. Počas finálnych behov zaznamenala celá cgroup 49, 49 a 48 periód obmedzovania. Dodatočný pár cez taskset -c 0-3 mal nula takých periód. Priemer 0,9013 → 0,7394 ms, P99 3,5 → 3,4 ms, maximum 22,4 → 25,9 ms, nad 16,67 ms 1 → 4, nástup 9,9 → 5,2 ms. Samotné obmedzenie CPU nevysvetľuje všetky špičky.

Samostatné CDP stopy e4c29bd a 2330092 pred predprípravou tachometra zachytili 40 a 36 udalostí MinorGC alebo MajorGC na hlavnom vlákne so súčtom 88,185 a 85,326 ms. Pri najdlhšom pôvodnom kroku bolo 43,754 ms nástenného času a 17,917 ms CPU vlákna, pri upravenom 34,634 a 24,506 ms. Ani jeden sa neprekrýval s týmito GC udalosťami. Rozdiel času sám neurčuje, na čo vlákno čakalo. Tieto stopy sú diagnostické a nevstupujú do porovnania troch behov.

### Vozidlá, vstupy a sieť

| Model | Namerané 0–100 km/h v s | km/h po 2 s brzdenia zo 100 |
|---|---:|---:|
| Porsche Cayman GT4 | 4,40 | 20,0 |
| Audi A7 55 TFSI | 5,28 | 27,6 |
| Audi RS Q8 | 3,80 | 25,5 |
| Corvette C7 Stingray | 4,18 | 21,4 |
| Mercedes-AMG S 63 4MATIC+ | 3,50 | 26,3 |
| Nissan GT-R Nismo | 2,80 | 18,9 |
| Audi R8 V10 plus | 3,20 | 19,4 |
| Range Rover Sport SDV6 | 7,28 | 32,8 |
| Škoda Octavia RS | 6,38 | 28,2 |

Všetkých deväť na samostatnej trati zatáčalo, kolesá mali geometriu. Test crash.js mal štyri kontakty. Prvý krok nárazu do lampy v samostatnej skúške stúpol z 9,6 na 12,7 ms. Lampa spadla, zhasla, uvoľnila cestu, značka spadla a reset obnovil stav. Karoséria aj zdravie ostali rovnaké. Toto je iná kolízia ako krok 89.

Test response.js meral od klávesovej udalosti po návrat z render, vrátane čakania na requestAnimationFrame. Pri W, A, D, medzerníku, V, V vyšlo 9,2 / 639,8 / 4 169,7 / 3 859,9 / 4 188,9 / 4 178,1 ms. S desynchronized vyšlo 643 / 51,8 / 3 909,6 / 4 212,9 / 3 953,4 / 3 927,5 ms. Šesť vzoriek so softvérovým vykresľovaním nestačí na odporúčanie zmeny. Ovládanie reagovalo v najbližšom testovanom kroku vrátane kabíny a návratu. Test nezahŕňa odozvu displeja.

V prototypovej simulácii 1 200 meraných krokov po 100 zahrievacích boli polohy, rotácie a rýchlosti identické. Priemer a P95 v ms pre priamy výpočet 0,0213 a 0,050, prenosné buffery 0,0569 a 0,135, SharedArrayBuffer 0,0394 a 0,080. Meraný bol celý obrat správy v ľahkej scéne. Výsledok nehovorí, aký výkon by mala kompletná hra presunutá do workera.

Oba serverové testy prešli na testovacej databáze vrátane účtu, uloženého postupu, hosťa a dvoch WebSocket klientov. Test klienta pri rovnakom stave odoslal 11 zo 150 aktualizácií za 10 s. Overil zmenu stavu, preťažený socket a odpojenie. Fleet overil aj tieň a odstránenie vzdialeného modelu. Oba testy telefónu a zákaziek prešli po doplnení konštánt do testu. Živé účty ani verejný server neboli použité.

### Pamäť a obraz

Osem riadených presunov gymnázium – letisko striedavo oboma smermi, spolu 37 904 krokov a približne 28,4 km. Po GC bola pamäť JS v MB 153 / 153 / 153 / 154 / 154 / 154 / 154 / 154. Geometrie 475 / 558 / 560 / 561 / 562 / 562 / 562 / 562. Textúry 216 / 218 / 219 / 220 / 221 / 221 / 221 / 221. Stabilne 112 programov, 104 poslucháčov DOM a 10 preStep. Najviac 2 868 registrovaných telies a 60 kontaktov. Na konci každého prejazdu bolo 11 aktívnych nestatických telies. Posledné štyri priechody nevykázali rast týchto počítadiel. Kreslili sa tri kontrolné snímky na prejazd. Viachodinová hra s nepretržitým vykresľovaním ostáva neoverená.

Deväť dvojíc PNG 1920 × 1080 malo nula rozdielnych RGB pixelov. Zábery pešo a v aute pri gymnáziu dopĺňa Winterova, park, aleja, chodník, tráva, zeleň a mokrý asfalt. Test prostredia prešiel aj bez workerov a WEBGL_multi_draw, pri daždi, na výšku aj pri zmene veľkosti okna. Kontrola statických záberov nevylučuje chyby pri pohybe. Samostatné meranie maximálnych rýchlostí, driftu, streľby, výbuchov a všetkých trás cez stanicu, Váh či Sĺňavu sa nevykonalo.

## Jazda bez deformácií pri 1920 × 1080

Porovnanie c8a0eb5 a 20775b1, pred poslednou úpravou dopadu značiek a ukladania rýchlosti nárazu. Jeden beh na verziu, CPU 0–3, Chromium so SwiftShaderom, seed 12345. Meria sa čas aktualizácie hry vrátane HUD bez vykreslenia 3D scény. Na 60 FPS má celá snímka 16,67 ms vrátane renderovania. Pod tento limit sa musí zmestiť aj práca mimo simulácie.

| Porsche Cayman GT4 pri gymnáziu | Pred | Po |
|---|---:|---:|
| Načítanie po pripravené rozhranie | 37,82 s | 40,86 s |
| Nastúpenie s prvým krokom | 20,2 ms | 13,4 ms |
| Prvý náraz, krok 89 | 32,5 ms | 6,1 ms |
| Rozjazd, priemer 600 krokov | 2,50 ms | 1,88 ms |
| P99 | 13,1 ms | 6,3 ms |
| Maximum | 50,8 ms | 16,9 ms |
| Kroky nad 16,67 ms | 4 | 1 |

V kroku 89 sa pôvodne strávilo 13,1 ms výpočtom normál, 1,4 ms prepočtom obalovej gule a 0,8 ms klonovaním geometrie. V novom behu sa tieto volania pri náraze nevyskytli. V oboch behoch malo auto plné detaily a záber po nastúpení 294 volaní a 870 048 trojuholníkov. Uložené PNG pešo aj po nastúpení sa zhodovali po bajtoch. Meranie načítania zahŕňa štart aplikácie a jeho variabilitu nemožno z jedného behu oddeliť.

| Audi A7, riadený presun po GPS pri 45 m/s, 6 000 krokov | Pred | Po |
|---|---:|---:|
| Priemer | 2,19 ms | 1,82 ms |
| P95 | 4,3 ms | 3,8 ms |
| P99 | 7,5 ms | 6,6 ms |
| Maximum | 103,9 ms | 40,8 ms |
| Kroky nad 16,67 ms | 9 | 6 |
| Priemer riešiča | 0,472 ms | 0,102 ms |
| Priemer zvyšku physics.step po odčítaní obsiahnutých časovačov | 0,408 ms | 0,558 ms |
| Priemer HUD bez minimapy | 0,227 ms | 0,076 ms |
| Priemer minimapy | 0,053 ms | 0,017 ms |

V najdlhšom kroku nového behu (194) sa 39,3 ms zaznamenalo v rámci physics.step mimo vnorených časovačov. Môže zahŕňať aj prerušenie vlákna alebo zber pamäte. Maximá sa medzi behmi menia. Na meranie FPS, 1 % low a času GPU je potrebný test s hardvérovou akceleráciou.

Príkazy z hra/dev pri spustenom lokálnom serveri s koreňom hra a nastavených GAME_URL a CHROMIUM

```sh
VW=1920 VH=1080 CHECK_ASSETS=1 SHOTS=out/after OUTJSON=/tmp/hit.json taskset -c 0-3 node test/city-cost.js
VW=1920 VH=1080 SPEED=45 FRAMES=6000 RENDER_EVERY=0 OUTJSON=/tmp/route.json taskset -c 0-3 node test/prof.js
node test/contact-solver.js
SHOTS=out/final node test/crash.js
```

Premenná `TRACE=/tmp/trace.json` zapne v prof.js samostatný záznam časovej osi Chromium so značkami začiatku a konca každého kroku. Záznam má dodatočnú réžiu.


Pri samostatnom zázname so súbežným testom bolo v celej skupine procesov 188 intervalov obmedzenia CPU. V kroku 4551 uplynulo medzi značkami 71,59 ms a hlavné vlákno využilo 25,74 ms CPU. Pri kroku 5124 využilo 72,43 z 72,46 ms a časovač physics.step mimo vnorených volaní nameral 59,1 ms. V tomto kroku sa nezačal žiadny záznam GC dlhší než 2 ms na hlavnom vlákne. Záznam slúži na diagnostiku, do tabuľky sa nezapočítava.

### Kontrola zostavy 0cc4538

Test city-route.js prešiel s Audi RS Q8 štyrikrát trasu 3,55 km medzi gymnáziom a letiskom, striedavo oboma smermi. Spolu 18 952 riadených krokov a 12 vykreslených vzoriek, 101 až 320 volaní, 173 106 až 787 984 trojuholníkov, žiadna chyba WebGL. Po každom prejazde a vynútenom zbere pamäte bolo obsadených približne 148 MB JS haldy. Počet geometrií evidovaných rendererom bol 671, 804, 807 a 810, počet textúr 179, 179, 180 a 180. Tento krátky test nevylučuje dlhodobý rast pamäte GPU.

### Kontrola pádu lampy a značky

Test crash.js zachytil štyri kontakty s lampou. Overuje vodorovnú polohu lampy a značky, zhasnutie lampy, uvoľnenie kolízie, nezmenené vrcholy karosérie, zdravie auta a reset. Pre záber po teste sa auto aj kamera premiestnia vedľa zhodenej lampy.

![Auto a zhasnutá lampa ležiaca na chodníku pri priechode](merania/lampa-1080p.jpg)

## Balanced pri 1920 × 1080

Chromium s CPU rendererom SwiftShader, lokálny HTTP server, pevný seed 12345, Porsche Cayman GT4 pri gymnáziu. Obe verzie boli overené s rozmermi 1920 × 1080 pre WebGL aj postproces. Stĺpec Balanced zachytáva dva samostatné rozjazdy s podrobnými časovačmi a uložením dvoch PNG mimo meraných úsekov. Pôvodný build nemal novú stanicu. Pri porovnávaní časov počítaj s réžiou merania, premenlivou záťažou CPU a s tým, že každý z dvoch záberov sa meral iba raz na beh.

| Veličina | Pôvodná vysoká kvalita dc169a8 | Balanced 5310ae9 |
|---|---:|---:|
| Pripravené UI (s) | 55,64 | 35,84 / 38,11 |
| Volania kreslenia pešo | 1 398 | 348 |
| Trojuholníky pešo | 6 500 451 | 997 371 |
| Volania po nastúpení | 1 394 | 294 |
| Trojuholníky po nastúpení | 6 242 142 | 870 048 |
| Nastúpenie vrátane prvého kroku (ms) | 17,3 | 15,3 / 15,3 |
| Priemer simulácie pri rozjazde (ms) | 4,26 | 2,33 / 2,74 |
| Maximum simulácie pri rozjazde (ms) | 68,7 | 60,1 / 37,4 |
| Synchrónny záber v aute so spätným čítaním pixela (ms) | 16 670,8 | 7 594,9 / 7 237,7 |

Na fyzickej GPU treba zmerať FPS, 1 % low, čas GPU a VRAM. Zo synchronizovaných záberov ani zo samotnej simulácie sa tieto hodnoty nedajú určiť. Staršie testy pri 640 × 360 nižšie opisujú predchádzajúce zostavy. Pri novom profile sa obraz v malom okne vykreslí aspoň s 1080 px na kratšej strane v rámci limitu grafiky.

### Odkiaľ prichádzajú špičky

Prvý test s maximom 33,8 ms bol bez podrobných časovačov a súbežne s iným testom. Nasledujúce čísla sú nové izolované merania. Po 60 krokoch chôdze a jednom kroku pri nastúpení nasleduje 600 krokov s plynom, každý s dt = 1/60 s. Číslovanie začína nulou. Výlučné časy v ms odpočítavajú vnorené volania. Čas meraný v rámci funkcie môže zahŕňať čakanie na pridelenie CPU alebo zber pamäte.

| Beh a krok | Spolu | Riešič rovníc | Aktualizácia áut | Zvyšok physics.step po odčítaní meraných volaní | HUD | Minimapa | Ostatné vrátane kontaktov a réžie |
|---|---:|---:|---:|---:|---:|---:|---:|
| A, 84 | 60,1 | 41,5 | 2,9 | 4,2 | 4,2 | 2,1 | 5,2 |
| A, 89 | 49,2 | 5,1 | 38,4 | 2,6 | 0,7 | 0,3 | 2,1 |
| B, 89 | 37,4 | 1,6 | 29,4 | 2,7 | 1,4 | 0,6 | 1,7 |

Pri prvom rozjazde prekročili 16,67 ms dva kroky a pri druhom jeden. Stredné hodnoty ani najvyššie časy jednotlivých funkcií nemožno zamieňať za nameranú dĺžku celého kroku.

### Prvý náraz v kroku 89

Tretí beh s podrobnejším rozdelením geometrie a s CPU 0–3. V kroku 88 trvala simulácia 1,6 ms a Porsche nemalo žiadnu preliačinu ani škrabanec. V kroku 89 pribudla jedna preliačina a jeden škrabanec. Časovače geometrie pokrývajú všetky volania BufferGeometry v tomto kroku. Kategória vozidiel s nárazom pokrýva celé volanie update s čakajúcou kolíziou po odčítaní vnorených meraní.

| Časť kroku 89 | ms | Možné opatrenie |
|---|---:|---|
| Výpočet normál | 13,1 | Vopred pripraviť susednosť trojuholníkov a prepočítať normály iba na zasiahnutých vrcholoch a ich susedoch. |
| Aktualizácia áut s nárazom | 9,8 | Pri načítaní vytvoriť priestorovú mriežku vrcholov karosérie, aby sa pri preliačine nemusel skenovať celý model. |
| Fyzika vrátane riešiča, kontaktov a masky terénu | 4,3 | Zmerať počet aktívnych kontaktov. Ponechať pevný krok a jazdné vlastnosti. |
| Obalová guľa geometrie | 1,4 | Pri prvom poškodení použiť konzervatívny obal, presný prepočet odložiť. |
| Klonovanie geometrie | 0,8 | Kopírovať iba zasiahnuté časti a uvoľniť ich pri odstránení auta. |
| HUD a minimapa | 1,2 | Prekresliť iba zmenené prvky. |
| Ostatné vrátane bežnej aktualizácie áut a réžie | 1,9 | Doplniť trasovanie hlavného vlákna Chromium. |
| **Spolu** | **32,5** | |

Nad 16,67 ms sa dostali 4 zo 600 krokov. V najdlhšom kroku 60 ešte nebola poškodená karoséria. Z 50,8 ms zostalo 46,6 ms mimo časovačov. Bez stopy prehliadača sa príčina nedá určiť. Návrhy v tabuľke sú ďalšie možnosti optimalizácie.

### Kontrolné prejazdy

- `city-route.js` nasmeroval Nissan GT-R po 3,55 km trase od gymnázia po bránu letiska a späť, dvakrát v každom smere. Pri 18 952 krokoch a 12 vykreslených vzorkách bolo 110 až 333 volaní a 179 235 až 829 542 trojuholníkov. JS heap po vynútenom zbere pamäte bol 148, 149, 148 a 149 MB. WebGL bez chýb. Test nedokazuje stabilitu pri hodinovej hre.
- `prof.js` presúval Audi A7 po GPS pri 45 m/s bez vykresľovania 3D scény. HUD a minimapa ostali aktívne. Pri štandardnom behu sa zaznamenalo 67 intervalov obmedzenia CPU v celej skupine procesov, pri kontrolnom behu na štyroch logických CPU žiadny. Dva behy nestačia na určenie príčinnej súvislosti.

| 6 000 krokov | Priemer | P95 | P99 | Max | Nad 16,67 ms |
|---|---:|---:|---:|---:|---:|
| Bežné plánovanie | 2,48 | 4,8 | 11,2 | 120,6 | 28 |
| Procesy pripnuté na CPU 0–3 | 2,19 | 4,3 | 7,5 | 103,9 | 9 |

Pri kroku 3 s dĺžkou 120,6 ms klesol odhad obsadenej JS pamäte o 696,1 MB. Celkovo 110,9 ms bolo mimo meraných funkcií. Možný zber odpadu musí potvrdiť stopa V8. V kontrolnom behu zostalo pri kroku 976 z celkových 103,9 ms nepriradených 50,2 ms, fyzikálna aktualizácia áut mala 26,6 ms a riešič 6,4 ms. V inom kroku (2548) sa z 48,6 ms zaznamenalo 37 ms pri HUD.

### Zopakovanie

Z priečinka dev s nastaveným GAME_URL na HTTP server hry a CHROMIUM na spustiteľný súbor prehliadača. Každý príkaz spusti samostatne. Pre pôvodný index z dc169a8 nastav BASELINE=1 a PROFILE=high bez CHECK_ASSETS. V aktuálnom builde PROFILE len simuluje staré uložené voľby.

```sh
export VW=1920 VH=1080
CHECK_ASSETS=1 SHOTS=out/balanced OUTJSON=/tmp/entry.json node test/city-cost.js
export RENDER_EVERY=0 SPEED=45 FRAMES=6000
OUTJSON=/tmp/impact.json CHECK_ASSETS=1 SHOTS=out/impact taskset -c 0-3 node test/city-cost.js
OUTJSON=/tmp/route.json node test/prof.js
OUTJSON=/tmp/pinned.json taskset -c 0-3 node test/prof.js
node test/spikes.js /tmp/entry.json /tmp/route.json /tmp/pinned.json
node test/city-route.js
```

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

## Stabilita chodníkov a ciest pri pohybe

[Záber pred opravou](merania/povrch-hlinku-pred.jpg) a [po oprave](merania/povrch-hlinku-po.jpg) zachytávajú ulicu A. Hlinku oproti AS z rovnakej kamery pri 1920 × 1080. Východiskom bola verzia `90c27eb`.

Test `node test/street-motion.js` v Chromiu cez SwiftShader porovnáva rovnaké body povrchu po bočnom pohybe kamery o 85 cm. Vzorka sa započíta pri zmene červeného kanála o viac ako 12 z 255. V izolovanej scéne je jeden pás, konštantné osvetlenie a štyri varianty vzoru. Na porovnanie starého shadera možno cez `SURFACES` zadať cestu k pôvodnému súboru `098zz_surfaces.js`.

| Povrch | Vzorky | Zmenené pred opravou | Zmenené po oprave |
|---|---:|---:|---:|
| Chodník pri ceste | 50 700 | 15 092 | 7 |
| Samostatný peší chodník | 50 700 | 14 829 | 6 |
| Asfalt | 80 592 | 4 791 | 0 |

Pri kontrole geometrie som porovnal pokrytie vnútri každého z 1 023 282 nedegenerovaných trojuholníkov vybraných vrstiev pred orezaním. V každom bol jeden bod s váhami 0,2133, 0,43 a 0,3567. V rámci jednej vrstvy v rovnakej výške malo viacnásobné pokrytie 27 978 vzoriek, po orezaní 0. Všetky kontrolované body ostali pokryté. Test `node test/street-overlap.js` samostatne overuje plochu, orientáciu a interpoláciu atribútov na modelovej križovatke.

Orezanie celej mapy trvalo pri jednom štarte približne 568 ms. Počet trojuholníkov vo vygenerovaných vodorovných vrstvách ulíc vrátane obrubníkov a značenia klesol z 1 885 144 na 1 860 283. Tieto počty zahŕňajú aj plochy mimo záberu. Test nemeria FPS na fyzickej grafickej karte.
