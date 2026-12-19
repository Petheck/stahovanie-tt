# PIEŠČANY CITY · VERZIA 01 · Stanica – Letisko

**Prvá hrateľná oblasť pokrýva len časť Piešťan.** Cieľom je, aby hráč z ulice spoznal konkrétny dom, obchod, križovatku aj cestu k stanici. Pri ďalších úlohách dopĺňame detaily v tejto oblasti. Hranicu posúvame až pri výslovnom zadaní rozšíriť mapu.

- **Pracovná vetva** je [claude/gifted-mccarthy-4ck7q9](https://github.com/Petheck/stahovanie-tt/tree/claude/gifted-mccarthy-4ck7q9). Pri pokračovaní vychádzaj z jej najnovších zmien.
- **[verzia01](https://github.com/Petheck/stahovanie-tt/tree/verzia01)** uchováva východiskovú podobu tejto mapy. Pri ďalšom vývoji ju nechaj ako referenciu.
- **Hra** je v [hra/](hra/). Koreňový `index.html` patrí firemnému webu. Technický prehľad je v [hra/AI_PREHLAD.md](hra/AI_PREHLAD.md).

![Mapa M s trasou od stanice po hangáre. Čierna plocha je mimo hrateľnej oblasti.](hra/dev/verzia01/navigacia.png)

## Kde končí práca na mape

| Časť | Rozsah |
|---|---|
| Juh | Železničná a autobusová stanica, Staničná a priľahlé ulice vnútri obrysu. Tu hráč začína. |
| Západ | Okolie koľajiska po hranicu mapy. Nepokračovať do ďalších štvrtí za traťou. |
| Vnútro a východ | Obytné bloky, Mojmírova, Kláštorská, Jánošíkova a úsek Žilinskej cesty. Na okraji môže byť zahrnutá len časť ulice. |
| Sever | Príjazd k letisku, brána a samotná **VOJENSKÁ ZÁKLADŇA PIEŠČANY**. Za areálom sa mapa končí. |
| Mimo zadania V01 | Hlavná, centrum vrátane Winterovej a Auparku a zvyšné štvrte mimo obrysu. Existujúce dáta zachovať. |

**Presnú hernú hranicu určuje [PLAY_BORDER](hra/dev/src/098_border.js).** Nákres od autora slúžil ako predloha. Na severe pokračuje obrys mimo pôvodného záberu tak, aby sa zmestil areál a príjazd. Ide o herné vymedzenie, nie o geodetické hranice. Staršie dáta celého mesta sa naďalej načítavajú. Ich prítomnosť v 3D svete ani v testoch nerozširuje zadanie.

Pred modelovaním skontroluj polohu cez `inDistrict(x, z)` v absolútnych herných metroch. Pri objekte na okraji over aj rohy pôdorysu, vstupy a celú príjazdovú cestu. Pre lokálnu polohu objektu používaj `game.world.absX(p.x)` a `game.world.absZ(p.z)`. Počiatok sveta sa počas jazdy posúva. Os +x vedie pozdĺž dráhy na sever, +z na východ. Štart je na chodníku ulice A. Hlinku oproti autobusovej stanici s pohľadom na nápis AS PIEŠČANY (-3418,6, -151,1), nastavuje [098zz_district.js](hra/dev/src/098zz_district.js), brána na (-1420, 180). Mimo hranice sa kreslia len jednoduché tvary budov a infraštruktúra (cesty, koľaje, mosty, voda, elektrické vedenie), bez áut, stromov a mobiliáru.

## Čo má ďalšia AI vylepšovať

1. Vyber konkrétny úsek vnútri hranice. Porovnaj výšku domov, rytmus okien, výklady, nápisy, vstupy, strechy a ploty s dostupnými referenciami z Piešťan. Rozlišuj overené detaily a odhady.
2. Dolaď chodníky, obrubníky, priechody, zastávky, parkovanie, zeleň a lampy. Zachovaj polohu ciest a budov. Skontroluj priechodnosť pešo aj autom a nadväznosť GPS.
3. Pri pohľade zblízka daj prednosť rozpoznateľným fasádam a materiálom. V diaľke zdieľaj geometriu a materiály. Zachovaj nočnú atmosféru, mokré povrchy a ostrý Full HD obraz.
4. Odovzdaj zábery z rovnakého miesta pred úpravou a po nej. Uveď zmenené súbory, testy a miesta, ktoré ešte vyžadujú overenie.

### Budovy podľa skutočnosti

Stav a zoznam fotiek, ktoré ešte treba, sú v [BUDOVY_STAV.md](hra/dev/BUDOVY_STAV.md#verzia-01--budovy-podľa-skutočnosti-19-12-2026). Porovnania pred úpravou a po nej z rovnakých miest sú v [hra/dev/verzia01/budovy/](hra/dev/verzia01/budovy/).

![Staničná pred úpravou a po nej](hra/dev/verzia01/budovy/1_stanicna.jpg)

## Letisko · kompaktná základňa V01

**Aktuálny areál má 1 240 × 540 m.** Oproti predchádzajúcim 1 600 × 1 000 m sa plocha zmenšila o 58,15 %. Stred sa posunul o 800 m na juh a 180 m na východ. Brána leží o 620 m bližšie k stanici v smere sever – juh. Rozmiestnenie vychádza z hráčskeho nákresu. Ide o hernú úpravu civilného letiska.

Od vrátnice choď 38 m po priečnu cestu. **Vľavo sú tanky a za nimi vrtuľníky. Vpravo sú stíhačky a ďalej nákladná plocha.** K žiadnemu z týchto cieľov netreba križovať vzletovú dráhu. K prvému tanku je od brány vzdušnou čiarou 91 m a k prvej stíhačke 99 m. Na mape **M** aj v telefóne si môžeš vybrať konkrétny cieľ. Tlačidlo *Vojenská základňa* naďalej vedie k prvej stíhačke.

![Mapa techniky a rozdelenie ciest pri vrátnici](hra/dev/verzia01/zakladna.png)
![Pohľad od vjazdu](hra/dev/verzia01/rozcestie.jpg)

### Orientácia v areáli

| Miesto | Absolútne x, z v metroch | Čo tam hráč nájde |
|---|---|---|
| Letisková | vetvy od (−1645, 241,5) a (−1501, 518) | Dva oblúky sa spájajú pri (−1484, 180) pred bránou. |
| Kontrolný bod | −1420, 180 | Dva pruhy s pohyblivými závorami. Odbočenie na obe strany pri x = −1382. |
| Garáže | x = −1356, z = 115, 101, 87 | Tri prejazdné státia T1 až T3 s tankami otočenými k vnútornému rozcestiu. |
| H1 až H3 | x = −1356, −1296, −1236 pri z = 34 | Dva Byvoly, Osa a vozidlá na nácvik práce s navijakom. |
| A1 až A4 | x = −1356, −1276, −1196, −1116 pri z = 274 | Štyri hangáre. Stíhačky stoja pri z = 256. |
| B1 a B2 | −976, 338 a −854, 338 | Servisné haly. Štvormotorové lietadlo na (−976, 244) je statický model. |
| Riadiaca veža | −1100, 24 | Presklená vyhliadka, radar a dispečing. |
| Dráha 01/19 | x od −1310 po −290 pri z = 180 | Dĺžka 1 020 m, šírka 45 m. Rolovacie pásy pri z = 132 a 228. Pri lete na juh zostáva za dráhou viac miesta nad mestom. |

### Pravidlá pre ďalšie úpravy

- `BASE` pokrýva x od −1420 po −180 a z od −90 po 450. Používaj `inBaseAbs(x,z)` a `inDistrict(x,z)`. Severný okraj hrateľnej mapy je pri x = −143. Pôvodný severný priestor je za bariérou. Staničná a južná hranica ostali na mieste.
- [01_core.js](hra/dev/src/01_core.js) určuje `BASE`, `GATE_W`, `INNER_X`, `RUNWAY`, `ARMOUR`, `PADS`, `FLIGHT_LINE`, `SERVICE_LINE`, `FREIGHT` a navigačné body `FIELD_GOALS`. V [03_base.js](hra/dev/src/03_base.js) posúva `section` staršie zostavy spolu s kolíziami, osvetlením a mapovými tvarmi. Priamo pridávaným objektom Three.js treba posun pripočítať.
- [03_airfield.js](hra/dev/src/03_airfield.js) pridáva obe vetvy funkciou `airportApproaches` pred zostavením križovatiek a navigačného grafu. `airfieldRoute` spája mestskú trasu s priečnou cestou a stojiskami. Over aj hranicu, minimapu, mapu M a telefón.
- V novej stope bolo 12 budov z pôvodnej mapy. `FIELD_REHOUSING` presúva ich pôdorysy pri načítaní do technického dvora na severovýchode. Zachováva ID aj zdrojové dáta. Ak obnovíš geodáta, skontroluj platnosť týchto ID. Pôvodné poľné cesty v areáli nahrádzajú jeho komunikácie.
- [098_terr.js](hra/dev/src/098_terr.js) vyrovná podklad pred vytvorením terénu a kolízií. Vrstva pôvodnej lúky sa na letisku nekreslí. `CityGrass.maskAirport` maskuje trávu pri bežnej aj postupnej aktualizácii.

![Celá základňa](hra/dev/verzia01/letisko.jpg)
![Garáže hneď vľavo](hra/dev/verzia01/tanky.jpg)
![Vrtuľníky](hra/dev/verzia01/vrtulniky.jpg)

[03_airport_detail.js](hra/dev/src/03_airport_detail.js) obsahuje diely hangárov, veže, vjazdu, prevádzkových dvorov, ťahače, návestidlá a statickú mapu osvetlenia. `airportIrradiance` používa polohy pevných reflektorov, budov a techniky. Nezahŕňa pohyblivé vozidlá ani zhoditeľné lampy mesta. Osvetlenie je viazané na súradnice areálu aj po posune počiatku sveta.

![Prílet k základni](hra/dev/verzia01/draha.jpg)
![Vjazd na základňu](hra/dev/verzia01/vstup.jpg)
![Stojiská pred hangármi](hra/dev/verzia01/hangare.jpg)
![Interiér hangára](hra/dev/verzia01/servis.jpg)

![Nákladná plocha pri B1](hra/dev/verzia01/naklad.jpg)
![Riadiaca veža](hra/dev/verzia01/veza.jpg)

## Kde upravovať zdroje

| Oblasť | Súbory v [hra/dev/src/](hra/dev/src/) |
|---|---|
| Hranica a štart | [098_border.js](hra/dev/src/098_border.js) obsahuje `PLAY_BORDER`, `inDistrict` a `DISTRICT_SPAWN`. [098l_border.js](hra/dev/src/098l_border.js) rieši červenú bariéru a obmedzenie pohybu. |
| Mapa M a ciele | `00_shell.html`, `098b_piestany.js`, `098zz_phone.js`, `10_game.js`. Pri pridávaní cieľa over jeho dostupnosť bez prekročenia hranice. |
| Letisko | `01_core.js` určuje názov a polohy. `03_base.js` skladá areál, `03_airfield.js` rieši vstup a značenie, [03_campus.js](hra/dev/src/03_campus.js) haly, stojiská a vybavenie. |
| Ulice | `098a_city.js`, `098p_facade.js`, `098s_roads.js`, `098zz_station.js`. Pôvodné mapové a výškové dáta sú v `098_pdata.js` a `098_tdata.js`. |

## Ako overiť zmenu

Z koreňa repozitára spusti zostavenie a lokálny web. Výstup `hra/index.html` generuje build, neupravuj ho ručne.

```sh
bash hra/dev/build.sh
python3 -m http.server 8398 --directory hra --bind 127.0.0.1
```

Otvor `http://127.0.0.1:8398/`. Kláves **M** otvorí mapu. Koliesko približuje, ťahanie posúva, kliknutie označí cieľ a pravé tlačidlo ho zruší. Skús trasu od stanice k základni, kliknutie do čiernej plochy a priblíženie k červenej bariére. Statický web stačí na lokálnu kontrolu mapy. Multiplayer má vlastný server.

V druhom termináli použi Chromium, Playwright a lokálne knižnice Three.js 0.160.0 a cannon-es 0.20.0 podľa [testovacieho prostredia](hra/dev/test/run.js). Uprav cestu k prehliadaču podľa stroja.

```sh
cd hra/dev
export CHROMIUM=/usr/bin/chromium GAME_URL=http://127.0.0.1:8398/
SHOTS=out/mapa node test/district.js
SHOTS=out/brana node test/gate-view.js
SHOTS=out/zakladna node test/campus.js
node test/airfield.js
node test/flight-controls.js
DISTRICT=1 LEGS=2 node test/city-route.js
DISTRICT=1 LEGS=2 APPROACH=west node test/city-route.js
DISTRICT=1 LEGS=2 APPROACH=east node test/city-route.js
```

Testy kontrolujú mapu, výber cieľa, hranicu, závory, počet hangárov a stíhačiek a vykreslenie areálu. Test `airfield.js` kontroluje aj navijak, rolovanie, vzlet z pokoja a výjazd tanku z garáže. Test trasy presúva auto po GPS a sleduje kontakty so stromami a obrubníkmi. Zábery z prehliadača sú v `out/`. Pri `DAY=1` použije `campus.js` vývojové denné svetlo iba na kontrolu geometrie. Staršie testy centra alebo policajných hliadok vychádzajú zo širšej mapy alebo zapnutej AI a neurčujú rozsah verzie 01.
