// načítavacia obrazovka: postup podľa fáz, čiara podľa percent, prezývka dostupná okamžite
const { open } = require('./run.js');
const OUT = require('path').join(__dirname, '../out') + '/';
(async () => {
  const INIT = `(() => { window.__pctLog = []; const t0 = performance.now(); const hook = () => { const el = document.getElementById('loadpct'), bar = document.getElementById('loadbar'); if (!el) { setTimeout(hook, 5); return; }
    new MutationObserver(() => { window.__pctLog.push([el.textContent, bar ? bar.style.width : '', Math.round(performance.now() - t0), document.getElementById('loadlbl') ? document.getElementById('loadlbl').textContent : '']); }).observe(el, { childList: true, characterData: true, subtree: true }); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook(); })();`;
  process.env.INIT = INIT;
  const { browser, page, errors } = await open({ dpr: 1, w: +process.env.VW || 1280, h: +process.env.VH || 720, noWait: true });
  const shots = [[15, 'load_15'], [45, 'load_45']];
  for (const [p, name] of shots) { await page.waitForFunction((p) => { const e = document.getElementById('loadpct'); return e && parseInt(e.textContent) >= p; }, p, { timeout: 240000 }); await page.screenshot({ path: OUT + name + '.jpg', type: 'jpeg', quality: 85 });
    console.log(name, JSON.stringify(await page.evaluate(() => ({ nickVisible: !!(document.getElementById('nick') && document.getElementById('nick').offsetParent), btn: document.getElementById('startbtn').textContent, loaded: document.getElementById('start').classList.contains('loaded') })))); }
  await page.waitForFunction(() => document.getElementById('start').classList.contains('loaded'), null, { timeout: 300000 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + 'load_ready.jpg', type: 'jpeg', quality: 88 });
  const r = await page.evaluate(() => {
    const L = window.__pctLog, nums = L.map((x) => parseInt(x[0]));
    let seqOK = true, firstBad = null; for (let i = 1; i < nums.length; i++) if (nums[i] < nums[i - 1]) { seqOK = false; firstBad = [nums[i - 1], nums[i]]; break; }
    const barOK = L.every((x) => parseInt(x[1]) === parseInt(x[0]));
    const labels = []; for (const x of L) if (!labels.length || labels[labels.length - 1][1] !== x[3]) labels.push([parseInt(x[0]), x[3], x[2]]);
    return { count: L.length, first: nums[0], last: nums[nums.length - 1], seqOK, firstBad, barOK, totalMs: L.length ? L[L.length - 1][2] : 0, nickVisible: !!(document.getElementById('nick') && document.getElementById('nick').offsetParent), btn: document.getElementById('startbtn').textContent, msg: document.querySelector('#readybox .ok') && document.querySelector('#readybox').offsetParent ? document.querySelector('#readybox').innerText : null, focus: document.activeElement && document.activeElement.id, labels: labels.slice(0, 60).map((x) => x.join('|')).join('  ') };
  });
  console.log(JSON.stringify(r, null, 1));
  require('node:assert/strict')(r.seqOK && r.barOK && r.last===100);
  // klik mimo tlačidla nevstúpi, tlačidlo áno
  await page.fill('#nick', 'Tester');
  await page.mouse.click(30, 30); await page.waitForTimeout(300);
  const before = await page.evaluate(() => window.__game.started);
  await page.click('#startbtn'); await page.waitForTimeout(500);
  console.log('start', JSON.stringify(await page.evaluate((b) => ({ clickedOutsideStarted: b, started: window.__game.started, hidden: document.getElementById('start').classList.contains('hidden') }), before)));
  console.log('ERR', errors.filter((e) => !e.includes('GPU stall') && !e.includes('KHR') && !e.includes('404') && !e.includes('pointer')).slice(0, 5).join('\n').slice(0, 800));
  await browser.close();
})();
