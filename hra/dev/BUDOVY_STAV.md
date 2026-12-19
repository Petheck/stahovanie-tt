# Stav implementácie promptu `hra/BUDOVY_HYPERREALIZMUS.md`

Prompt schválil používateľ. Úloha: realizovať ho na všetkých budovách, skontrolovať a pri prerušení limitom po resete
pokračovať. **Necommitovať ani nepushovať bez výslovného súhlasu používateľa.** Zálohy zmien posielať používateľovi
cez SendUserFile.

## Fázy
- [x] 1. Okná ako 3D stavebnica (ostenie, šambrána, rám, parapet, sklo s izbou), PBR materiál budov,
        vypínanie nakreslených okien pod stavebnicou, svetlo lámp na fasádach, úprava patiny
- [x] 2. Balkóny (doska, zábradlia podľa štýlu, obsah) + balkónové dvere + balkóny pre ďalekú vzdialenosť
- [x] 3. Vchody (portál, strieška, dvere so sklom, schodík, svetlo, číslo domu, zvončeky)
- [x] 4. Technika na fasáde (mriežky, kábel, skrinky, zvody, bleskozvod), rímsa, sokel, suterénne okná, strechy
- [x] 5. Vzdialené okná v shaderi (hĺbka, interiér, odraz), omietka s normálovou mapou
- [x] 6. Typológia budov A–G (štýl okien, zábradlí, dverí, omietky, vek)
- [x] 7. Výkon, profily, testy, finálne porovnanie s fotkami
- [ ] 8. Hero budovy – OD Prior hotový podľa 22 fotiek používateľa; ďalšie dominanty čakajú na fotky (kap. 6 promptu)

## Denník
- 2026-12-16 21:40 UTC – začiatok, plán fáz.
- 21:55 – fáza 1 hotová: `098p_facade.js` prepísaný na 3D stavebnicu (šambrány, ostenia, rámy 3 typov, plechové parapety,
  sklo s interiérom a záclonami, rímsy, sokel, zvody), budovy na `MeshStandardMaterial`, svetlo 16 ďalších lámp na fasádach
  (`FAC_U`, plnené v `098m_night.js`), patina viazaná na okná, spoločný hash svietenia okien (JS = GLSL).
- 22:05 – fáza 2 hotová: `facBalMask` (spoločné pravidlo), statické balkóny do diaľky (druh 6, prúty v shaderi),
  3D balkóny nablízku (doska, zábradlia 4 štýlov, oblúky, kvety, stoličky, sušiak, vianočné svetielka), balkónové dvere.
- 22:10 – fáza 3 rozpracovaná: vchody v stavebnici (portál, strieška, dvere s chodbou, schodík, lampa, číslo, zvončeky),
  statická strieška/schodík ako druh 6 (acc 4). Test beží.
- 22:15 – fáza 3 hotová (vchody); fáza 4: mriežky, klimatizácie, satelity, plynové a elektromerové skrinky, káble s prievisom,
  bleskozvody, suterénne okná, lampy na ramene; strechy: žľaby, rady komínov a antény na bytovkách, oplechovanie atiky.
- 22:20 – fáza 5: paralaxa vzdialených okien (ostenie 0,2 m), normálová mapa omietky (plaster_n); fáza 6: výklady obchodov
  v stavebnici (rámy, priečky, interiér, markízy), textúra štýlu budov (uStyle) – škáry panelákov, bosáž a kordónová rímsa
  v centre, hladšie zateplené fasády; svetelná hmla okolo lámp (FacHalos).
- 22:30 – výkon (prof.js, 900 snímok): logika 5,58 ms (pôvodne 5,38), stavebnica 0,13 ms priemer / ~3 ms pri prestavbe,
  softvérové vykreslenie p50 28,8 ms (pôvodne 23,7 ms). Bez chýb v konzole.
- 22:40 – oprava: zrnité body pod oknami = interpolovaná maska balkónov (vBal) v GPU; zaokrúhlené. Tiene vrhajú len veľké
  diely stavebnice (dosky balkónov, striešky, lodžie, markízy, klimatizácie, satelity) – tenké diely robili šum v tieňovej mape lámp.
- 22:45 – finálne zábery + test cityplay.js (mobil, zákazky, garáž) bežia. Hero budovy čakajú na fotky od používateľa.
- 23:00 – tagy na sokloch, vyhladené lamely žalúzií a záclony (bez zrnenia), viac sodíkových lámp (oranžové), dosah svetla
  lámp na fasády 58 m, slabšie modré mesačné svetlo; diely stavebnice zrútenej budovy sa hneď skryjú (aBid + stavová
  textúra); stavebnica je aj v odrazoch mlák (vrstva 28). Test `cityplay.js` (mobil, zákazky, garáž, jazda, chôdza): OK.
- Zostáva: hero budovy (kap. 6 promptu) – potrebujú vlastné fotky dominánt od používateľa. Nič necommitnuté ani nepushnuté.
- 2026-12-17 – OD Prior (budova 6511) podľa fotiek používateľa: exteriér (severný vchod s nápisom PRIOR, červený pás, tmavé piliere,
  blok Lidl so strešnými reklamami, východná veža so schodiskom), priechodný interiér (prízemie: chodba, Lidl za sklom, TABAK-PRESS,
  pekáreň, drogéria, Dr. Max, zádverie so SLSP; poschodie: TEDi, sinsay, PLANEO, Robel, KLENOTY, výťah), eskalátory s jazdou,
  teraco dlažba v shaderi, parkovisko s 193 miestami, ostrovčekmi, lampami a opotrebeným značením. Test `prior.js` a `cityplay.js`: OK.

## VERZIA 01 · budovy podľa skutočnosti (19. 12. 2026)

Modul `dev/src/098zz_v01budovy.js` (v builde za `098zz_v01.js`). Platí len vnútri V01 (`V01.inArea`), mimo ostávajú jednoduché tvary.
Mapové dáta, polohy, pôdorysy ani výšky sa nemenia, úpravy sa robia pri načítaní.

### Čo pribudlo
1. **Krížové valbové strechy rodinných domov v tvare L, T a U.** Export dát (`tools/data/export.py`) dával šikmú strechu iba
   obdĺžnikovým domom, členité domy mali vždy rovnú strechu (vo V01 288 z 1 061 domov). Pôdorys sa v mriežke 0,4 m rozloží na
   maximálne obdĺžniky (najviac 4, krídla od 2,6 m), nad každým je valba s rovnakým sklonom (36°, hrebeň do 4,2 m nad odkvapom).
   Ich prienik vytvorí správne úžľabia. Pribudli podhľady presahu, žľaby na vonkajších odkvapoch a komín. Všetko je v dlaždici
   budov (žiadne nové volania kreslenia). Vo V01: **137 domov** s novou strechou, 94 dvojpodlažných „kociek“ zámerne ostalo
   s rovnou strechou, ostatné sa vynechali (šikmé steny nad 12°, dvor, prilepený rovnako vysoký sused, jeden obdĺžnik).
2. **Stará elektráreň** (budovy 9670 a 9671 na južnej strane Staničnej) – ručný model: tehlové steny po pôdoryse z dát, oblúkové
   okná s oceľovým mriežkovaním (časť svieti), kamenné parapety a klenáky, tehlové rímsy, sokel, krycia doska atiky, oblúkový
   portál s drevenými dverami a svietidlom k ulici. Tabule podnikov z dát („Stará Elektráreň“, „Elektrárňa Piešťany“) ostávajú.
   Kolízie sú pôvodné (pôdorys sa nemení), budova je nezničiteľná ako ostatné ručné modely. Vlastná procedurálna tehla (`v01BrickTexture`).
3. **Domy oproti parku s fontánou podľa fotky 11** (`V01_BUDOVY.fix`): farby fasád a krytiny, valbové strechy 9695 a 9696.

### Overené a odhad
| čo | zdroj | stav |
|---|---|---|
| tehlová budova s vysokým oblúkovým oknom pri Staničnej | `referencie/stanica/foto_11.jpg` (ľavý okraj) | overené |
| 9670 a 9671 = areál starej elektrárne | body „Stará Elektráreň“ a „Elektrárňa Piešťany“ v dátach ležia v pôdoryse 9671 | overené z dát |
| biela prízemná budova pred elektrárňou (9667), krémový prízemný dom (9668), tmavohnedá škridla | foto 11 | overené (priradenie budov podľa uhlov z fotky, nie z pôdorysu) |
| biely dom so sivou valbovou strechou a garážou (9696), krémová poschodová budova (9695) | foto 11 | pravdepodobné |
| počet a rytmus okien elektrárne, rovná strecha s atikou, portál a dvere | – | **odhad** |
| tehla 9671 (na fotke nie je) | názov areálu | **odhad** |
| valbové strechy ostatných členitých domov, podiel plochých „kociek“ | typológia slovenských rodinných domov | **odhad** |
| hala s červeným štítom, „Pohostinstvo NON STOP“, červená veža (foto 02) | hasičská stanica HaZZ a Nonstop podľa dát | mimo V01, nezmenené |

### Merania (rovnaké miesta, rovnaké náhodné rozloženie, 800 × 450, SwiftShader)
Test: `LABEL=pred|po node test/budovy-v01.js` (miesta v `test/budovy-v01.json`), porovnania v `dev/verzia01/budovy/`.
Náhoda aj zaparkované autá sú v oboch behoch rovnaké (`FIXED_PARKING`, pevné semienko). Bez toho kolíše počet trojuholníkov
medzi dvoma behmi toho istého kódu o ±7 %.

| miesto | draw cally pred → po | trojuholníky pred → po |
|---|---|---|
| stanicna_zapad | 272 → 273 | 839 → 824 tis. (-1.8 %) |
| stanicna_park | 251 → 252 | 852 → 837 tis. (-1.9 %) |
| stanicna_elektraren | 178 → 184 | 755 → 713 tis. (-5.6 %) |
| stanicna_vychod | 218 → 218 | 735 → 735 tis. (+0.1 %) |
| as_veza | 220 → 227 | 653 → 664 tis. (+1.6 %) |
| as_sidlisko | 246 → 246 | 782 → 784 tis. (+0.2 %) |
| zilinska | 265 → 265 | 734 → 735 tis. (+0.2 %) |
| zilinska_zapad | 262 → 262 | 724 → 731 tis. (+0.9 %) |
| mojmirova | 264 → 264 | 816 → 819 tis. (+0.4 %) |
| mojmirova_skola | 307 → 307 | 1028 → 1033 tis. (+0.5 %) |
| klastorska | 250 → 250 | 732 → 740 tis. (+1.0 %) |
| klastorska_sever | 243 → 243 | 679 → 683 tis. (+0.7 %) |
| janosikova | 261 → 261 | 755 → 758 tis. (+0.4 %) |
| janosikova_juh | 232 → 232 | 723 → 727 tis. (+0.5 %) |

Strechy sú súčasťou dlaždice budov, preto na uliciach s domami nepribudlo žiadne volanie kreslenia (+0,1 až +1 % trojuholníkov).
Elektráreň je jedna zostava so 7 materiálmi (+6 až +7 volaní tam, kde je vidieť) a má menej trojuholníkov ako pôvodná
budova so stavebnicou fasád (−5,6 %).

### Porovnania
- [foto11_porovnanie.jpg](verzia01/budovy/foto11_porovnanie.jpg) – fotka 11 a hra pred úpravou a po nej (deň, ohnisko mobilu, `test/foto-zaber.js`),
- [strechy_zhora.jpg](verzia01/budovy/strechy_zhora.jpg) – strechy zhora cez deň (Staničná, Mojmírova, Jánošíkova),
- [1_stanicna.jpg](verzia01/budovy/1_stanicna.jpg) až [6_janosikova.jpg](verzia01/budovy/6_janosikova.jpg) – noc z výšky očí chodca, 14 miest.
V noci z ulice sú nové strechy menej nápadné (tmavá krytina proti oblohe, pri mnohých bodoch mali domy strechu už predtým).

### Čo treba ešte overiť (fotky od používateľa)
- **Staničná:** obe strany od stanice po Autoškolu a Satynu, bytovky 9666, 9636, 9612, 9614 (fasády, vchody, balkóny), Stará elektráreň
  zo všetkých strán (strecha, vstup, nápisy, komín), modrá budova z fotky 11.
- **Okolie AS:** žltá budova 9706, bytovka 9707, Reštaurácia Semafor (9634), Sweeteria, Top šport.
- **Žilinská cesta:** obe strany od Teplickej po cintorín a k letisku, Billa, Kocka, brána a múr cintorína, Kamenárstvo B + B, Vojenské múzeum.
- **Mojmírova:** ZŠ Mojmírova a domy pozdĺž ulice.
- **Kláštorská:** Kostol sv. Štefana zo všetkých strán vrátane veže, domy pozdĺž ulice.
- **Jánošíkova:** domy pozdĺž ulice (najmä dlhé nízke steny pri ceste).
Ideálne cez deň z chodníka: celé priečelie každého domu a niekoľko širších záberov ulice, s číslom domu, ak je vidieť.

## Žilinská cesta podľa záberov Street View (19. 12. 2026)

Zdroj: 19 záberov Street View od používateľa (5/2025 – 8/2026) od križovatky s A. Hlinku po letisko. Zábery slúžili len ako predloha,
v repozitári nie sú (obrázky Google sa ďalej nešíria). Modul `dev/src/098zz_v01zilinska.js` (za `098zz_v01budovy.js`), tabuľka `ZIL.fix`.
Polohy a pôdorysy budov sú z mapových dát a nemenia sa. Za behu sa opravujú údaje, ktoré zábery jednoznačne vyvracajú.

### Opravy chybných údajov (overené zábermi)
| budova | v dátach | podľa záberu | záber |
|---|---|---|---|
| 8425 (Versi, Z-Box, COOP Jednota) | bytovka 19 m | prízemná obchodná budova, modrosivá, hnedá krytina | 9, 10 |
| 8291 (v areáli cintorína) | bytovka 16 m | na záberoch nie je, nízka budova 5,5 m (výška odhad) | 11, 12 |
| 3623 (predajňa dverí a podláh, Z-Box) | bytovka 16 m | dvojpodlažná predajňa | 15 |
| 3679 (hala pri múzeu) | bytovka 37 m | dlhá sivá hala 9 m s plochou strechou | 16 |
| 3627 (Hostinec) | 6,5 m | prízemný s valbou | 14 |
| 8443 (Aquacentrum) | valba zmenená na sedlo (sused) | valbová strecha z červenej škridly | 7, 8 |
| 3682 (TiLES) | valbová strecha | rovná strecha | 15 |

### Čo pribudlo
| miesto | čo | záber | stav |
|---|---|---|---|
| Kocka (6632) | mätovozelená fasáda, výklady bez markíz, vyššia kocka s nápismi KOCKA | 1, 2 | farba a nápis overené, poloha a rozmer kocky odhad |
| vežiaky 6625, 6626 | lososovo-béžový bližší, svetlozelený vzdialenejší | 1 | overené |
| bytovky 6631, 6633 | lososové | 3 | overené |
| Lidl | pylón s logom na rohu križovatky | 1 | overené, presná poloha odhad |
| Billa (6629) | sivý plášť bez okien, 2 tmavé panely, bronzový prístrešok s nápismi BILLA v JZ rohu, presklený vstup, pylón, kontajnery | 3, 4 | overené, rozmery prístrešku odhad |
| Emaila (6782) | biela, červený pás „EMAILA FARBY · LAKY · FASÁDY“, 2 oblúkové priesvitné strieška, výklady, nízka sivá strecha | 6 | overené |
| Aquacentrum (8443), Inštalatérske centrum (8623) | biela s červenou valbou, modrý pylón AQUACENTRUM, tabuľa AK ČERPADLÁ; biela hala s modrou plechovou strechou, tabule | 7, 8 | overené, poloha pylónu odhad |
| Kozmetika (8426) | ružová, tmavá valba, tmavá strieška s nápisom KOZMETIKA | 9 | priradenie budovy pravdepodobné |
| Versi (8425) | modrosivá prízemná budova, hnedá krytina, tabuľa „versi“ | 10 | overené |
| 8427 | biely dom s oranžovou škridlou | 10 | priradenie pravdepodobné |
| cintorín | biely múr so sivou krycou doskou po hranici cintorína z dát, brána s dvoma piliermi, strieškami, lampášmi, pamätnými tabuľkami a kovanými krídlami | 11, 12 | vzhľad overený, poloha brány odhad (pri juhu, oproti Kamenárstvu) |
| Pod Párovcami | okrový dom, sivý Hostinec s červeným nápisom, lososová poschodová budova, krémová bytovka, betónový plot | 14 | overené, plot v dátach chýba (poloha odhad) |
| 3623, 3682, 3681 | predajňa „DVERE · PODLAHY · TAPETY · TERASY“, TiLES (oranžovočervená, čierny plagát), béžovosivý vežiak, plachta GARCO na múriku | 15 | overené, poloha múrika odhad |
| pri hale a múzeu | ploty z mapových dát vykreslené ako betónové panelové (nový typ `F_PANEL` v `098d_plots.js`) | 16, 17, 18 | overené |
| pamätník | pylón s krížom na štrkovej ploche, tri stožiare, čierny panelový plot (v parčíku z dát) | 17 | vzhľad overený, poloha v parčíku a rozmer odhad |

### Merania (rovnaké miesta a náhoda, 800 × 450, SwiftShader)
`LABEL=pred|po ONLY=zil_... node test/budovy-v01.js`, porovnanie v noci: [7_zilinska.jpg](verzia01/budovy/7_zilinska.jpg).

| miesto | draw cally pred → po | trojuholníky pred → po |
|---|---|---|
| zilinska | 265 → 268 | 735 → 732 tis. (-0.4 %) |
| zilinska_zapad | 262 → 266 | 731 → 736 tis. (+0.7 %) |
| zil_kocka | 247 → 248 | 678 → 678 tis. (+0.1 %) |
| zil_billa | 268 → 272 | 760 → 754 tis. (-0.8 %) |
| zil_emaila | 231 → 236 | 610 → 612 tis. (+0.4 %) |
| zil_aqua | 302 → 306 | 909 → 923 tis. (+1.5 %) |
| zil_versi | 244 → 238 | 796 → 672 tis. (-15.5 %) |
| zil_cintorin | 303 → 306 | 684 → 688 tis. (+0.6 %) |
| zil_hostinec | 315 → 318 | 824 → 822 tis. (-0.3 %) |
| zil_muzeum | 428 → 399 | 1027 → 643 tis. (-37.3 %) |

Tabule sú jedno volanie kreslenia pre svietiace a jedno pre nesvietiace, ostatné objekty ulice sú jedna zostava po materiáloch.
Výrazný pokles trojuholníkov pri Versi a pri múzeu spôsobilo odstránenie chybne vysokých „bytoviek“ z dát.

### Čo ostáva a prečo
- Zábery 18 a 19 (parkovisko a odbočka na letisko) sú v oblasti VOJENSKEJ ZÁKLADNE, ktorá je zámerne prestavaná pre hru, nemenené.
- Pletivo pred Emailou je v dátach, ale leží na vozovke, hra ho odreže. Medzi cestou a budovou je podľa dát len 2,4 m, na zábere je tam parkovisko.
  Polohu budovy ani cesty nemeníme, preto plot chýba.
- Tabule ostatných podnikov („COOP Jednota“, „Stav Design“, „Rybárstvo na Vŕšku“, „Z-Box“) sú z mapových dát, na záberoch sme ich neoverili.
- Budovy, ktoré na záberoch nie sú (zadné rady domov), ostali bez zmeny.
