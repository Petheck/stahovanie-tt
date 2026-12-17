# Autobus MHD – mestský midibus (podľa fotiek používateľa)

**V hre je zapojený**: model je v `hra/dev/src/098u0_citybus.js` (`CITYBUS`). Pre autobusy MHD ho používa `Car.prototype.buildBus`
v `098u_bus.js`. Súbor `autobus_model.js` je jeho kópia na prezeranie. Fotky predlohy sú v `foto/`,
porovnanie s fotkami, štúdiové pohľady a zábery z hry sú v `nahlady/`.

## Ako je postavený
- **Karoséria** je jedna hladká plocha z vodorovných rezov:
  - zaoblené rohy (vpredu R 0,40 m, vzadu 0,28 m), oblá hrana strechy (R 0,24 m), jemne vypuklé čelo v pôdoryse,
  - zastrčený spodok nárazníka, mierne sklonené čelné sklo, štítok strechy nad sklom, horná časť bokov mierne naklonená dovnútra,
  - rozmery: 9,6 × 2,42 × 3,0 m.
- **Potlač** je textúra (farba, drsnosť a kovovosť), vypočítaná priamo z tvaru, preto nemá švy. Okraje sú vyhladené.
  - Lak je tyrkysový. Pod čelným sklom je čierny pás a pod ním strieborný „úsmev“.
  - Kryty svetiel majú tvar slzy, sú mierne vyvýšené a majú tmavšie vnútro.
  - Na boku je čierny pás okien, biely šikmý oblúk za prednou nápravou (cez pás okien až po strechu), oranžová linka,
    ryha pod oknami, revízne dvierka a vetranie motora.
- **Okná, čelné a zadné sklo** sú skutočné otvory s tónovaným sklom. Za nimi je interiér: sedadlá, žlté madlá,
  stropné svetlá, stanovište vodiča a siluety cestujúcich. Interiér v noci svieti (`CITYBUS.setInterior`).
- **Dvere** vpravo: predné dvojkrídlové s tyrkysovou „šošovkou“ a modrou značkou, stredné dvojkrídlové.
  Krídla sa vysúvajú a posúvajú (`busDoors`).
- **Ďalšie diely**:
  - dvojité okrúhle svetlá v krytoch, hmlovky, zadné svetlá, obrysové svetlá a odrazky,
  - spätné zrkadlá ako „rožky“ (držiak s otvorom, veľká hlava), stierače,
  - klimatizácia vo farbe karosérie, podbehy s čiernou vložkou,
  - kolesá s oceľovým diskom s 10 otvormi, nábojom a maticami.
- **Výkon**: geometrie a materiály zdieľajú všetky autobusy, vlastné majú len LED tabule. Karoséria so sklom má asi 34,5 tisíc trojuholníkov.
  Model sa postaví raz pri načítaní hry, asi za 0,25 s.
- Logá, nápisy a skutočná ŠPZ prevádzkovateľa zámerne nie sú (fiktívne mesto). Na značke je fiktívne číslo.
