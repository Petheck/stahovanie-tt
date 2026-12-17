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
