# Autobus MHD – mestský midibus (podľa fotiek používateľa)

Model nahradil predošlý 12 m autobus. **V hre je zapojený**: `hra/dev/src/098u_bus.js`, funkcia `Car.prototype.buildBus`.
`autobus_model.js` je jej kópia na prezeranie. Fotky predlohy sú v `foto/`, záber z hry v `nahlady/`.

- Rozmery: dĺžka 9,6 m, šírka 2,42 m, výška 3,1 m. Fyzikálny box je 2,42 × 2,6 × 9,6 m (`06_vehicles.js`), nápravy sú na z = −2,7 a +2,75 m.
- Lak a výbava: tyrkysový lak, čierny pás okien so stĺpikmi, biely šikmý pruh pri prednej náprave a na hrane strechy,
  oranžová linka, oblé čelo so strieborným „úsmevom“ pod sklom, dvojité okrúhle svetlá v striebornom ráme,
  čierny horný pás predného skla s LED tabuľou, spätné zrkadlá ako „rožky“, predné a stredné dvojkrídlové dvere vpravo,
  klimatizácia na streche.
- Dvere (`busDoorZ = [-4.1, 0.95]`) používa aj MHD: výstup a nástup cestujúcich.
- Logá, nápisy a skutočné ŠPZ prevádzkovateľa zámerne nie sú (hra je fiktívne mesto). Na značke je fiktívne číslo.
