# Predmety z kolesa – realistické modely (nôž, vodka, baterka)

Tento priečinok obsahuje **hotové 3D modely** troch predmetov z kolesa (Tab). Modely sú urobené
1:1 podľa predlôh v `predlohy/`. Hra používa tieto modely cez `hra/dev/build.sh`. Úchopy a animácie sú v [priečinku postáv](../predmety%20in%20hands/README.md).

## Obsah
| súbor | čo to je |
|---|---|
| `predmety.js` | modul s modelmi: `ITEMS.knife()`, `ITEMS.vodka()`, `ITEMS.torch()` – každý vráti `THREE.Group` |
| `nahlad.js` | Playwright skript: vyrenderuje modely pod uhlom predlôh (aj 3D pohľady) |
| `predlohy/` | obrázky od používateľa (nôž `noz.png`, vodka `vodka.png`, baterka `baterka.webp`) |
| `nahlady/` | porovnania predloha (vľavo) a model (vpravo), `3d_pohlady.png` z iných uhlov |
| `nastroje/` | jednorazové Python skripty, ktorými sa merali obrysy a profily (OpenCV, numpy, PIL) – len dokumentácia |

## Modely (jednotky: metre, všetko procedurálne – geometria + canvas textúry, žiadne externé súbory)
- **Nôž** – `ITEMS.knife({ step })`: obrys a rukoväť nameraný z alfa kanála predlohy (1 px = 0,52 mm, dĺžka ~30 cm).
  Čepeľ má skutočnú hrúbku 5 mm: tanto hrot, plochý výbrus, stupeň na ostrí, žliabok, zuby na chrbte, záštitu s otvorom,
  zárezy na palec. Strenky rukoväte sú vankúšové, s G10 textúrou. Skrutky, zelený bodík a leptaný znak sú tiež modelované.
  Rám: hrot je v **-X**, chrbát v **+Y**, hrúbka v osi Z, počiatok v strede rukoväte. `step` (mm, predvolene 0,62) určuje
  hustotu siete. Pre hru stačí 1,0–1,2 (asi 3× menej trojuholníkov). `userData.raw` obsahuje vnútorné skupiny pre náhľad.
- **Vodka** – `ITEMS.vodka()`: profil fľaše nameraný z predlohy (1 px = 0,58 mm, výška ~29 cm, objem ~0,5 l), os Y, dno v y = 0.
  Obsahuje sklo s lomom (`transmission`), stmavené okraje, priehľadnú etiketu nakreslenú v canvase
  (medailón, NICOLAUS v oblúku, Extra Jemná, vločka, medaily, VODKA, červený pás), modrý vrúbkovaný uzáver,
  striebornú objímku s reliéfom a reliéf NICOLAUS na dne.
- **Baterka** – `ITEMS.torch()`: profil z fotky po korekcii perspektívy (dĺžka ~23 cm, telo Ø 31 mm, hlava Ø 43 mm), os Y,
  hlava (šošovka) v **+Y**, počiatok v strede. Obsahuje vrúbkovanie (normal map + maska v shaderi), frézovanú plôšku,
  rebrá na hlave, červený prstenec, zúbkovaný rámik so šošovkou, reflektorom a LED a fazetovú koncovku.

## Náhľad / test
```bash
cd hra/dev && npm install          # three@0.160 (alebo GAME_MODULES=<cesta k node_modules s three@0.160>)
node ../predmety/nahlad.js          # PNG do hra/dev/out/ (item_knife.png, item_vodka.png, item_torch.png)
OPT='{"suffix":"_3d","knife":{"show":1,"rx":0.35,"ry":0.55,"cd":1.15}}' node ../predmety/nahlad.js knife   # 3D pohľad
```

## Poznámky
- Etiketa vodky je skutočná značka (Nicolaus) 1:1 na želanie používateľa. Ak bude hra verejná, zváž upravené meno,
  podobne ako Piešťany → Pieščany.
- Na predlohy sa porovnávalo pri štúdiovom svetle (RoomEnvironment). V nočnom meste budú odrazy iné.
