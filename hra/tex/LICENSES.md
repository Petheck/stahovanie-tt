# Textúry – zdroje a licencie

Textúry v prvej tabuľke pochádzajú z **ambientCG** (https://ambientcg.com) a sú pod licenciou
**CC0 1.0 Universal** (public domain, použiteľné aj komerčne, bez povinnej atribúcie – uvádzame ju dobrovoľne).
Upravené: zmenšené, skomprimované, mapy AO (R) a drsnosti (G) zlúčené do `*_orm.jpg`; omietka a strešná
krytina prevedené do odtieňov sivej (farbu dostáva každá budova zvlášť).

| Súbor | Asset | Odkaz |
|---|---|---|
| road_* | Road012A | https://ambientcg.com/view?id=Road012A |
| plaster_* | Plaster001 | https://ambientcg.com/view?id=Plaster001 |
| walk_* | PavingStones128 | https://ambientcg.com/view?id=PavingStones128 |
| cobble_* | PavingStones151 | https://ambientcg.com/view?id=PavingStones151 |
| roof_* | RoofingTiles012A | https://ambientcg.com/view?id=RoofingTiles012A |
| grass_* | Grass004 | https://ambientcg.com/view?id=Grass004 |
| concrete_* | Concrete042A | https://ambientcg.com/view?id=Concrete042A |

## Vegetácia (vložená priamo v index.html)
Zdroj **Poly Haven** (https://polyhaven.com), licencia **CC0**. Z textúr modelov sme zložili vlastné atlasy
(listy z *tree_small_02*, ihličie a kôra z *fir_tree_01*, trsy trávy z *grass_medium_01*); drobné rastliny sú
vyrenderované do obrázkov z 3D skenov *dandelion_01, celandine_01, nettle_plant, weed_plant_02, shrub_sorrel_01,
shrub_03, periwinkle_plant, flower_ursinia, flower_gazania, flower_empodium, flower_heliophila, fern_02, shrub_02*.
Kôra brezy je procedurálna (vlastná).

## Poškodené povrchy
Pôvodné 1K JPG z [Poly Haven](https://polyhaven.com/license), licencia **CC0 1.0**.
Súbory bez prípony za názvom materiálu obsahujú farbu, `_n` je normálová mapa OpenGL.

- [cracked_concrete](https://polyhaven.com/a/cracked_concrete)
- [cracked_concrete_02](https://polyhaven.com/a/cracked_concrete_02)
- [damaged_plaster](https://polyhaven.com/a/damaged_plaster)
- [rough_plaster_broken](https://polyhaven.com/a/rough_plaster_broken)

## KTX2 a Basis Universal

Súbory `cracked_concrete.ktx2`, `cracked_concrete_02.ktx2`, `damaged_plaster.ktx2` a `rough_plaster_broken.ktx2` sú komprimované kópie rovnomenných farebných máp vyššie. Rovnaké licencie platia aj pre tieto verzie.

`basis_transcoder.js` a `basis_transcoder.wasm` sú nezmenené súbory Basis Universal od Binomial z adresára `examples/jsm/libs/basis` balíka Three.js 0.160.0. Licencia Apache 2.0 je priložená v `basis-LICENSE.txt`. Zdrojový projekt je https://github.com/BinomialLLC/basis_universal.
