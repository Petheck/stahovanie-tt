/* ═══════════════════════════════════════════════
   Sťahovanie Trnava — interakcie
   ═══════════════════════════════════════════════ */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  const $  = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const eur = n => new Intl.NumberFormat('sk-SK', { maximumFractionDigits: 0 }).format(Math.round(n)) + ' €';

  /* ─────────── Rok v pätičke ─────────── */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ─────────── Mobilné menu ─────────── */
  const burger = $('#burger');
  const nav = $('#nav');

  function closeNav() {
    if (!nav) return;
    nav.classList.remove('is-open');
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Otvoriť menu');
  }

  if (burger && nav) {
    burger.addEventListener('click', function () {
      const open = nav.classList.toggle('is-open');
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      burger.setAttribute('aria-label', open ? 'Zavrieť menu' : 'Otvoriť menu');
    });
    $$('a', nav).forEach(a => a.addEventListener('click', closeNav));
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });
  }

  /* ─────────── Scroll: hlavička, progress, scrollspy, tlačidlo hore ─────────── */
  const hdr = $('#hdr');
  const progress = $('#progress');
  const totop = $('#totop');
  const navLinks = $$('.nav a');
  const sections = navLinks
    .map(a => $(a.getAttribute('href')))
    .filter(Boolean);

  let ticking = false;
  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop;

    if (hdr) hdr.classList.toggle('is-stuck', y > 8);
    if (totop) totop.classList.toggle('is-on', y > 700);

    if (progress) {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    }

    // aktívna položka menu
    let active = null;
    const line = y + (window.innerHeight * 0.28);
    for (let i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= line) active = sections[i].id;
    }
    navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + active));

    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  if (totop) totop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ─────────── Reveal animácie ─────────── */
  const revealables = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); obs.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealables.forEach(el => io.observe(el));
    // poistka: ak observer z akehokolvek dovodu nezbehne, obsah aj tak zobrazime
    setTimeout(() => {
      if (!document.querySelector('.reveal.in')) revealables.forEach(el => el.classList.add('in'));
    }, 2500);
  } else {
    revealables.forEach(el => el.classList.add('in'));
  }

  /* ─────────── Počítadlá ─────────── */
  function runCounter(el) {
    const to = parseFloat(el.dataset.to);
    const from = to > 1900 ? to - 26 : 0;   // roky nerátame od nuly
    const dur = 1400;
    const t0 = performance.now();
    function step(t) {
      const p = Math.min((t - t0) / dur, 1);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(from + (to - from) * e).toString();
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  const counters = $$('.count');
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries, obs) => {
      entries.forEach(en => { if (en.isIntersecting) { runCounter(en.target); obs.unobserve(en.target); } });
    }, { threshold: 0.5 });
    counters.forEach(el => cio.observe(el));
  }

  /* ═══════════════════════════════════════════
     KALKULAČKA
     ═══════════════════════════════════════════ */
  const SCOPES = {
    byt: [
      { t: 'Garsónka alebo 1-izbový byt', h: 3 },
      { t: '2-izbový byt',                h: 4 },
      { t: '3-izbový byt',                h: 5 },
      { t: '4-izbový a väčší byt',        h: 6 },
      { t: 'Rodinný dom',                 h: 8 }
    ],
    firma: [
      { t: 'Menšia kancelária (do 5 ľudí)', h: 4 },
      { t: 'Prevádzka alebo predajňa',      h: 6 },
      { t: 'Archív alebo sklad',            h: 7 },
      { t: 'Výrobná hala',                  h: 10 }
    ],
    vypratanie: [
      { t: 'Pivnica, povala alebo garáž',  h: 3 },
      { t: 'Byt alebo menší priestor',     h: 5 },
      { t: 'Celý dom alebo pozostalosť',   h: 8 }
    ],
    kus: [
      { t: '1 – 3 kusy nábytku',                 h: 2 },
      { t: 'Spotrebič (práčka, chladnička)',     h: 2 },
      { t: 'Sedačka, skriňa alebo posteľ',       h: 2.5 },
      { t: 'Nákup z e-shopu alebo z bazáru',     h: 2 }
    ]
  };

  const RATE   = { 1: 39, 2: 55, 3: 69, 4: 83 };
  const KM     = 0.70;
  const FLOOR  = 8;
  const EXTRAS = {
    'c-x-montaz':     { t: 'Demontáž a montáž nábytku', p: 40 },
    'c-x-material':   { t: 'Baliaci materiál',          p: 35 },
    'c-x-likvidacia': { t: 'Likvidácia a zberný dvor',  p: 60 },
    'c-x-klavir':     { t: 'Klavír alebo trezor',       p: 150 }
  };
  const MIN_PRICE = 90;

  const cForm = $('#calc-form');
  let crew = 2;
  let lastCalc = null;

  if (cForm) {
    const svc    = $('#c-service');
    const scope  = $('#c-scope');
    const kmIn   = $('#c-km');
    const kmOut  = $('#c-km-out');
    const rowsEl = $('#calc-rows');

    function fillScopes() {
      const list = SCOPES[svc.value] || SCOPES.byt;
      scope.innerHTML = '';
      list.forEach((s, i) => {
        const o = document.createElement('option');
        o.value = i; o.textContent = s.t;
        scope.appendChild(o);
      });
      scope.value = Math.min(1, list.length - 1);
    }

    function compute() {
      const list  = SCOPES[svc.value] || SCOPES.byt;
      const sc    = list[parseInt(scope.value, 10)] || list[0];
      const hours = sc.h;
      const rate  = RATE[crew];
      const km    = parseInt(kmIn.value, 10);

      const fa = $('#c-lift-a').checked ? 0 : parseInt($('#c-floor-a').value, 10);
      const fb = $('#c-lift-b').checked ? 0 : parseInt($('#c-floor-b').value, 10);
      const floors = fa + fb;

      const rows = [];
      const labour = rate * hours;
      rows.push({ t: crew + '× sťahovák a dodávka · ' + hours + ' h', v: eur(labour) });

      const kmFee = km * KM;
      rows.push({ t: km === 0 ? 'Doprava v rámci Trnavy' : 'Doprava · ' + km + ' km', v: km === 0 ? 'v cene' : eur(kmFee) });

      const floorFee = floors * FLOOR;
      if (floors > 0) rows.push({ t: 'Poschodia bez výťahu · ' + floors + '×', v: eur(floorFee) });

      let extrasFee = 0;
      Object.keys(EXTRAS).forEach(id => {
        if ($('#' + id).checked) {
          extrasFee += EXTRAS[id].p;
          rows.push({ t: EXTRAS[id].t, v: 'od ' + eur(EXTRAS[id].p) });
        }
      });

      let total = labour + kmFee + floorFee + extrasFee;

      const weekend = $('#c-x-vikend').checked;
      if (weekend) {
        const fee = total * 0.15;
        rows.push({ t: 'Víkend, sviatok alebo večer · +15 %', v: eur(fee) });
        total += fee;
      }

      let minApplied = false;
      if (total < MIN_PRICE) { total = MIN_PRICE; minApplied = true; }

      const lo = Math.round(total * 0.92 / 5) * 5;
      const hi = Math.round(total * 1.12 / 5) * 5;

      $('#calc-lo').textContent = lo;
      $('#calc-hi').textContent = hi;
      $('#calc-sub').textContent = minApplied
        ? 'uplatnená minimálna cena zákazky ' + MIN_PRICE + ' €'
        : 'vrátane DPH, bez skrytých poplatkov';

      rowsEl.innerHTML = '';
      rows.forEach(r => {
        const li = document.createElement('li');
        li.innerHTML = '<span></span><b></b>';
        li.children[0].textContent = r.t;
        li.children[1].textContent = r.v;
        rowsEl.appendChild(li);
      });
      const tot = document.createElement('li');
      tot.className = 'is-total';
      tot.innerHTML = '<span>Odhad celkom</span><b></b>';
      tot.children[1].textContent = lo + ' – ' + hi + ' €';
      rowsEl.appendChild(tot);

      lastCalc = {
        service: svc.options[svc.selectedIndex].text,
        scope: sc.t, crew: crew, hours: hours, km: km,
        floors: floors, rows: rows, lo: lo, hi: hi
      };
    }

    // segmentovaný prepínač počtu sťahovákov
    $$('#c-crew button').forEach(b => {
      b.addEventListener('click', function () {
        $$('#c-crew button').forEach(x => x.classList.remove('is-on'));
        this.classList.add('is-on');
        crew = parseInt(this.dataset.v, 10);
        compute();
      });
    });

    kmIn.addEventListener('input', function () {
      kmOut.textContent = this.value === '0' ? 'v Trnave' : this.value + ' km';
      compute();
    });

    svc.addEventListener('change', function () { fillScopes(); compute(); });
    $$('select, input[type=checkbox]', cForm).forEach(el => el.addEventListener('change', compute));

    fillScopes();
    compute();

    /* Prenos výpočtu do kontaktného formulára */
    const sendBtn = $('#calc-send');
    if (sendBtn) {
      sendBtn.addEventListener('click', function () {
        if (!lastCalc) return;
        const msg = $('#f-msg');
        const sel = $('#f-service');
        if (msg) {
          const lines = [
            'Dopyt z kalkulačky na webe:',
            '',
            '• Služba: ' + lastCalc.service,
            '• Rozsah: ' + lastCalc.scope,
            '• Počet sťahovákov: ' + lastCalc.crew,
            '• Odhadovaný čas: ' + lastCalc.hours + ' h',
            '• Vzdialenosť: ' + (lastCalc.km === 0 ? 'v rámci Trnavy' : lastCalc.km + ' km'),
            '• Poschodia bez výťahu: ' + lastCalc.floors,
            '• Orientačná cena podľa kalkulačky: ' + lastCalc.lo + ' – ' + lastCalc.hi + ' €',
            '',
            'Doplňujúce informácie: '
          ];
          msg.value = lines.join('\n');
        }
        if (sel) {
          const map = {
            'Sťahovanie bytu alebo domu': 'Sťahovanie bytu alebo domu',
            'Sťahovanie firmy alebo kancelárie': 'Sťahovanie firmy alebo kancelárie',
            'Vypratávanie a odvoz odpadu': 'Vypratávanie a likvidácia nábytku',
            'Preprava jednotlivých kusov': 'Preprava jednotlivých kusov'
          };
          const want = map[lastCalc.service];
          $$('option', sel).forEach(o => { if (o.text === want) sel.value = o.value || o.text; });
        }
        setTimeout(() => { const n = $('#f-name'); if (n) n.focus({ preventScroll: true }); }, 700);
      });
    }
  }

  /* ═══════════════════════════════════════════
     GALÉRIA / LIGHTBOX
     ═══════════════════════════════════════════ */
  const items = $$('#gallery .gitem');
  const lbox = $('#lbox');
  if (items.length && lbox) {
    const lImg = $('#lbox-img');
    const lCap = $('#lbox-cap');
    let idx = 0;

    function show(i) {
      idx = (i + items.length) % items.length;
      const btn = items[idx];
      lImg.src = btn.dataset.src;
      lImg.alt = btn.dataset.cap || '';
      lCap.textContent = (idx + 1) + ' / ' + items.length + ' · ' + (btn.dataset.cap || '');
    }
    function open(i) {
      show(i);
      lbox.hidden = false;
      document.body.style.overflow = 'hidden';
      $('#lbox-close').focus();
    }
    function close() {
      lbox.hidden = true;
      document.body.style.overflow = '';
      items[idx].focus();
    }

    items.forEach((b, i) => b.addEventListener('click', () => open(i)));
    $('#lbox-close').addEventListener('click', close);
    $('#lbox-prev').addEventListener('click', () => show(idx - 1));
    $('#lbox-next').addEventListener('click', () => show(idx + 1));
    lbox.addEventListener('click', e => { if (e.target === lbox) close(); });
    document.addEventListener('keydown', e => {
      if (lbox.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(idx - 1);
      if (e.key === 'ArrowRight') show(idx + 1);
    });
  }

  /* ─────────── Mapa na kliknutie ─────────── */
  const mapBox = $('#mapbox');
  const mapBtn = $('#mapbox-load');
  if (mapBox && mapBtn) {
    mapBtn.addEventListener('click', function () {
      const f = document.createElement('iframe');
      f.src = mapBox.dataset.src;
      f.title = 'Mapa – Sťahovanie Trnava, Spartakovská 46';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      mapBox.innerHTML = '';
      mapBox.classList.add('is-loaded');
      mapBox.appendChild(f);
    });
  }

  /* ═══════════════════════════════════════════
     KONTAKTNÝ FORMULÁR
     ═══════════════════════════════════════════ */
  const form = $('#contact-form');
  if (form) {
    const MAIL = 'stahovanie.sluzby.preprava@gmail.com';

    function setErr(id, text) {
      const field = $('#' + id);
      const box = $('.err[data-for="' + id + '"]');
      if (field) field.classList.toggle('is-bad', !!text);
      if (box) { box.textContent = text || ''; box.classList.toggle('is-on', !!text); }
      return !text;
    }

    function validate() {
      let ok = true;
      const name = $('#f-name').value.trim();
      const phone = $('#f-phone').value.trim();
      const email = $('#f-email').value.trim();
      const msg = $('#f-msg').value.trim();

      ok &= setErr('f-name', name.length < 2 ? 'Prosím, uveďte svoje meno.' : '');
      ok &= setErr('f-phone', !/^[+\d][\d\s()/-]{8,}$/.test(phone) ? 'Zadajte platné telefónne číslo.' : '');
      ok &= setErr('f-email', email && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email) ? 'Skontrolujte tvar e-mailovej adresy.' : '');
      ok &= setErr('f-msg', msg.length < 10 ? 'Napíšte nám aspoň pár slov o tom, čo potrebujete.' : '');
      ok &= setErr('f-gdpr', !$('#f-gdpr').checked ? 'Bez súhlasu vám dopyt, žiaľ, nevieme spracovať.' : '');
      return !!ok;
    }

    $$('input, textarea', form).forEach(el => {
      el.addEventListener('blur', () => { if (el.classList.contains('is-bad')) validate(); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate()) {
        const bad = $('.is-bad', form) || $('.err.is-on', form);
        if (bad) bad.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }

      const g = id => ($(id) ? $(id).value.trim() : '');
      const subject = 'Dopyt z webu – ' + g('#f-service');
      const body = [
        'Meno: ' + g('#f-name'),
        'Telefón: ' + g('#f-phone'),
        'E-mail: ' + (g('#f-email') || '—'),
        'Predbežný termín: ' + (g('#f-date') || '—'),
        'Odkiaľ: ' + (g('#f-from') || '—'),
        'Kam: ' + (g('#f-to') || '—'),
        'Služba: ' + g('#f-service'),
        '',
        'Správa:',
        g('#f-msg'),
        '',
        '— odoslané z webu stahovanie-trnava.sk'
      ].join('\n');

      window.location.href = 'mailto:' + MAIL +
        '?subject=' + encodeURIComponent(subject) +
        '&body=' + encodeURIComponent(body);

      const okBox = $('#form-ok');
      if (okBox) { okBox.hidden = false; okBox.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  }
})();
