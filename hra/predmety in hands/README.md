# Predmety v rukách

Každý očíslovaný priečinok patrí jednému vzhľadu z výberu postáv. Obsahuje obrázok `nahlad.jpg`, parametre `profil.json` a šesť 3D scén s animáciou.

| Súbor | Kláves | Pohyb |
| --- | --- | --- |
| rifle.gltf | 1 | AK, podopretie predpažbia ľavou rukou a spätný ráz |
| pistol.gltf | 2 | Pištoľ, obojručný úchop a pohyb záveru |
| knife.gltf | 3 | Švih pravou rukou a stiahnutie ľavej ruky |
| fist.gltf | 5 | Zovretie prstov a úder |
| torch.gltf | 6 | Baterka v pravej ruke |
| vodka.gltf | 7 | Zdvihnutie fľaše pravou rukou a napitie |

Pri prenose ponechaj priečinok `data` vedľa očíslovaných priečinkov. Scény glTF odkazujú na spoločné binárne dáta vrátane textúr. Číselný prefix binárneho súboru označuje prvý profil, pri ktorom vznikol. Rovnaké bloky sa ukladajú iba raz. V Blenderi použi import glTF 2.0 a spusti časovú os. Pohľad je navrhnutý pre kameru v počiatku smerom po osi −Z s vertikálnym zorným uhlom 75°.

Hra zostavuje ruky priamo z `ruky.js` a profilov, preto pri hraní nesťahuje 84 exportov. Tvar dlane, dĺžky článkov, tón kože, rukávy a doplnky sú odvodené z vizuálu postáv. Prsty pri údere interpolujú medzi otvorenou a zatvorenou polohou. Voľný pohyb, mierenie, nabíjanie, zásah, striedanie strán, nohy, kamera a prenos úderu do multiplayeru sú riadené hrou. Exporty sú samostatné ukážky úchopov a neobsahujú telo postavy ani hernú logiku. Materiály závislé od shaderov hry môžu v externých prehliadačoch vyzerať inak.

## Opätovné zostavenie

V `hra/dev` spusti príkazy s dostupným Playwrightom, Chromiom a Three.js 0.160. Premenné GAME_MODULES a CHROMIUM môžu ukazovať na vlastný adresár node_modules a spustiteľný súbor prehliadača.

```sh
bash build.sh
node "../predmety in hands/export.cjs"
node test/handAssets.js
node test/hands.js
```
