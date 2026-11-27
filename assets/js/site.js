/* Nabız — delegate app: one step at a time, unlocked live by the chair */
(function () {
  const { animate, stagger } = window.Motion;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const R = FX.reduce;
  const S = GL_STEPS, N = S.length;
  /* videos attached to steps (st.vid = '<slug>') come from window.NB_VIDEOS (content.js): { slug: { src, poster, label } } */
  const VIDS = () => window.NB_VIDEOS || {};
  const escH = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const VID_WAIT = lab => `<div class="vc-placeholder vc-wait"><div class="vc-play"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></div><h3>Video hazırlanıyor</h3><p class="mono muted">${escH(lab || 'Birazdan burada olacak.')}</p></div>`;
  // a missing video (404 / not rendered yet) shows a friendly placeholder instead of a broken player
  function guardVideos(root) {
    root.querySelectorAll('video').forEach(v => {
      if (v.dataset.guard) return; v.dataset.guard = '1';
      const fail = () => {
        const scr = v.closest('.vc-screen'); if (!scr || scr.querySelector('.vc-wait')) return;
        scr.classList.remove('has-video'); v.hidden = true;
        scr.insertAdjacentHTML('beforeend', VID_WAIT(v.dataset.label));
      };
      v.addEventListener('error', fail);
      if (v.error) fail();
    });
  }
  window.GL_guardVideos = guardVideos;
  const bg = FX.grid($('#grid-bg'));
  FX.cursor();

  let live = -1, liveAt = Date.now(), view = 0, entered = false, cleanup = [], iaOpen = -1, iaStop = () => {};
  // a step's game shows only once the chair pressed Start (earlier steps stay open)
  const iaVisible = i => i < live || i <= iaOpen;
  function mountIa() {
    iaStop(); iaStop = () => {};
    const st = S[view], box = $('#st-ia');
    if (!st || !st.ia || !iaVisible(view)) { box.innerHTML = ''; box.hidden = true; return; }
    iaStop = GLIA.mount(box, view, st.ia, { projector: !!window.GL_BOARD });
  }

  /* ================= splash ================= */
  const splash = $('#splash'), pct = $('#sp-pct');
  // splash = a heart monitor: BPM climbs to a resting pulse, then keeps beating until the delegate taps in
  (function splashTr() {
    const unit = $('.sp-meter small'); if (unit) unit.textContent = 'BPM';
    const plug = $('#plug');
    if (plug) {
      plug.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="sp-heart" d="M32 55C12 42 6 30 6 21 6 13 12 7 20 7c5 0 9 3 12 7 3-4 7-7 12-7 8 0 14 6 14 14 0 9-6 21-26 34z"/><path class="sp-ecg" d="M8 32h12l4-7 5 14 6-22 5 15 3-3h13"/></svg>';
      if (/plug/i.test(plug.getAttribute('aria-label') || '')) plug.setAttribute('aria-label', 'Nabzı başlat ve Nabız’a gir');
    }
    const tr = (sel, re, txt) => { const e = $(sel); if (e && re.test(e.textContent)) e.textContent = txt; };
    tr('.sp-hint', /plug/i, 'nabzı başlat');
    tr('.sp-sub', /sound|chair/i, 'Sesini aç — başkanın seni bu ekrandan çağırabilir.');
    tr('#unlock > span', /unlocked/i, 'ADIM AÇILDI');
    tr('#blackout b', /blackout/i, 'KRİZ');
  })();
  let bpmT = 0;
  animate(0, 72, { duration: R ? 0 : 1.6, ease: [.3, 0, .2, 1], onUpdate: v => pct.textContent = String(Math.round(v)).padStart(3, '0') }).then(() => {
    if (R) return;
    bpmT = setInterval(() => { if (!document.body.contains(pct)) return clearInterval(bpmT); pct.textContent = String(68 + Math.round(Math.random() * 10)).padStart(3, '0'); const pl = $('#plug'); pl && animate(pl, { scale: [1, 1.08, 1, 1.04, 1] }, { duration: .7 }); }, 860);
  });
  animate('#plug', { scale: [0, 1], rotate: [-90, 0] }, { type: 'spring', bounce: .5, delay: .3 });
  function enter() {
    if (entered) return; entered = true; clearInterval(bpmT);
    GLAlert.unlockAudio(); FX.zap('up'); bg && bg.surge(18);
    animate(splash, { clipPath: ['circle(150% at 50% 50%)', 'circle(0% at 50% 50%)'] }, { duration: .9, ease: [.7, 0, .2, 1] }).then(() => splash.remove());
    splash.classList.add('gone');
    render(view, { intro: true });
  }
  $('#plug').addEventListener('click', enter);

  /* ================= step rendering ================= */
  const pad = n => String(n).padStart(2, '0');
  function render(i, o = {}) {
    const prevView = view;
    view = Math.max(0, Math.min(i, Math.max(live, 0)));
    const st = S[view], day = GL_DAYS[st.d], kind = GL_KINDS[st.k];
    cleanup.forEach(f => f()); cleanup = [];
    document.documentElement.style.setProperty('--day', day.c);
    bg && bg.tint && bg.tint(day.c);
    if (entered && !o.intro && !o.quiet) FX.sweep(day.c, view >= prevView ? 1 : -1);
    $('#day-chip').textContent = day.label;
    $('#st-day').textContent = day.name;
    $('#st-time').textContent = st.t;
    $('#st-num').textContent = `ADIM ${pad(view + 1)} / ${N}`;
    $('#step-count').textContent = `${pad(view + 1)}/${N}`;
    $('#st-kind').innerHTML = `<i>${kind.ic}</i>${kind.n}<em>${st.m} dk</em>`;
    const title = $('#st-title'); title.textContent = st.title;
    const chars = FX.split(title, 'words');
    $('#st-rules').innerHTML = st.rules.map(r => `<li><span>${r}</span><i class="chg"></i></li>`).join('');
    // illustrated hero art for this kind of step
    let art = $('#st-art');
    if (!art) { art = document.createElement('div'); art.id = 'st-art'; art.className = 'st-art'; $('#st-kind').after(art); }
    cleanup.push(FX.art(art, st.k));
    $('#step').dataset.kind = st.k;
    const box = $('#st-content'); box.innerHTML = '';
    const vi = st.vid && VIDS()[st.vid];
    if (vi) box.insertAdjacentHTML('beforeend', `<div class="video-card step-vid"><div class="vc-screen has-video"><video controls playsinline preload="metadata"${vi.poster ? ` poster="${escH(vi.poster)}"` : ''} src="${escH(vi.src)}" data-label="${escH(vi.label || '')}"></video></div><p class="mono muted" style="margin:12px 6px 4px;font-size:13px">🎬 ${escH(vi.label || st.vid)}</p></div>`);
    if (st.sec) { const tpl = document.getElementById(st.sec); if (tpl) box.append(tpl.content.cloneNode(true)); }
    // a video slot can be swapped by dropping a file at data-try (e.g. video/before-day2.mp4)
    box.querySelectorAll('video[data-try]').forEach(v => fetch(v.dataset.try, { method: 'HEAD' }).then(r => { if (r.ok && /video/.test(r.headers.get('content-type') || '')) v.src = v.dataset.try; }).catch(() => {}));
    guardVideos(box);
    box.hidden = !st.sec && !vi;
    navState(); timer();
    scrollTo({ top: 0, behavior: R ? 'auto' : 'smooth' });

    // entry choreography
    const card = $('#step');
    animate(card, { opacity: [0, 1] }, { duration: .3 });
    animate('.st-meta span', { opacity: [0, 1], y: [-12, 0] }, { delay: stagger(.06) });
    $$('.st-meta span').forEach((s, k) => k === 2 && FX.scramble(s, s.textContent, 600));
    animate('#st-kind', { opacity: [0, 1], x: [-30, 0], scale: [.8, 1] }, { type: 'spring', bounce: .5, delay: .1 });
    animate(chars, { y: ['110%', '0%'], opacity: [0, 1], rotate: [8, 0], filter: ['blur(10px)', 'blur(0px)'] }, { delay: stagger(.07, { startDelay: .15 }), duration: .75, ease: [.2, .8, .2, 1] });
    const lis = $$('#st-rules li');
    animate(lis, { opacity: [0, 1], x: [-40, 0] }, { delay: stagger(.12, { startDelay: .45 }), duration: .6, ease: [.2, .8, .2, 1] });
    lis.forEach((li, k) => {
      const t = setTimeout(() => {
        animate($('.chg', li), { scaleX: [0, 1], opacity: [1, 1, .35] }, { duration: .55, ease: [.6, 0, .2, 1] })
          .then(() => { li.classList.add('lit'); if (!R) animate(li, { boxShadow: ['0 0 0 1px var(--day), 0 0 34px color-mix(in srgb, var(--day) 35%, transparent)', '0 0 0 0 transparent'] }, { duration: .9 }); });
      }, 650 + k * 260);
      cleanup.push(() => clearTimeout(t));
    });
    animate('#st-timer', { opacity: [0, 1], scaleX: [.6, 1] }, { delay: .6, duration: .6 });
    if (st.sec || vi) enhance(box);
    mountIa(); cleanup.push(() => { iaStop(); iaStop = () => {}; });
    $$('#dr-list .dr-step').forEach(b => b.classList.toggle('cur', +b.dataset.i === view));
  }

  function navState() {
    $('#sn-prev').disabled = view <= 0;
    $('#sn-next').disabled = view >= live;
    $('#sn-live').classList.toggle('show', live >= 0 && view !== live);
    $('.stepnav').classList.toggle('one', live <= 0);
  }

  /* live timer bar for the current step */
  let tInt;
  function timer() {
    clearInterval(tInt);
    if (!$('#stt-fill .spark')) { const sp = document.createElement('i'); sp.className = 'spark'; $('#stt-fill').append(sp); }
    const st = S[view], bar = $('#st-timer');
    const isLive = view === live;
    bar.classList.toggle('done', !isLive);
    const paint = () => {
      if (!isLive) { $('#stt-fill').style.width = '100%'; $('#stt-txt').textContent = 'bitti ✓'; return; }
      const el = (Date.now() - liveAt) / 60000, p = Math.min(1, el / st.m), left = Math.max(0, Math.ceil(st.m - el));
      $('#stt-fill').style.width = (p * 100) + '%';
      $('#stt-txt').textContent = p >= 1 ? 'süre doldu — başkanını bekle' : `≈ ${left} dk kaldı`;
      bar.classList.toggle('late', p >= .85);
    };
    paint(); tInt = setInterval(paint, 5000);
  }

  /* ================= unlock fanfare ================= */
  function fanfare(n) {
    const u = $('#unlock');
    $('#unlock-n').textContent = pad(n + 1);
    u.classList.add('on');
    FX.zap('up'); bg && bg.surge(30);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    animate(u, { clipPath: ['inset(50% 0 50% 0)', 'inset(0% 0 0% 0)'] }, { duration: .45, ease: [.7, 0, .2, 1] });
    animate('#unlock-n', { scale: [2.4, 1], opacity: [0, 1] }, { type: 'spring', bounce: .45, delay: .15 });
    FX.bolts(u, getComputedStyle(document.documentElement).getPropertyValue('--day').trim() || '#2ee6b8', 6);
    animate('#unlock span', { letterSpacing: ['1.2em', '.4em'], opacity: [0, 1] }, { duration: .8 });
    return new Promise(res => setTimeout(() => {
      animate(u, { clipPath: ['inset(0% 0 0% 0)', 'inset(0 0 100% 0)'] }, { duration: .5, ease: [.7, 0, .2, 1] }).then(() => { u.classList.remove('on'); res(); });
    }, 1100));
  }

  /* ================= live state from the chair ================= */
  window.GL_onRow = async row => {
    const at = new Date(row.step_at).getTime();
    const io = typeof row.ia_open === 'number' ? row.ia_open : -1;
    if (io !== iaOpen) { const was = iaVisible(view); iaOpen = io; if (live !== -1 && entered && was !== iaVisible(view)) { mountIa(); if (iaVisible(view)) { FX.zap('up'); const b = $('#st-ia'); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); } } }
    if (row.step === live) { if (at !== liveAt) { liveAt = at; timer(); } return; }
    const first = live === -1;
    const followed = view === live || first || !!window.GL_BOARD;
    live = Math.min(row.step, N - 1); liveAt = at; window.GL_liveStep = live;
    buildDrawer();
    if (first) { view = live; if (entered) render(view); else prefill(); return; }
    if (followed || view > live) {
      if (entered) await fanfare(live);
      render(live);
    } else navState();
  };
  function prefill() { /* behind the splash: show the live step quietly */ render(view); }

  /* ================= navigation ================= */
  $$('.sn-btn, .sn-live').forEach(b => b.addEventListener('pointerdown', e => FX.ripple(b, e)));
  $('#sn-prev').addEventListener('click', () => { if (view > 0) { FX.zap('up'); render(view - 1); } });
  $('#sn-next').addEventListener('click', () => { if (view < live) { FX.zap('up'); render(view + 1); } });
  $('#sn-live').addEventListener('click', () => { FX.zap('up'); render(live); });
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'ArrowLeft') $('#sn-prev').click();
    if (e.key === 'ArrowRight') $('#sn-next').click();
  });

  /* drawer */
  const drawer = $('#drawer'), scrim = $('#scrim');
  function buildDrawer() {
    let html = '', lastD = 0;
    S.forEach((st, i) => {
      if (st.d !== lastD) { lastD = st.d; const d = GL_DAYS[st.d]; html += `<h4 class="mono" style="--c:${d.c}">${d.label} · ${d.name}</h4>`; }
      const open = i <= live;
      html += open
        ? `<button class="dr-step${i === live ? ' live' : ''}" data-i="${i}"><span class="mono">${pad(i + 1)}</span><b>${st.title}</b><em>${GL_KINDS[st.k].ic}</em></button>`
        : `<div class="dr-step locked"><span class="mono">${pad(i + 1)}</span><b>Kilitli</b><em>🔒</em></div>`;
    });
    $('#dr-list').innerHTML = html;
    $$('#dr-list button.dr-step').forEach(b => b.addEventListener('click', () => { closeDrawer(); render(+b.dataset.i); }));
  }
  function openDrawer() {
    drawer.classList.add('on'); scrim.classList.add('on'); $('#steps-btn').setAttribute('aria-expanded', 'true');
    animate(drawer, { x: ['100%', '0%'] }, { duration: .45, ease: [.2, .8, .2, 1] });
    animate('#dr-list > *', { opacity: [0, 1], x: [40, 0] }, { delay: stagger(.015) });
    const cur = $('#dr-list .live'); cur && setTimeout(() => cur.scrollIntoView({ block: 'center' }), 50);
  }
  function closeDrawer() {
    animate(drawer, { x: ['0%', '100%'] }, { duration: .35, ease: [.7, 0, .2, 1] }).then(() => drawer.classList.remove('on'));
    scrim.classList.remove('on'); $('#steps-btn').setAttribute('aria-expanded', 'false');
  }
  $('#steps-btn').addEventListener('click', () => drawer.classList.contains('on') ? closeDrawer() : openDrawer());
  $('#dr-x').addEventListener('click', closeDrawer); scrim.addEventListener('click', closeDrawer);

  /* ================= content enhancers (run on each render) ================= */
  function countUp(el) {
    animate(0, +el.dataset.count, { duration: 1.4, ease: [.2, .8, .2, 1], onUpdate: v => el.textContent = Math.round(v) });
  }
  function enhance(root) {
    const q = s => $$(s, root);
    // generic reveal of every top-level block, staggered
    animate([...root.children], { opacity: [0, 1], y: [50, 0], scale: [.97, 1] }, { delay: stagger(.12, { startDelay: .55 }), duration: .8, ease: [.2, .8, .2, 1] });
    q('.reveal-up').forEach(e => e.style.opacity = '');
    // welcome hero
    // join QR on the welcome card
    q('[data-qr]').forEach(el => {
      const url = (window.NABIZ && NABIZ.joinUrl) || (location.origin + location.pathname);
      if (window.qrcode && !el.firstChild) { const qq = qrcode(0, 'M'); qq.addData(url); qq.make(); const n = qq.getModuleCount(); let r = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (qq.isDark(y, x)) r += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`; el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><g fill="#061423">${r}</g></svg>`; }
      const u = el.closest('.wel-join') && el.closest('.wel-join').querySelector('[data-qr-url]'); if (u) u.textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    });
    q('[data-hero]').forEach(h => {
      const ch = FX.split(h);
      animate(ch, { y: ['100%', '0%'], opacity: [0, 1], rotateX: [-80, 0] }, { delay: stagger(.06, { startDelay: .6 }), duration: .9, ease: [.2, .8, .2, 1] });
      setTimeout(() => animate(h, { opacity: [1, .3, 1, .6, 1], x: [0, -4, 3, 0] }, { duration: .4 }), 1700);
    });
    q('[data-count]').forEach(b => setTimeout(() => countUp(b), 900));
    // staggered groups
    const grp = (sel, kf, st = .08) => { const els = q(sel); if (els.length) animate(els, kf, { delay: stagger(st, { startDelay: .7 }), duration: .8, ease: [.2, .8, .2, 1] }); };
    grp('.stat', { opacity: [0, 1], y: [30, 0], scale: [.9, 1] });
    grp('.day', { opacity: [0, 1], y: [80, 0], rotate: [-4, 0] }, .12);
    grp('.conflict', { opacity: [0, 1], x: [-60, 0], clipPath: ['inset(0 100% 0 0 round 28px)', 'inset(0 0% 0 0 round 28px)'] }, .15);
    grp('.bhg-card', { opacity: [0, 1], x: [80, 0] }, .15);
    grp('.steps > div', { opacity: [0, 1], y: [30, 0], scale: [.8, 1] }, .1);
    grp('.eu-node', { opacity: [0, 1], scale: [.7, 1], y: [40, 0] }, .2);
    grp('.tool-card', { opacity: [0, 1], y: [40, 0], rotate: [3, 0] }, .08);
    grp('.fact', { opacity: [0, 1], y: [40, 0] }, .1);
    grp('.role', { opacity: [0, 1], y: [40, 0], rotate: [-3, 0] }, .1);
    grp('.ra', { opacity: [0, 1], y: [40, 0] }, .12);
    grp('.gl-seg', { opacity: [0, 1], scaleX: [0, 1] }, .15);
    grp('.ex-grid > div', { opacity: [0, 1], y: [30, 0] }, .1);
    // chain draws in
    q('.chain li').forEach((li, i) => { li.style.setProperty('--p', 0); setTimeout(() => animate(0, 1, { duration: .6, onUpdate: v => li.style.setProperty('--p', v) }), 900 + i * 350); });

    // program: live day status
    q('.day').forEach(d => {
      const [y, m, dd] = d.dataset.date.split('-').map(Number), now = new Date();
      const start = new Date(y, m - 1, dd, 9, 0), end = new Date(y, m - 1, dd, 18, 15);
      d.classList.toggle('is-now', now.getFullYear() === y && now.getMonth() === m - 1 && now.getDate() === dd);
      d.classList.toggle('is-past', now > new Date(y, m - 1, dd, 23, 59));
      $('.day-bar span', d).style.width = Math.max(0, Math.min(1, (now - start) / (end - start))) * 100 + '%';
    });

    // terms
    const tg = $('#terms-grid', root);
    if (tg) {
      tg.innerHTML = GL_TERMS.map((t, i) => `<button class="term" aria-label="${t.t}: tanımı görmek için çevir"><div class="term-in">
        <div class="term-f"><span class="ic">${t.ic}</span><div><span class="mono">TERİM ${pad(i + 1)} · DOKUN</span><h4>${t.t}</h4></div></div>
        <div class="term-b"><p>${t.d}</p><p class="ex">${t.ex}</p></div></div></button>`).join('');
      $$('.term', tg).forEach(b => b.addEventListener('click', () => { b.classList.toggle('flip'); FX.zap('up'); }));
      animate($$('.term', tg), { opacity: [0, 1], scale: [.6, 1], rotateY: [-90, 0] }, { delay: stagger(.06, { startDelay: .7 }), duration: .7 });
    }
    // verbs
    const vb = $('#verbs', root);
    if (vb) { vb.innerHTML = GL_VERBS.map(v => `<span>${v}</span>`).join(''); animate($$('span', vb), { opacity: [0, 1], scale: [0, 1] }, { delay: stagger(.03, { startDelay: 1 }), type: 'spring', bounce: .4 }); }

    // game demo
    const fill = $('#demo-fill', root), mw = $('#demo-mw', root);
    if (fill) {
      setTimeout(() => animate(0, 78, { duration: 2, ease: [.2, .8, .2, 1], onUpdate: v => { fill.style.width = v + '%'; mw.textContent = Math.round(v); } }), 900);
      $('#demo-btn', root).addEventListener('click', () => {
        const bo = $('#blackout');
        animate(+mw.textContent, 112, { duration: 1.1, ease: 'easeIn', onUpdate: v => { fill.style.width = Math.min(v, 100) + '%'; mw.textContent = Math.round(v); } }).then(() => {
          FX.zap('down'); bo.classList.add('on');
          animate(bo, { opacity: [1, .2, 1, 0, 1, .4, 1] }, { duration: .9 });
          animate('.blackout b', { scale: [1.4, 1], opacity: [0, 1] }, { type: 'spring', bounce: .5, delay: .5 });
          setTimeout(() => animate(bo, { opacity: [1, 0] }, { duration: .7 }).then(() => {
            bo.classList.remove('on'); bo.style.opacity = '';
            animate(112, 78, { duration: 1, onUpdate: v => { fill.style.width = Math.min(v, 100) + '%'; mw.textContent = Math.round(v); } });
          }), 2300);
        });
      });
    }

    // rotation cycle
    const run = $('#cy-run', root);
    if (run && !R) {
      const steps = q('.cy-step'), C = 2 * Math.PI * 150, parts = [10, 3, 20, 12], tot = 45;
      run.style.strokeDasharray = C; run.style.strokeDashoffset = C;
      let alive = true; cleanup.push(() => { alive = false; });
      (async function loop() {
        await new Promise(r => setTimeout(r, 900));
        while (alive) {
          let acc = 0;
          for (let i = 0; i < 4 && alive; i++) {
            steps.forEach((s, j) => s.classList.toggle('on', i === j));
            const from = C * (1 - acc / tot); acc += parts[i];
            await animate(run, { strokeDashoffset: [from, C * (1 - acc / tot)] }, { duration: .6 + parts[i] * .09, ease: 'linear' });
          }
          await new Promise(r => setTimeout(r, 600));
          if (!alive) break;
          await animate(run, { opacity: [1, 0] }, { duration: .4 });
          run.style.strokeDashoffset = C; run.style.opacity = 1;
        }
      })();
    }

    // Lego builder
    const lego = $('#lego', root);
    if (lego) {
      // data-driven: GL_LEGO.order (column keys in sentence order), .end (appended), .italic (key shown in italics), .labels (placeholders)
      const L = GL_LEGO, pick = {}, PAL = ['#2ee6b8', '#5ab8ff', '#ffd35a', '#ff5a6e', '#a98bff', '#7cf2cf'];
      const ORDER = Array.isArray(L.order) && L.order.length ? L.order : ['verb', 'who', 'what', 'how', 'why'];
      const END = L.order ? (L.end ?? '') : ';', ITAL = L.order ? L.italic : 'verb';
      const colors = {}; ORDER.forEach((k, i) => colors[k] = PAL[i % PAL.length]);
      $$('.lego-col', lego).forEach((col, ci) => { if (!colors[col.dataset.k]) colors[col.dataset.k] = PAL[ci % PAL.length]; });
      $$('.lego-col', lego).forEach(col => {
        const k = col.dataset.k;
        (L[k] || []).forEach((t, i) => {
          const b = document.createElement('button'); b.className = 'brick'; b.textContent = t; b.style.setProperty('--bc', colors[k]);
          b.addEventListener('click', () => { pick[k] = i; paint(k); FX.zap('up'); });
          col.append(b);
        });
      });
      const out = $('#lego-out', lego);
      const keys = () => ORDER.filter(k => Array.isArray(L[k]) && L[k].length);
      const paint = changed => {
        $$('.lego-col', lego).forEach(col => $$('.brick', col).forEach((b, i) => b.classList.toggle('on', pick[col.dataset.k] === i)));
        out.innerHTML = keys().map(k => pick[k] == null ? `<span class="muted">[${escH((L.labels && L.labels[k]) || k)}]</span>`
          : (k === ITAL ? `<i>${escH(L[k][pick[k]])}</i>` : escH(L[k][pick[k]]))).join(' ') + escH(END);
        if (changed) animate(out, { scale: [.98, 1] }, { duration: .4 });
      };
      const shuffle = () => {
        keys().forEach(k => pick[k] = Math.floor(Math.random() * L[k].length));
        paint(true);
        animate($$('.brick.on', lego), { y: [-14, 0], rotate: [-6, 0] }, { type: 'spring', bounce: .6, delay: stagger(.06) });
      };
      $('#lego-shuffle', lego).addEventListener('click', () => { shuffle(); FX.zap('up'); });
      shuffle();
    }

    // checklist (saved on this device)
    const cl = $('#checklist', root);
    if (cl) {
      const boxes = $$('input', cl);
      let saved = []; try { saved = JSON.parse(localStorage.getItem('gl-check') || '[]'); } catch (e) {}
      const upd = () => {
        const n = boxes.filter(b => b.checked).length;
        $('#check-fill', cl).style.width = (n / boxes.length * 100) + '%';
        $('#check-txt', cl).textContent = n === boxes.length ? `${n} maddenin hepsi tamam — teslime hazır ✓` : `${n} / ${boxes.length} tamam`;
        try { localStorage.setItem('gl-check', JSON.stringify(boxes.map(b => b.checked))); } catch (e) {}
      };
      boxes.forEach((b, i) => { b.checked = !!saved[i]; b.addEventListener('change', () => { upd(); if (b.checked) { FX.zap('up'); animate(b, { scale: [1.5, 1] }, { type: 'spring', bounce: .6 }); } }); });
      upd();
    }

    FX.tilt('#st-content .tilt'); FX.magnetic('#st-content .btn');
    microMotion(root);
  }

  /* ---------- extra micro-motion for content blocks ---------- */
  function microMotion(root) {
    const q = s => $$(s, root);
    // conflict beams tilt toward the pointer side
    q('.conflict').forEach(c => {
      const beam = $('.beam', c); if (!beam) return;
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width;
        beam.classList.add('held'); beam.style.rotate = ((px - .5) * 16).toFixed(1) + 'deg';
      });
      c.addEventListener('pointerleave', () => { beam.classList.remove('held'); beam.style.rotate = ''; });
    });
    // facts + stats: numbers pulse once they land
    q('.fact-n, .stat b').forEach((n, i) => { const t = setTimeout(() => animate(n, { scale: [1, 1.12, 1] }, { duration: .5 }), 2300 + i * 120); cleanup.push(() => clearTimeout(t)); });
    // Grid Crisis demo: sparks fly when the bar overloads
    const btn = $('#demo-btn', root);
    if (btn) btn.addEventListener('click', () => setTimeout(() => {
      const cap = $('.gh-cap', root); if (!cap) return;
      const r = cap.getBoundingClientRect();
      FX.sparks(r.left, r.top + r.height / 2, '#ff5a6e', 22);
    }, 1050));
    // verbs: a random one lights up every few seconds
    const verbs = q('.verb-cloud span');
    if (verbs.length && !R) {
      const iv = setInterval(() => { const v = verbs[Math.floor(Math.random() * verbs.length)]; v.classList.add('pop'); setTimeout(() => v.classList.remove('pop'), 900); }, 1400);
      cleanup.push(() => clearInterval(iv));
    }
    // lego bricks spark on click
    q('.brick').forEach(b => b.addEventListener('click', e => FX.sparks(e.clientX, e.clientY, getComputedStyle(b).getPropertyValue('--bc').trim(), 10)));
    // checklist: spark on tick
    q('#checklist input').forEach(b => b.addEventListener('change', () => { if (b.checked) { const r = b.getBoundingClientRect(); FX.sparks(r.left + 11, r.top + 11, '#5ab8ff', 12); } }));
  }

  /* ================= boot ================= */
  buildDrawer();
  live = -1;
  GLAlert.listen();
  // offline / before the chair has connected: show step 1
  setTimeout(() => { if (live === -1) { live = 0; buildDrawer(); render(0); } }, 4000);
  const liveTxt = $('#live-txt'), liveChip = $('.live');
  function net() { const on = navigator.onLine; liveChip.classList.toggle('off', !on); liveTxt.textContent = on ? 'CANLI' : 'ÇEVRİMDIŞI'; }
  addEventListener('online', net); addEventListener('offline', net); net();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
