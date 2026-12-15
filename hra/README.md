# Základňa Kobalt – 3D akčná hra v prehliadači

Celá hra je jeden súbor `index.html` (HTML + CSS + JS). Grafika aj zvuk sú
procedurálne, bez externých assetov. Knižnice `three@0.160.0` a `cannon-es@0.20.0`
sa načítajú cez importmap z `cdn.jsdelivr.net`, takže pri prvom spustení treba internet.

## Spustenie
- Stačí otvoriť `index.html` v Chrome / Edge / Firefox, alebo
- spustiť lokálny server v tomto priečinku: `python -m http.server 8080` → http://localhost:8080

Klikni na „Klikni pre štart“ (zamkne myš a zapne zvuk). **H** = ovládanie, **Esc** = pauza
a nastavenia, **M** = mapa a navigácia, **F9** = obnoviť mapu, **F1** (alebo `) = debug menu.

## Obsah
- Hra sa odohráva v **skutočných Piešťanoch**. Ulice, rieka Váh, Sĺňava, kanály, parky,
  stromy a pôdorysy viac ako 20 000 budov sú vygenerované z mapových údajov
  (Overture Maps / © prispievatelia OpenStreetMap, licencia ODbL). Budovy majú **skutočné pôdorysy**
  (aj s vnútroblokmi), výšku podľa počtu podlaží alebo odhadu podľa typu, rodinné domy sedlové
  a valbové strechy s komínmi, bytovky a obchody ploché strechy s atikou a strojovňami. Fasády sú
  zafarbené realistickými omietkami (krémová, béžová, biela, okrová), so sivým soklom, okná majú
  rámy, parapety a občas záclony; zateplené paneláky majú farebné pásy. Škridlové strechy majú
  rady škridiel, ploché strechy štrk. Okná podľa typu budovy (výklady v obchodoch, pásy v halách).
  Ulice majú chodníky, stredové a okrajové čiary, priechody pre chodcov, zábradlia na mostoch
  a pouličné lampy; pri domoch sú záhrady so stromami. Vpravo dole sa zobrazuje názov ulice.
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
- Predvolene: bez post-processingu, nízke tiene, bez MSAA, rozlíšenie max. 1× (bez HiDPI),
  menej častíc, oblakov a dekorácií, minimapa 15× za sekundu, budovy po dlaždiciach s orezaním
  podľa vzdialenosti, kolízne telesá len pre budovy v okolí hráča.
- **Automatická kvalita** (zapnutá v pauze): pri FPS pod 28 postupne vypne efekty, skráti dohľadnosť mesta, zníži tiene
  a rozlíšenie (až na 50 %).

## Poznámky k ovládaniu
- Vo vrtuľníku je **Q/E** otáčanie, preto je **navijak na T** (zadanie malo E pre oboje).
- Kolektív vrtuľníka: po pustení Shift/C drží asistent aktuálnu výšku.
- Namiesto **Ctrl** funguje všade aj **C** – Ctrl+W by v prehliadači zatvorilo kartu
  (v režime celej obrazovky z menu pauzy hra Ctrl+W zachytí).
- Stíhačka: myš ovláda knipel (dá sa vypnúť v nastaveniach), stredné tlačidlo = rozhliadanie.
