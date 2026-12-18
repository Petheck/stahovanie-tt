// porovnanie dvoch meraní bench.js: node test/benchcmp.js base opt  → tabuľka so zmenou v percentách
const fs = require('fs'), path = require('path');
const [A, B] = process.argv.slice(2).map((l) => JSON.parse(fs.readFileSync(path.join(__dirname, '../out/bench_' + l + '.json'))));
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const pct = (a, b) => ((b - a) / a * 100).toFixed(0).replace(/^(?=\d)/, '+') + ' %';
const row = (name, a, b, unit = '') => console.log(name.padEnd(52), String(+a.toFixed(1)).padStart(9) + unit, '→', String(+b.toFixed(1)).padStart(9) + unit, '  ', pct(a, b));
const m = (o) => {
  const enterFirst = o.enter.map((e) => e.first), drv = o.driveRender, vw = o.views.flatMap((v) => v.r);
  return {
    load: o.tLoad / 1000,
    sFirst: o.startFirst.logic + o.startFirst.js, sCalls: o.startFirst.calls,
    sP95: o.start.p95, sMax: o.start.max,
    walkJs: o.walkFull.js, walkCalls: o.walkFull.calls, walkTris: o.walkFull.tris / 1e6,
    enterCalls: avg(enterFirst.map((x) => x.calls)), enterTris: avg(enterFirst.map((x) => x.tris)) / 1e6, enterJs: avg(enterFirst.map((x) => x.js)),
    drvJs: avg(drv.map((x) => x.js)), drvCalls: avg(drv.map((x) => x.calls)), drvTris: avg(drv.map((x) => x.tris)) / 1e6,
    drvAvg: o.drive.avg, drvP95: o.drive.p95, drvHitch: o.drive.hitches,
    vwJs: avg(vw.map((x) => x.js)), vwCalls: avg(vw.map((x) => x.calls)), vwTris: avg(vw.map((x) => x.tris)) / 1e6,
  };
};
const a = m(A), b = m(B);
console.log('meranie'.padEnd(52), A.label.padStart(10), '  ', B.label.padStart(10));
row('Načítanie (headless, s)', a.load, b.load);
row('Štart: 1. snímka (logika + príprava kreslenia, ms)', a.sFirst, b.sFirst);
row('Štart: kreslenia v 1. snímke', a.sCalls, b.sCalls);
row('Štart: logika 95. percentil (ms)', a.sP95, b.sP95);
row('Chôdza: príprava kreslenia snímky (ms)', a.walkJs, b.walkJs);
row('Chôdza: kreslení (draw calls)', a.walkCalls, b.walkCalls);
row('Chôdza: trojuholníky (mil.)', a.walkTris, b.walkTris);
row('Nástup do auta: kreslení v 1. snímke', a.enterCalls, b.enterCalls);
row('Nástup do auta: trojuholníky (mil.)', a.enterTris, b.enterTris);
row('Jazda: príprava kreslenia snímky (ms)', a.drvJs, b.drvJs);
row('Jazda: kreslení (draw calls)', a.drvCalls, b.drvCalls);
row('Jazda: trojuholníky (mil.)', a.drvTris, b.drvTris);
row('Jazda: logika 95. percentil (ms)', a.drvP95, b.drvP95);
row('Jazda: počet zásekov logiky', a.drvHitch, b.drvHitch);
row('Pevné pohľady: príprava kreslenia (ms)', a.vwJs, b.vwJs);
row('Pevné pohľady: kreslení', a.vwCalls, b.vwCalls);
row('Pevné pohľady: trojuholníky (mil.)', a.vwTris, b.vwTris);
