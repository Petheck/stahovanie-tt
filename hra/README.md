# Základňa Kobalt – 3D akčná hra v prehliadači

Celá hra je jeden súbor `index.html` (HTML + CSS + JS). Grafika aj zvuk sú
procedurálne, bez externých assetov. Knižnice `three@0.160.0` a `cannon-es@0.20.0`
sa načítajú cez importmap z `cdn.jsdelivr.net`, takže pri prvom spustení treba internet.

## Spustenie
- Stačí otvoriť `index.html` v Chrome / Edge / Firefox, alebo
- spustiť lokálny server v tomto priečinku: `python -m http.server 8080` → http://localhost:8080

Klikni na „Klikni pre štart“ (zamkne myš a zapne zvuk). **H** = ovládanie, **Esc** = pauza
a nastavenia, **M** = mapa a navigácia, **V** = prvá/tretia osoba, **N** = deň/noc,
**L** = baterka, **E** = otvoriť vráta/bránku, **3/4** = sekera/nožnice, **F9** = obnoviť mapu, **F1** (alebo `) = debug menu.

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
  prerazí, **nožnicami (4)** sa dá prestrihnúť pletivo, **sekerou (3)** rozbiť drevený či živý plot.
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
- **Pohľad z prvej osoby (V)** s modelmi v ruke: puška, pištoľ, sekera, nožnice, baterka (L).
- Hra začína pred **Gymnáziom Pierra de Coubertina** (Námestie SNP); tam sa hráč aj vracia po smrti.
- Mapa má **hranicu** (červená priesvitná stena) – za ňu sa nedá vyjsť ani vyletieť.
- **Vojenská základňa** stojí na mieste piešťanského letiska (dráha v smere 014° ako skutočná,
  posunutá o 140 m, aby Žilinská cesta viedla mimo plotu). **Brána** je na mieste, kde do letiska
  v skutočnosti ústi prístupová cesta od Žilinskej cesty (juhozápadný roh areálu).
  Dráha 1 400 m so svetlami, hangáre, riadiaca veža, heliporty, kasárne, garáže, depo palív,
  strážne veže, plot s ostnatým drôtom, brána so závorou.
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

## Výkon (slabé počítače)
- Mapové dáta sú v stránke komprimované (gzip, ~1 MB) a rozbalí ich prehliadač.
- Predvolene: bez post-processingu, stredné mäkké tiene, vyhladzovanie hrán (MSAA, dá sa vypnúť), rozlíšenie max. 1,5× (HiDPI),
  menej častíc, oblakov a dekorácií, statická geometria sa po nahratí do GPU uvoľní z RAM, minimapa 15× za sekundu, budovy po dlaždiciach s orezaním
  podľa vzdialenosti, kolízne telesá len pre budovy v okolí hráča.
- **Automatická kvalita** (zapnutá v pauze): pri FPS pod 28 postupne vypne efekty, skráti dohľadnosť mesta, zníži tiene
  a rozlíšenie (až na 50 %).

## Poznámky k ovládaniu
- Vo vrtuľníku je **Q/E** otáčanie, preto je **navijak na T** (zadanie malo E pre oboje).
- Kolektív vrtuľníka: po pustení Shift/C drží asistent aktuálnu výšku.
- Namiesto **Ctrl** funguje všade aj **C** – Ctrl+W by v prehliadači zatvorilo kartu
  (v režime celej obrazovky z menu pauzy hra Ctrl+W zachytí).
- Stíhačka: myš ovláda knipel (dá sa vypnúť v nastaveniach), stredné tlačidlo = rozhliadanie.
