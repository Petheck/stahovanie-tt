# PIEŠČANY – prehľad projektu pre AI / vývojára

> **[VERZIA 01 · Stanica – Letisko](../VERZIA01.md)** je aktuálna hrateľná mapa.
> Detaily dopĺňame iba vo vyznačenej časti Piešťan vrátane základne. Staršie opisy celého mesta sú technický kontext.
> **Letisko V01 po presune** má bránu na (−1420, 180) a dráhu 01/19 dlhú 1 020 m medzi dvoma radmi stojísk. Pri vjazde sú vľavo tanky a vrtuľníky, vpravo stíhačky a náklad. [Schéma a súradnice](../VERZIA01.md#orientácia-v-areáli) platia aj pre mapu M a telefón. Obe nové vetvy Letiskovej, výnimky pôdorysov a navigáciu v areáli nájdeš v `dev/src/03_airfield.js`. Rozsah kontroluj cez `PLAY_BORDER` a `BASE`.

[Optimalizácia fyziky a vykresľovania](dev/OPTIMALIZACIA.md) · [Merania](dev/MERANIA.md)

## Zvuk a posádky

- `Settings` ukladá `volume`, `effectsVolume` a `voiceVolume` v intervale 0 až 1. `AudioManager` používa súčin hlavnej hlasitosti a efektov, počas pauzy ukážka obchádza stíšený mix. `vcMix` násobí hlavný posuvník, hlasový chat a individuálnu hlasitosť pri pripojení aj pri zmene. Vypnutie mikrofónu a stlmenie konkrétneho hráča sú nezávislé.
- Node a Cloudflare používajú rovnaké `server/seats.js`. Auto má päť miest vrátane vodiča, stíhačka dve. Poradie nástupu určuje pilota a strelca. Klient v `098r_multiplayer.js` odpojí druhú fyziku, sleduje polohu pilota a pri jeho odchode preberie simuláciu. Strelec posiela cez `seat` povely `gun` pri zmene a každých 100 ms počas držania. Pilotov klient simuluje let a strely. Po 350 ms bez obnovy spúšť uvoľní. Server kontroluje rolu, zbraň a čas povelu, zásahy pripisuje strelcovi.
- Testy v `dev` spúšťaj postupne s `GAME_URL` na lokálnom Node serveri v prázdnej miestnosti. `node test/seats.js` preverí päť miest, `node test/crew.js` prepínanie rolí a streľbu, `node test/mixer.js` WebRTC s testovacím mikrofónom, ovládanie a uloženie hlasitostí. Pri prostredí bez ICE kandidátov spusti `MIX_ONLY=1 node test/mixer.js` na kontrolu ovládania, ukladania a meranie zvukovej ukážky. Tento režim neoveruje prenos hlasu medzi klientmi. Serverové testy sú v `server` a `worker` cez `npm test`.

## Boj vozidiel v multiplayeri

- V stíhačke, Cargobobe alebo bojovom vrtuľníku vyber kolieskom **Riadené strely**. Drž cieľ pred sebou 1,5 s v kuželi s polovičným uhlom 22°. Vzdialený hráč vo vozidle sa dá zamerať od 40 do 4 500 m, ak ho vidíš a je v dosahu sieťovej miestnosti. Medzerník odpáli strelu. Bez potvrdeného zámku letí priamo. X vypustí rušičky.
- `098r_multiplayer.js` kontroluje prienik strely s modelom lietadla vrátane lopatiek rotora, bez priehľadného disku a plameňov. Kolízie samotných vozidiel naďalej používajú jednoduchšie telesá v `098r_bounds.mjs`.
- Strelec simuluje dráhu a prekážky. `098r_ordnance.js` prenesie štart, korekcie navádzania približne 10× za sekundu, rušičky a dopad. Ostatné prehliadače kreslia efekty bez ďalšej fyzikálnej strely. `server/ordnance.js` je spoločný pre Node a Cloudflare. Kontroluje vozidlo, kadenciu, dráhu a opakovaný dopad. Server počíta poškodenie a posiela ho konkrétnemu vodičovi alebo hráčovi pešo. Mapa a životy zostávajú na klientoch.
- `node test/air-combat.js` v priečinku `hra/dev` spustí samostatný lokálny Node server a dva prehliadače s kontrolovanými polohami. `node test/air-hitboxes.js` meria prieniky so skutočnými otočenými modelmi. `node test/armament.js` pokrýva prepínanie a streľbu. Použi zostavený klient, Playwright a premennú `CHROMIUM` podľa prostredia.

## Animácie hráčov

[Ukážka pohybov v testovacej scéne](dev/merania/animacie-tela.mp4) · 17 s · pohľad druhého hráča

- `098zz_people.js` vytvára kostru s 11 kosťami. `098zz_motion.js` počíta pohyb podľa rýchlosti v súradniciach hráča, smeru pohľadu a kontaktu so zemou. Vo vzduchu sa krok zastaví, pri dopade sa kolená pokrčia podľa rýchlosti pádu. Do 22 m od kamery sa kontroluje povrch pod chodidlami, spolu najviac štyrmi lúčmi za snímku.
- `098zz_mpweapons.js` vedie ruky vzdialenej postavy k úchopu a zásobníku. R spúšťa prebíjanie aj pri plnom zásobníku. Pohľad prvej osoby používa samostatné ruky, pri prázdnych rukách vidno aj vlastné nohy.
- Voliteľné pole `anim` v správach o hráčovi prenáša `[vx, vz, vy, príznaky, priebeh]`. Bity 1, 2 a 4 označujú pohyb vo vzduchu, mierenie a otvorený padák. Priebeh prebíjania alebo pitia je v promile. Server overuje hodnoty v `098zz_sport.mjs`. Aktualizuj klienta aj server. Bez poľa sa použije jednoduchý pohyb podľa rýchlosti.
- V `hra/dev` spusti `node test/body-motion.js` a `node test/hands.js`. [Prehľad póz](dev/merania/animacie-tela.jpg) vznikol cez `SHOTS=/tmp node test/body-motion.js` zo skutočného modelu s testovacími sieťovými správami.

## Režim bez NPC

V `dev/src/01_core.js` je `CITY_AI = false`. Na obnovenie simulácie nastav true a spusti `bash dev/build.sh` z priečinka hra.
Opis chodcov, dopravy, MHD, polície, vojakov a ich testov nižšie platí pre zapnutú simuláciu.
Navigácia hráča, semafory, zastávky, parkovanie, letisko a sieťoví hráči zostávajú aktívni.

Meranie spúšťaj z `dev` pri bežiacom HTTP serveri v priečinku hra. Nastav GAME_URL na koreň servera.
- `SAMPLES=100 node test/city-cost.js` zmeria chôdzu, nástup, jazdu a výstup v profile Balanced pri 1920 × 1080. Pre porovnanie s pôvodnou verziou nastav aj BASELINE=1. Bez SAMPLES sa kreslí len snímka pešo a v aute. Počítadlá zahŕňajú všetky priechody. Čítanie pixela čaká na dokončenie grafických príkazov a ovplyvňuje čas.
- `node test/city-route.js` opakuje presun podľa GPS k letisku a späť. Vzorkuje kreslenie na troch miestach každého úseku a pamäť JS po vynútenom GC.
- `node test/car-visuals.js` preverí svetlá, brzdenie, spiatočku a polohu kolies pri prevrátení na 12 variantoch áut. Pri deviatich civilných modeloch kontroluje aj zmenu detailu kolies pri nastúpení.
- `node test/fleet.js` overí deväť áut na izolovanej trati, parkovanie a príchod a odchod sieťového modelu.

> Tento súbor je vstupný bod pre ďalšiu AI (alebo človeka), ktorá bude pokračovať vo vývoji.
> Prečítaj ho celý pred akoukoľvek zmenou. Krátke pravidlá sú aj v `hra/CLAUDE.md`.

### Autá vo V01 – stabilita a ovládanie šmyku

**Aktuálne ovládanie a fyzika**

- Ostrejšie riadenie oproti `73a8d4f` v `Car.fixedUpdate` pridáva pri bežnej jazde do 90 km/h 24 % k maximálnemu rejdu (doraz 0,68 rad). Medzi 90 a 126 km/h prírastok plynule klesá na 12 %. Pri brzdení je prírastok 8 %. Ručná brzda, kontra a autobusy používajú pôvodný rozsah. Test `car-jump.js` kontroluje aj zmenu smeru vľavo aj vpravo z 30 a 50 km/h a šikmý obrubník vo vzdialenosti 11 aj 16 m.

- V `06_vehicles.js` majú autá pri bežnej jazde násobok priľnavosti `ROAD_GRIP_GAIN = 1.5` nad pôvodnými hodnotami modelu. Plný plyn v zákrute už neuberá zadným pneumatikám 22 % záberu. Rameno bočnej sily kolies sa skracuje v rovnakom pomere ako rastie priľnavosť. Rejd pri vyššej rýchlosti klesá približne s druhou mocninou rýchlosti, pri kontre sa riadi uhlom šmyku a rotáciou.
- S má nábeh 0,13 s. Zjednodušené ABS znižuje impulz brzdy každého kolesa podľa posledného `skidInfo` z Cannonu. Asistent v ťažisku brzdí proti vodorovnému pohybu najviac 11,9 m/s² podľa počtu podopretých kolies. Ide o herné nastavenie. Autobus si ponecháva pôvodné brzdy.
- Medzerník v zákrute povoľuje zadnú nápravu. Po pustení ručnej sa záber obnovuje postupne, pri kontre ho W obnoví rýchlejšie. Po narovnaní povoľ A/D. Kláves W je digitálny, skúška s 35 % plynu zadáva hodnotu priamo do ovládania auta.

`VW=800 VH=450 node test/car-jump.js` v Chromiu, 9 modelov flotily, sedan a džíp, 606 jázd po zmene. Východisková verzia `3a36d63`. Na rovine test nastavuje počiatočnú rýchlosť aj nad maximom niektorých áut. Uhol šmyku je odchýlka smeru pohybu od pozdĺžnej osi.

| Meranie | Pred | Po |
|---|---:|---:|
| Brzdenie z 50 km/h pod 1 km/h | 7,33–7,68 m | 6,14–6,48 m |
| Brzdenie zo 100 km/h | 25,47–26,20 m | 22,09–22,58 m |
| Brzdenie z 200 km/h | 93,57–96,15 m | 82,33–84,07 m |
| Najväčší šmyk pri plnom plyne a riadení z 200 km/h nad 15 m/s | 179,99° | 0,18° |
| Najväčší šmyk pri S a riadení z 200 km/h nad 15 m/s | 170,15° | 2,43° |
| Najdlhšie vyrovnanie po 0,5 s na ručnej pri 85 km/h s kontrou a W | 0,73 s | 0,55 s |
| Najdlhšie vyrovnanie pri 200 km/h s kontrou a 35 % plynu | 1,25 s | 0,75 s |

Vyrovnanie znamená návrat pod 3° šmyku a 0,22 rad/s rotácie až do konca merania. Na letiskovej dráhe sa Porsche pri 85 km/h po D + medzerník a následnom W + A vyrovnalo zo šmyku 31,05°.

V `test/brake.js` a `test/car-grip.js` sa pred ďalšou jazdou odstráni predošlé vozidlo z dráhy. Cez kláves S na letisku zo 100 km/h na voľnej dráhe (rovnaký test na `3a36d63` a po úprave) sedan a džíp 25,7 → 21,9 m, autobus 35,9 → 35,9 m a stíhačka cez R 38,6 → 38,6 m. Oproti izolovanému testu na rovine prebehnú pred meraním dva kroky voľného dojazdu. Test `fleet.js` meria rýchlosť po 1 s brzdenia, pretože po 2 s držania S už autá cúvajú.

**Staršie merania stability**

- Na rovnej dráhe stačilo v pôvodnom builde `9c1811b` pri 180 km/h prudko zatočiť. V `06_vehicles.js` sa s rýchlosťou zvyšoval koeficient ramena bočnej sily kolies až o 0,5 (pri džípe z 0,25 na 0,75). Po odľahčení vnútorných kolies sa spodná hrana karosérie zaprela o zem. Teraz má každý model pevný `rollInfluence` podľa svojej výšky.
- Cannon-es 0.20 nastaví medze trenia podľa sily μ·m·g, riešič ich aplikuje na impulz. Pri kontakte podvozka so zemou to dovolilo zmenu rýchlosti až 5,4 m/s na bod za krok. `ContactSolver` v `097z_perf.js` iba pre trenie auta o materiál `ground` prevádza silu na impulz násobením dĺžkou kroku (0,09 m/s pri 60 Hz). Normálový kontakt, nárazy do stien a iné vozidlá používajú pôvodný výpočet.
- Lúč kolesa v `RoadVehicle.castRay` odmietne príliš strmú plochu (zložka Y normály pod 0,5). Bok obrubníka sa tak nestane oporou pružiny. Jeho vrch zostáva prejazdný. Pôvodná stabilizácia nárazníka sa pri výskoku na rovine neaktivovala. Pri tvrdom bočnom náraze od 20 m/s už nebráni prevráteniu. Oprava výskoku nepridáva obmedzenie zvislej rýchlosti.
- V civilnom aute pri 60–85 km/h drž smer zákruty a medzerník približne pol sekundy. Pusti obe klávesy, pridaj W a krátko zatoč proti šmyku. Keď sa smer pohybu zhoduje s predkom auta, povoľ riadenie. Pri kontre sa kolesá môžu natočiť viac podľa uhla šmyku a rotácie auta. Plyn urýchli návrat priľnavosti zadných kolies. Ručná už nepridáva umelý krútiaci moment.
- Z `hra/dev` spusti samostatne `VW=800 VH=450 node test/car-jump.js` a `node test/contact-solver.js`. Premenná `RESULTS` voliteľne určuje súbor JSON s jednotlivými jazdami. Test používa 1/60 s, 90 krokov ustálenia, zadanú počiatočnú rýchlosť a najviac 300 krokov manévru. Zdvih sa meria voči ustálenej výške karosérie, zvislá rýchlosť iba nahor. Na rovine a pri obrubníku ide o maximá z 11 áut pri 100, 130, 140 a 180 km/h.

| Manéver | Zdvih pred → po (m) | Rýchlosť nahor pred → po (m/s) |
| --- | ---: | ---: |
| Priama brzda | 0,0068 → 0,0060 | 0,067 → 0,058 |
| Plný rejd | 10,702 → 0,0039 | 13,811 → 0,027 |
| Brzda a rejd | 11,402 → 0,0079 | 14,312 → 0,042 |
| Plyn a rejd | 13,479 → 0,0063 | 15,769 → 0,045 |
| Brzda cez obrubník 12,5 cm | 1,354 → 0,088 | 3,811 → 0,563 |
| Šikmý prejazd s rejdom | 10,726 → 0,140 | 13,849 → 0,719 |

Na rovine klesol počet jázd, v ktorých stratili kontakt všetky kolesá, zo 127 na 0 zo 176. Pri šikmom prejazde obrubníka zostal krátky výpadok opory v 8 jazdách, najviac 7 krokov za jazdu. V tejto staršej verzii boli brzdy v `098zz_fleet.js` nastavené na 40,15–42,33 m zo 100 km/h po rýchlosť pod 1 km/h. Po pol sekunde na ručnej pri 60, 85 a 110 km/h v oboch smeroch zvládlo všetkých 66 jázd s plynom a kontrou návrat pod 3° šmyku a 0,22 rad/s rotácie za 0,33–0,73 s. Aj pri samostatnej skúške na letiskovej dráhe cez vstupy D + medzerník, potom W + A, dosiahlo Porsche pri 85 km/h šmyk 25,9° a vyrovnalo sa. Bočný náraz Porsche do pevnej bariéry pri 120 km/h auto prevrátil.

## Triedenie odpadu

- V `dev/src/098h_infra.js` skladá `recycleRow` tri nádoby do jednej geometrie pre existujúce inštancie `recycle`. Etikety a reflexné prvky používajú spoločný atlas `recycleLabels` 512 × 512. Zachovaj rozmery existujúcej kolízie v `098w_colliders.js`.
- `VW=800 VH=450 node test/recycle.js` z priečinka `hra/dev` kontroluje rozmery a ukladá pohľady z oboch strán radu najbližšieho k AS do `out/recycle`.

## Autobusová stanica z A. Hlinku · VERZIA 01

- Tri odstavené autobusy stoja vedľa seba v zadnej časti plochy pri s = 40,5 m. Zábery z hry [cez deň](dev/verzia01/stanica/autobusy.jpg) a [v noci](dev/verzia01/stanica/autobusy-noc.jpg) vytvorí v priečinku hra/dev príkaz `BUSES=1 node test/as-hlinku.js`. Overí aj kolízie všetkých autobusov, medzery medzi nimi a voľný priestor vpredu.

- Predlohou je používateľov pohľad z A. Hlinku z mája 2025. Polohy prvkov a rozmery sú odhadnuté z fotografie v lokálnom rámci `STN_DEF.B`. Herný nápis používa názov Pieščany. Neukladaj sem snímku Street View ako textúru.
- V `dev/src/098zz_station.js` stavia `busForecourt` dva priechody, bufet, prístrešky, dlažbu, parkovisko a značenie. Nahrádza aj generické objekty 9698 a 9699 vrátane kolízií. Tri autobusy z `busDisplay` sú pevná dekorácia bez simulácie MHD. Šesť miest pre autá využíva `city.bays`.
- `098zz_sport.mjs` zdieľa polohy 28 bicyklov, kontrolné body a pravidlá medzi Node, Workerom a samostatnou hrou. Build vkladá modul do HTML. Index v CYCLE_BAYS je sieťové ID, nové miesta pridávaj na koniec. Pôvodné pozície pochádzajú z transformácií stojanov (ŽST, AS, Prior). Stojany sú statické, bicykle už nevkladaj do zlúčenej geometrie.
- `098zz_rides.js` využíva kolízne teleso hráča a pevný krok Player.fixedUpdate. Uhol predku a jeho rýchlosť sa integrujú v radiánoch. F žiada server o bicykel, vlastníctvo a odloženie sa oznamujú celej miestnosti. Nezapisuje sa do účtu. Po reštarte miestnosti sa polohy obnovia. Drift počíta klient z uhla šmyku, čas a poradie bodov šprintu sleduje server podľa prijatých polôh. Ovládanie je v README a H.
- Testy v hra/dev spúšťaj postupne. `node test/bicycle-ground.js` meria 56 plášťov nad povrchom. `VW=800 VH=450 GAME_URL=http://127.0.0.1:18299/ node test/rides.js` vyžaduje prázdny lokálny Node alebo Worker. Testuje objekt v ruke, jazdca, pád, drift a štart. `hra/server/street.test.js` testuje zámky a poradie.
- V `098d_plots.js` vynechaj domy z `heroSkip`, aby pri cestovnom poriadku nevzniklo pletivo zo starého pozemku. Test `as-hlinku.js` kontroluje aj ploty a ukladá detaily stojanov a tabule.
- Šrafovanie a priechod pri AS sú súčasťou geometrie ciest v `098s_roads.js`. Klin používa rovnaký mokrý asfalt ako okolité pruhy. Zebra spája chodník pri AS s peším ostrovčekom a stredovú čiaru na jej šírku prerušujeme. Pohľady z oboch strán, zhora a v noci uloží `FORK=1 VW=800 VH=450 node test/as-hlinku.js`.
- Vnútorné chodníky na dvoch ramenách pri šrafovaní rieši `098s_roads.js`, výsadbu `098zz_district.js` a masku trávy pri presunoch hráča `098z_perf.js` v `maskJob`.
- Z priečinka `hra/dev` spusti postupne `VW=800 VH=450 node test/as-hlinku.js` a `VW=800 VH=450 node test/road-contact.js`. Prvý test kontroluje priechody a pevné objekty pomocou kolíznych lúčov a uloží osem záberov do `out/as`. Druhý overuje aj prejazd obrubníkov a kontakty áut.
- Zábery z hry v 1080p zachytávajú pohľad [pred úpravou](dev/verzia01/stanica/pred.jpg) a [po úprave](dev/verzia01/stanica/po.jpg), [príchod z A. Hlinku](dev/verzia01/stanica/hlinku.jpg) a [detail vstupu s bufetom](dev/verzia01/stanica/bufet.jpg).

## Optimalizované podklady

- Bežný build naďalej spúšťa `bash dev/build.sh` v priečinku hra. Komprimované podklady sú v Gite.
- Budovy v `098a_city.js` používajú sektory 256 m. Jeden indexový buffer obsahuje v poradí základné plochy vrátane veží, balkóny so vstupmi a drobné oplechovanie. Dohľad riadi `setDrawRange` podľa projekcie, najbližšieho bodu sektora a rýchlosti. Geometriu neprestavuj pri prechode hranice.
- Zdroj vozidiel ostáva v `dev/src/098zz_fleet_data.js`. Pri zmene dát nainštaluj v dev `npm install --no-save --no-package-lock meshoptimizer@0.22.0`, spusti `node tools/pack-fleet.js`, `node test/fleet-decode.js` a `bash build.sh`. Hra vkladá iba `098zz_fleet_packed.js` s dekódermi pod licenciou MIT. Worker dekóduje všetkých 18 variantov a odovzdá polia prenosom vlastníctva. Pri nedostupnom workeri sa modely pripravia v hlavnom vlákne. Záložný dekóder funguje aj bez WebAssembly.
- Blízke karosérie majú prepočítané normály laku a skiel v `098zz_fleet.js`. Súbor `098zz_motor.js` pripravuje zdieľané kolesá, podvozky, masky a optiku. Poradie profilov zodpovedá zoznamu FLEET, potom nasledujú Orion a Rys. Rozmery optiky sú v centimetroch. `098m_night.js` pri šoférovaní používa baterku ako druhý svetlomet.
- Štyri farebné mapy v `tex` majú verzie KTX2 aj JPEG. Na ich obnovu použi `BASISU=/cesta/k/basisu bash dev/tools/pack-textures.sh` s Basis Universal 1.15. Zachovaj zvislé prevrátenie kvôli orientácii UV. Prehliadač používa najviac dva workery na prevod do podporovaného formátu GPU.
- Pri HTTP teste s podporou kompresie použi v dev `CHECK_ASSETS=1 PROFILE=high node test/city-cost.js`. Náhradné načítanie otestuje `NO_WORKERS=1 node test/environment.js`. Výsledky porovnania sú v `dev/MERANIA.md`.

## Aktuálne rozšírenia

- **Tank, vrtuľníky, pristátie stíhačky (december 2026).** Tank: rozdiel pásov `min(1,45; 9/|v|)` (na mieste 202° za 4 s namiesto 113°,
  v jazde 71° namiesto 46°), tlmenie otáčania bez A/D (dotočenie 14° → 4°), veža 42°/s. Vrtuľníky: kývanie zo strany na stranu spôsobovalo
  bočné dorovnávanie len náklonom so zosilnením 0,16 rad/(m/s) – nahradené priamym tlmením bočného a pozdĺžneho posunu (`F.x`, `F.z`),
  slabým náklonom (0,022, max. 0,12 rad) a obmedzeným natáčaním po smere letu (`wv`); kývanie pri premenlivom kroku ±24° → < 1°.
  W + ↑ / S + ↓ = `boost` (nastavuje `fillPlayerCtrl`, výška sa vtedy nemení): sklon až 40° pri rozjazde, do ~220 km/h klesá na bežný,
  prídavný ťah 4 m/s² vodorovne (nie v osi trupu – tlačil stroj k zemi), slabne do 62 m/s, pevnejší regulátor výšky. Prítok rotora počíta
  so skutočnou zvislou rýchlosťou (osi trupu pri sklone ukazovali stúpanie a ťah klesal). Maximálka 144/159 km/h, so zrýchlením 252/267 km/h. Stíhačka: tvrdé dosadnutie od 7 m/s (zničenie od 14 m/s), ochrana proti tunelovaniu toleruje klesanie 9 m/s,
  pri brzdení na zemi `CL × 0,15`, `CD + 0,3`, trenie kolies ≥ 1,25. Test `dev/test/jet-landing.js`: dosadnutie 6 m/s 109/380 HP → bez poškodenia,
  brzdenie z 250 km/h 439 m → 217 m.

- **Vrtuľníky – nové rozloženie kláves (december 2026).** `fillPlayerCtrl`: pre vrtuľníky W/S → `thrUp/thrDown` (len výška), A/D (aj Q/E) → `c.yaw`,
  ↑/↓ → `c.throttle` (sklon vpred/vzad), ←/→ → `c.roll`, `c.pitch = 0`; na zemi (`radarAlt < 0,3`) A/D → `c.steer` (pojazd), vo vzduchu → `c.yaw`.
  `08_heli.js`: hráčovi ←/→ už nepridáva otáčanie (`turn = 0`). Pozor: C od zavedenia chatu nie je Ctrl – klesanie je S alebo Ctrl.

- **Prednačítanie a plynulosť (december 2026).** `098zz_preload.js`: pred prvým obrazom (`prepareDrive`, 70–95 % baru) `preloadGPU`
  skompiluje shadery všetkých objektov scény vrátane skrytých (vrstva po vrstve, `compileAsync`, cieľ ako v hre – postprocess, svetlá len
  tie, ktoré naozaj svietia), nahrá všetky textúry (`initTexture`) a geometriu do 700 m od štartu (vykreslenie do 4×4 cieľa kamerou s vrstvou 31).
  Počas hry `render` pred hlavným obrazom nahrá do GPU ďalšiu geometriu do 500 m od polohy o 4 s vpred (rozpočet 1,5 ms, max. 24 objektov).
  `viewAhead(t, max)` posúva stred fasád (1 s), pozemkov (0,8 s) a stromov (0,6 s) v smere jazdy. `adaptQuality`: po štarte meria FPS
  a pod 40 FPS zníži dosah fasád a stromov, potom vypne žiaru (bloom) – rozlíšenie ostáva ≥ 1080 px (`applyResolution`).
  Bar načítania (`99_start.js`): stavba mesta 0–60 %, prednačítanie 70–95 % so skutočnými počtami (shadery, textúry, geometria).
  Test `dev/test/stutter.js` (jazda po trase, logika a nahrávanie do GPU po snímkach; pri SwiftShaderi len krátke úseky – pamäť).

- **Zvuky zo súborov (december 2026).** `hra/zvuky/` (MP3 jednorazové zvuky, WAV slučky motorov; zdroj a úseky v `zvuky/ZDROJE.md`).
  `098zz_sounds.js` obaľuje `AudioManager`: `loadSamples` (fetch + `decodeAudioData`, preskočí ticho na začiatku), `playSample`,
  `shot`/`explosion` zo súborov, nové `launch` (rakety, predtým `whoosh`) a `crash` (nárazy vozidiel, predtým `impact`), motory auta a tanku
  ako slučka s `playbackRate` podľa otáčok. Bez súborov (file://, chyba siete) ostáva pôvodná syntéza. Test `dev/test/sounds.js` cez HTTP.

- **Štart a minimapa (december 2026).** `DISTRICT_SPAWN` (098zz_district.js) = chodník A. Hlinku (-3418,6, -151,1), pohľad na vstupný nápis
  AS PIEŠČANY (`signQuad 'asp'` v rámci B, s = −1,35, d = 41,12, smer +d); kamera = `DISTRICT_SPAWN[2] + 1,28`. Značka severu „S“ na minimape vypnutá.

- **Hlasový chat – súkromné hovory na pozvánku (december 2026).** Server `hra/server/voice.js` (Worker aj Node): pozvánky
  (30 s, 5 za 15 s, po odmietnutí 20 s pauza, max 3 čakajúce na hráča), hovor max 8, hráč v jednom hovore, signalizácia `{vc:{a:'sig'}}`
  len medzi členmi, odpojenie = odchod, posledný člen hovor ukončí. Klient `098zz_voice.js`: úplné prepojenie WebRTC (ponuku robí
  menšie id), Opus mono `usedtx=1;maxaveragebitrate=24000`, mikrofón s AEC/NS/AGC až po povolení, prehrávanie cez `<audio>`,
  indikátor reči analyzátorom 8×/s mimo herného cyklu. Mobil: aplikácia „Voice chat“ (`CityPhone.render('voice')`), notifikácia
  `#vcToast`, ikonka `#vcHud`, Z = mikrofón (nie v stíhačke), U/O = prijať/odmietnuť najnovšiu pozvánku (test `test/voice-keys.js`). ICE: STUN zadarmo, TURN len cez `TURN_URLS/TURN_USERNAME/TURN_CREDENTIAL`.
  Test `test/voice.js` (3 klienti, getStats), `server/voice.test.js`, blok v `worker/test.js`.
- **Multiplayer HUD, mapa a chat (december 2026, `098r_multiplayer.js`).** Vľavo hore pod vysvetlivkami `#mplist`: ty + 9 najbližších
  (`MP_LIST_MAX`), zvyšok „+N ďalších · M mapa“; `#prompt`/`#dispatch` sa posúvajú o `--mpH`. Na veľkej mape (M) vpravo `#mapPlayers`:
  všetci hráči so vzdialenosťou, klik priblíži a sleduje hráča (`bigmap.follow`), ťahanie mapy sledovanie zruší; pri otvorenej mape
  sa kreslí poloha zo siete (`r.target`) každých 250 ms. Chat `#chat` vľavo nad minimapou: C otvorí (hra beží, `overlay='chat'`,
  myš sa uvoľní kvôli ikonke ➤), Enter/➤ odošle, Esc zavrie; zavretý ukazuje správy 10 s, otvorený celú históriu (120, koliesko).
  Server: `{chat:"text"}` → všetkým `{chat:{id,n,t}}`, 160 znakov, 1 správa / 0,7 s (Worker aj Node). C už nie je náhrada za Ctrl.
  Prezývka má limit 16, správa 160. Formuláru nedávaj triedu `.bar`, tá má výšku 8 px pre zdravie.
  Klient čaká na vlastnú správu zo servera ako potvrdenie a potom ďalších 700 ms. Pri výpadku nič automaticky neopakuje.
  Z `hra/dev` spusti `VW=800 VH=450 GAME_URL=http://127.0.0.1:18789/ node test/chat.js` proti lokálnemu Workeru
  alebo nastav adresu Node servera. Test používa Chromium a druhého hráča cez WebSocket, vrátane obnovy spojenia.
  Nesmrteľnosť `#godmode` je vpravo.
- **Vrtuľníky – ovládanie ako stíhačka, držanie klávesov (december 2026).** `fillPlayerCtrl` (10_game.js): pre vrtuľníky `c.pitch = kp`
  (↓ = stúpanie ako potiahnutie v stíhačke). `08_heli.js`: hráčovi ↑/↓ už nenakláňajú nos (`cp` = iba W/S), `hold` platí vždy vo vzduchu –
  bez W/S cyklika brzdí pozdĺžny pohyb, bez ←/→ bočný, takže po pustení klávesov stroj zastaví a visí (výšku drží regulátor zvislej rýchlosti).
  AI piloti majú pôvodné správanie (`pilot` = len hráč). HUD: panel `hudInfo` pre vrtuľníky skrytý (rýchlosť je na tachometri),
  umelý horizont odstránený, `drawHeliHUD` píše dole v strede funkcie navyše (magnet/lano/kamera Byvolu, rušičky).
  Samobrzdenie `hk` 0,16 / max. 0,38 rad (pri lane a R pôvodných 0,089 / 0,24), kolektív nabieha `dt·3,2`. Merania (`air-handling.js`):
  rýchlosť 4 s po pustení W Byvol 50 → 3 km/h, Osa 56 → 10 km/h; ↓ 2 s: −6,5 m → +8,9 m; po pustení ←/→ Byvol 49 → 1 km/h.

- **Stíhačka – silnejší ťah a vybratie nízko nad zemou (december 2026).** Vo vzduchu `thrustDry` 105 kN, `thrustAB` 210 kN
  (na zemi pôvodných 80 kN a pomalší nábeh, rolovanie a cúvanie sa nemenia), rýchlejší nábeh motora; pri potiahnutí (↓) pomáha
  navyše až `AIR.pullG` = 3,2 g kolmo na smer letu bez odporu a výškovka reaguje rýchlejšie. Test `test/jet-pullup.js`
  (strata výšky pri vybratí: 20° strmhlav 27 → 18 m, 30° pri 448 km/h 50 → 35 m). Návrat za hranicou mapy po 60 s (`AIR_TIME`).

- **Stíhačka 448 km/h, svižná výškovka, mierne A/D; brzdy o 40 % kratšie (december 2026).** `AIR.vMax` = 448 km/h: ťah sa 14 m/s pred limitom
  stiahne, nad limitom brzdí odpor `m·min(30, 3·ΔV)` (vodorovne 443 km/h, strmhlavo 445 km/h). Výškovka `effC·46`, tlmenie 10, šípky ↑/↓ nabiehajú 7/s;
  obmedzovač uhla nábehu `alphaStall − 5°` (pád pri potiahnutí až pri ~8 km/h). A/D: náklon 35°, krídelká max. 45 %, smerovka 0,2.
  Historické nastavenie pred ďalším ladením áut vo V01 (aktuálne hodnoty sú hore v časti Autá). V `06_vehicles.js` brzdy kolies a priľnavosť ostali pôvodné, `BRAKE_ASSIST` 6,5 m/s² (autobus ×0,8) pôsobí v ťažisku proti smeru jazdy,
  len keď je auto na zemi (krátky lúč z ťažiska; `isInContact` cannon pred krokom sveta ešte nemá) a úmerne nábehu brzdy (0,25 s).
  Prvá verzia so silnejšími brzdami kolies a väčšou priľnavosťou auto pri brzdení v zákrute cez obrubník prevracala (`car-jump.js`).
  Podvozok stíhačky: trenie pri brzdení 1,12 (predtým 0,78). Test `dev/test/brake.js` (pomer k pôvodnej dráhe ~0,6): sedan 100 km/h 41,3 → 25,7 m,
  džíp 38,5 → 22,5 m, autobus 51,5 → 30 m, flotila 40,2 → 23 m; `car-jump.js` očakáva zo 100 km/h 21–28,5 m (predtým 38–45 m).
  Podvozok stíhačky: trenie podľa rýchlosti `clamp(1,85 − 0,036·|v|; 0,8; 1,6)` (pri vyššej rýchlosti pomáha odpor vzduchu).
  Pôvodná priľnavosť áut ×`CAR_GRIP` 1,35 (`gripF/gripR`, flotila `s.grip`, ručná brzda úmerne); `rollInfluence = rollBase / CAR_GRIP`, aby klopný moment
  ostal pôvodný – bez toho sa auto pri zatáčaní cez obrubník v 180 km/h prevrátilo (`car-jump.js`). Test `dev/test/car-grip.js`: zmena smeru jazdy
  za 2,5 s plného rejdu z 60 km/h sedan 148° → ~210°, z 90 km/h 98° → ~142°, náklon karosérie do 3°.

- **Letecká technika a tank – svižnejšie ovládanie (december 2026).** Stíhačka (`07_jet.js`): šípky ←/→ už nenastavujú cieľový náklon ±62°
  (`bankAssist`), ale riadia uhlovú rýchlosť okolo pozdĺžnej osi (~240°/s, obrat 360°); `bankAssist` len pre A/D (náklon 70°, `load` + korekcia
  klesania). Kormidlá majú minimálnu účinnosť `effC ≥ 0,45` (predtým ∝ q, pri 80 m/s 28 %), `alphaStall` 30°, obmedzovač uhla nábehu
  `aMax = alphaStall − 3°` (plné potiahnutie nepadá), integrál `aInt` odstráni trvalú odchýlku v zákrute, `S` 46 m², ťah 80/150 kN.
  Vrtuľníky (`08_heli.js`): väčší sklon/náklon (Byvol 32/42°, Osa 36/55°), K 7,5, rýchlejšie otáčanie (1,25 / 1,8 rad/s), nižší odpor dopredu.
  Tank: rozjazd 3,4 m/s², max. 18 m/s. Merania pred/po (`dev/test/air-handling.js`, `MEASURE=1`): obrat šípkou za 2 s 59° → 434°,
  potiahnutie za 2 s 17° → 47°, zákruta A/D za 4 s 13° → 58° (strata výšky 5 m), pád pri potiahnutí 397 → 8 km/h, odlepenie 9,2 s / 328 m;
  Byvol rýchlosť po 6 s 39 → 76 km/h, otočenie za 2 s 76° → 134°; Osa 42 → 86 km/h, 112° → 193°; tank 0–30 km/h 5,3 → 2,5 s.
  `flight-controls.js` kontroluje namiesto držania náklonu obrat o 360° a jeho zastavenie.

- **Tank: fyzika pásov a periskop (december 2026).** `Tank.fixedUpdate` v `06_vehicles.js` nepoužíva trenie cannon-es (trup sa zeme nedotýka),
  pásy sú 12 lúčov s pružinou a vlastnou pozdĺžnou/bočnou silou. Kĺzanie spôsobovali: bočná sila orezaná na 0,42·N, rozdiel pásov nezávislý od rýchlosti
  (zákruta žiadala ~8,5 m/s², pásy dali ~4), dobeh rampou 2 m/s² a len rýchlostný tlmič na svahu. Teraz: bočné vedenie podľa bočnej rýchlosti ťažiska
  (`-vlB·m/12·24`, μ 0,9 – nebráni otáčaniu, ktoré riadia pásy), rozdiel pásov `min(0,8; 5,8/|v|)`, rozjazd 3,4 m/s² (pôvodne 1,6, zrýchlené na želanie), brzdenie prevodovkou 5,5 m/s²,
  statické držanie integrálom posunu (`holdF`, `holdL`). Merania pred/po: sklz v zákrute 41,5 % → 1,2 %, dobeh 7,4 s/57 m → 2,7 s/21 m,
  svah 20° za 5 s 1,2/2,3 m → 0,11 m. Streľba: `fillPlayerCtrl` (10_game.js) pridá pre tank ľavé tlačidlo k Space; pravé tlačidlo = periskop
  (`cameraRig.mode === 'scope'`, `cameraRig.scope`, FOV 14°, kamera na veži, mierenie × FOV/70), prekrytie `HUD.drawTankScope`.
  Veža počíta balistickú eleváciu z ústia hlavne, granát dopadne do bodu mierenia (test: 0,1 m na 190 m). Test `dev/test/tank-handling.js`
  (`MEASURE=1` len vypíše čísla, `SHOTS=priečinok/` uloží zábery kamery a periskopu; zábery sú v `referencie/tank_*.jpg`).
  `098z_perf.js`: vozidlo hráča skryté skôr z diaľky (`_fcHid`, napr. po teleporte či respawne) sa znova zobrazí – predtým ostalo neviditeľné.

- **Voľné odbočky vo V01.** `098s_clearance.js` koriguje vybrané obslužné príjazdy podľa pôvodných súradníc ešte pred vytvorením uzlov a GPS.
  Dočasný index `city.roadSpace` zahŕňa jazdné pásy, polkruhové ukončenia, oblúky križovatiek a parkovacie zálivy.
  Pri osádzaní objektu kontroluj celý pôdorys funkciou `blocked`, dlhé ploty rozdeľ cez `outside`. Index sa po `initTown` uvoľní.
  Zábradlie aj jeho fyzika používajú rovnaké úseky v `city.railSegs`.
  [Zábery, merania a testy](dev/merania/CESTY.md) zahŕňajú aj jazdu v pravom pruhu Kláštorskej.
- **Detail statických sektorov.** `BALANCED.detail` určuje minimálny dosah 365 m pre LOD 0 budov, značenie, chodníky, ploty, lampy a mobiliár.
  `streetView` zohľadňuje aj pohyb na 0,75 s dopredu. Pri zmene mierky `view` sa toto minimum nenásobí.
  Dodatočné blízke 3D diely fasád majú vlastný okruh 45 m. Jednoduché domy v pozadí pri hranici používajú okná zo shaderu.

- **Svetelná mriežka lámp (december 2026)** – `dev/src/01b_lampgrid.js`. Všetky pouličné lampy (≈ 435 vo V01 + svetlá centra) svietia v shaderi
  na každú vzdialenosť, bez presúvania obmedzeného počtu svetiel Three.js za kamerou (to spôsobovalo rozsvecovanie a zhasínanie plôch
  počas jazdy). Mriežka 16 m v absolútnych súradniciach sa zostaví raz pri prvom `lifeTick`. Bunka má zoznam lámp, ktorých dosah ju zasahuje
  (medián 2, maximum ~25, strop 32). Fragment prejde len lampy svojej bunky a volá rovnakú `RE_Direct` ako svetlá Three.js. Výpočet sa doplní
  do každého osvetľovaného materiálu háčikom na `THREE.Material.prototype.onBeforeCompile` (vlastné háčiky materiálov ostávajú, reťazenie
  funguje). Súbor preto musí byť v builde hneď za `01_core.js`. Zhodené lampy (`098y_crash.js`) a zrútené budovy centra zhasnú cez
  `LAMPGRID.sync`. Novú lampu stačí pridať do `game.nightTiles` pred prvým `lifeTick`. Štyri svetlá v `game.lampLights` slúžia len interiéru
  OD Prior. Lesk lámp na oknách (`FAC_U`, 16 lámp) a svetelná hmla (`FacHalos`, 128 lámp) plynulo slabnú pred hranicou výberu.
  Test: `VW=320 VH=180 LEN=210 node test/light-drive.js` porovná záber pred prepočtom svetiel a po ňom v rovnakej polohe kamery.
- **Lietadlá za hranicou** – `dev/src/098l_border.js`: stíhačka, vrtuľníky a bitevník (`PlayBorder.AIR`) smú preletieť za hranicu. Správa odpočíta
  60 s (`AIR_TIME`), potom `returnAircraft` presunie stroj 80 m (`AIR_MARGIN`) kolmo od úseku steny, cez ktorý vyletel, otočí ho nosom do mapy
  so zachovaním rýchlosti, výšky nad zemou (vo vzduchu aspoň 40 m), klesania aj náklonu. Návrat do mapy pred uplynutím času odpočet zruší.
  Pešo a v autách hranica blokuje ako doteraz. Test: `node test/air-border.js`.
- **Dohľady detailu**: `098j_profiles.js` – detailný model auta ~80 m pri Full HD (`vehicle: 62`), detailné stromy 80 m, jedna vrstva väčších trsov od hráča do 80 m (mriežka 1,1 m, rednutie od 57,6 m), drobné rastliny do 26,1 m. Textúry sa načítavajú všetky pri štarte, nestreamujú sa.

- Povrchy po daždi sú v `098zz_surfaces.js`. Geometriu generuje `098s_roads.js`. Mláky, autá a voda používajú spoločnú nočnú panorámu `cityReflection()`. Vrstva 28 sa už osobitne nekreslí.
- `098k_grove.js` dopĺňa rastliny z `098k_veg.js`. Kompaktná geometria z používateľových príloh je v `098k_meshdata.js`. Na bežné zostavenie stačí build.sh. Pri zmene modelov použi `tools/vegetation.py` s pôvodnými FBX podľa komentára v skripte.
- V `hra/dev` spusti `node test/erosion.js` a `node test/grove.js`. Kontrolu hry cez HTTP s Playwrightom spustíš cez `GAME_URL=http://127.0.0.1:8080/ node test/environment.js`, prípadne doplň `--low`.

- Ovládanie a server sú v `hra/README.md`. P otvorí mobil, V v Orione prepne kameru.
- `098zz_phone.js` riadi zákazky, obchod, rádio, garáž a uložený postup. Server v `hra/server` je voliteľný. Statická stránka funguje samostatne.
- `095_models.js` definuje Orion GT a Tour. Zdieľané geometrie podľa karosérie sú v `098z_perf.js`. Pri úprave jedného vozidla klonuj iba dotknutú geometriu.
- Nočná panoráma je syntetická. Odrazy na laku a vo vode sú aproximované. Kolonáda je štylizovaná podľa existujúcej línie v `098v_bridges.js`.
- Regresia pre príslušné zmeny je v `dev/test/cityplay.js` a `server/test.js`.
- **Fasády (december 2026)**: budovy majú `MeshStandardMaterial`; okná, balkóny a vchody v okolí kamery kreslí 3D stavebnica
  (`098p_facade.js`). Budova pokrytá stavebnicou má príznak v kanáli A stavovej textúry a shader v nej vyreže otvory okien
  a dverí. Rozvrh okien, balkónov a svietenia je spoločný pre shader aj stavebnicu (rovnaké hashe), preto sa pri prechode
  vzdialenosti nič nemení. Ďaleké okná majú v shaderi paralaxu ostenia, balkóny sú statické (druh 6). Stav: `dev/BUDOVY_STAV.md`.
- **Mimo hranice verzie 01 (december 2026)** – `098zz_district.js`: budovy mimo `inDistrict` sú len hranol s plochou strechou
  (`City.buildSimple`, bez okien, detailov, veží, AO a fasádnej stavebnice); vypnuté sú tam stromy, výsadba, záhrady a ploty, lampy,
  body infraštruktúry okrem elektrického vedenia, značky, tabule obchodov, doplnky centra (Aupark, Teplická, Winterova) a parkovanie áut.
  Cesty, koľaje, mosty, voda a zeleň ostávajú. Spawn je na autobusovej stanici (mení sa obsah `DISTRICT_SPAWN`, `098_border.js` ostáva).
- **Cloudflare (december 2026)** – `hra/worker/index.js` + `wrangler.jsonc`: Worker vkladá do stránky značku miestnosti (meta `city-room`,
  len do prvého kúsku 13 MB stránky kvôli limitu CPU) a Durable Object `Mesto` drží miestnosť `/room?n=prezývka`
  (bez účtov a hesiel, obsadená prezývka dostane číslo)
  (100 spojení, každý dostáva najviac 60 najbližších hráčov do 900 m). Kontroly stavu hráča sú zhodné s `hra/server/server.js`.
  Testy: `cd hra/worker && npm test`, celá hra `hra/dev/test/cloudflare-play.js`. Postup nasadenia a limity: `hra/NASADENIE.md`.
  - **Kniha návštev `/hraci`**: `Mesto` zapisuje do SQLite tabuľky `visits` (id, prezývka, príchod, odchod; bez IP) každé pripojenie, záznamy staršie ako 30 dní maže. Stránka `/hraci` je za heslom (HTTP Basic, meno ľubovoľné, heslo = sekret `ADMIN_KEY` v Cloudflare); bez sekretu je zamknutá (503). Len Cloudflare verzia, Node server ju nemá.
- **Žilinská cesta podľa Street View (december 2026)** – `098zz_v01zilinska.js`: tabuľka `ZIL.fix` (farby, krytiny, opravené výšky a druhy
  budov, ktoré zábery vyvracajú, napr. 8425 a 3679), tabule podnikov v atlase `ZIL_SIGNS` (svietia), prístrešky Billa a Emaila, pylóny Lidl,
  Billa a Aquacentrum, múr a brána cintorína, pamätník s krížom. Ploty z mapových dát dostávajú typ podľa záberov cez `v01FenceType`
  (nový typ `F_PANEL` = betónový panelový plot v `098d_plots.js`), chýbajúce ploty cez `v01ExtraFences`. Presné farby z fotiek idú cez
  `city.fcRaw` a `city.rcRaw` (bez zosvetlenia `soften`), `noAwn` vypne markízy stavebnice. Zoznam overené vs. odhad: `dev/BUDOVY_STAV.md`.
- **V01 · budovy podľa skutočnosti (december 2026)** – `098zz_v01budovy.js`: krížové valbové strechy členitých rodinných domov
  (rozklad pôdorysu na maximálne obdĺžniky, valba s rovnakým sklonom nad každým, úžľabia z prieniku), ručný tehlový model Starej
  elektrárne (9670, 9671) s oblúkovými oknami, farby a strechy domov oproti parku podľa fotky 11 (`V01_BUDOVY.fix`). Overené vs. odhad,
  merania a zoznam potrebných fotiek: `dev/BUDOVY_STAV.md`. Test `test/budovy-v01.js` (zábery pred/po), `test/foto-zaber.js` (denný
  záber s ohniskom mobilu na porovnanie s fotkou).
- **Stanica Pieščany (december 2026)** – `098zz_station.js`: železničná a autobusová stanica s okolím ručne modelovaná podľa
  fotiek z miesta (`hra/referencie/stanica/foto_01–18.jpg`). Generické budovy na ich mieste (`STN_DEF.skip`, kontrola indexu aj polohy)
  sa nekreslia ani nekolidujú (`City.heroSkip`: bez geometrie, kolíznych kvádrov, fasádnej stavebnice, tabúľ obchodov; nezrútia sa).
  Model sa skladá v rámcoch `STN_DEF.A` (výpravná budova, s pozdĺž koľají) a `STN_DEF.B` (AS) cez `SBuild` – geometria zlúčená podľa
  materiálov (~20 draw callov na rámec), pražce ako inštancie. Lampy sú v `game.nightTiles` (v noci dostanú skutočné svetlá),
  kolízie sú statické telesá (rampy naklonené), tráva sa v dlažbách maskuje (`CityGrass.drawMask`), generické prístrešky zastávok,
  lavičky a fontána v nahradených zónach sa skryjú. Podchod: otvor schodiska sa kreslí cez stencil (maska `M.hole`, prepis hĺbky `M.holeD`, šachta renderOrder 7) – ciele post-processingu majú preto zapnutý stencil buffer. Denné porovnávacie zábery: `game.setTimeRaw(h)` (len pre testy). Stav: `dev/STANICA_STAV.md`.
- **OD Prior (december 2026)** – budova 6511 je nahradená ručným modelom podľa fotiek používateľa: `098zz_prior.js` (rámec s/t,
  materiály so vzormi v shaderi, stavebnica `PriorKit`, kolízie), `_ext` (fasády, nápisy, schodisko), `_int` (prechodný interiér
  prízemia aj poschodia, eskalátory), `_lot` (parkovisko, značenie, lampy, stojany), `_life` (dvere, jazda eskalátorom, svetlo
  a slabší bloom vo vnútri, nakupujúci na poschodí). Mesto budovu 6511 nekreslí (`buildOne`, fasády, infra). Test: `node test/prior.js`.
- **Predmety z kolesa (nôž, vodka, baterka)** – realistické modely 1:1 podľa predlôh sú v `hra/predmety/` (zatiaľ nezapojené, návod v `hra/predmety/README.md`).

## 1. O čo ide
- **PIEŠČANY** je 3D akčná hra v prehliadači v štýle „open world“ (inšpirácia žánrom GTA, ale **nič sa
  nekopíruje** – žiadne mená, logá, mapy ani modely z GTA). Odohráva sa vo **fiktívnom meste Pieščany**,
  ktoré presne kopíruje skutočné **Piešťany** (Slovensko): reálne ulice, pôdorysy budov, rieka Váh, Sĺňava,
  mosty, zastávky MHD, lampy, značky… z otvorených mapových dát.
- Vždy **noc** (23:30), veľa svetiel, bloom, tiene. Celý text v hre je **po slovensky**.
- Hráč chodí v **1. osobe**, vo vozidlách je kamera v 3. osobe. Zbrane, koleso predmetov (Tab), vodka, snack,
  hviezdy hľadanosti, polícia, vojenský vrtuľník, poškodenie áut, padajúce lampy a značky, autobus MHD,
  **multiplayer** (prezývka, vidíte sa na mape, môžete po sebe strieľať).
- Je to **jeden súbor `hra/index.html`** (~3,3 MB), knižnice three.js r160 a cannon-es 0.20 z CDN (importmap).
- Publikované ako Claude artefakt: https://claude.ai/artifact/PYdqF2K5TYUw3gT5Mczdap
  (slug `b693ce46-9e2d-4751-b80c-b0e5c256d251`, verejný odkaz; pri publikovaní treba `shared_live: "public"`
  a `artifact_title: "PIEŠČANY – nočné mesto (multiplayer)"`, publikuje sa len `index.html`, priečinok `tex/` ostáva).
- Zvyšok repozitára (`/` mimo `hra/`) je **web sťahovacej firmy – nemeniť**.

## 2. Záväzné pravidlá od používateľa (dodržiavať vždy)
1. **Nezačínať odznova, nesťahovať znova geodáta, nevytvárať novú mapu.** Existujúca mapa a dáta
   (`PDATA` v `098_pdata.js`, `PLAY_BORDER`, `TDATA`) sa nemenia v polohe, mierke, geometrii ani rozložení.
2. Dáta z Google Maps a snímky zo Street View môžeš používať v súlade s podmienkami Googlu. Modely
   tvoriť vlastné podľa dostupných referencií.
3. **Neplatiť** za assety bez súhlasu. Preferovať **CC0** (ambientCG, Poly Haven, Kenney, Quaternius).
4. **Nekonštatovať „hotovo“ bez reálneho otestovania** (headless Playwright – pozri kap. 6).
5. Bezpečnosť: **nikdy nevypínať overovanie TLS** (žiadne `curl -k`).
6. Kvalita pred rýchlosťou. Používateľ píše po slovensky a chce odpovede po slovensky.
7. Git: vývojová vetva `claude/gifted-mccarthy-4ck7q9` (alebo podľa zadania), **PR len na výslovnú žiadosť**.

## 3. Štruktúra
```
hra/
  index.html          ← ZOSTAVENÁ hra (generovaná, needitovať ručne)
  README.md           ← popis pre ľudí (funkcie, ovládanie, licencie, presnosť dát)
  AI_PREHLAD.md       ← tento súbor
  CLAUDE.md           ← stručné pravidlá pre AI
  PRESNOST.txt        ← kontrola presnosti mapy
  tex/                ← PBR textúry (ambientCG, CC0), načítavajú sa po štarte
  foto/               ← snímky z hry
  dev/
    build.sh          ← spojí src/*.js do index.html (poradie súborov je dôležité!)
    src/              ← ZDROJÁKY (moduly)
    test/             ← headless testy (Playwright) – výstupy do dev/out/
    tools/data/       ← export mapových dát (Overture/OSM → PDATA) – už spustené, NEspúšťať znova
    tools/terrain/    ← pečenie výškovej mapy z DEM (→ 098_tdata.js)
    package.json      ← three, cannon-es (npm install v dev/ pre testy)
```

### Zostavenie
`bash hra/dev/build.sh` → zapíše `hra/index.html`. Build skript vkladá `startbg.jpg` (pozadie načítania)
ako data-URI a nahrádza „Piešťan“ → „Pieščan“ (fiktívne meno). Kontrola syntaxe: vytiahni `<script type="module">`
a `node --check`.

### Moduly (`dev/src`, v poradí buildu – neskorší modul prepisuje/obaluje skorší)
| súbor | čo robí |
|---|---|
| `00_shell.html` | HTML, CSS, HUD, obrazovka načítania (%), importmap |
| `01_core.js` | konštanty, kolízne skupiny `CG`, vstup, zvuk (WebAudio syntéza), pomocné funkcie |
| `02_world.js` | scéna, svetlá (slnko/mesiac), obloha, zem (nekonečná rovina), **plávajúci počiatok** |
| `03_base.js`, `03_airfield.js`, `03_campus.js`, `03_airport_detail.js` | VOJENSKÁ ZÁKLADŇA PIEŠČANY, štyri hangáre podľa `FLIGHT_LINE` a dve servisné haly, geometria, povrchy, svetlá a trasy v areáli |
| `07_jet.js`, `08_heli.js` | letová fyzika, podvozok, regulácia kolektívu, magnet Byvola. Testy cez `node test/airfield.js` a `node test/flight-controls.js` |
| `04_effects.js` | častice, výbuchy, stopovky, **`physRay`** (všetky lúče hry, budovy analyticky, terén analyticky) |
| `05_character.js` | postavy (fyzika = 3 gule), hráč, zbrane |
| `06_vehicles.js` | `Vehicle`, `Car` (RaycastVehicle; sedan/džíp/**bus**), `Tank` – motor, prevody, brzdy, drift |
| `07_jet.js`, `08_heli.js` | lietadlo, vrtuľníky |
| `09_ai.js`, `097_town.js` | vojaci/AI, pôvodné mestečko a diaľnica |
| `097z_perf.js` | **výkon fyziky**: `HashBroadphase` (mriežka 8 m v absolútnych súradniciach), `FastCollisionMatrix`, uspávanie áut bez vodiča, `splitGeoTiles`, rýchlejšie `updateMatrixWorld` |
| `10_game.js` | hlavná trieda `Game`: boot, slučka, kamera, HUD, nastupovanie, reset |
| `095_models.js`, `096_extras.js` | detailné modely vozidiel, post-processing (bloom, grading, ochrana NaN) |
| `098_pdata.js` | **mapové dáta** (budovy, cesty, voda, zeleň, stromy, mobiliár) – gzip+base64 |
| `098_border.js`, `098l_border.js` | hranica hrateľnej mapy (červená stena, blokuje zem, nie lietadlá) |
| `098_tdata.js`, `098_terr.js` | **terén**: výškové mriežky (brehy Váhu/Sĺňavy pod úrovňou ulíc, kopce mimo mapy), `TERR.h(x,z)`, terénna sieť, výškové polia fyziky (len okolo hráča), posadenie objektov na terén |
| `098a_city.js` | `City`: budovy (shader okien, stav zrútenia, AO), lampy, voda, zeleň, analytický raycast budov |
| `098b_piestany.js` | napojenie mesta: chodci, doprava (`TrafficDriver`), zaparkované autá, navigácia `Nav`, veľká mapa, `initTown` (poradie inicializácie!) |
| `098c_life.js` | svetelné kužele lámp, život mesta |
| `098d_plots.js` | pozemky, ploty a brány (fyzika plotov), tick systémov (`plotsTick`) |
| `098e_police.js` | semafory, polícia, hliadky |
| `098f_fps.js`, `098o_gameplay.js` | 1. osoba, predmety, koleso (Tab), vodka/opitosť, HUD rýchlomera |
| `098g_pbr.js`, `098k_*` | PBR textúry, vegetácia: stromy (karty listov, impostory), **3D tráva** (jedna vrstva), rastliny |
| `098h_infra.js` | mobiliár zo skutočných polôh (lavičky, zastávky, koše, stĺpy VN, …), tabule podnikov |
| `098i_weather.js`, `098j_profiles.js` | počasie, jednotný profil Balanced |
| `098m_night.js` | vždy noc, svetlá lámp, svetlá áut |
| `098p_facade.js` | **3D stavebnica fasád** v okolí kamery (prompt `BUDOVY_HYPERREALIZMUS.md`): okná s ostením, šambránou, rámom a sklom s izbou za oknom (interior mapping, záclony, odraz), balkóny so zábradliami a obsahom, vchody (portál, strieška, dvere, číslo, zvončeky), výklady s markízami, mriežky, klimatizácie, satelity, káble, skrinky, bleskozvody, rímsy, sokel, zvody; typológia budov `facStyle` (A–G), pravidlo balkónov `facBalMask`, hash `facHash` (JS = GLSL), svetlo ďalších 16 lámp na fasádach `FAC_U`, svetelná hmla `FacHalos` |
| `098q_damage.js` | zásahy vozidiel zbraňami, kolízne telesá stromov |
| `098r_multiplayer.js` | multiplayer cez `claude.use('room')` (presence) |
| `098s_clearance.js` | Priestorové testy vozoviek, opravy príjazdov, prepojenie profilov zábradlia |
| `098s_roads.js` | **cesty**: križovatky so zaoblenými rohmi, súvislé pásy, chodníky s obrubníkmi, vodorovné značenie, prispôsobenie terénu |
| `098t_street.js` | fyzické obrubníky (12 cm), dopravné značky (zvaliteľné) |
| `098u_bus.js` | MHD: model midibusu, 11 reálnych liniek, cestovný poriadok ≤ 240 s, stanica so stojiskami, nástup/výstup, únos |
| `098v_bridges.js` | 3D mosty (doska, piliere, zábradlie, lampy, fyzika mostovky) |
| `098w_colliders.js` | **hitboxy** všetkých objektov (lampy, mobiliár, zvodidlá) – zásobník telies okolo hráča |
| `098x_shadows.js` | kontaktné tiene áut a ľudí, mesačný svit, počet svetiel |
| `098y_crash.js` | jednoduchý pád pouličnej lampy v pôvodnej inštancii, zhasnutie a reset |
| `098z_perf.js` | **výkon vykresľovania a plynulosť**: výber LOD, skrývanie za hmlou, maska trávy po krokoch, šablóny áut, zásobník postáv, pevné rozlíšenie |
| `098zz_district.js` | **verzia 01**: mimo hrateľnej oblasti len jednoduché budovy a infraštruktúra, spawn na autobusovej stanici |
| `098zz_station.js` | **stanica Pieščany podľa fotiek**: výpravná budova (krídla, štít, priechod s WC a rampou, vstupný prístrešok, schody, sokel, okná s mrežami), predstaničný priestor (dlažba, stĺpiky, stojany, bicykle, lampy, značky), nástupištia (dlažba, zámková dlažba, hmatové pásy, žlté čiary), prístrešky (betónový, oceľový s polykarbonátom), koľajisko (štrk, pražce, koľajnice), trakčné vedenie, vlak a cisterny, výťah a vstupy do podchodu, AS (prístrešky s nápisom, ostrovčeky s červenými obrubníkmi, stanovištia, lavičky, automat, biele zábradlia), pergola „AS PIEŠČANY“, kiosk s krytým stojanom bicyklov, park s lotosovou fontánou, červená veža |
| `99_start.js` | štart, postup podľa skutočných fáz, prvý obraz a PBR na pozadí |
| `intro.html`, `intro.css`, `access.js` | vstupná obrazovka: jednorazová prezývka, výber postavy; počas písania/výberu čaká načítavanie (`lobbyCalm`) |

## 4. Kľúčové technické princípy
- **Súradnice**: herné metre, os x/z, mapa otočená o 13,9° (dráha letiska = os). Prevod GPS ↔ hra v `tools/data/proj.py`
  (pozor: export pridáva `SHIFT = 140` k z). Vo verzii 01 určuje štart hráča `DISTRICT_SPAWN` v `098_border.js`.
- **Plávajúci počiatok**: scéna a fyzika sa posúvajú s hráčom; statická geometria je v `game.base.group`
  v absolútnych súradniciach, fyzikálne telesá v lokálnych (`game.world.localX/absX`). Pri posune sa posúvajú
  všetky telesá (`shiftOrigin`).
- **Fyzika** (cannon-es, SAP broadphase): veľa statických telies = drahý krok. Preto sa kolízie budov, plotov,
  obrubníkov, stromov, objektov aj výškových polí terénu **prideľujú zo zásobníkov len v okolí hráča**.
  Vozidlá: `RaycastVehicle` (kolesá = lúče). Rovina y=0 je zem mesta; nad svahmi ju telesá ignorujú
  (`TERR.maskTick`) a nesú ich výškové polia. `physRay` počíta zem/terén a budovy analyticky.
- **Hitboxy objektov** (`098w_colliders.js`): tabuľka `COLL_SHAPES` (kvádre na typ objektu), zásobník 360 statických
  telies v okruhu 70 m. Nečinné telesá sa zo sveta **odoberajú** (parkovanie pod mapou spomaľovalo broadphase).
  Objekt, v ktorom práve stojí vozidlo (spawn/teleport), sa nezapne, aby sa auto nezaklinilo; už aktívny ostáva.
  Zábradlia/zvodidlá mostov berú `city.railSegs` – kúsky ≤ 4 m bez tých, ktoré by stáli na inej vozovke
  (súbežné pásy diaľnice). Lampy sa negenerujú na vozovke inej cesty (križovatky).
- **Nárazy** používajú pôvodnú kolíziu bez poškodenia auta. Pre pouličné lampy (zdroj 2) sa po fyzikálnom kroku vypne teleso, svetlo a žiara. Matica stĺpa sa otočí v pôvodnej dávke. Značky spravuje StreetSigns. F9 oboje obnoví.
- **Riešič** ContactSolver pripraví zoznam účastníkov rovníc a deleguje výpočet na GSSolver z cannon-es. Pri aktualizácii knižnice over, že GSSolver stále číta zo sveta len bodies. Porovnanie spustí `node test/contact-solver.js`.
- **Ulice a HUD** používajú predpočítané kvádre obrubníkov (Worker s lokálnou náhradou), opakovane používané zoznamy blízkych objektov, rozložené kontroly viditeľnosti sektorov a uloženú vrstvu minimapy. Rýchlomer zobrazuje iba rýchlosť v km/h vpravo dole.
- **Chodníky**: príznak `flags & 1` = ulica má zvýšený chodník s obrubníkom. `inferSidewalks` (098s) ho doplní uliciam,
  pri ktorých je chodník zakreslený ako samostatná cestička tesne pri okraji (poloha ulíc sa nemení).
  Prerušovaná čiara cestičky sa nekreslí pri uliciach.
- **Zem**: rovina 24 km je mriežka 128×128 s posunom hĺbky dozadu – jeden obrovský trojuholník mal pri nízkom
  pohľade nepresnú hĺbku a zem „prerazila“ asfalt (cesta vyzerala ako trávnik s čiarami).
- **Tiene** sú kontaktné a statické. Svetlá ostávajú aktívne bez tieňových máp.
  Inštancie v `098x_shadows.js` zahŕňajú aj hráčov a autá zo siete.
- **Výkon – pravidlá (cieľ 60 FPS, žiadne sekanie pri presune mestom)**:
  - Fyzika: `HashBroadphase` namiesto SAP (páry aj lúče len v okolí, statické telesá pod y < −60 sa ignorujú →
    zásobníky telies telesá **neodoberajú**, len ich odparkujú pod mapu), `FastCollisionMatrix` (cannon-es inak
    nuluje N²/2 položiek každý krok). Autá bez vodiča po ustálení zaspia a nepočítajú lúče kolies.
    Zásobníky (obrubníky, objekty, budovy) menia tvar len novým telesám; posun počiatku mriežku neprestavuje.
  - Kreslenie: veľké statické siete sa delia `splitGeoTiles` (cesty 224/320/768 m, trávniky a voda 1024 m) s dohľadom
    podľa druhu; terén a statické objekty za hmlou sa nekreslia; vozidlá ďalej ako 750 m sa skryjú;
    detailné stromy mimo záberu vynecháva `VegTrees.cullDetail` ešte pred nahraním matíc.
  - Pri štarte sa pripraví okolie, autá, postavy, materiály a odrazy pred vstupom.
    Varianty stromov sa pripravujú pri štarte. Po zmene modelov stromov obnov atlas vzdialených stromov
    cez `node test/bake-trees.js` so statickým GAME_URL a znova spusti `bash build.sh`.
    Server posiela herný modul oddelene s kompresiou gzip a adresou odvodenou z obsahu.
    Používateľské údaje sú len v necachovanej vstupnej stránke a odpovediach API.
  - Balanced používa aspoň 1080 px na kratšej strane, FXAA po prevode do sRGB a menší buffer pre bloom. Dosah detailov je nezávislý od FPS.
    Vstup do auta a čas simulácie preverí node test/drive-cost.js (PROFILE simuluje staré uložené nastavenie).
  - Meranie: `test/prof.js` (rozpis snímky po systémoch + špičky pri jazde mestom), `test/cpuprof.js` (CPU profil),
    `test/callbreak.js` (volania kreslenia podľa systému), `test/rendstat.js`, `test/spawncost.js`.
  - **Optimalizácia (december 2026, `098z_perf.js`)** – merania `test/bench.js` (štart, chôdza, nástup do 3 áut, jazda,
    pevné pohľady; `LABEL=… node test/bench.js` → `out/bench_<LABEL>.json`, porovnanie `node test/benchcmp.js A B`),
    `test/startprof.js` (CPU profil štartu a nástupu), `test/loadprof.js` (fázy načítania), `test/cmpshots.js` (snímky pred/po):
    - Inštančné siete s `count = 0` sa počas `Game.render` dočasne skryjú (inak stoja prípravu kreslenia v každom prechode).
    - Fasády: ozdobné oblúky zábradlí (`FAC_FINE`) sa stavajú len do 50 m od hráča.
    - Krídla dverí autobusu: 2 skupiny materiálu namiesto 6. `City.dist2D` má predpočítaný sin/cos.
    - `warmup()` pred štartom spustí `streetTick` (obrubníky, štrk, autobusy MHD) → prvá snímka po štarte nič nestavia.
  - **Skrývanie zakrytých vecí (`098zz_occlusion.js`)** – `OccCuller` každú snímku nakreslí na CPU malú mapu hĺbky
    (160×90) z krabíc budov do 220 m (zmenšené o 0,4 m, mapa ešte zúžená o 1 px = konzervatívne) a skryje objekty
    (aj detailné stromy vo `veg.cullDetail`), ktorých celá krabica je za budovami. Vypnuté nad 70 m výšky kamery,
    pri `userData.noOcc`, vozidlách, postavách, `renderOrder` a stencil materiáloch. Testy: `test/occprobe.js`
    (počty kreslení, `OCC=0` = vypnuté), `test/occvis.js` (musí dať 0 rozdielnych pixelov), `test/occdebug.js`.
  - `precompileHidden()` po načítaní (keď sú hotové textúry povrchov) pripraví shadery aj pre momentálne skryté
    objekty → počas jazdy sa nekompiluje nič nové.
  - `01_core.js`: priehľadné obojstranné materiály majú predvolene `forceSinglePass` (inak sa kreslia 2× a 2×
    za snímku menia `needsUpdate`).
  - **Alokácie**: v horúcich funkciách (lúče, kolízie, culling) nevytváraj closure, objektové literály ani
    `new Vector3` – použi zdieľané objekty a skalárny stav v `Float64Array` (`City._rs`, `OccCuller.s`).
    Meranie `test/allocprof.js` (kB na snímku pri chôdzi a jazde, počet nových shaderov; `TRACE=meno`).
- **Verzia 01 – detaily oblasti (`098zz_v01.js`, december 2026)**, len vnútri `PLAY_BORDER` a mimo letiska (`!inBaseAbs(x,z)`):
  - Tabule s názvami ulíc na križovatkách pomenovaných ulíc (názvy z mapových dát, modrá tabuľa je odhad), 2 volania kreslenia.
  - Pri vrátach a bránkach pozemkov (098d) vjazd z dlažby k ceste, smetné nádoby a poštová schránka (dlaždice 200 m v `game.infra.tiles`).
  - Bankomaty zo skutočných polôh (`INF.ATM`) zabudované do najbližšej steny.
  - `098a_city.js`: garáže (cls 4 s pôdorysom ~3×6 m) majú výklopnú bránu na kratšej voľnej stene k ceste (`City.garOf`,
    `bdoor.y = -1`), kôlne drevené dvere (`-2`), dielne a sklady nad 60 m² plechové dvere (`-3`); plechové lemovanie strechy.
    Nočné presvetlenie fasád budov je o niečo silnejšie (`1 - uNight * 0.72`).
  - Testy: `test/v01shots.js` (zábery z rovnakých miest, `LABEL`, `ONLY`, `EXTRA`, `JUNC`, `GATE`, `SHED`, `HTML` = iná zostava),
    `test/areadump.js` (inventár oblasti), `test/occprobe.js` s `CX/CZ` (počty kreslení v oblasti).
- **HUD 2 (`098zz_hud2.js`, `10_game.js`, `00_shell.html`)**: minimapa je obdĺžnik (`#mmwrap`) s mapou naklonenou v perspektíve
- **HUD 3 (`098zz_hud3.js`)**: detailné biele ikony predmetov (`drawItemIconHD`, kreslené v priestore 320×160 a kešované; `drawItemIcon` ich používa prednostne), koleso je bielo-sivé. Vzdialenosť cieľa je iba v `#mmdist` (ľavý dolný roh minimapy), `#navinfo` je skrytý. `#msg`, `#hint`, `#prompt` a `#dispatch` sú čistý text bez pozadia, správa pomaly zmizne. Esc otvorí menu pauzy s kategóriami (`.pmTabs`/`[data-pane]`: Hra, Mapa, Ovládanie, Nastavenia, Svet, Zvuk; Q/E prepína; Esc menu otvorí aj zatvorí jedným stlačením – keďže prehliadač nedovolí zamknúť myš z klávesy Esc, hra po zatvorení beží a myš sa zamkne pri najbližšom kliknutí), nastavenia majú pôvodné ID. Ladiace okno F1 aj hviezdičky hľadanosti vpravo hore sú skryté (`#stars`). Mobil má rám telefónu (`.island`, `.scr`, stavový riadok) a čiernobiely vzhľad; obal je cez `CityPhone.prototype.render`, `098zz_phone.js` sa nemenil. Test: `test/hudshot.js` (zábery mapa/cieľ/koleso/menu/mobil).
- **Bez peňazí, času a zákaziek**: `098zz_phone.js` nemá peňaženku, zákazky ani hodiny; garáž (vlastné auto) aj servis sú z mobilu odstránené – ostala navigácia, autorádio a mapa. Server (`hra/server/server.js`) stále overuje staré polia `wallet/done/step`, preto ich mobil posiela ako nuly. Menu pauzy ukazuje len zdravie, počasie a polohu. Nastavenie dennej doby (deň/noc) v menu Svet ostalo.
- **Smrť a nesmrteľnosť**: obrazovka ZABITÝ (len nadpis) sa ukáže po 0,15 s, návrat po 3 s na náhodné voľné miesto do 25 m od miesta smrti (`respawnSpot` v `098zz_hud3.js`: hracia oblasť, mimo budov, vozidiel a predmetov, inak štart na stanici). V multiplayeri sa smrť odošle ostatným hneď. Kláves **N** zapína/vypína nesmrteľnosť (`Game.setGod`, `game.god`), stav je vľavo v strede (`#godmode`). Deň/noc je už len v menu Esc → Svet.
- **Zbraň druhého hráča (`098zz_mpweapons.js`)**: `RemotePlayer` drží predmet podľa `pr.w`. Pištoľ a puška: ruky do mierenia cez jednoduchú IK s dvoma kĺbmi (rozmery kostry z `humanMesh`, dlaň 0,36 m od lakťa) a model z `HANDS.firearm` (export pridaný v `ruky.js`); pri výstrele krátky ráz. Nôž, baterka a vodka (`ITEMS.*`) sú v pravej dlani pri chôdzi. V aute a po smrti sa predmet skryje. `__dbg` má navyše `humanMesh`, `RemotePlayer` a `mpShotFx`.
  - Výstrel iného hráča (`pr.sh` aj serverový `gunfire`) ide cez `mpShotFx`: nájde strelca (pri `gunfire` podľa polohy do 3,5 m), dá ráz, záblesk presunie k ústiu hlavne a na 0,06 s rozsvieti existujúce svetlo `game.muzzleL` (nové svetlá nepridávať – prekompilovanie shaderov sekne hru).
  - Nôž: prítomnosť posiela `punch` aj pre nôž (server – `hra/worker/index.js` aj `hra/server/server.js` – ho pre päsť a nôž prepúšťa, inak vynuluje); vzdialená postava bodne pravou rukou (IK: nápräh → výpad → späť, časovanie `HANDS.beat`, 0,56 s), trup sa pootočí.
  (CSS `rotateX` na plátne 440 px, kreslí sa v súradniciach 200 × 200), nočná paleta `MM_COL`, tyrkysová trasa so žiarou a značka
  cieľa (kosoštvorec s vlajočkou). Cieľ v 3D: svietiaci valec s bežiacimi pásmi, otáčavý prstenec, šípky a slabý lúč (`buildWaypointMarker`).
  Koleso predmetov (Tab): tmavé sklo, tyrkysový vybraný diel, poradie a náboje. Vlastný štýl hry, nie kópia inej hry. Test: `test/hudshot.js`.
- **Výkon**: statická geometria je zlúčená/instancovaná po dlaždiciach s vypínaním podľa vzdialenosti;
  pamäť geometrie sa po nahratí do GPU uvoľní (`freeAfterUpload`). **Nikdy neukladaj closure z `buildRoads`**
  (podrží celý rozsah s poliami geometrie – stovky MB).
- **Shader patche** cez `onBeforeCompile` (budovy, tráva, voda, zem); výškový terén v shaderi cez `TERR.GLSL`.
- **Noc**: čas je pevný. `BALANCED` určuje počet bodových svetiel a reflektorov bez tieňov. Bloom so
  sanitizáciou NaN/extrémov (inak vznikajú štvorcové „žiary“).

## 5. Dáta a ich pôvod
- Overture Maps (release 2026-11-18, obsahuje OSM © prispievatelia, ODbL): budovy, cesty, voda, zeleň, mobiliár.
- Výšky: AWS Terrain Tiles (Terrarium, zoom 13, ~13 m) → `098_tdata.js`. Mesto je takmer rovné; brehy a
  kopce podľa DEM. Pod budovami v meste je terén vždy 0.
- Textúry: ambientCG CC0 (`tex/LICENSES.md`), ostatné procedurálne (canvas).
- Vodorovné značenie a väčšina značiek sú **odvodené** z tried ciest (nie z leteckých snímok).

## 6. Testovanie (povinné pred „hotovo“)
- `cd hra/dev && npm install` (three, cannon-es); Playwright + Chromium sú v prostredí predinštalované.
- `node test/run.js` – štart hry; `test/*.js` – špecializované testy (fyzika `phys`, doprava `traffic`,
  polícia `police`, poškodenie `damage`, hranica `border`, 1. osoba `fps`, obrubníky+značky `street`,
  breh `bank`, most `bridgedrive`, autobus `bus`, kolízie `colliders`, nárazy `crash`, výkon `perf`/`prof`/`bench`, chodníky `walkshot`,
  načítavacia obrazovka `loadui`, OD Prior `prior`, snímky `cams.js`
  (`CAMS='[["meno",px,py,pz,tx,ty,tz]]' DAY=1 node test/cams.js`)).
- Headless beží na SwiftShader (pomalé). **Kontajner má ~6–8 GB limit**: dlhé synchrónne simulácie
  (tisíce `g.frame()` v jednom `evaluate`) a veľké okno vyčerpajú pamäť → používaj `VW=800 VH=450`,
  simuluj po kratších úsekoch, testy púšťaj postupne, nie paralelne. Rast RSS renderera v teste bez
  renderovania nie je únik hry (overené porovnaním so starším buildom).
- Testy volajú `g.testMode = true` a `g.frame(1/60)` priamo; kamera pre snímky sa nastavuje ručne
  a pred renderom treba aktualizovať viditeľnosť dlaždíc (pozri `cams.js`).

## 7. Stav a analýza hry (december 2026)
### Čo je silné
- Skutočná mapa celého mesta (21 700 budov, 7 000 úsekov ciest) s reálnymi polohami mobiliáru a zastávok.
- Čisté cesty: zaoblené križovatky, obrubníky, značenie, značky; most a brehy Váhu v 3D; kopce Banky.
- Hrateľná slučka: chôdza/jazda, zbrane, polícia a hviezdy, poškodenie, autobus, multiplayer.
- Noc s osvetlením, kontaktnými tieňmi, bloomom a profilom Balanced.

### Slabiny (úprimne)
1. **Budovy** sú procedurálne kvádre s generovaným vzorom okien; strechy často jednotne sivé, fasády
   z diaľky pôsobia rovnako. Chýbajú výrazné pamiatky v detaile (Kolonádový most, Thermia Palace,
   Napoleonské kúpele, kostoly) – modelované len typovo.
2. **Postavy** majú zjednodušenú kostru bez samostatných členkov. Pád po smrti používa lokálnu rovinu podlahy a nerieši nárazy do okolitej geometrie.
3. **Autá**: sedan a kombi v 20 farbách + džíp, autobus, tank; doprava bez radenia do pruhov
   a bez reálnych semaforov na väčšine križovatiek; iba pri zapnutej simulácii.
4. **Obsah**: tri krátke zákazky, obchod, garáž a ukladanie. Chýba dlhšia príbehová kampaň.
5. **Svetlo**: reálnych svetiel je málo (7–9 + 2–6 reflektorov), ostatné lampy sú falošné svetelné škvrny.
   Tieňové mapy sú vypnuté aj pre mesiac.
6. **Voda**: nedá sa plávať; koryto je pochôdzne pod hladinou.
7. **Multiplayer** synchronizuje hráčov, ich vozidlá a boj. Server nemá kópiu celej mapy ani fyziky klientov.
8. **Veľkosť/načítanie**: 3,3 MB HTML + textúry; načítanie desiatky sekúnd na slabom stroji.
9. Zvuky sú syntetizované (bez nahrávok).

### Odporúčané vylepšenia (priorita zhora)
1. **Grafika budov**: fasádne atlasy (CC0 textúry omietok, okien, výkladov) podľa typu budovy, rôzne
   strešné krytiny (škridla/plech/lepenka) s normálovými mapami, balkóny a vchody detailnejšie,
   LOD pre vzdialené budovy; ručne modelované dominanty (Kolonádový most so zastrešením, Thermia,
   Napoleonské kúpele, kostol sv. Štefana) podľa fotografií (vlastné modely!).
2. **Postavy** môžu získať samostatné kosti pre chodidlá a presnejšie kontakty s povrchom na svahu.
3. **Vozidlá**: viac CC0 modelov (hatchback, kombi, dodávka, nákladné auto, taxík, polícia, sanitka),
   blikače a stierače.
4. **Doprava a chodci**: jazdné pruhy, odbočovanie s blinkrami, semafory na hlavných križovatkách
   (reálne polohy sú len 13), prechody s chodcami, autobusy viacerých liniek, parkovanie a vyparkovanie.
5. **Hrateľnosť**: misie (taxi, kuriér, polícia), peniaze, obchody (zbrane, oblečenie), garáž, ukladanie
   (localStorage), rádio v aute, mobil s mapou a navigáciou.
6. **Svetlo a tiene**: kaskádové tieňové mapy mesiaca, svetelné „clustered“ lampy (viac reálnych svetiel),
   mokré cesty s odrazmi (SSR) pri daždi, hmla nad Váhom, jemné svetlo okien na chodníky.
7. **Voda**: plávanie, čln, animovaná hladina s odrazmi, prúd.
8. **Multiplayer**: zdieľaný stav cez udalosti (host autoritatívny), synchronizácia áut a výbuchov.
9. **Výkon**: KTX2/Basis textúry, web worker na stavbu geometrie, rozdelenie `PDATA` na dlaždice
   s načítaním podľa polohy.
10. **Zvuk**: CC0 nahrávky motora, zbraní, mesta (freesound CC0).

## 8. Ako pokračovať (postup práce)
1. Prečítaj `README.md` a tento súbor; pozri `git log` (vetva vývoja).
2. Uprav moduly v `dev/src`, zostav `bash dev/build.sh`, over syntax, spusti relevantné testy
   a urob snímky (`test/cams.js`) – pozri sa na ne.
3. Commit (správa po slovensky, s atribúciou podľa pokynov prostredia), push na vývojovú vetvu.
4. Republikuj artefakt (len `index.html`, ostatné súbory ostávajú).

## MHD (098u_bus.js)
- **Linky** podľa mapy liniek MHD Piešťany (imhd.sk, platí od 14.12.2025): 1, 2, 3, 4, 8, 11, 12, 13, 14, 18, 20.
  Zoznam zastávok je v `MHD_LINES`. Linka ide tam a späť (18 je okružná) a cez stojisko na stanici.
  Trasy sú **približné**: poradie je odčítané z mapy, vetvy sú zjednodušené. Úseky na Kúpeľnom ostrove, v Kocuriciach
  a v okolitých obciach sú mimo hrateľnej oblasti, preto sa vynechávajú.
- **Zastávky** sú skutočné prístrešky z dát (`game.infra.busStops`). Ak v opačnom smere nie je prístrešok,
  pribudne označník na druhej strane cesty (`mhd.extra`). Na každej zastávke je tabuľa s číslami liniek.
- **Trasy** po uliciach: Dijkstra cez stavy „čiara + smer“, bez otočiek a ostrých obratov, uprednostňuje hlavné cesty.
- **Cestovný poriadok**: perióda P = 480 s a intervaly H ∈ {240, 480} s. Linky s H = 240 s pokryjú všetky zastávky
  (greedy set cover), takže každá zastávka má autobus najviac každých 240 s.
  - Počet autobusov je N = ceil(okruh / H). Rezerva ide polovicou do jazdy a polovicou do státia na stojisku.
  - Posuny φ sú zvolené tak, aby linky na spoločných úsekoch nechodili naraz.
  - Tabuľka poriadku sa pri štarte vypíše do konzoly.
- **Stanica** pri Žel. stanici: stojiská s číslom linky (žltý obdĺžnik a tabuľa). Autobus tam zaparkuje,
  všetci vystúpia, nastúpia noví a odchádza podľa poriadku.
- **Výkon**: všetky autobusy jazdia virtuálne (`vstate`). Do 250 m od hráča sa z nich stane 3D autobus
  zo zásobníka (5 + 1, pripravené vopred), za 330 m sa vrátia do virtuálneho režimu. Zaseknutý autobus mimo pohľadu sa vráti tiež.
- **Cestujúci**: pred príchodom čaká na zastávke aspoň 1 NPC (zjaví sa mimo pohľadu). Pri zastavení aspoň 1 vystúpi
  a ide po chodníku preč a aspoň 1 nastúpi predné dvere. Dvere sa zatvoria až po nástupe.
- **Model**: mestský midibus 9,6 m podľa fotiek (`hra/predmety/autobus_mhd/`), bez log prevádzkovateľa.
- **Test**: `hra/dev/test/mhd.js` overuje poriadok (simulácia 30 min, medzera ≤ 240 s), 3D autobusy pri Auparku
  a Prednádraží (nástup/výstup, zaseknutie, mimo trasy) a parkovanie na správnom stojisku. Robí aj fotky.

