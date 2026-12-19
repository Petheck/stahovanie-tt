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

Pred modelovaním skontroluj polohu cez `inDistrict(x, z)` v absolútnych herných metroch. Pri objekte na okraji over aj rohy pôdorysu, vstupy a celú príjazdovú cestu. Pre lokálnu polohu objektu používaj `game.world.absX(p.x)` a `game.world.absZ(p.z)`. Počiatok sveta sa počas jazdy posúva. Os +x vedie pozdĺž dráhy na sever, +z na východ. Štart je na autobusovej stanici pod prístreškom (okolo (-3407, -207), nastavuje [098zz_district.js](hra/dev/src/098zz_district.js)), brána na (-800, 330). Mimo hranice sa kreslia len jednoduché tvary budov a infraštruktúra (cesty, koľaje, mosty, voda, elektrické vedenie), bez áut, stromov a mobiliáru.

## Čo má ďalšia AI vylepšovať

1. Vyber konkrétny úsek vnútri hranice. Porovnaj výšku domov, rytmus okien, výklady, nápisy, vstupy, strechy a ploty s dostupnými referenciami z Piešťan. Rozlišuj overené detaily a odhady.
2. Dolaď chodníky, obrubníky, priechody, zastávky, parkovanie, zeleň a lampy. Zachovaj polohu ciest a budov. Skontroluj priechodnosť pešo aj autom a nadväznosť GPS.
3. Pri pohľade zblízka daj prednosť rozpoznateľným fasádam a materiálom. V diaľke zdieľaj geometriu a materiály. Zachovaj nočnú atmosféru, mokré povrchy a ostrý Full HD obraz.
4. Odovzdaj zábery z rovnakého miesta pred úpravou a po nej. Uveď zmenené súbory, testy a miesta, ktoré ešte vyžadujú overenie.

## Letisko

Základňa má vlastný herný návrh inšpirovaný dodanými zábermi. Nie je presnou rekonštrukciou civilného letiska. Vstup má vrátnicu a dve pohyblivé závory. Pri dráhe sú štyri hangáre pre stíhačky, dve väčšie servisné haly, dielne, sklady a nákladná plocha. Štvormotorové nákladné lietadlo je statický model.

![Vjazd na základňu](hra/dev/verzia01/vstup.jpg)
![Stojiská pred hangármi](hra/dev/verzia01/hangare.jpg)
![Interiér hangára](hra/dev/verzia01/servis.jpg)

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
```

Testy kontrolujú mapu, výber cieľa, hranicu, závory, počet hangárov a stíhačiek a vykreslenie areálu. Zábery z prehliadača sú v `out/`. Staršie testy centra alebo policajných hliadok vychádzajú zo širšej mapy alebo zapnutej AI a neurčujú rozsah verzie 01.
