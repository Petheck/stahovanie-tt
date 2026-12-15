# Základňa Kobalt – 3D akčná hra v prehliadači

Celá hra je jeden súbor `index.html` (HTML + CSS + JS). Grafika aj zvuk sú
procedurálne, bez externých assetov. Knižnice `three@0.160.0` a `cannon-es@0.20.0`
sa načítajú cez importmap z `cdn.jsdelivr.net`, takže pri prvom spustení treba internet.

## Spustenie
- Stačí otvoriť `index.html` v Chrome / Edge / Firefox, alebo
- spustiť lokálny server v tomto priečinku: `python -m http.server 8080` → http://localhost:8080

Klikni na „Klikni pre štart“ (zamkne myš a zapne zvuk). **H** = ovládanie, **Esc** = pauza
a nastavenia, **F1** (alebo `) = debug menu.

## Obsah
- Nekonečný terén (posúvaná zem so zarovnaným UV, deterministické dekorácie v chunkoch 120 m),
  floating origin pri vzdialenosti > 2 km, obloha, hmla, mäkké tiene sledujúce hráča.
- Vojenská základňa 1 600 × 1 000 m: dráha 1 400 m so značením a svetlami, rolovacia dráha,
  3 hangáre (jeden otvorený so stíhačkou), riadiaca veža s radarom, heliporty, kasárne,
  administratívna budova, garáže, depo palív, kontajnery, strážne veže, plot s ostnatým drôtom,
  brána so závorou. Všetko s kolíziami.
- Hráč pešo (puška, pištoľ, padák), džíp s guľometom, tank, stíhačka s vlastnou aerodynamikou,
  transportný tandemový vrtuľník s navijakom, útočný vrtuľník (AI aj hrateľný cez debug).
- Nepriatelia, 5-hviezdičková hľadanosť s vlnami (vojaci → džípy → tank → vrtuľník → stíhačky).
- Mestečko **Bralovce** (západne od základne): hlavná ulica s obchodmi, paneláky, kostol, mestský
  úrad, námestie s fontánou, park, domy, pouličné osvetlenie. Chodia v ňom obyvatelia, ktorí pri
  streľbe a výbuchoch utekajú a dajú sa postreliť (zabitie zvýši hľadanosť).
- Premávka: civilné autá jazdia po diaľnici, cez kruhový objazd a okruhom po meste, zastavia pred
  prekážkou alebo chodcom. Auto sa dá ukradnúť (F) – vodič vystúpi a uteká.
- Diaľnica vedie z mesta na východ a končí v tuneli v horách. Tajná základňa nemá vlastnú diaľnicu –
  vedie k nej len nenápadný zjazd „Lesná správa – služobná cesta“ a lesná cesta cez hustý les;
  brána je bez názvu („Objekt 7 · Súkromný pozemok“).
- Grafika: podrobné modely vozidiel a vojakov, procedurálne normálové mapy (betón, plech,
  asfalt, panely), stromy a tráva, post-processing (bloom, MSAA, farebné ladenie, vinetácia –
  dá sa vypnúť v nastaveniach pauzy).

## Poznámky k ovládaniu
- Vo vrtuľníku je **Q/E** otáčanie, preto je **navijak na T** (zadanie malo E pre oboje).
- Kolektív vrtuľníka: po pustení Shift/C drží asistent aktuálnu výšku.
- Namiesto **Ctrl** funguje všade aj **C** – Ctrl+W by v prehliadači zatvorilo kartu
  (v režime celej obrazovky z menu pauzy hra Ctrl+W zachytí).
- Stíhačka: myš ovláda knipel (dá sa vypnúť v nastaveniach), stredné tlačidlo = rozhliadanie.
