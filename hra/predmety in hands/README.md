# Predmety v rukách

Každý očíslovaný priečinok patrí jednému vzhľadu z výberu postáv. Obsahuje obrázok `nahlad.jpg`, parametre `profil.json` a šesť 3D scén s animáciou.

| Súbor | Kláves | Pohyb |
| --- | --- | --- |
| rifle.gltf | 1 | AK, podopretie predpažbia ľavou rukou a spätný ráz |
| pistol.gltf | 2 | Pištoľ, obojručný úchop a pohyb záveru |
| knife.gltf | 3 | Zvislý úchop, náprah, rez zľava doprava, spätný rez doľava a návrat |
| fist.gltf | 5 | Zovretie prstov a úder |
| torch.gltf | 6 | Baterka v pravej ruke |
| vodka.gltf | 7 | Zdvihnutie fľaše pravou rukou a napitie |

Pri prenose ponechaj priečinok `data` vedľa očíslovaných priečinkov. Scény glTF odkazujú na spoločné binárne dáta vrátane textúr. Číselný prefix binárneho súboru označuje prvý profil, pri ktorom vznikol. Rovnaké bloky sa ukladajú iba raz. V Blenderi použi import glTF 2.0 a spusti časovú os. Pohľad je navrhnutý pre kameru v počiatku smerom po osi −Z s vertikálnym zorným uhlom 75°.

## Model a pohyb

Hra používa dáta z `rig.js`, animáciu z `ruky.js` a profil zvolenej postavy. Pri hraní sa 84 scén glTF nesťahuje. Všetkých 14 profilov používa spoločný model ruky z dodaného FBX Agent ULP. Šírka dlane, dĺžka prstov, odtieň kože, rukávy a doplnky sa menia podľa profilu. Mapy farby, normál a lesku pochádzajú z dodaného modelu Michael De Santa 2025. Hra dopĺňa póry, jemné škvrny na predlaktí a mäkké bočné svetlo. V externých prehliadačoch sa vlastný shader hry nepoužíva.

Každá ruka má 17 kostí vrátane dlane, zápästia a troch článkov na každom prste. Kĺby sa otáčajú okolo pôvodných bodov z FBX. Prsty sa pri zovretí päste zatvárajú postupne. Pri úchope sa ich uhly odvodzujú z dĺžok článkov a približného eliptického prierezu predmetu. Palec a ukazovák pri spúšti majú samostatné polohy. Tento výpočet nesimuluje stlačenie mäkkého tkaniva ani presné kolízie so všetkými detailmi predmetu.

Exporty zachytávajú krátke ukážky úchopov a neobsahujú telo postavy ani hernú logiku. Hra navyše riadi voľný pohyb, mierenie, nabíjanie, zásah, striedanie strán, nohy, kameru a prenos úderu do multiplayeru.

## Opätovné zostavenie

Hotový `rig.js` je súčasťou projektu. Ak potrebuješ znova spracovať pôvodné modely, v tomto priečinku spusti nasledujúci príkaz pre Blender 4.3. Rozbalené adresáre `gta-v-agent-ulp/source` a `gta-v-michael-de-santa-2025/textures` musia byť v zadanom adresári.

```sh
blender -b --disable-autoexec -P rig.py -- /cesta/k/rozbalenym/modelom
```

V `hra/dev` spusti príkazy s dostupným Playwrightom, Chromiom a Three.js 0.160. Premenné GAME_MODULES a CHROMIUM môžu ukazovať na vlastný adresár node_modules a spustiteľný súbor prehliadača.

```sh
bash build.sh
node "../predmety in hands/export.cjs"
node test/handAssets.js
node test/hands.js
```
