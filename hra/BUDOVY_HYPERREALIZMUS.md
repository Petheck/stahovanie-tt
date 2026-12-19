# PROMPT: Hyperrealistické budovy v Pieščanoch

> **Stav: NÁVRH – čaká na schválenie používateľom. Kým ho používateľ neschváli, nič z neho neimplementuj.**
> Prompt je pre AI, ktorá bude na hre ďalej pracovať (aj pre Claude v ďalšej relácii).
> Referenčné fotky sú v `hra/referencie/budovy/`.

---

## 0. Rola, cieľ a pravidlá

Si vývojár hry PIEŠČANY (three.js r160, cannon-es, jeden súbor `hra/index.html` zostavený z modulov v `hra/dev/src`).
Najprv si prečítaj `hra/AI_PREHLAD.md` a `hra/CLAUDE.md`.

**Cieľ:** budovy majú v noci z pohľadu chodca (kamera vo výške 1,6 m, vzdialenosť 5 až 40 m) vyzerať ako na fotkách
`foto_1_fasada_vchod_noc.jpg` a `foto_2_ulica_balkony_lampa.jpg`. Človek nemá na prvý pohľad rozoznať snímku z hry od fotky.
Najznámejšie budovy (pozri kap. 6) dostanú plný vlastný 3D model so skutočne modelovanými povrchmi, nie kvádre s nakreslenými oknami.

**Záväzné pravidlá (platia vždy):**
1. Mapu a geodáta (`098_pdata.js`, `098_border.js`, `098_tdata.js`) nemeň: polohy, pôdorysy ani výšky.
   Vylepšuje sa len to, čo sa na existujúce pôdorysy stavia.
2. Dáta z Google Maps a snímky zo Street View môžeš používať v súlade s podmienkami Googlu. Žiadne platené assety bez súhlasu. Textúry a modely iba CC0
   (ambientCG, Poly Haven, Kenney, Quaternius) alebo vlastné. Fotky budov do hry preberaj iba od používateľa.
3. Nič z GTA ani z iných hier: žiadne modely, textúry, mená ani logá.
4. Výkon: cieľ 60 FPS na profile VYSOKÝ, bez sekania pri presune mestom. Profil NÍZKY musí ostať hrateľný na slabom PC.
   Používaj zavedené vzory: zásobníky, inštancovanie, `prewarm()`, `freeAfterUpload`, dlaždice a postupnú stavbu.
5. „Hotovo“ až po reálnom teste v headless prehliadači (`hra/dev/test`, `VW=800 VH=450`) a po porovnaní snímok s fotkami.
6. Texty a komunikácia po slovensky. Commit a push len so súhlasom používateľa.

---

## 1. Čo je dnes v hre (diagnóza z kódu a snímok)

Snímky súčasného stavu: `hra/referencie/budovy/hra_dnes_bytovky.jpg`, `hra_dnes_centrum_ostrov.jpg`.

| oblasť | dnes (súbor) | prečo to nepôsobí reálne |
|---|---|---|
| Steny | Jeden plochý obdĺžnik na každú hranu pôdorysu (`098a_city.js` → `buildBody`), materiál `MeshLambertMaterial` | Bez lesku, bez normálovej mapy, omietka nemá reliéf, svetlo sa neodráža. Steny pôsobia ako papier. |
| Okná | Nakreslené vo fragment shaderi (`abox`, `win`, `frm`, `sill`, `bars`); sklo je plochý gradient | Okno nie je otvor: chýba ostenie (hĺbka), rám je len farba, nie je vidieť do izby, sklo nič neodráža. |
| 3D detaily | `098p_facade.js`: inštancované kvádre do 100 m (parapet 7 cm, nadpražie 12 cm, rímsa, sokel 5 cm, zvod, markízy, klimatizácia) | Chýbajú šambrány (vystupujúce orámovanie okien), ostenia, profilované rímsy a plechové parapety. Všetko sú kvádre. |
| Balkóny | Plné farebné kvádre 1,05 m × 1,2 m (`buildBody`, len trieda 1, výška ≥ 11 m) | Na fotke 2 je tenká betónová doska s okapnicou a ažúrne kovové zábradlie s ozdobnými oblúkmi, za ním kvety, stolička a svetielka. |
| Vchody | Dvere nakreslené v shaderi, strieška a schodík ako kvádre | Na fotke 1 je odstupňovaný portál, previsnutá strieška s reliéfom, presklené dvojkrídlové dvere, zvončeky, číslo domu a chladné svetlo. |
| Patina | Šum `uAge`/`uPeel`/`uBrick` vo world-space (`098a_city.js`, `098zz_surfaces.js`) | Pôsobí ako veľké hnedé fľaky (maskáč), rovnaké na všetkých budovách. Na fotkách je patina jemná, sivá a viazaná na geometriu (pod parapetmi, pri sokli, pri zvodoch). |
| Svetlo | Podľa profilu 3 až 9 bodových svetiel a 0 až 3 reflektory s tieňom (`NIGHT_LIGHTS` v `098m_night.js`); ostatné lampy sú len škvrny na zemi | Fasády nedostávajú oranžový kužeľ sodíkovej lampy. Šambrány a balkóny nevrhajú tiene ako na fotke 1, chýba svetelná hmla okolo lámp ako na fotke 2. |
| Okná v noci | Náhodne svieti ~55 % okien, rovnaký teplý odtieň a jas | Na fotkách väčšina okien nesvieti a tie, čo svietia, majú rôzne teploty svetla, záclony, rastliny a vianočný stromček. |
| Strechy | Sedlová, valbová a ihlanová strecha z niekoľkých trojuholníkov; plochá strecha so strojovňou | Chýba presah s podhľadom, žľab, oplechovanie atiky, komíny na bytovkách, snehové zábrany a vikiere. |
| Technika na fasáde | Takmer nič | Na fotke 1 sú biele vetracie mriežky, rad malých otvorov, kábel cez fasádu, nástenná lampa na ramene, plynová skrinka v sokli a tabuľky. |
| Známe budovy | Rovnaké procedurálne kvádre (napr. hotel na Kúpeľnom ostrove). Výnimka: veže kostolov (`towerOf`/`buildTower`) a štylizovaná kolonáda (`098v_bridges.js`) | Dominanty mesta nie sú rozpoznateľné. |

---

## 2. Rozbor referenčných fotiek (čo robí fotku „skutočnou“)

**Foto 1, povojnová bytovka (50. roky), čelný pohľad v noci:**
- 4 nadzemné podlažia (výška podlažia ~3,1 m), suterén s ležatými oknami, šikmá strecha za korunnou rímsou.
- Omietka: hrubozrnná šedobéžová (brizolit / škrabaná), nerovnomerne zašpinená, tmavšie mapy pod oknami.
- **Šambrány:** biele hladké orámovanie okien, široké ~14 cm, vystupuje ~4 cm, s mierne zrazenými hranami.
  Pod ostrým bočným svetlom vrhá tieň: to je najdôležitejší 3D prvok fasády.
- **Okná:** osadené ~15 až 20 cm hlboko (ostenie), dvojkrídlové so stredným stĺpikom, biele rámy. Na niektorých parapetoch
  sú hroty proti holubom, za sklom tmavá izba alebo záclona.
- **Technika:** biele plastové vetracie mriežky (~15 × 15 cm) vedľa okien kuchýň a kúpeľní, rad malých tmavých otvorov
  (diery po kotvách), kábel ťahaný diagonálne cez fasádu, nástenné svietidlo na ramene, ktoré vrhá dlhý tieň.
- **Vchod:** odstupňovaný portál (dvojitý rám z omietky), nad ním previsnutá strieška (betónová doska so skosenou hornou
  plochou) a pod ňou kruhový reliéf. Biele drevené presklené dvojkrídlové dvere (horné 3 tabule, dolné 2 × 2), kľučka,
  poštový otvor, kopacia lišta. Vedľa dverí modrá tabuľka s číslom, zvončekový panel a oznam na skle.
  **Studené LED svetlo** pri vchode kontrastuje s **oranžovou sodíkovou** lampou zľava (dve farebné teploty na jednej fasáde).
- **Sokel:** hladšia svetlejšia omietka do ~1 m, tagy sprejom, plastová skrinka (plyn/elektro), suterénne okná s kovovým rámom.

**Foto 2, ulica s balkónmi, sodíková lampa v hmle:**
- Konzolové balkóny: tenká betónová doska (~15 cm) s okapnicou, spodná strana tmavšia.
- **Zábradlie:** biele kovové, zvislé prúty, horné madlo a dekoratívne oblúky (motív 50. rokov), za ním
  kvetináče, stolička, sušiak a vianočné svetielka.
- **Lampa:** stožiar s výložníkom, sodíkové svietidlo (~2000 K) so svetelnou hmlou (halo), silný oranžový gradient
  po fasáde, tiene balkónov ťahané nahor.
- Okno prízemia so svetielkami a vianočným stromčekom, ostatné okná zväčša tmavé s odleskom lampy.
- Mokrá ulica a autá s odleskami, dopravná značka pri vchode, technická skrinka pri rohu, tmavší sokel.

---

## 3. Systém fasád (pre všetky bežné budovy)

Nahraď „nakreslené okná + kvádre“ **gramatikou fasád** so 3D stavebnicou prvkov a stupňami detailu (LOD).
Rozloženie okien, dverí a balkónov musí byť **jedno** (jedna funkcia), používa ho shader aj 3D stavebnica, aby sa nikdy nerozišli.

### 3.1 Rozvrh fasády
- Každú stenu rozdeľ na: sokel (0,6 až 1,3 m podľa typu) → prízemie → typické podlažia → korunná rímsa → atika alebo strecha.
- Výška podlažia podľa typu (kap. 5): 50. roky 3,0 až 3,2 m; panelák 2,8 m; meštiansky a secesný dom 3,6 až 4,2 m; vila 3,0 m.
- Osi okien: rovnomerne, s odstupom od rohov min. 0,9 m; schodiskové okno nad vchodom posunuté o pol podlažia.
- Párovanie: okno kuchyne + vetracia mriežka, kúpeľňa = malé okno alebo len mriežka.
- Náhodnosť z `hash01(i, k)` (deterministická), nikdy nie z `Math.random()`.

### 3.2 Okno ako 3D komponent
- **Otvor so skutočným ostením:** hĺbka podľa typu (50. roky 15–20 cm, historické 30–45 cm, panelák 8–10 cm,
  zateplené 25–30 cm). Ostenie má vlastnú tmavšiu omietku a AO v rohoch.
- **Šambrána:** profil (š. 12–16 cm, výstupok 3–6 cm, zrazené hrany 1 cm). Pri historických budovách profilovaná,
  s nadokennou rímsou alebo frontónom (trojuholník/segment). Vrhá tieň (`castShadow`).
- **Parapet:** vonkajší plechový (pozinkovaný, hnedý, biely) s presahom 4 cm a okapnicou, alebo kamenný či betónový pri
  starých domoch. Doplnky: hroty proti holubom, kvetináč, mapa stekania pod ním.
- **Rám:** typy (vyber podľa typu a veku budovy):
  1. Zdvojené drevené okno 50. rokov (dva rámy za sebou, medzi nimi tma), biele, stredný stĺpik, horný vetračík.
  2. Plastové okno po výmene (tenší biely profil 6–7 cm, kľučka, vetracia štrbina), na bytovke mix starých a nových okien.
  3. Historické okno s priečkami (krížové, 6 tabúľ) a šambránou so štukom.
  4. Výklad obchodu s hliníkovým rámom, rolety (spustené v noci, na nich tagy).
- **Sklo:** odraz okolia (Fresnel), jemne zvlnená normála (staré sklo), špina v rohoch. Odraz lampy musí „plávať“ po skle pri pohybe.
- **Interiér (interior mapping):** parallax shader „izby za oknom“ s náhodnou izbou z atlasu (obývačka, kuchyňa,
  spálňa, schodisko, prázdna izba), hĺbka 3 až 4 m. Bez geometrie interiérov.
- **Clony:** záclony (priesvitné, s textúrou tylu), závesy po stranách, žalúzie, rolety v rôznej výške, kartónom zakryté okno.
- **Svetlo v noci:** svieti 20 až 40 % okien. Teploty 2700 K (väčšina), 3500 až 4000 K, modrastý blikajúci televízor.
  Schodiskové okná na časovač. V decembri svetielka a stromček (foto 2). Jas podľa clony (za záclonou mäkší).
- **Doplnky na fasáde:** satelitná anténa, klimatizácia na konzole s odtokovou hadičkou, sušiak, mreže na prízemí,
  holubie hroty, vianočné reťaze.

### 3.3 Balkóny a lodžie
- **Konzolový balkón (50. roky, foto 2):** doska 14–18 cm s okapnicou, mierny sklon, spodná strana s tieňom.
  Zábradlie 1,0–1,1 m: zvislé prúty Ø 12–16 mm, rozostup 11–12 cm, madlo 40 × 20 mm, ozdobné oblúky a volúty
  (vlastný návrh v duchu 50. rokov), biely náter so stopami hrdze pri kotvení.
- **Lodžia paneláka (70.–80. roky):** zapustená v hmote, parapet z vlnitého plechu, drôteného skla alebo dosky, často
  zasklená svojpomocne (rôzne rámy, závesy).
- **Moderný balkón:** sklo s kotvením a nerezové madlo.
- **Obsah balkóna (náhodne):** kvetináče s kvetmi, stolička, stôl, sušiak s bielizňou, bicykel, skrinka, vianočné svetielka.
- **Balkónové dvere:** úzke krídlo vedľa okna, rovnaký rám ako okno.
- Zábradlia ako inštancované tenké valce a ploché kusy v jednej `InstancedMesh` na typ (nie stovky meshov).

### 3.4 Vchody
- **Portál:** odstupňované orámovanie (2 rámy po 15–20 cm), sokel portálu z umelého kameňa.
- **Strieška:** betónová doska so skosenou hornou plochou a okapnicou, alebo plechová na konzolách.
  Pod ňou miesto na reliéf alebo emblém (vlastný, neutrálny motív, napr. kruh s listom).
- **Dvere:** drevené presklené dvojkrídlové (3 + 4 tabule, drôtené sklo), hliníkové s bočným svetlíkom (po rekonštrukcii)
  alebo plné drevené (historické). Kľučka, zámok, poštový otvor, kopacia lišta, odretý náter.
- **Okolie:** schodík alebo podesta (1–3 stupne, opotrebované hrany), rohožka, zvončekový panel s menovkami
  (fiktívne mená), poštové schránky (vo vnútri za sklom), tabuľky s číslami, oznam na skle, nálepky.
- **Svetlo nad vchodom:** LED 4000–5000 K alebo žiarovka 2700 K, kužeľ na zem a na dvere (foto 1).

### 3.5 Sokel, suterén, nárožie
- Sokel 0,6–1,3 m: hladšia omietka, brizolit alebo obklad, inej farby. Vlhkosť do ~60 cm, ostrek z chodníka.
- Suterénne okná: ležaté, zapustené, s kovovým rámom alebo mrežou; vetracie otvory; okapový chodník (štrk alebo betón).
- Tagy sprejom: procedurálne čmáranice v sokli (nie skutočné značky), 30–50 % budov.
- Nárožia: mierne zaoblené alebo s rohovými lištami, poškodenie omietky na rohoch.

### 3.6 Materiály (PBR)
- Budovy prejdú z `MeshLambertMaterial` na `MeshStandardMaterial`: roughness, normal a AO. Shader patche
  (`onBeforeCompile`) zachovaj a všetky nové programy pridaj do `prewarm()`.
- Sady (CC0, ambientCG alebo Poly Haven): hrubá a škrabaná omietka (brizolit), hladký štuk, ETICS zateplenie, tehla,
  keramický obklad paneláka, umelý kameň, pozinkovaný plech, náter kovu, drevo dverí.
- Mapovanie v reálnej mierke (metre), bez opakovania: dvojúrovňová textúra (detail 2–3 m + makro variácia 20–40 m),
  stochastické dlaždicovanie alebo rotácia dlaždíc.
- Každá budova má náhodný odtieň (±4 % jasu, ±2 % sýtosti), vek (0 až 1) a mieru údržby.
  Vek ovplyvňuje patinu, stav okien a pomer starých a nových okien.

### 3.7 Patina (nahradiť dnešné hnedé fľaky)
Patina musí byť **viazaná na geometriu**, nie na šum vo world-space:
- Zvislé stekanie pod každým parapetom a rímsou (šírka ako parapet, dĺžka 0,3–1,5 m, sivohnedé, s jemným okrajom).
- Tmavšie mapy pod oknami a balkónmi (foto 1), zatekanie pri zvodoch, kolenách a žľaboch.
- Vlhkosť v sokli (do 0,6 m) a ostrek z chodníka (do 0,3 m).
- Odprýskaná omietka len lokálne (rohy, sokel, okolie zvodov), s viditeľným podkladom (tehla alebo škrabaná omietka).
- Záplaty po opravách inej farby (obdĺžniky okolo vymenených okien), hrdzavé stopy pod kovovými konzolami.
- Mach a zelenkavý nádych na severných stenách a pri zemi, sadze nad komínmi.
- Intenzita podľa veku a údržby. Zateplené domy majú čistú fasádu a len jemný prach.

### 3.8 Strechy
- Presah 30–60 cm s podhľadom (drevené dosky alebo omietka), polkruhový žľab a zvody (Ø 120 mm, objímky každých 1,5 m,
  koleno pri zemi, výtok na dlažbu).
- Krytina: pálená škridla (rady s tieňom, opravené kusy inej farby), plech s drážkami, eternit (bytovky 50. rokov),
  lepenka a štrk na plochých strechách. Oplechovanie atiky.
- Komíny na bytovkách v rade (s krytom a sadzami), TV antény, satelity, snehové zábrany, strešné okná a vikiere v podkroví.
- Hrebeň s hrebenáčmi, nárožia, úžľabia, ak pôdorys nie je obdĺžnik (dnes sa šikmá strecha robí len nad obdĺžnikom).

### 3.9 Technika a drobnosti na fasáde
Biele vetracie mriežky, rad malých tmavých otvorov po kotvách, káble (krivky s prievisom), plynová a elektromerová skrinka
v sokli, bleskozvod (drôt od strechy k zemi s revíznou skrinkou), tabuľky s názvom ulice a číslami domov
(súpisné a orientačné), nástenné svietidlo na ramene, dopravné značky pripevnené na fasádu, kamerový kryt,
zvonček, nálepky.
**Pravidlo:** každý prvok iba tam, kde dáva zmysel (mriežka pri kuchynskom okne, skrinka pri sokli pri vchode).

### 3.10 Prízemie s obchodmi (centrum, Winterova)
Výklady s hliníkovými rámami, vstup so stupňom, nápisy nad vchodmi (dnešné tabule podnikov z `098h_infra.js`,
písmená ako 3D výrez alebo podsvietený box), markízy, pancierové rolety (v noci spustené, s tagmi), osvetlené vitríny,
bankomat, vývesky, stojany na bicykle.

---

## 4. Osvetlenie fasád v noci (bez neho nebude realizmus)
- Svetlo lampy musí dopadať na fasády: projektované aditívne „svetelné kužele“ (light decals) z každej lampy na okolité
  steny (lacné, aj pre vzdialené lampy). Skutočné svetlá s tieňom pre 2 až 4 najbližšie lampy, aby šambrány, balkóny
  a strieška vrhali tiene ako na fotke 1.
- Farby: sodíková lampa ~2000 K (oranžová, foto 2), LED lampa 4000 K, svetlo pri vchode 4000–5000 K, okná 2700–4000 K.
  Viac teplôt v jednom zábere je kľúčové.
- Atmosféra: svetelná hmla (halo) okolo lámp pri vlhkom počasí (foto 2), jemný rozptyl, mokrý chodník s odleskami.
- Ambient occlusion: zapečené AO v stavebnici (rohy ostení, pod parapetmi, pod balkónmi) + GTAO na profile ULTRA.
- Expozícia a tónovanie: nočná fotka z mobilu, teda tmavá obloha, prepálené lampy, mierny šum a mäkšie čierne.

---

## 5. Typológia budov v Piešťanoch (výber podľa dát)
Dáta neobsahujú vek ani štýl. Typ urči heuristikou z triedy (`cls`), výšky, tvaru pôdorysu a polohy (centrum,
kúpele, sídlisko, okraj). Ručné výnimky zapisuj do tabuľky `BUDOVY_TYP[index] = 'B'`.

| typ | kde a ako rozpoznať | charakteristika |
|---|---|---|
| A – rodinné domy | `cls` 0, 1–2 podlažia | „kocky“ 70. rokov (plochá strecha, brizolit, okná s rolovacím boxom), staré prízemné domy so štítom do ulice, novostavby (biela omietka, antracitové okná), ploty a brány (už sú v `098d_plots.js`). |
| B – povojnové bytovky 50. rokov (**fotky**) | `cls` 1, 3–5 podlaží, obdĺžnik, šikmá strecha | šambrány, konzolové balkóny s ozdobným zábradlím, portál so strieškou a reliéfom, valbová strecha s presahom, rad komínov. |
| C – paneláky 70.–80. rokov | `cls` 1, 7 a viac podlaží, dlhé obdĺžniky na sídliskách | lodžie, panelové škáry (mriežka 2,8 × 3–6 m), zateplenie s farebnými pásmi (dnešné `ACC`), strojovne výťahov, vchody s hliníkovými dverami. |
| D – meštianske domy v centre | centrum, 2–3 podlažia, radová zástavba | obchody v prízemí, šambrány s nadokennými rímsami, profilované korunné rímsy, vikiere, prejazdy do dvorov. |
| E – funkcionalizmus 30. rokov | vily a niektoré domy v kúpeľnej štvrti, plochá strecha | pásové okná, zaoblené nárožia, terasy s rúrkovým zábradlím, hladká biela omietka. |
| F – kúpeľné a hotelové budovy | Kúpeľný ostrov, okolie kolonády | secesné paláce (pozri kap. 6) a modernistické hotely 70.–80. rokov (rastrová fasáda, balkónové pásy). |
| G – verejné, školy, priemysel, kostoly | `cls` 3–6 | školy s veľkými trojdielnymi oknami, haly s plechovým plášťom a svetlíkmi, kostoly (dnes procedurálne veže). |

---

## 6. Najznámejšie budovy: plné 3D modely („hero“ budovy)
Dominanty nesmú byť kvádre. Každá dostane **vlastný ručne modelovaný mesh** z modulov (rímsy a pilastre ako profil
ťahaný po pôdoryse, stĺpy so zúžením, balustrády z otočených kuželkov, kupoly a vežičky ako sústružené telesá,
oblúkové okná, štuková výzdoba ako normálová a výšková mapa, sochy a reliéfy zjednodušené).

**Kandidáti (zoznam, polohy a podobu over s používateľom a podľa jeho fotiek):**
1. **Kolonádový most**: zastrešená presklená kolonáda (funkcionalizmus, 30. roky), socha Barlolamača pri vstupe na
   ostrov. Dnes je to štylizovaná línia v `098v_bridges.js`.
2. **Thermia Palace a kúpeľný dom Irma**: secesný komplex na Kúpeľnom ostrove (kupoly, štukové ozdoby, balkóny).
3. **Napoleonské kúpele**: klasicistická budova (presnú podobu prevezmi z fotiek).
4. **Hotely Balnea na Kúpeľnom ostrove**: modernistické hotely 70.–80. rokov; vežu Balnea Grand dáta už majú
   (časti budov `building:part`).
5. **Kursalon, Dom umenia, hotel Magnólia** a ďalšie budovy pri mestskom parku a kolonáde.
6. **Gymnázium Pierra de Coubertina** (štart hráča, musí byť dokonalé), **mestský úrad**, **kostoly** v centre.
7. Budovy na **Winterovej** (pešia zóna) ako súvislá ulica: každý dom podľa fotky, vrátane výkladov.

**Postup pre každú hero budovu:**
1. Používateľ dodá vlastné fotky (čelo, boky, detaily vchodu, okien, rímsy; deň aj noc).
2. Polohu a pôdorys ber z dát (nemeniť). Podľa fotiek urči počet okenných osí, výšky podlaží a profil rímsy.
3. Model sa skladá procedurálne v kóde (`hra/dev/src/098?_hero.js`, jeden objekt na budovu s parametrami),
   alebo ako glTF v `hra/modely/` (KTX2, načítanie podľa vzdialenosti). Textúry len z fotiek používateľa alebo CC0.
4. **Voliteľne fotogrametria** (najbližšie k „nerozoznateľné od skutočnosti“): 60 až 150 fotiek budovy od používateľa →
   Meshroom alebo COLMAP (open source) → zjednodušený mesh (≤ 150 tis. trojuholníkov) + zapečené textúry → glTF
   s LOD. Vyžaduje súhlas a fotky od používateľa.
5. Pri hero budove sa vypne procedurálna stena (stav budovy alebo príznak v `City`), kolízie ostanú z pôdorysu.

---

## 7. Technická realizácia v tomto kóde

**Moduly:**
- `098p_facade.js` → nahradiť systémom `FacadeKit`:
  - Komponenty: okno podľa typu, šambrána, parapet, nadpražie, balkón, zábradlie, dvere, portál, strieška, mriežka,
    skrinka, zvod, kábel.
  - Každý typ komponentu = jedna `InstancedMesh` s pripravenou geometriou (skutočný mesh, nie kváder) a zapečeným AO.
- Spoločná funkcia rozvrhu fasády (kap. 3.1) pre shader aj `FacadeKit`, s rovnakými hashmi ako dnes.

**Stupne detailu (LOD):**
- LOD0 (≤ 60 m): plná 3D stavebnica, tiene, interiérový shader okien.
- LOD1 (60–250 m): stena s parallax occlusion mapping (hĺbka ostení a šambrán), okná s interiérovým shaderom bez
  3D rámov, balkóny ako jednoduché dosky so zábradlím v textúre (alpha-tested).
- LOD2 (> 250 m): dnešný nakreslený shader (vylepšené farby a nočné okná).
- Prechody bez preskakovania: dithered crossfade a hysteréza.

**Materiály:** `MeshStandardMaterial` pre budovy; sklo okien vo vlastnom shaderi (odraz z jednej až niekoľkých
`CubeCamera` sond na križovatkách, aktualizovaných raz, plus Fresnel), interiér z atlasu izieb (vlastné CC0
alebo procedurálne vykreslené izby).

**Svetlo:** svetelné kužele lámp ako dekály (inštancované kvady s aditívnym shaderom), tieňové reflektory pre najbližšie
lampy (existujúci systém `NIGHT_LIGHTS` rozšíriť o fasády), halo sprite pre každú lampu.

**Rozpočet výkonu (profil VYSOKÝ, jazda 90 km/h centrom):**
- najviac +40 draw callov, +1,5 mil. trojuholníkov v okolí,
- prestavba stavebnice pri posune o 25 m rozložená na snímky, ≤ 2 ms za snímku,
- textúry v atlasoch 2048² (neskôr KTX2), pamäť GPU +150 MB max.
- Profil NÍZKY: LOD0 iba do 25 m, bez interiérov a bez tieňov lámp.

**Testy:** nové `hra/dev/test/facades.js`:
- snímky v rovnakých uhloch ako foto 1 a foto 2 (výška kamery 1,6 m, mobilný objektív ~26 mm ekvivalent,
  fotky na výšku: zorný uhol ~53° na šírku a ~67° na výšku),
- porovnanie vedľa seba s referenciami v `hra/referencie/budovy/`,
- meranie FPS a rozpisu snímky (`test/prof.js`) pred a po zmene,
- kontrola, že nové materiály sú v `prewarm()` (žiadne sekanie pri prvom pohľade).

---

## 8. Postup po fázach (každá fáza = samostatný commit po schválení)
1. **Materiály a okno typu B:** PBR omietka, okno s ostením, šambránou, parapetom a dvojitým rámom,
   interiérový shader, nočné svetlá okien. Test: čelný pohľad ako foto 1.
2. **Balkóny a zábradlia** (konzolové, lodžie), **vchody** (portál, strieška, dvere, tabuľky, svetlo). Test: foto 1 a foto 2.
3. **Patina viazaná na geometriu**, sokel, suterén, technika na fasáde, strechy s presahom a žľabmi.
4. **Svetlo lámp na fasádach**, halo, farebné teploty, AO. Test: pohľad ako foto 2.
5. **Typológie A, C, D, E, F, G** a heuristika výberu typu + tabuľka výnimiek.
6. **Hero budovy** po jednej (najprv Kolonádový most a gymnázium), každá podľa fotiek používateľa.
7. **Optimalizácia a profily**, KTX2, finálne porovnanie a fotky do `hra/foto/`.

---

## 9. Čo treba od používateľa
- Fotky hero budov (čelo, boky, detaily, deň a noc) a schválenie zoznamu v kap. 6.
- Fotky typických ulíc, vchodov, balkónov, výkladov a striech z rôznych častí mesta (sídlisko, centrum, kúpele, okraj).
- Rozhodnutie, či chce fotogrametriu (viac fotiek, väčšia hra) alebo modelovanie podľa fotiek.
- Schválenie každej fázy pred commitom a pushom.

---

## 10. Akceptačné kritériá
1. Snímka z hry v uhle foto 1 (bytovka typu B v noci) je pri porovnaní vedľa seba na prvý pohľad zameniteľná s fotkou:
   šambrány vrhajú tiene, okná majú hĺbku, vchod má portál, striešku a dvere so sklom, na fasáde sú mriežky a kábel.
2. Snímka v uhle foto 2: sodíková lampa vytvára oranžový kužeľ na fasáde a halo, balkóny majú ažúrne zábradlia
   s obsahom, okná majú rôzne svetlá a väčšina je tmavých.
3. Žiadne viditeľné opakovanie textúr na fasáde dlhšej ako 30 m. Žiadne dve susedné budovy nemajú rovnakú patinu.
4. Hero budovy sú rozpoznateľné podľa fotiek používateľa (silueta, počet okenných osí, rímsy, vchod).
5. Výkon v rozpočte z kap. 7. Žiadne sekanie pri prechode mestom (`test/prof.js`), bez chýb v konzole.
6. Pravidlá z kap. 0 dodržané (dáta nezmenené, len CC0 alebo vlastné zdroje, nič z GTA).

## 11. Úprimné obmedzenia
- Úplná „nerozoznateľnosť od reality“ pre všetkých ~20 000 budov v prehliadači nie je reálna. Reálny cieľ:
  budovy v okolí chodca (do ~60 m) presvedčivé ako na fotkách, ďalej postupne jednoduchšie.
  Najbližšie k fotke sa dá dostať pri hero budovách (fotogrametria alebo presné modely podľa fotiek).
- Bez dát o veku a štýle budov je typológia odhad. Výnimky treba doplniť ručne podľa poznania mesta.
- Headless testy bežia na SwiftShader (pomaly, bez reálnej GPU); finálny dojem treba overiť aj v bežnom prehliadači.
