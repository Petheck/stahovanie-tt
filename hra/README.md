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
- Civilné autá „Orion GT“ (parkovisko pri administratíve, benzínka) – dajú sa ukradnúť a riadiť.
- Pred základňou (3,7 km po prístupovej ceste na juh) diaľnica s benzínkou, billboardom,
  pouličným osvetlením a domami. Na základni vojenské nákladiaky, poľný tábor so stanmi
  a maskovacou sieťou, vodojem, radarová kupola, satelitná anténa, protilietadlové stanovištia.
- Grafika: podrobné modely vozidiel a vojakov, procedurálne normálové mapy (betón, plech,
  asfalt, panely), stromy a tráva, post-processing (bloom, MSAA, farebné ladenie, vinetácia –
  dá sa vypnúť v nastaveniach pauzy).

## Poznámky k ovládaniu
- Vo vrtuľníku je **Q/E** otáčanie, preto je **navijak na T** (zadanie malo E pre oboje).
- Kolektív vrtuľníka: po pustení Shift/C drží asistent aktuálnu výšku.
- Namiesto **Ctrl** funguje všade aj **C** – Ctrl+W by v prehliadači zatvorilo kartu
  (v režime celej obrazovky z menu pauzy hra Ctrl+W zachytí).
- Stíhačka: myš ovláda knipel (dá sa vypnúť v nastaveniach), stredné tlačidlo = rozhliadanie.
