# PIEŠČANY – 3D akčná hra v prehliadači (multiplayer)

Hra je `index.html` (HTML + CSS + JS + komprimované mapové dáta) a priečinok `tex/` s fotografickými
PBR textúrami (CC0, ambientCG a Poly Haven). Knižnice `three@0.160.0` a `cannon-es@0.20.0` sa načítajú cez importmap
z `cdn.jsdelivr.net`, takže pri prvom spustení treba internet.

## Spustenie
- Pre účty a multiplayer spusti Node server podľa návodu nižšie. Samostatnú hru s lokálnym postupom spustíš cez `python -m http.server 8080` → http://localhost:8080
- Pri otvorení `index.html` priamo zo súboru hra funguje, ale prehliadač nedovolí načítať fotografické
  textúry z disku – použijú sa procedurálne náhradné textúry.

## Výber postavy

Na hernom serveri zadaj prezývku (3 až 16 písmen bez diakritiky, číslic, pomlčiek alebo podčiarkovníkov) a heslo s aspoň 10 znakmi. Pri prvom použití prezývky vznikne účet. Heslo si zapamätaj. Po prihlásení sa obnoví posledný vzhľad. Šípkami môžeš prepnúť medzi 14 postavami aj počas prípravy mesta. Výber sa uloží po vstupe. Prezývku účtu vidia aj ostatní hráči.

Ukladá sa peňaženka, garáž, zákazka, vzhľad a počas chôdze každých 15 sekúnd aj posledná vhodná poloha na zemi. V interiéri, vo vozidle a v nebezpečnej alebo obsadenej pozícii sa používa posledné vhodné miesto alebo štandardný štart. Statická verzia používa lokálny profil prehliadača.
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

- **Zákazky** ponúkajú dve kuriérske trasy a jazdu taxíkom. V cieli zastav na 1,2 sekundy do 19 m od bodu. Taxi vyžaduje auto pri oboch zastaveniach. Nástup cestujúcej znázorňuje text.
- **Navigácia** ponúka päť miest a otvorenie veľkej mapy. Aktuálnu trasu zákazky obnovíš cez položku Pokračovať.
- **Obchod a servis** umožňujú doplniť zdravie a odolnosť alebo zmeniť lak odstaveného Orionu. Servis vyrovná hodnotu odolnosti, preliačiny zostávajú.
- **Garáž** má jedno miesto. Orion GT stojí 60 €, Tour 75 €. Po kúpe vystúp a pri bežnej ulici vyber Pristaviť auto. Keď už je v meste, môžeš ho nájsť na mape. Kúpené vozidlo a jeho lak zostávajú v uloženom postupe.
- **Autorádio** prepína medzi dvoma krátkymi pôvodnými syntetickými slučkami. Počuť ho počas jazdy.
- **F** slúži na nastúpenie a vystúpenie. **V** v Orione zapne alebo vypne kameru vodiča. **H** otvorí pomoc, **Esc** nastavenia, **M** mapu a **L** baterku.

Hosť má lokálny postup v prehliadači pod kľúčom `piescany.city/career/v1`. Ukladá sa zostatok, počet splnených zákaziek, rozpracovaná trasa a garáž. Poloha hráča a stav premávky sa pri načítaní obnovia na východiskové hodnoty.

## Voliteľný server pre účty a spoločnú jazdu

V priečinku `hra/server` použi Node.js 24 alebo novší.

```sh
npm ci
npm test
npm start
```

Otvor [lokálnu hru](http://127.0.0.1:8118/). Na vstup cez tento server sa používa účet. Účet má vlastný postup v SQLite. Prihlásenie platí sedem dní. Súbor `city.sqlite` drž mimo verejne obsluhovaných priečinkov, pri nasadení použi trvalý adresár cez `DB_FILE`. Pre serverový režim nepoužívaj súčasne verejný statický server nad priečinkom hry.

Server počúva na 127.0.0.1. Port nastavuje `PORT`, povolenú adresu `ORIGIN`. Pri nasadení na doménu použiješ HTTPS reverzný proxy s podporou WebSocket na ceste `/room` a rovnakú verejnú adresu v `ORIGIN`. Po zostavení hry reštartuj proces, pretože HTML číta pri spustení.

V jednej miestnosti sa môže vidieť najviac 24 klientov. Zdieľajú polohy, mená, vzhľady postáv, pohyb, autá, stíhačky a vrtuľníky. Ostatní vidia aj vysunutý magnet a zavesené auto. Fyzika nákladu, premávka, polícia, poškodenie a zákazky bežia lokálne. V tomto režime nie je sieťové PvP ani hlas. Server prijíma postup z klienta a neoveruje splnenie úloh. Ide o vývojovú verziu pre dôveryhodných testerov. Prezývka v hre nie je doklad totožnosti. Pri súčasnom hraní na viacerých zariadeniach vyhráva posledný zápis. Pred verejnou súťažou treba presunúť rozhodovanie o odmenách na server.

## Testy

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
- **Autá**: ~10 s na 100 km/h, max ~180 km/h, brzdná dráha zo 100 km/h ~42 m, drift ručnou brzdou (medzerník);
  svetlá stále, brzdové a cúvacie svetlá; rýchlomer. Po strelách auto dymí, horí a až potom vybuchne;
  pri náraze sa pokriví karoséria; zasiahnutý vodič zastaví alebo „zasekne plyn“. Pri rýchlom náraze sa strom zlomí.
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
  plot) s vrátami a bránkou – **E** ich otvorí/zatvorí. Do domov sa nevchádza. Auto pri náraze plot
  prerazí.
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
- Hra začína pred **Gymnáziom Pierra de Coubertina** (Námestie SNP); tam sa hráč aj vracia po smrti.
- Mapa má **hranicu** pre peších a pozemné vozidlá. Stíhačky a oba typy vrtuľníkov ju môžu preletieť.
- **Vojenská základňa** stojí na mieste piešťanského letiska (dráha v smere 014° ako skutočná,
  posunutá o 140 m, aby Žilinská cesta viedla mimo plotu). **Brána** je na mieste, kde do letiska
  v skutočnosti ústi prístupová cesta od Žilinskej cesty (juhozápadný roh areálu).
  Na základni Kobalt je 1 400 m dlhá dráha 01/19. V štyroch otvorených hangároch stoja stíhačky
  Sokol. Na plochách H1 a H3 sú nákladné Byvoly, na H2 je ľahká Osa.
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
- **Mapa (M)**: celé Piešťany, posun ťahaním, priblíženie kolieskom, klik = cieľ (pravé tlačidlo
  zruší), rýchle tlačidlá „Navigovať na základňu / gymnázium“. **Navigácia** vypočíta trasu po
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

## Nárazy a deformácie
- **Auto sa deformuje v mieste nárazu** podľa rýchlosti: ľahký dotyk = škrabanec (odretý lak), od ~15 km/h preliačina,
  pri vysokej rýchlosti pokrčená predná/zadná časť (až ~0,5 m). Pri zrážke dvoch áut sa deformujú obe.
- **Lampy a stĺpy sa lámu**: pri náraze nad ~18 km/h sa lampa zlomí, zhasne a spadne v smere nárazu (auto stratí len
  časť rýchlosti); informačné tabule a nabíjačky podobne, stožiare vedenia až pri vyššej rýchlosti.
- **Mobiliár odletí**: koše, lavičky, stojany na bicykle, schránky, automaty a kontajnery (podľa hmotnosti),
  zrazený hydrant strieka vodu. Stĺpiky, fontány, trafostanice a zvodidlá sú pevné (iskry pri šúchaní).
- **Budovy**: tvrdý náraz zanechá na fasáde prasklinu a odletia úlomky omietky.

## Cesty a chodníky
- Na plochých úsekoch majú niektoré výtlky vlastnú 3D hranu, dno a štrk. Ide o vizuálny detail. Podklad pre kolesá a pohyb postavy sa nezmenil.
- V noci zostávajú v priehlbinách mláky aj pri jasnej oblohe. V daždi sa mokré plochy rozšíria.
  Od stredného profilu sa v nich odráža výber okolitých budov, stromov a lámp. Výpočet používa spoločnú rovinu pri úrovni mesta.
  Na svahoch sú odrazy iba približné. Na nízkom profile sa zrkadlový pohľad vypne.
- Za vodiacou čiarou je pár centimetrov asfaltu, obrubník a zvýšený chodník; ulice, pri ktorých je chodník v mape
  zakreslený ako samostatná cestička, ho dostali tiež. Prerušovaná čiara cestičky sa pri uliciach nekreslí.
- Oprava: pri pohľade nízko nad zemou (z auta, pešo) sa trávnik niekedy kreslil cez asfalt – cesta vyzerala zelená.

## Vegetácia
- Pri chôdzi sú do približne šiestich metrov viditeľné jednotlivé ohnuté steblá. Pri stromoch sú aj opadané listy a kamene. Tieto detaily sa na nízkom profile vypnú.
- Časť listnatých stromov používa zjednodušené kmene a rozloženie lístia zo súboru `realistic_trees1.fbx`. Tráva vychádza z troch trsov v `Grass.fbx` a kameň zo súboru `SM_LittleRock_01.fbx`. Tieto modely poskytol autor projektu. Samostatnú licenciu na ich ďalšiu distribúciu nemáme doloženú.
- **Tráva bez holých plôch**: za hustou trávou okolo hráča pokračuje vzdialený prstenec väčších, redších trsov,
  takže tráva nekončí ostrou hranou do prázdnej plochy.
- **3D tráva po celej mape**: fotografické trsy trávy (GPU inštancie okolo kamery), plynulý prechod do plochej trávy
  (ďaleko riedka a nízka, pri obrubníkoch a múroch nižšia), farba zladená s plochým trávnikom vrátane škvŕn sucha.
  V parkoch udržiavaný nízky trávnik, na lúkach vysoká tráva a divé kvety, pri okrajoch burina.
- **Drobné rastliny**: púpavy, blatúch, žihľava, skorocel, šťaveľ, papraď, kvety – vyrenderované z 3D skenov Poly Haven (CC0).
- **Stromy s kmeňom, vetvami a listami** (11 druhov: lipa, javor, gaštan, dub, breza, topoľ, vŕba pri vode, ovocné,
  smrek, borovica…), fotografické listy a kôra; ďaleko impostory s prelínaním.
- **Výsadba**: parky (háje, aleje pozdĺž chodníkov, skupiny kríkov, záhony, živé ploty), voľné trávniky pri bytovkách,
  pásy kríkov a kvetov pod oknami, tuje na cintorínoch. Poloha skutočných stromov z mapy sa nemení.

## Výkon (cieľ: stabilných 60 FPS bez sekania)
- **Fyzika ~6× rýchlejšia**: vlastné rozdelenie priestoru (mriežka), rýchla kolízna matica, zaparkované autá „spia“.
  Logika jednej snímky klesla z ~15 ms na ~3,5 ms (merané pri jazde 90 km/h naprieč mestom).
- **Kreslenie**: cesty, chodníky, trávniky a voda sú rozdelené na dlaždice (kreslí sa len okolie v zábere),
  objekty za hmlou a vzdialené autá sa nekreslia, tiene lámp len od áut, ľudí a stromov (striedavo) –
  volaní kreslenia ~2× menej, trojuholníkov ~2,5× menej.
- **Bez sekania pri presune**: všetky shadery, geometria a textúry sa pripravia už pri načítaní; autá sa skladajú
  zo šablóny, chodci z pripraveného zásobníka, maska trávy sa kreslí po malých krokoch, posun súradníc je lacný.
- **Dynamické rozlíšenie**: pri poklese pod ~55 FPS sa jemne zníži rozlíšenie (až na 60 %), pri rezerve sa vráti.
- **Načítanie**: percentá idú postupne po jednom (0 → 100 %), čiara pod nimi sa posúva s nimi, popis ukazuje
  práve pripravovanú časť (cesty, budovy x / 197, stromy…). Po načítaní sa zobrazí 3D výber postavy,
  pole na prezývku a tlačidlo **VSTÚPIŤ DO HRY** (alebo Enter v prezývke).

## Výkon (slabé počítače)
- Mapové dáta sú v stránke komprimované (gzip, ~1 MB) a rozbalí ich prehliadač.
- Predvolene: bez post-processingu, stredné mäkké tiene, vyhladzovanie hrán (MSAA, dá sa vypnúť), rozlíšenie max. 1,5× (HiDPI),
  menej častíc, oblakov a dekorácií, statická geometria sa po nahratí do GPU uvoľní z RAM, minimapa 15× za sekundu, budovy po dlaždiciach s orezaním
  podľa vzdialenosti, kolízne telesá len pre budovy v okolí hráča.
- **Automatická kvalita** (zapnutá v pauze): pri FPS pod 28 postupne vypne efekty, skráti dohľadnosť mesta, zníži tiene
  a rozlíšenie (až na 50 %).

## Lietanie na základni Kobalt

V telefóne (**P → Navigácia**) vyber bránu, hangáre alebo heliport. **M → Navigovať na základňu**
vedie cez kontrolné stanovište pred hangáre. Nastupuješ cez **F**, kameru prepínaš cez **V**.

- **Sokol**. Stlač **B** na pomalé rolovanie, smer upravuj cez **Q/E**. Na čiare dráhy
  zaboč podľa žltého oblúka smerom k vzdialenejšiemu koncu. **Space** brzdí.
  Vysuň klapky cez **Z**, pridávaj plyn cez **Shift**. Keď panel ukáže výzvu na zdvihnutie
  nosa, potiahni **S**. Po vzlete zasuň podvozok cez **G** a klapky cez **Z**.
  Pri priblížení ukazujú dve biele a dve červené svetlá správny uhol zostupu.
- **Byvol a Osa**. Drž **Shift** na roztočenie rotora a vzlet. **C** znižuje výšku,
  **W/S** mení sklon, **A/D** náklon a **Q/E** otáčanie. Po uvoľnení kolektívu sa
  vrtuľník postupne ustáli. Pri pristávaní znižuj rýchlosť klesania.
- **Magnet Byvola**. Nad prázdnym autom stlač **B** na pohľad pod trup a **T** na spustenie
  magnetu. Modrý kruh označuje strechu. Približuj sa pomaly, najlepšie z výšky 10 až 16 m.
  Magnet zachytáva neobsadené autá do 2,8 t. **J** predlžuje lano, **K** ho skracuje.
  Maximálna dĺžka je 22 m. Ďalšie **T** odpojí náklad. Pri prudkom preťažení môže odpadnúť.

Test `node test/airfield.js` v priečinku `dev` preverí hliadku, rolovanie, vzlet troch typov
strojov, manipuláciu s autom a modely vzdialených pilotov v prehliadači.

## Poznámky k ovládaniu
- Namiesto **Ctrl** funguje všade aj **C** – Ctrl+W by v prehliadači zatvorilo kartu
  (v režime celej obrazovky z menu pauzy hra Ctrl+W zachytí).
- Stíhačka: myš ovláda knipel (dá sa vypnúť v nastaveniach), stredné tlačidlo = rozhliadanie.

## Grafické profily (pauza → Grafický profil)
| Profil | Rozlíšenie | Tiene | Vyhladzovanie | Dohľadnosť | Ostatné |
|---|---|---|---|---|---|
| Nízky | 60 % | vypnuté | nie | 60 % | bez trsov trávy, procedurálne textúry |
| Stredný | 85 % | nízke | MSAA | 80 % | PBR textúry |
| Vysoký (predvolený) | 100 % | stredné (dosah ~150 m) | MSAA | 100 % | PBR textúry, tráva |
| Ultra | 125 % (HiDPI) | vysoké (dosah ~240 m) | MSAA | 125 % | jemný bloom, farebné ladenie |

Automatická kvalita pri dlhodobo nízkom FPS postupne znižuje efekty, dohľadnosť, tiene a rozlíšenie.

## Čas dňa a počasie (pauza)
- Slnko sa pohybuje po dráhe nad Piešťanmi (východ ~5:30, západ ~20:30), pri západe sa obloha
  zafarbí, v noci svieti mesiac, okná a lampy. **Plynúci čas**: 1 herná hodina = 2 minúty.
- Počasie: jasno, polooblačno, zamračené, dážď, hmla. Za dažďa cesty postupne zmoknú (tmavší asfalt,
  kaluže s odrazmi oblohy a svetiel), fasády stmavnú, padajú kvapky, je počuť dážď; po daždi cesty
  pomaly schnú. Vietor hýbe stromami a kríkmi.
- Hmla: viditeľnosť ~200 m, obloha zošedne a splynie s hmlou.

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
