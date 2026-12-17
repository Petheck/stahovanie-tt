# Stanica Pieščany – stav prestavby podľa fotiek

Zdroj: 18 fotiek používateľa v `hra/referencie/stanica/` (foto_01–18). Modul: `dev/src/098zz_station.js`.

## Rozloženie (z mapových dát)
- Výpravná budova = pôvodná budova 9856 (68,6 × 11,6 m, stredná časť do 15,7 m). Rámec `A`: s od južného rohu pozdĺž koľají, d k ulici.
- Koľaje (cls 20) v rámci A: d ≈ −10,6 / −15,6 / −20,3 / −25,4 / −35,0 / −40,6 / −45,8. Medzi −25,4 a −35,0 je jediné miesto
  na ostrovné nástupište (6,2 m). 1. nástupište je pri budove (hrana 1,65 m od osi 1. koľaje).
- AS = pôvodné prístrešky 9704 (široký) a 9705 (úzky), rámec `B`. Obslužné cesty z dát vedú medzi ostrovčekmi (d ≈ −5 a 11,3).
- Kiosk = 9701 (+ 9700 strecha stojana na bicykle), malý objekt pri severnom konci = 9857, fontána z bodu v dátach (park východne).
- Opravené dáta za behu (súbory sa nemenia): 9867 mal 19 m → 6 m (nízky sklad), 9706 žltá fasáda (foto 02, 03).

## Podľa fotiek
| foto | čo je v hre |
|---|---|
| 01, 04, 12 | priečelie: južné krídlo (nízke horné okná), vyššia stredná časť s modrou tabuľou a trojoknom, severná časť so štítom a okrúhlym otvorom, prízemný prístavok, krídlo s priechodom a mrežovými oknami, sokel, odkvapy, rúrky na streche, vstupný oceľový prístrešok s polykarbonátom, schody so žltými hranami, rampa s nerezovým zábradlím, stĺpiky, stojany s bicyklami, dvojramenná lampa, značky |
| 05, 06 | široký portál priechodu, vpravo ústupok s WC (dvere, tabuľka, okienko), rampa so zábradlím, podesta a schodíky, svietidlá, kamera |
| 08, 09 | 1. nástupište: oceľový prístrešok s polykarbonátom a zábradlím pri severnej časti, betónový prístrešok na bielych stĺpoch pri južnej časti, dlažba 30 × 30, zámková dlažba, hmatový pás, žltá čiara |
| 15, 18 | ostrovné nástupište so strechou na stredových stĺpoch, tabule odchodov (koľaj 3/5), názov stanice, lavičky, výťah, vstup do podchodu; trakčné vedenie (priehradové priečniky, stožiare, drôty); vlak (červeno-biely rušeň + 4 vozne) |
| 01 | modré cisternové vozne na zadnej koľaji |
| 03, 17 | AS: tmavé ploché prístrešky s rebrovanou atikou a nápisom PIEŠČANY, svetlé obložené stĺpy, ostrovčeky s červenými obrubníkmi, stanovištia 1–12, lavičky, automat, tabuľa odchodov, biele rúrkové zábradlia, vysoké lampy |
| 13, 14 | pergola „AS PIEŠČANY“ (biele stĺpy, lamely, tmavá strecha, sklenená zástena, lavičky, cestovné poriadky), parkové lampy, kvetináče |
| 12, 16 | kiosk z bielych a čiernych panelov, krytý stojan na bicykle (biela konštrukcia, polykarbonát), výdajný box, červená hmatová línia |
| 11 | park: kruhová nádrž s lotosovou nerezovou plastikou, betónové lavice |
| 02, 10 | červená oceľová veža (pri budove 9693) |
| zábery od používateľa (len vizuálna predloha, nič z nich nie je v repozitári) | južný štít budovy (sedlová strecha, okrúhly otvor, tabuľa), **podchod** južne od budovy: zastrešený vstup (doska na pároch sivých stĺpov so šikmými vzperami), schodisko so zábradlím a parapetmi, výťah, tabuľa odchodov, zastávka, lavička, bicykle; podchod ústi na ostrovné nástupište (schodisko v presklenom kryte + výťah) |

## Neisté (odhad, dá sa spresniť ďalšou fotkou)
- presná poloha pergoly „AS PIEŠČANY“ (umiestnená na trojuholníkovom ostrovčeku medzi vjazdmi, čelom k oblúku cesty),
- kruhový objazd s borievkami (foto 02) – v dátach ho nevidno, nepridaný,
- zadná (koľajová) fasáda budovy – fotky ju ukazujú len čiastočne (prízemie s veľkými zasklenými plochami),
- podchod: schodiská naozaj vedú pod terén (maska otvoru cez stencil + prepis hĺbky, potom šachta a kúsok tunela); dnu sa však nedá zísť – fyzikálna zem je plná, otvor blokuje kolízia.

## Grafika
- PBR textúry hry (ambientCG, CC0) aj na stanici: omietka (normály, drsnosť, AO), strešná krytina (farba + normály `tex/roof_n.jpg`), betón (pražce, nástupištia, šachta).
- reliéf (bump) dlažieb, zámkovej dlažby, hmatových pásov, štrku a obkladov z vlastných procedurálnych textúr.

## Testy (17. 12. 2026)
- `test/cityplay.js`: OK (exit 0). `test/prof.js` (900 snímok): priemer snímky 5,28 ms (pred stanicou 5,58 ms), fyzika 2,43 ms (2,45), +251 statických telies.
- vykresľovanie pri stanici (SwiftShader): pohľad na priečelie 17,9 ms vs. centrum mesta 16,8 ms; geometria ~106 tis. vrcholov, ~40 draw callov.
- chôdza: z ulice cez priechod a schody na 1. nástupište, rampou z priechodu, pozdĺž nástupišťa; stena budovy zastaví.
- porovnania: `hra/referencie/stanica/porovnanie_1–3_*.jpg` (fotka vs. hra), `pred_po_noc.jpg`, `hra_noc.jpg`, `hra_noc_zhora.jpg`.
- denné porovnávacie zábery: `game.setTimeRaw(13.5)` + kamery v `scratchpad/stshots.js` (rámce A/B), nočné zábery (hra je vždy v noci),
- syntax modulu (`node --check`), výkon (`test/prof.js`), regresia (`test/cityplay.js`).
