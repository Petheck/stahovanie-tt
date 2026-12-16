const { open } = require('./run.js');
(async () => {
  const { browser, page } = await open({ dpr: 1 });
  const cdp = await browser.newBrowserCDPSession();
  await page.click('#start'); await page.waitForFunction(() => window.__game && window.__game.pbrState !== 'loading', null, { timeout: 200000 });
  const dump = async (label) => {
    const events = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...e.value));
    const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { traceConfig: { includedCategories: ['disabled-by-default-memory-infra'], memoryDumpConfig: { triggers: [] } }, transferMode: 'ReportEvents' });
    await cdp.send('Tracing.requestMemoryDump', { deterministic: false, levelOfDetail: 'detailed' }).catch((e) => console.log('dumpErr', e.message));
    await cdp.send('Tracing.end'); await done;
    const out = {};
    for (const ev of events) {
      if (ev.ph !== 'v' || !ev.args || !ev.args.dumps || !ev.args.dumps.allocators) continue;
      const A = ev.args.dumps.allocators;
      for (const k of Object.keys(A)) { if (k.split('/').length > 2) continue; const sz = A[k].attrs && A[k].attrs.size; if (!sz) continue; const v = parseInt(sz.value, 16) / 1e6; if (v > 20) out[ev.pid + ':' + k] = Math.round(v); else if (k === 'malloc' || k === 'v8' || k === 'partition_alloc') out[ev.pid + ':' + k] = Math.round(v); }
    }
    console.log(label, JSON.stringify(out));
  };
  await dump('start');
  for (let i = 0; i < 3; i++) await page.evaluate(() => { const g = window.__game; g.testMode = true; for (let t = 0; t < 120; t++) { g.frame(1 / 60); g.input.endFrame(); } });
  await dump('after6s');
  await browser.close();
})();
