# PIEŠČANY – 3D akčná hra v prehliadači (multiplayer)

> **[VERZIA 01 · Stanica – Letisko](../VERZIA01.md)** je aktuálna hrateľná mapa.
> Detaily dopĺňame iba vo vyznačenej časti Piešťan vrátane základne. Staršie opisy celého mesta sú technický kontext.

Hra je `index.html` (HTML + CSS + JS + komprimované mapové dáta) a priečinok `tex/` s fotografickými
PBR textúrami (CC0, ambientCG a Poly Haven). Knižnice `three@0.160.0` a `cannon-es@0.20.0` sa načítajú cez importmap
z `cdn.jsdelivr.net`, takže pri prvom spustení treba internet.

## Spustenie
- Pre multiplayer spusti Node server podľa návodu nižšie. Samostatnú hru s lokálnym postupom spustíš cez `python -m http.server 8080` → http://localhost:8080
- Pri otvorení `index.html` priamo zo súboru hra funguje, ale prehliadač nedovolí načítať fotografické
  textúry z disku – použijú sa procedurálne náhradné textúry.

## Výber postavy

Bez registrácie a hesla: zadaj jednorazovú prezývku (najviac 16 znakov, prázdna = náhodné „Hráč1234“) a šípkami vyber jednu zo 14 postáv. Oboje funguje už počas načítavania mesta – kým píšeš alebo prepínaš postavy, načítavanie na chvíľu počká, aby úvod nesekal. Prezývku vidia ostatní hráči; ak ju má práve niekto iný, server k nej pridá číslo. Prezývku a vzhľad si pamätá prehliadač (localStorage), na server sa nič neukladá. Enter v prezývke po načítaní vstúpi do mesta.
Na server nahraj spolu nový `index.html` aj `server/server.js` a reštartuj Node.
Pri prázdnych rukách (5) sa pohybujú ruky aj nohy. Pri pohľade nadol uvidíš oblečenie zvolenej postavy.
Chôdzu zrýchliš podržaním Shift pri pohybe dopredu.

Modely pochádzajú z dodaných archívov. Pred verejným vydaním over práva na ich použitie.
Hotové dáta sú v `dev/src/098zz_people_data.js`. Na bežné zostavenie hry stačí `bash build.sh` v `dev`.
Pri opakovanom prevode rozbaľ každý archív do samostatného adresára pomenovaného podľa archívu.
V `dev` spusti s Blenderom 4.3 a ImageMagickom nasledujúce príkazy. Cesty nahraď svojimi.

```sh
blender -b --disable-autoexec -P tools/people.py -- /cesta/archivy /cesta/vystup
python3 tools/pack_people.py /cesta/vystup
bash build.sh
```

## Nočná zmena

Po načítaní klikni na **VSTÚPIŤ DO HRY**. Klávesom **P** otvoríš mobil. Hra sa pozastaví a môžeš klikať myšou. Ďalšie stlačenie **P** alebo Esc ho zavrie.

- **Esc → Hra → Opustiť hru** ťa odpojí z multiplayera a vráti na úvodnú obrazovku. Pri zatvorení karty sa spojenie tiež ukončí. Samotná pauza ťa neodpojí.
- **Teleportácia** ťa presunie pred Prior, hlavnú železničnú stanicu alebo bránu vojenskej základne. Ak sedíš vo vozidle, presunie sa iba postava.
- **Zákazky** ponúkajú dve kuriérske trasy a jazdu taxíkom. V cieli zastav na 1,2 sekundy do 19 m od bodu. Taxi vyžaduje auto pri oboch zastaveniach. Nástup cestujúcej znázorňuje text.
- **Navigácia** ponúka päť miest a otvorenie veľkej mapy. Aktuálnu trasu zákazky obnovíš cez položku Pokračovať.
- **Obchod a servis** umožňujú doplniť zdravie a odolnosť alebo zmeniť lak odstaveného Orionu. Servis obnoví odolnosť po zásahoch.
- **Garáž** má jedno miesto. Orion GT stojí 60 €, Tour 75 €. Po kúpe vystúp a pri bežnej ulici vyber Pristaviť auto. Keď už je v meste, môžeš ho nájsť na mape. Kúpené vozidlo a jeho lak zostávajú v uloženom postupe.
- **Autorádio** prepína medzi dvoma krátkymi pôvodnými syntetickými slučkami. Počuť ho počas jazdy.
- **F** slúži na nastúpenie a vystúpenie. Autá používajú iba vonkajšiu kameru. V lietadlách a vrtuľníkoch môžeš naďalej meniť pohľad klávesom **V**. **H** otvorí pomoc, **Esc** nastavenia, **M** mapu a **L** baterku.

Hosť má lokálny postup v prehliadači pod kľúčom `piescany.city/career/v1`. Ukladá sa zostatok, počet splnených zákaziek, rozpracovaná trasa a garáž. Poloha hráča a stav premávky sa pri načítaní obnovia na východiskové hodnoty.

## Hlasitosť a hlasový chat

V **Esc → Zvuk** alebo **Esc → Nastavenia → Zvuk a hlasitosť** nastav hlavnú hlasitosť, herné efekty a hlasový chat od 0 do 100 %. Hlavný posuvník ovláda obe skupiny. Tlačidlom **Prehrať ukážku efektov** si môžeš úroveň vypočuť aj počas pauzy. Hlasitosť spoluhráča v mobile sa naďalej uplatňuje individuálne. Zmeny sa ukladajú v prehliadači a neovplyvňujú mikrofón.

Mobil (**P**) → **Voice chat**: pozvi hráča online, pozvanému sa ukáže notifikácia **Prijať / Odmietnuť** (platí 30 s) –
prijať ju môže aj klávesom **U**, odmietnuť klávesom **O** (aj s myšou zamknutou v hre alebo v otvorenom mobile).
Po prijatí vznikne súkromný skupinový hovor (najviac 8 hráčov), ďalších môže pozvať ktorýkoľvek člen. Hovor funguje
bez ohľadu na vzdialenosť, vozidlo, teleport aj smrť. **Z** zapína a vypína mikrofón (v stíhačke ostáva Z na klapky).
V mobile je pri každom členovi indikátor reči, stlmenie len pre seba a hlasitosť. Hlas ide priamo medzi hráčmi
(WebRTC, Opus), nič sa nenahráva. Funguje pri hre cez server (Cloudflare alebo Node), podrobnosti v [NASADENIE.md](NASADENIE.md).

## Verejná hra na Cloudflare

Najjednoduchšie je nasadiť hru aj so spoločným multiplayerom na Cloudflare Workers (bezplatný plán): pozri [NASADENIE.md](NASADENIE.md).

## Voliteľný Node server pre spoločnú jazdu

V priečinku `hra/server` použi Node.js 24 alebo novší.

```sh
npm ci
npm test
npm start
```

Otvor [lokálnu hru](http://127.0.0.1:8118/). Hra sa k nemu pripája bez účtu, s jednorazovou prezývkou (staršie účty servera hra už nepoužíva). Súbor `city.sqlite` drž mimo verejne obsluhovaných priečinkov, pri nasadení použi trvalý adresár cez `DB_FILE`. Pre serverový režim nepoužívaj súčasne verejný statický server nad priečinkom hry.

Server počúva na 127.0.0.1. Port nastavuje `PORT`, povolenú adresu `ORIGIN`. Pri nasadení na doménu použiješ HTTPS reverzný proxy s podporou WebSocket na ceste `/room` a rovnakú verejnú adresu v `ORIGIN`. Po zostavení hry reštartuj proces, pretože HTML číta pri spustení.

V jednej miestnosti sa môže vidieť najviac 24 klientov. Zdieľajú polohy, mená, vzhľady postáv, pohyb, autá, stíhačky a vrtuľníky. Ostatní vidia aj vysunutý magnet a zavesené auto. Fyzika nákladu, premávka, polícia, poškodenie a zákazky bežia lokálne. Server prijíma postup z klienta a neoveruje splnenie úloh. Ide o vývojovú verziu pre dôveryhodných testerov. Prezývka v hre nie je doklad totožnosti. Pri súčasnom hraní na viacerých zariadeniach vyhráva posledný zápis. Pred verejnou súťažou treba presunúť rozhodovanie o odmenách na server.

## Spoločná jazda v aute

Stlač **F** pri aute. Prvý hráč šoféruje, ďalší štyria nastúpia ako spolujazdci. **F** slúži aj na samostatné vystúpenie. Po vystúpení alebo odpojení vodiča prevezme volant najdlhšie sediaci spolujazdec. Ak auto vybuchne, výbuch zasiahne celú posádku. Pravidlá platia na Node a Cloudflare serveri s modulom `server/seats.js`.

## Dvojmiestna stíhačka

Prvý hráč nastúpi cez **F** a kým je sám, ovláda všetko. Keď druhý hráč pri stíhačke stlačí **F**, stáva sa strelcom. Pilot lieta a ovláda podvozok, klapky a rušičky. Strelec **kolieskom myši** prepína guľomet a oba typy rakiet, **medzerníkom** strieľa v smere osi lietadla. Zameriavanie sa riadi letom, takže sa s pilotom dohodni na cieli. Po odchode ktoréhokoľvek hráča preberie druhý let aj zbrane.

## Zásahy a zrážky v multiplayeri

Pri streľbe z pušky a pištole sa strela testuje proti animovanému modelu postavy a krytu. Zásah hlavy má násobok 2,5. Vo vozidle schytá zásah vozidlo. Server kontroluje zbraň, kadenciu, smer, dosah a cieľ. Výpočet krytu a zdravia zostáva na klientoch, takže upraveným klientom nemožno úplne dôverovať.

Node aj Cloudflare vyhodnocujú zrážky ovládaných vozidiel medzi sieťovými snímkami. Pri vzájomnej rýchlosti v smere nárazu aspoň 32 m/s (115,2 km/h) a potvrdenom priblížení vybuchnú obe vozidlá. Pri slabšom kontakte si odovzdajú impulz podľa hmotnosti. Na serveri treba nasadiť aj zdieľané súbory `server/combat.js` a `dev/src/098r_bounds.mjs`.

## Testy

V priečinku `hra/dev` spusti proti lokálnemu Node serveru `GAME_URL=http://127.0.0.1:8118/ node test/combat.js`. Test používa Chromium a druhého klienta cez WebSocket.

`node test/cityplay.js` v priečinku `hra/dev` spustí Chromium pomocou Playwrightu. Overí mobil, simulované doručenie, nákup a pristavenie kombi, prepnutie kamery a chôdzu. Predpokladá nainštalovaný Playwright, Chromium a závislosti z `dev/package.json`. Premenné `CHROMIUM`, `GAME_MODULES`, `GAME_URL` a `SHOTS` voliteľne určia cestu k prehliadaču, knižniciam, statickej hre a výstupným záberom. Test používa nový hosťovský kontext.

## PIEŠČANY – multiplayer v nočnom meste
Fiktívne mesto **Pieščany** podľa skutočných Piešťan, vždy v noci.
- **Pôvodný multiplayer v prostredí Claude**: po spustení zadáš prezývku (nič sa neukladá) a hráš s každým, kto má hru práve otvorenú.
  Ostatných hráčov vidíš v meste (meno nad hlavou), na minimape aj veľkej mape, môžete po sebe strieľať
  (zásah hlavy ×2,5), vpravo hore je zoznam hráčov so zabitiami. Funguje cez prepojenie Claude (presence) –
  pripojiť sa môžu prihlásení používatelia, ktorých platforma pustí (členovia organizácie a pozvaní hostia).
  Návštevník cez verejný odkaz alebo pri otvorení súboru z disku hrá sám. Premávka, chodci a polícia sú
  u každého hráča vlastné (nesynchronizujú sa).
- **Hranica mapy**: červená stena (viditeľná zblízka) podľa vyznačeného obrysu, na strane Váhu v strede rieky;
  pešo ani autom sa ďalej nedostaneš, lietadlom áno.
- **Prvá osoba** pešo (rukavice, zbrane a predmety v rukách), tretia osoba vo vozidlách.
- **Tab (podržať)** otvorí koleso. Vyber myšou a uvoľni Tab. Kláves 1 vyberie AK, 2 pištoľ, 3 nôž, 5 prázdne ruky, 6 baterku a 7 vodku.
- Ľavé tlačidlo vykoná akciu. Pri prázdnych rukách sa striedajú údery, pravé tlačidlo zdvihne ruky do postoja.
- [Modely a animácie pre jednotlivé postavy](predmety%20in%20hands/README.md)
- **Streľba**: rozptyl podľa pohybu, spätný ráz, záblesk osvetlí okolie; mierenie pravým tlačidlom.
- **Autá**: ~10 s na 100 km/h, max ~180 km/h, brzdná dráha zo 100 km/h ~22 m. Na drift v zákrute krátko podrž medzerník, potom ho pusti, pridaj W a na chvíľu zatoč opačne.
  svetlá stále, brzdové a cúvacie svetlá; rýchlomer. Po strelách auto môže dymiť, horieť a vybuchnúť.
- **Polícia a hviezdičky**: zabitie civilistu, zničenie auta alebo zasiahnutý vodič = 1 hviezda; streľba
  zvyšuje hľadanosť; od 3 hviezd vojenský vrtuľník.
- Načítanie s percentami (vrátane prípravy shaderov), viac chodcov a zaparkovaných áut, ľudia v reálnej veľkosti,
  farebnejšie fasády s 3D parapetmi, nadpražiami, rímsami a soklom (vrhajú tiene), úlomky z omietky pri streľbe.
- **Cesty**: križovatky ako vlastné plochy so zaoblenými rohmi (polomer obrubníka), súvislé pásy bez prekrývania,
  zaoblené slepé konce; chodníky a obrubníky aj v oblúkoch, bez chodníkov ležiacich na inej vozovke.
- **Vodorovné značenie na každej ceste**: stredová prerušovaná čiara (pred križovatkou plná), vodiace čiary
  pri okraji, čiary „daj prednosť“ na vedľajších cestách, prerušované vodiace čiary hlavnej cesty cez križovatku,
  na obslužných cestách, chodníkoch a v pešej zóne vlastné čiary; diaľnica s pruhmi. Značenie je odvodené
  z tried ciest a križovatiek v dátach (nie z leteckých snímok – tie sa nepoužívajú).
- **Dopravné značky** (~2 400): daj prednosť / STOP (skutočné polohy z dát + odvodené pri vedľajších cestách),
  hlavná cesta, opakovanie „50“ za križovatkou, priechod pre chodcov (obojstranné), pešia zóna, zastávka MHD.
  Pri náraze auta sa zvalia a ostanú ležať; výbuch zvalí značky v okolí.
- **Obrubníky fyzicky**: chodník je o 12 cm vyššie (auto aj chodec ho cítia, kolesá sa nezabárajú).
- **Autobus MHD (linka 11)**: jazdí po trase cez skutočné zastávky, pri prístrešku zastaví, otvorí dvere,
  vystúpia cestujúci. Dá sa uniesť (F pri predných dverách) – vodič a cestujúci utečú, pridá hviezdu,
  linka neskôr pošle náhradný autobus. Autobus ~11 t, 0–50 km/h ~16 s, brzdenie ~5 m/s².
- **Terén podľa výškových dát**: Váh a Sĺňava ležia ~6 m pod úrovňou ulíc so svahovitými brehmi (valy)
  podľa DEM; mimo hranice sa dvíhajú kopce Banky a Považského Inovca (domy, cesty a stromy na svahoch).
  Brehy majú vlastnú fyziku (zídeš až k vode), cesty a chodníky kopírujú terén.
- **Mosty**: Krajinský most a ďalšie mosty stoja v úrovni ulíc nad zníženou riekou – nosná doska s nábehmi
  pri pilieroch, masívne piliere so zaoblenými čelami v koryte, betónové zábradlie s rímsou, lampy;
  mostovka a zábradlie majú fyziku (z mosta sa nespadne). Tvar mostov je rekonštrukcia, nie zameranie.

## Obsah
- Hra sa odohráva v **skutočných Piešťanoch**. Ulice, rieka Váh, Sĺňava, kanály, parky,
  stromy a pôdorysy viac ako 20 000 budov sú vygenerované z mapových údajov
  (Overture Maps / © prispievatelia OpenStreetMap, licencia ODbL). Budovy majú **skutočné pôdorysy**
  (aj s vnútroblokmi), výšku podľa počtu podlaží alebo odhadu podľa typu, rodinné domy sedlové
  a valbové strechy s komínmi, bytovky a obchody ploché strechy s atikou a strojovňami. Fasády sú
  zafarbené realistickými omietkami (krémová, béžová, biela, okrová), so sivým soklom, okná majú
  rámy, parapety a občas záclony; zateplené paneláky majú farebné pásy. Škridlové strechy majú
  rady škridiel, ploché strechy štrk. Okná podľa typu budovy (výklady v obchodoch, pásy v halách).
  Okná sa rozmiestňujú zvlášť na každej stene (celý počet okien, vždy s odstupom od rohov, len na
  celých podlažiach), majú rámy, priečky a parapety a všetky hrany sú vyhladené. Radové domy majú
  štít pri susedovi, takže sa strechy neprekrývajú. Kolízie budov kopírujú skutočný pôdorys (budovy
  v tvare L, U či s dvorom sú rozložené na niekoľko kolíznych kvádrov).
  **Vchody**: tam, kde chodník podľa mapy končí pri budove, sú dvere so strieškou, schodíkom
  a svetlom; ostatné budovy majú vchod zo strany ulice, dlhé bytovky viac vchodov. Bytovky majú
  balkóny (pri zateplených v farbe akcentov), domy okenice, odkvapové rúry, rímsy, zapustené okná.
  Ulice majú chodníky, stredové a okrajové čiary, priechody pre chodcov, zábradlia na mostoch
  a pouličné lampy; pri domoch sú záhrady so stromami. Vpravo dole sa zobrazuje názov ulice.
- **Deň a noc** (N alebo v pauze): v noci svietia okná domov, pouličné lampy vrhajú teplé svetlo na
  cesty (najbližšie lampy sú skutočné svetlá), autá majú svetlomety, na oblohe sú hviezdy.
  Cez deň budovy a stromy vrhajú tiene (predvolene stredná kvalita tieňov, dosah ~150 m).
- **Pozemky**: rodinné domy majú oplotené pozemky (pletivo, drevený plot, kovový plot, múr, živý
  plot) s vrátami a bránkou – **E** ich otvorí/zatvorí. Do domov sa nevchádza. Plot pri náraze zostáva pevný.
- **Zeleň**: osem druhov stromov (smrek, borovica, guľatý listnáč, lipa, breza, topoľ, javor,
  ovocné stromy), kríky (guľaté, zastrihnuté, kvitnúce), kvetinové záhony pri domoch, trsy trávy
  v meste okolo hráča, nová textúra trávnika (odtiene, suchšie miesta, ďatelina, kvietky).
- **Cesty ako v GTA**: opotrebovaný asfalt so stopami kolies, záplatami a prasklinami, kanalizačné
  poklopy, mreže vpustí, špina pri obrubníkoch; zvýšené chodníky s obrubníkmi končia pred
  križovatkami.
- **Semafory** na hlavných križovatkách (cyklus 32 s); autá na červenú zastavia pred stopčiarou.
- **Polícia**: hliadky jazdia medzi bežnou premávkou. Pri hľadanosti v meste prichádza najprv polícia
  (sirény, majáky, navigácia po uliciach), policajti vystúpia a zasahujú; armáda až od 3 hviezd.
  Streľba v blízkosti polície spustí hľadanosť.
- **Pohľad z prvej osoby** používa ruky podľa postavy. Zameriavač sa zobrazuje pri AK a pištoli.
- Nová hra a návrat po smrti začínajú na **Staničnej**. Uložená poloha mimo oblasti sa pri prihlásení preskočí.
- Oblasť od stanice po letisko má **hranicu** pre peších a vozidlá. Do vzdialenosti 25 m sa objaví priesvitná červená bariéra. Lietadlá a vrtuľníky môžu vyletieť von. Po 15-sekundovom odpočte ich hra vráti kolmo od steny späť do mapy.
- Všetky pouličné lampy svietia na každú vzdialenosť, preto sa osvetlenie počas jazdy nemení.
- **Vojenská základňa** stojí na mieste piešťanského letiska (dráha v smere 014° ako skutočná,
  posunutá o 140 m, aby Žilinská cesta viedla mimo plotu). **Brána** je na mieste, kde do letiska
  v skutočnosti ústi prístupová cesta od Žilinskej cesty (juhozápadný roh areálu).
  Nad oboma pruhmi je spoločná strecha s označením vstupu a výjazdu. Závory za
  vrátnicou sa zdvihnú pri priblížení. Zelené svetlá signalizujú zdvihnuté ramená.
  Na základni Pieščany je 1 020 m dlhá dráha 01/19. V štyroch otvorených hangároch stoja stíhačky
  Sokol. Pred tromi hlavnými hangármi sú vyznačené stojiská s oblúkmi k rolovacej dráhe.
  Na plochách H1 a H3 sú nákladné Byvoly, na H2 je ľahká Osa.
  Prvý vstup do areálu alebo prelet do výšky 120 m privolá hliadku a znamená najmenej jednu
  hviezdičku až do odchodu. Samotný pobyt ďalšie body nepridáva. Krádež vojenskej techniky,
  streľba, zranenia a škody zvyšujú hľadanosť. Rovnaké vozidlo sa pri opakovanom nasadnutí
  počas jedného prenasledovania započíta len raz.
- **Ničenie budov**: rakety (stíhačka, vrtuľník, tank) budovy poškodzujú (zuhoľnatená fasáda, dym)
  a po vyčerpaní odolnosti sa budova **zrúti** – klesne na hromadu sutín, padajú kusy múrov,
  stúpa prach a dym. Rodinný dom padne po jednom zásahu, panelák vydrží viac.
- **Obnovenie mapy**: kláves **F9**, tlačidlo „Obnoviť mapu“ v pauze alebo v debug menu – vráti
  všetky budovy, vozidlá, vojakov a premávku do pôvodného stavu.
- Chodci na chodníkoch a priechodoch pre chodcov, premávka áut na skutočných uliciach.
  **Autá vidia okolie**: zastavia pred hráčom, chodcom aj iným autom (predpovedajú pohyb, na
  križovatkách dávajú prednosť sprava, pri zablokovaní sa po chvíli opatrne „prepchajú“) a keď im
  hráč zavadzia, trúbia. Chodci uskočia pred rútiacim sa autom, pred priechodom sa pozrú, či nejde
  auto, a utekajú, keď na nich hráč mieri zbraňou. Autá majú realistické farby (biela, strieborná,
  sivá, čierna, modrá…). **Krádež áut ako v GTA**: pri aute
  v premávke stlač **F** – vodiča vyhodíš a ujde; pri uliciach stoja aj zaparkované autá, ktoré sa
  dajú ukradnúť.
- **Mapa (M)** ukazuje sprístupnenú časť Piešťan. Ťahaním ju posunieš, kolieskom priblížiš
  okolo kurzora, ľavým kliknutím nastavíš cieľ a pravým ho zrušíš. Panel ponúka prehľad,
  polohu hráča a rýchlu navigáciu na stanicu alebo letisko. Čierna plocha je uzavretá. **Navigácia** vypočíta trasu po
  skutočných uliciach (A* nad grafom ulíc) a ukáže ju fialovou čiarou na minimape aj mape, s
  hodnotou vzdialenosti; pri odbočení z trasy sa prepočíta, v cieli stojí svetelný stĺp.
- Hráč pešo (puška, pištoľ, padák), džíp s guľometom, tank, stíhačka, transportný vrtuľník
  s navijakom, útočný vrtuľník. Nepriatelia, 5-hviezdičková hľadanosť s vlnami.

## Vývoj (zdrojáky, build, testy)
- Zdrojové moduly sú v `dev/src`, `index.html` sa skladá príkazom `bash dev/build.sh` (needituj ho ručne).
- Testy v headless prehliadači: `dev/test` (`cd dev && npm install`, potom napr. `VW=800 VH=450 node test/bus.js`).
- Nástroje na prípravu dát a terénu: `dev/tools` (len na dokumentáciu – mapa sa už znova nesťahuje).
- **Prehľad projektu pre AI/vývojára: `AI_PREHLAD.md`** (architektúra, pravidlá, testovanie, analýza a plán).

## Kolízie a tiene
- **Hitboxy všetkých objektov**: pouličné lampy, lampy a zábradlia/zvodidlá mostov, lavičky, koše, kontajnery,
  stĺpy a stožiare vedenia, hydranty, stĺpiky, prístrešky zastávok, fontány, automaty, nabíjačky, stojany na bicykle,
  trafostanice, informačné tabule (plus už skôr budovy, ploty, obrubníky, stromy a značky). Kolízie sa prideľujú
  v okolí hráča, aby fyzika ostala rýchla.
- **Tiene**: kontaktné tiene pod každým autom, autobusom, lietadlom a postavou (veľkosť podľa skutočného tvaru,
  slabnú s výškou), mesačné svetlo, viac lámp s tieňmi na vyšších kvalitách a ambientné zatienenie (GTAO) na ULTRA.

## Nárazy

- Po pustení plynu brzdí motor cez kolesá na zemi. Na rovine auto postupne zastaví aj po cúvaní. S počas jazdy dopredu stále brzdí výrazne silnejšie.
- Chodníky a nízke ostrovčeky na autobusovej stanici dvíhajú kolesá cez pruženie. Karoséria sa o ich hrany nezachytáva. Pri rýchlej jazde tri lúče na nárazníku kontrolujú prekážky v nasledujúcom kroku. Po náraze sa krátko tlmí odskok a preklápanie.
- Autá pri náraze reagujú fyzikálne a počuť úder. Karoséria, lak aj zdravie auta zostanú nezmenené. Zbrane a výbuchy majú svoj pôvodný účinok.
- Pri náraze do pouličnej lampy od 5 m/s lampa spadne a zhasne. Dopravné značky sa pri prejazde autom zvalia na zem. Obnovenie mapy vráti lampy a značky na miesto.
- Stromy, ploty, fasády a ostatné vybavenie ulíc zostávajú pri náraze celé. Ručné otváranie brán aj používanie nástrojov zostáva funkčné.

## Cesty a chodníky
- Na plochých úsekoch majú niektoré výtlky vlastnú 3D hranu, dno a štrk. Ide o vizuálny detail. Podklad pre kolesá a pohyb postavy sa nezmenil.
- V noci zostávajú v priehlbinách mláky aj pri jasnej oblohe. V daždi sa mokré plochy rozšíria.
  Odlesky využívajú mapu prostredia a osvetlenie bez opakovaného kreslenia mesta.
- Za vodiacou čiarou je pár centimetrov asfaltu, obrubník a zvýšený chodník; ulice, pri ktorých je chodník v mape
  zakreslený ako samostatná cestička, ho dostali tiež. Prerušovaná čiara cestičky sa pri uliciach nekreslí.
- Oprava: pri pohľade nízko nad zemou (z auta, pešo) sa trávnik niekedy kreslil cez asfalt – cesta vyzerala zelená.

## Vegetácia
- Pri chôdzi vidno ohnuté steblá do 3,5 m a trsy trávy do 15 m. Pod stromami zostávajú opadané listy a kamene.
- Časť listnatých stromov používa zjednodušené kmene a rozloženie lístia zo súboru `realistic_trees1.fbx`. Tráva vychádza z troch trsov v `Grass.fbx` a kameň zo súboru `SM_LittleRock_01.fbx`. Tieto modely poskytol autor projektu. Samostatnú licenciu na ich ďalšiu distribúciu nemáme doloženú.
- **3D tráva po celej mape**: fotografické trsy trávy (GPU inštancie okolo kamery), plynulý prechod do plochej trávy
  (ďaleko riedka a nízka, pri obrubníkoch a múroch nižšia), farba zladená s plochým trávnikom vrátane škvŕn sucha.
  V parkoch udržiavaný nízky trávnik, na lúkach vysoká tráva a divé kvety, pri okrajoch burina.
- **Drobné rastliny**: púpavy, blatúch, žihľava, skorocel, šťaveľ, papraď, kvety – vyrenderované z 3D skenov Poly Haven (CC0).
- **Stromy s kmeňom, vetvami a listami** (11 druhov: lipa, javor, gaštan, dub, breza, topoľ, vŕba pri vode, ovocné,
  smrek, borovica…), fotografické listy a kôra; ďaleko impostory s prelínaním.
- **Výsadba**: parky (háje, aleje pozdĺž chodníkov, skupiny kríkov, záhony, živé ploty), voľné trávniky pri bytovkách,
  pásy kríkov a kvetov pod oknami, tuje na cintorínoch. Poloha skutočných stromov z mapy sa nemení.

## Výkon

- Zaparkované vozidlá po ustálení spia. Fyzika a kolízie používajú priestorovú mriežku.
- Mesto sa vykresľuje po sektoroch. Hra pri jazde pripraví detaily v smere pohybu, vzdialené budovy používajú menej geometrie.
- Pred vstupom do hry sa pripraví okolie, vozidlá, postavy a shadery. Priebeh ukazuje aktuálnu činnosť.
- Merania a ich obmedzenia sú v [dev/MERANIA.md](dev/MERANIA.md).

## Lietanie na základni Pieščany

V telefóne (**P → Navigácia**) vyber bránu, hangáre alebo heliport. **M → Navigovať na základňu**
vedie cez kontrolné stanovište pred hangáre. Nastupuješ cez **F**, kameru prepínaš cez **V**.

Vpravo dole vidíš rýchlosť v km/h. Na zemi **W** zrýchľuje, **S** brzdí a po zastavení
cúva, **A/D** riadi smer. **R** brzdí tank, stíhačku a vrtuľníky. V aute ostáva ručná brzda na **Space**. V lietadle a vrtuľníku môžeš
držať WASD spolu so šípkami. **A/D** vo vzduchu zatáča (stíhačka mierne, s náklonom 35°, a drží výšku), **←/→** nakláňa stroj
do ostrej zákruty. V stíhačke **←/→** točí lietadlo plynulo okolo pozdĺžnej osi (~240°/s, aj celý obrat o 360°), po pustení
náklon ostane – napr. ← na 90° a potom **↓** = ostrá zákruta. Obmedzovač uhla nábehu drží stíhačku pod pádom (stall),
k pádu dôjde až pri takmer nulovej rýchlosti. Maximálna rýchlosť stíhačky je 448 km/h. **A/D** zatáča mierne (náklon 35°).
V stíhačke **↓** zdvihne nos a **↑** ho sklopí – výškovka reaguje svižne. **Q/E** ovláda smerovku alebo
otáčanie vrtuľníka.

- **Sokol**. **B** zapne pomalé rolovanie z hangára. Na dráhe vysuň klapky cez **Z**
  a drž **W**. Pri výzve na zdvihnutie nosa pridaj **↓**. Po vzlete zasuň podvozok
  cez **G** a klapky cez **Z**. Vo vzduchu po pustení W zostane nastavený ťah,
  **S** uberie plyn a otvorí vzdušnú brzdu. **Shift/Ctrl** naďalej upravuje ťah.
  Pri priblížení ukazujú dve biele a dve červené svetlá správny uhol zostupu.
- **Byvol a Osa**. Na zvislý vzlet drž **Shift**, na pristátie **Ctrl**. Pri uvoľnení
  týchto klávesov aj šípok asistent stabilizuje výšku. Vo vzduchu **W/S** letí
  vpred a vzad, **↑/↓** zároveň mení sklon a výšku. **R** tlmí vodorovný pohyb.
- **Magnet Byvola**. Nad prázdnym autom stlač **B** na pohľad pod trup a **T** na spustenie
  magnetu. Modrý kruh označuje strechu. Približuj sa pomaly, najlepšie z výšky 10 až 16 m.
  Magnet zachytáva neobsadené autá do 2,8 t. **J** predlžuje lano, **K** ho skracuje.
  Maximálna dĺžka je 22 m. Ďalšie **T** odpojí náklad. Pri prudkom preťažení môže odpadnúť.

Zábery rýchlomera v rozlíšení 1920 × 1080 sú [v aute](dev/merania/rychlomer-auto.jpg)
a [pri vzlete Sokola](dev/merania/rychlomer-sokol.jpg).

V priečinku `dev` spusti `node test/airfield.js` na kontrolu rolovania, vzletu troch typov
strojov, manipulácie s autom a modelov vzdialených pilotov. Test `node test/flight-controls.js`
overí kombinované vstupy, zatáčanie, cúvanie, brzdenie a pristátie vrtuľníkov.
Oba testy zachovávajú hranicu V01. Samostatné merania `jet.js` a `jet2.js` ju počas
dlhých manévrov dočasne vypínajú a pred pristátím ju obnovia.

## Bicykle, drift a šprint od stanice

- Pri jednom z 28 bicyklov stlač **F**. Rozbehni sa cez **W**, riaď cez **A/D**, brzdí **S** alebo medzerník. Ďalšie **F** bicykel odstaví. Počas jazdy máš kameru za postavou.
- Na zadné koleso drž **W** a pridávaj krátke impulzy **Ctrl** alebo **Shift**. Sleduj uhol hore na obrazovke. Pri príliš veľkom náklone pomôže **S**. Za hranicou približne 76° príde pád. V okne odporúčame **Shift**, pretože Ctrl+W môže zavrieť kartu.
- V aute zatoč, krátko podrž **medzerník**, potom ho pusti, pridaj plyn a kontruj. Body pribúdajú podľa rýchlosti, uhla šmyku a času. Na spojenie dvoch šmykov máš 1,1 s. Osobný rekord zostane do zatvorenia hry.
- V aute stlač **J** na navigáciu ku štartu. Zastav pri stanici a stlač **J** na prihlásenie. Ďalší vodiči sa môžu do 10 sekúnd pridať na rovnakom mieste. Predčasný rozjazd ukončí účasť. Prejdi deväť bodov podľa GPS až po bránu základne. Počas šprintu **J** ruší účasť. Časový limit je šesť minút.

## Poznámky k ovládaniu
- **C** otvorí chat. **Enter** alebo tlačidlo **➤** odošle správu do spoločnej miestnosti. **Esc** zavrie chat bez odoslania. Kolieskom prejdeš históriu. Hra pri písaní pokračuje.
- Správa môže mať najviac 160 znakov. Ak píšeš príliš rýchlo alebo sa obnovuje spojenie, správa zostane v poli. Po chvíli ju odošli znova. Na samostatnej statickej stránke bez servera vidíš svoje správy iba ty.
- **Ctrl+W** môže mimo režimu celej obrazovky zavrieť kartu prehliadača.
- Pešo prepína koliesko pušku, pištoľ, nôž a prázdne ruky v oboch smeroch. Podržaním **Tab** otvoríš celé koleso predmetov.
- V stíhačke myš zvonka otáča kameru o 360°. Kliknutie kolieskom vráti pohľad za lietadlo. V kokpite je riadenie myšou voliteľné, podržaním kolieska sa rozhliadaš.
- **Vrtuľníky Byvol a Osa:** **W/S** iba stúpanie/klesanie, **A/D** otáčanie okolo vlastnej osi, **↑/↓** sklon vpred/vzad (let dopredu/dozadu),
  **←/→** náklon a let do strany. Všetko platí len kým kláves držíš – po pustení vrtuľník sám zabrzdí, visí na mieste a drží výšku.
  **W + ↑** = plné zrýchlenie dopredu, **S + ↓** = dozadu, výška sa pritom drží (Byvol do ~250 km/h, Osa ~265 km/h; bežne 145/160 km/h).
- Tank sa otáča na mieste ~50°/s a v jazde ostrejšie, po pustení A/D zastane. Veža sa otáča 42°/s.
- Stíhačka pri pristátí znesie dosadnutie do 7 m/s; brzdenie na S/R na zemi zruší vztlak krídla a vysunie brzdy (z 250 km/h ~220 m).
  Na obrazovke je len rýchlomer; funkcie navyše (Byvol: magnet T, lano J/K, kamera B; rušičky X) sú napísané dole v strede.
- Na Sokole, Ose a Byvole prepína koliesko v oboch smeroch guľomet, riadené strely a neriadené strely. V tanku vyberáš guľomet alebo kanón.
- **Space** odpáli vybranú zbraň. Pri držaní strieľa guľomet dávkou, rakety majú spoločnú dvojsekundovú prestávku a kanón tanku sa nabíja tri sekundy. Prepnutie zbrane prestávku neskráti.
- V režime navádzania raketa bez zámku okamžite vyletí podľa zameriavača. Po **ZAMERANÉ** ďalšia raketa sleduje cieľ. Neriadená strela vždy letí podľa značky nosa. Po prepnutí sa názov zbrane na 1 s ukáže obyčajným textom pri zameriavači, čas do ďalšej strely vidíš pod ním.
- Náboje a rakety sú neobmedzené. Prestávky medzi výstrelmi aj počet tepelných rušičiek zostávajú zachované.
- **Tank Medveď** strieľa **Space** aj **ľavým tlačidlom myši** (oba rovnako, vybranú zbraň). Podržaním **pravého tlačidla** sa pozeráš periskopom:
  priblíženie 5× s plynulým prechodom, jemný kríž so stupnicou, diaľkomer a stav nabitia. Myš mieri citlivejšie podľa priblíženia.
  Veža dopočíta balistiku, takže granát dopadne do stredu kríža. Po pustení pravého tlačidla sa vráti bežná kamera.
- Tank jazdí ako pásový stroj: rozjazd ~2,5 s na 30 km/h, max. ~65 km/h, v zákrute sa nešmýka do strany (pri rýchlosti zatáča v širšom oblúku),
  na mieste sa otáča ~28°/s, po pustení plynu zastaví z plnej rýchlosti za ~3 s a na svahu stojí.
- Všetky vozidlá s kolesami (autá, džíp, autobus, podvozok stíhačky) brzdia o 40 % kratšie, z 100 km/h auto zastaví na ~25 m (`node test/brake.js`).
- Autá majú o 35 % väčšiu priľnavosť pneumatík a zatáčajú ostrejšie, bez prevracania (`node test/car-grip.js`).
- Výstrely, výbuchy, rakety, nárazy a motory áut a tanku hrajú skutočné nahrávky z `zvuky/` (zoznam v `zvuky/ZDROJE.md`).
  Keď sa hra otvorí priamo zo súboru (file://), zvuky sa nenačítajú a ostanú syntetické.
- **Načítanie:** pred štartom sa pripravia všetky shadery, textúry a geometria okolia štartu v grafickej karte (bar ukazuje skutočný postup –
  shadery, textúry, geometria). Počas jazdy sa okolie pripravuje dopredu v smere pohybu. Na slabšom počítači hra sama zníži detaily
  (nie rozlíšenie, to ostáva aspoň 1080p) a krátko to oznámi.
- `node test/armament.js` v priečinku `dev` overí výber zbraní, kameru a streľbu. `node test/tank-handling.js` zmeria sklz, dobeh, svah a streľbu tanku.

## Pieščany City – Balanced

Hra používa jeden grafický profil. Pri pomere 16 ∶ 9 sa scéna kreslí minimálne v 1920 × 1080. Pri inom pomere strán má kratšia strana aspoň 1080 pixelov v rámci limitu grafiky. Na väčšom displeji sa používa natívne rozlíšenie.
Pri poklese FPS sa obraz nezmenšuje. V menšom okne prehliadač prispôsobí hotový obraz dostupnému miestu.
Nastavenia citlivosti, ovládania a zvuku zostávajú v pauze. Staršie voľby grafiky sa ignorujú.

- FXAA vyhladzuje hrany po prevode na sRGB, aby zachytil aj kontrast nočných scén. Jemná žiara svetiel sa počíta v menšom rozlíšení.
- Povrchy používajú PBR textúry. Osvetlenie dopĺňajú kontaktné a statické tiene.
- Ovládané auto ostáva v plnom detaile. Stromy do 60 m prechádzajú z detailného modelu na zjednodušené zobrazenie z atlasu.

## Nočné prostredie a počasie
- Počasie: jasno, polooblačno, zamračené, dážď, hmla. Za dažďa cesty postupne zmoknú (tmavší asfalt,
  kaluže s odrazmi oblohy a svetiel), fasády stmavnú, padajú kvapky, je počuť dážď; po daždi cesty
  pomaly schnú. Vietor hýbe stromami a kríkmi.
- Hmla: viditeľnosť ~200 m, obloha zošedne a splynie s hmlou.

## Hrateľná oblasť

Spoločný obrys pre mapu, minimapu, hráča a navigáciu je v `dev/src/098_border.js`.
Južná časť vychádza z náčrtu pri stanici. Severné pokračovanie za hranicou náčrtu
zahŕňa cestu k vrátnici aj celú hernú základňu Pieščany. Táto úprava obmedzuje
pohyb a zobrazenie mapy, dáta zvyšku mesta sú stále súčasťou hry.
Test pri lokálnom HTTP serveri spusti v `hra/dev` pomocou
`GAME_URL=http://127.0.0.1:3001/ SHOTS=out/oblast node test/district.js`.

## Teplická, Aupark a Winterova

Tieto modely sú uložené v projekte mimo aktuálnej hrateľnej oblasti.

Teplická má 39 a Winterova 64 pomenovaných úsekov vrátane odbočiek a pešej zóny.
Dlažba, výklady, prístrešky a označenie ulíc sa generujú v `dev/src/098zz_centre.js`.
Individuálne modely a grafika výkladov sú v `dev/src/098zz_landmarks.js`.


- Pri pohľade od pešej zóny smerom ku Kalinčiakovej je vľavo rad obchodov pod kolonádou
  (približne 160 m). Vpravo za parčíkom pri Beethovenovej je vstup do Kina Fontána.
  Nízke priečelie a vyššia sála v modeli nahrádzajú pôvodný odhad 28 m pre celý objekt.
- Na Teplickej majú individuálne spracované strechy domy č. 50 a 83. Prízemia prevádzok
  pozdĺž ulice používajú rôzne typy výkladov podľa názvov a kategórií.
- Os ulíc, pôdorysy, názvy prevádzok, mapované body mobiliára a obrysy nádrží
  pochádzajú z existujúcich dát hry. Podkladové súbory PDATA, PLAY_BORDER a TDATA ostávajú
  nezmenené. Rozmery modelov, priradenie výkladov ku konkrétnym stenám, farby, záhradky,
  časť mobiliára a vzhľad ostatných domov sú odhady. Zhoda so Street View nebola overená.

Ako vizuálne podklady poslúžili [mestská fotogaléria KSC Fontána](https://www.msks-piestany.sk/ksc-fontana/fotogaleria)
a fotografie na Wikimedia Commons pre [kino](https://commons.wikimedia.org/wiki/File:Piešťany_-_kino_Fontána.jpg),
[kolonádu](https://commons.wikimedia.org/wiki/Category:Colonnade_in_Piešťany),
[pešiu zónu](https://commons.wikimedia.org/wiki/Category:Winterova_(Piešťany)),
[Teplickú 50](https://commons.wikimedia.org/wiki/File:PN_Teplicka_50.JPG)
a [Teplickú 83](https://commons.wikimedia.org/wiki/File:PN_Teplicka_83.JPG).
V hre sú vlastné modely aj kreslené textúry. Pri spustení hry sa fotografie nesťahujú.

Test v `hra/dev` spusti príkazom `GAME_URL=http://127.0.0.1:3001/ SHOTS=out/centrum node test/centre.js`
pri spustenom HTTP serveri v priečinku `hra` na porte 3001. Bez `SHOTS` sa vykoná kratšia
kontrola troch miest. Hra používa jednotný profil `balanced`.

### Aupark a priľahlé ulice

V `dev/src/098zz_aupark.js` sú hrany vonkajšieho prstenca budovy 5119
číslované od nuly. Hrany 32 a 33 tvoria presklené nárožie, 34 je vstup
od Teplickej a 28 je druhý portál smerom k Nitrianskej. Pri aktualizácii
mapových dát skontroluj číslovanie hrán aj polohy vstupov. Geometria používa
dávky budov mesta a presklenia zdieľajú atlas 2048 × 2048 s ostatnými výkladmi.
Svetlá pri výkladoch využívajú súčasný limit aktívnych svetiel.

Podkladom pre obklad, striešky, pásové okná a značky na nároží boli
[denný a nočný pohľad NEPI Rockcastle](https://nepirockcastle.com/portfolio/aupark-shopping-center-piestany/)
a [fotografia z roku 2010](https://commons.wikimedia.org/wiki/Category:Aupark_Piešťany).
Ide o vizuálnu rekonštrukciu. Značky na nároží vychádzajú zo starších záberov.
Ich aktuálne poradie ani nájomcovia nie sú overení. Zadná zásobovacia fasáda,
presné rozmery, umiestnenie stojanov a výsadba sú odhadnuté. Pasáž za sklom
je kreslený motív bez priechodného interiéru.

Na Teplickej sa upravuje 39 úsekov, 92 budov a 46 mapových prevádzok.
V okolí Auparku sa dlažba a fasády rozširujú na 17 úsekov Nitrianskej,
9 Hviezdoslavovej, 15 Námestia slobody a 3 Rázusovej. Ide o priľahlé časti ulíc.
Fotografickú kontrolu desiatich pohľadov spustíš v `hra/dev` pri rovnakom HTTP serveri.

```sh
VW=1920 VH=1080 GAME_URL=http://127.0.0.1:3001/ MALL=1 SHOTS=out/aupark node test/centre.js
```

## Geografické dáta a presnosť
- Zdroj: **Overture Maps** (release 2026-11-18; obsahuje dáta © prispievatelia OpenStreetMap, ODbL)
  – budovy (pôdorysy, podlažia, tvary striech, farby), cestná sieť (triedy, mosty, tunely, priechody),
  voda, zeleň, **skutočné polohy** stĺpov elektrického vedenia (893) a vedení, stožiarov VN (137),
  zastávok MHD (154, s názvami), lavičiek (238), dopravných značiek STOP/daj prednosť (203), košov,
  kontajnerov na triedený odpad, poštových schránok, fontán, hydrantov, umeleckých diel, plotov a múrov,
  **svetelných križovatiek** (len skutočné, nie odhad) a **názvy podnikov** (325 tabúľ nad vchodmi).
- Projekcia: lokálna dotyková rovina WGS-84 so stredom na dráhe letiska (metre na stupeň podľa
  zemepisnej šírky). Hra zobrazuje GPS súradnice hráča a kurzora na mape (M) a v debug paneli.
- Kontrola presnosti (`PRESNOST.txt`): mierka v rozsahu 0,01–0,15 %, smery ulíc presne, stred budov
  medián 0,27 m. Mapa je zámerne otočená o 13,9° (dráha letiska = herná os), čo uhly nemení.
- **Časti budov** (Overture `building_part`, 33 častí zo 14 budov): veže a krídla s vlastným počtom
  podlaží a strechou (napr. 9-podlažná veža Balnea Grand; ďalšie časti s 10, 9, 7 a 6 podlažiami), nie odhad.
- **Kostoly a kaplnky** (16 z 18 zmapovaných): veža na čele smerom k ulici, umiestnená v skutočnom
  pôdoryse, so žalúziami, hodinami, barokovou alebo ihlanovou strechou a krížom; veža má vlastnú kolíziu
  a padá spolu s budovou. Tvar a výška veže sú **rekonštrukcia podľa typológie**, nie meranie.
- Budovy bez typu (296) sú zaradené podľa skutočného využitia územia (poľnohospodárske haly,
  priemysel, školy) namiesto „panelák“. Odhadované výšky sú zaokrúhlené na celé podlažia (3 m),
  aby okná sedeli pod rímsou. Bytovky majú strojovňu výťahu nad každým vchodom.
- Aproximácie (nie overené dáta): šírky ciest podľa triedy (údaj o šírke má len 43 zo 7 064 úsekov),
  výšky budov bez počtu podlaží (odhad podľa typu – počet podlaží je zmapovaný len pri 1 394 z 21 731
  budov, tvar strechy pri 378), šikmé strechy podľa tvaru pôdorysu, farby fasád, rozloženie
  okien a vchodov (vchod pri konci chodníka z mapy, inak zo strany ulice), pozemky a ploty domov
  (okrem skutočných plotov z OSM), stromy v záhradách a alejach.
- Terén: výškové dáta AWS Terrain Tiles (Terrarium, zoom 13, ~13 m) – mesto 157–165 m n. m. je takmer rovné
  (v hre rovina, rozdiely pod 3 m by pri tomto rozlíšení boli šum); brehy Váhu a Sĺňavy (hladina ~6 m pod ulicami)
  a kopce mimo hranice (Banka, Považský Inovec) sú podľa DEM. Pod budovami v meste je terén vždy rovný.
- Google Photorealistic 3D Tiles nie sú zapojené: vyžadujú vlastný platený API kľúč a podmienky
  Google nedovoľujú používať ich ako herné assety (kolízie, úpravy, extrakcia geometrie). Ako
  voliteľný „fotorealistický pohľad“ sa dajú doplniť, ak dodáš API kľúč.
- Presné výšky a tvary striech **každej** budovy by umožnilo leteckého laserové skenovanie ÚGKK SR
  (DMR 5.0 / DMP 1.0, otvorené dáta) a ortofoto (farba striech). Server `zbgisws.skgeodesy.sk` však
  z tohto prostredia ukončí šifrované spojenie (TLS reset), takže tieto dáta zatiaľ nie sú použité.
  Ak sa podarí stiahnuť dlaždice LLS pre Piešťany (napr. ručne z geoportal.sk), dajú sa doplniť
  bez zmeny mapy: výška, hrebeň a sklon strechy sa zmerajú nad existujúcimi pôdorysmi.

## Fasády budov (3D stavebnica)
- V okolí hráča majú budovy skutočné 3D okná: hlboké ostenie, vystupujúce šambrány, plechové parapety, drevené alebo plastové
  rámy a za sklom izby s nábytkom, záclonami, závesmi, žalúziami a rôznym svetlom (asi tretina okien svieti).
- Bytovky majú balkóny s betónovou doskou a kovovým zábradlím (ozdobné prúty 50. rokov, plech lodžií na panelákoch,
  sklo pri hoteloch), na balkónoch kvety, stoličky, sušiaky a vianočné svetielka.
- Vchody: odstupňovaný portál, strieška, presklené dvere s osvetlenou chodbou, schodíky, svetlo, číslo domu a zvončeky.
- Na fasádach sú vetracie mriežky, klimatizácie, satelity, káble, plynové a elektromerové skrinky, bleskozvody, suterénne okná,
  zvody, rímsy a sokel; obchody majú výklady s markízami. Strechy majú žľaby, rady komínov a antény.
- Pouličné lampy svietia aj na fasády (16 ďalších lámp v shaderi) a majú svetelnú hmlu. Ďaleké okná majú hĺbku (paralaxa).
- Typy budov: rodinné domy, bytovky 50. rokov, paneláky (škáry, zateplenie), meštianske domy v centre (bosáž, rímsy),
  kúpeľné hotely. Návrh a stav: `BUDOVY_HYPERREALIZMUS.md`, `dev/BUDOVY_STAV.md`.

## Licencie assetov
- Textúry: ambientCG a Poly Haven, CC0 – zoznam v `tex/LICENSES.md`.
- Mapové dáta: Overture Maps Foundation / © prispievatelia OpenStreetMap (ODbL).
