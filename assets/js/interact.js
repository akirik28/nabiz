/* Nabız — live interactions: poll, opinion scale, word cloud, terms quiz.
   Answers go to Supabase (public.nabiz_resp) via the nabiz_respond RPC; anonymous, one answer per device per step.
   GLIA.mount(el, stepIndex, ia, { projector }) → cleanup function. Used by the delegate app and the chair console. */
(function () {
  const C = window.NABIZ;
  const { animate, stagger } = window.Motion;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const COLS = ['#2ee6b8', '#ffd35a', '#ff5a6e', '#5ab8ff', '#a98bff', '#ff9a5a'];
  const zap = d => window.FX && FX.zap && FX.zap(d);

  /* ---------- device id (anonymous) ---------- */
  let DEV;
  try { DEV = localStorage.getItem('gl-dev'); } catch (e) {}
  if (!DEV) { DEV = 'd' + Math.random().toString(36).slice(2) + Date.now().toString(36); try { localStorage.setItem('gl-dev', DEV); } catch (e) {} }
  const mineKey = i => 'gl-ans-' + i;
  const getMine = i => { try { return localStorage.getItem(mineKey(i)); } catch (e) { return null; } };
  const setMine = (i, v) => { try { localStorage.setItem(mineKey(i), v); } catch (e) {} };

  /* ---------- data layer ---------- */
  let sb = null, chan = null;
  const subs = new Set();
  /* sequential deck (e.g. Speed Dating): only the chair moves the rounds; phones + board follow */
  function deckSync(ui, step, ia, o) {
    const cards = ia.cards, ctl = !!o.control;
    let k = -1;
    ui.n.hidden = true;
    ui.inp.innerHTML = `<div class="dk"><div class="dk-stack"><i></i><i></i><article class="dk-card"><span class="dk-no mono"></span><p class="dk-q"></p></article></div>
      ${ctl ? '<div class="dk-nav"><button class="btn ghost dk-prev">← Önceki tur</button><button class="btn solid dk-next">Sonraki tur →</button></div>' : '<p class="dk-wait mono">Sonraki soruya başkanın geçer</p>'}</div>`;
    const card = $('.dk-card', ui.inp);
    const show = (pos, dir) => {
      pos = Math.max(0, Math.min(pos, cards.length - 1));
      if (pos === k) return; dir = dir || (pos > k ? 1 : -1); k = pos;
      $('.dk-no', card).textContent = `TUR ${k + 1} / ${cards.length}`;
      $('.dk-q', card).textContent = cards[k];
      card.style.setProperty('--c', COLS[k % COLS.length]);
      if (ctl) { $('.dk-prev', ui.inp).disabled = k === 0; $('.dk-next', ui.inp).disabled = k >= cards.length - 1; }
      animate(card, { rotateY: [dir * 90, 0], opacity: [0, 1], x: [dir * 60, 0] }, { duration: .5, ease: [.2, .8, .2, 1] });
      if (!ctl && k > 0) { zap('up'); if (navigator.vibrate) try { navigator.vibrate(30); } catch (e) {} }
    };
    const stop = onAlert(a => show(a.deck_step === step ? a.deck_pos : 0));
    if (k < 0) show(0, 1);
    if (ctl) {
      const go = async d => {
        const want = Math.max(0, Math.min(k + d, cards.length - 1));
        const c = client(); if (!c) return;
        const { error } = await c.rpc('nabiz_deck_set', { p_pin: o.pin || '', p_step: step, p_pos: want });
        if (error) { flash(ui.msg, 'Deste ilerletilemedi: ' + error.message, true); return; }
        zap(d > 0 ? 'up' : 'down'); show(want, d);
      };
      $('.dk-next', ui.inp).addEventListener('click', () => go(1));
      $('.dk-prev', ui.inp).addEventListener('click', () => go(-1));
    }
    return { local: true, stop };
  }
  /* ---------- TWO TRUTHS AND A LIE ----------
     phones write 3 statements (+ secret lie) in 2:30 → chair picks a random person → committee agrees → chair marks the guess → reveal */
  function ttl(ui, step, ia, proj, o = {}) {
    const ctl = !!o.control, LIMIT = (ia.secs || 150) * 1000;
    const tKey = 'gl-ttl-t0-' + step, sKey = 'gl-ttl-sent-' + step;
    const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    let t0 = +get(tKey) || 0; if (!t0 && !ctl) { t0 = Date.now(); put(tKey, t0); }
    if (ctl || proj) t0 = Date.now();
    let cur = null, cnt = { n: 0, left: 0 }, lie = -1, status = [];
    ui.n.textContent = '';
    const c = client();
    const fmt = ms => { const x = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
    function cardHTML() {
      const rev = cur.revealed;
      return `<div class="tt-card"><div class="tt-who mono">${rev ? (cur.right ? 'KOMİTE BİLDİ 🎉' : 'KANDIRDI 😈') : 'HANGİSİ YALAN?'}</div>
        <h4 class="tt-name">${esc(cur.name)}</h4>
        <div class="tt-st">${cur.s.map((x, i) => `<div class="tt-s${rev && i === cur.lie ? ' lie' : ''}${rev && i !== cur.lie ? ' truth' : ''}${rev && i === cur.guess ? ' guess' : ''}" data-i="${i}" style="--c:${COLS[i]}"><b class="mono">${i + 1}</b><span>${esc(x)}</span>${rev ? `<em class="mono">${i === cur.lie ? 'YALAN' : 'DOĞRU'}${i === cur.guess ? ' · komitenin seçimi' : ''}</em>` : ''}</div>`).join('')}</div></div>`;
    }
    function draw() {
      const live = cur && !cur.done && cur.s;
      if (ctl) {
        ui.inp.innerHTML = `<div class="tt-ctl"><p class="mono tt-cnt">${cnt.n} kişi yazdı · ${cnt.left} kişi henüz gösterilmedi</p>
          ${live ? cardHTML() : `<p class="tt-hint">${cur && cur.done ? 'Herkes gösterildi 🎉' : 'Herkes yazarken ~2:30 bekle, sonra birini seç.'}</p>`}
          <div class="tt-btns">${live && !cur.revealed ? `<span class="mono tt-lbl">Komite karar verdi mi? Yalanı işaretle:</span>${[0, 1, 2].map(i => `<button class="btn tt-mark" data-i="${i}" style="--c:${COLS[i]}">${i + 1} yalan</button>`).join('')}` :
            `<button class="btn solid tt-pick">🎲 ${live ? 'Sıradaki kişi' : 'Rastgele birini seç'}</button>`}
            <button class="btn ghost tt-reset">Oyunu sıfırla</button></div>
          <div class="tt-all" data-private>${status.length ? `<div class="mono tt-lbl">Herkes (bunu sadece sen görürsün)</div>` + status.map(p => `<div class="tt-row${p.shown ? ' done' : ''}"><b>${esc(p.name)}</b>${p.s.map((x, i) => `<span class="${i === p.lie ? 'lie' : ''}">${i + 1}. ${esc(x)}</span>`).join('')}<em class="mono">${p.guess == null ? (p.shown ? 'ekranda' : 'bekliyor') : p.guess === p.lie ? '✓ bulundu' : '✗ kandırdı'}</em></div>`).join('') : ''}</div></div>`;
        const pick = $('.tt-pick', ui.inp);
        pick && pick.addEventListener('click', async () => { const { error } = await c.rpc('nabiz_ttl_pick', { p_pin: o.pin || '' }); if (error) return flash(ui.msg, error.message, true); zap('up'); refresh(); });
        ui.inp.querySelectorAll('.tt-mark').forEach(b => b.addEventListener('click', async () => {
          const { error } = await c.rpc('nabiz_ttl_reveal', { p_pin: o.pin || '', p_guess: +b.dataset.i }); if (error) return flash(ui.msg, error.message, true); zap('up'); refresh();
        }));
        $('.tt-reset', ui.inp).addEventListener('click', async () => { if (!confirm('Herkesin cümleleri silinsin ve “İki Doğru Bir Yalan” baştan başlasın mı?')) return; const { error } = await c.rpc('nabiz_ttl_reset', { p_pin: o.pin || '' }); if (error) return flash(ui.msg, error.message, true); refresh(); });
        return;
      }
      if (live) { ui.inp.innerHTML = cardHTML(); if (cur.revealed) animate($('.tt-s.lie', ui.inp), { scale: [1, 1.06, 1] }, { duration: .6 }); return; }
      if (proj) {
        ui.inp.innerHTML = `<div class="tt-wait"><div class="tt-big">✍️ 2 doğru + 1 yalan</div><p>Seninkini telefonuna yaz</p><div class="tt-clock mono" data-clock></div><p class="mono tt-cnt">${cnt.n} kişi yazdı</p></div>`;
        return;
      }
      const sent = get(sKey);
      if (sent) { ui.inp.innerHTML = `<div class="tt-wait"><div class="tt-big">✓ Kaydedildi</div><p>Başkanını bekle — birazdan bir isim çıkacak. Poker yüzü!</p><button class="btn ghost tt-edit">Benimkini düzenle</button></div>`;
        $('.tt-edit', ui.inp).addEventListener('click', () => { try { localStorage.removeItem(sKey); } catch (e) {} draw(); }); return; }
      ui.inp.innerHTML = `<form class="tt-form"><div class="tt-clock mono" data-clock></div>
        ${[0, 1, 2].map(i => `<label class="tt-in" style="--c:${COLS[i]}"><b class="mono">${i + 1}</b><textarea maxlength="160" rows="2" placeholder="${i + 1}. cümle"></textarea><button type="button" class="tt-lie" data-i="${i}">Yalanım bu</button></label>`).join('')}
        <button class="btn solid tt-go" disabled>Gönder ✓</button></form>`;
      const f = $('form', ui.inp), go = $('.tt-go', f), tas = [...f.querySelectorAll('textarea')];
      const ok = () => { go.disabled = !(tas.every(t => t.value.trim().length > 1) && lie >= 0); go.textContent = lie < 0 ? 'Birinde “Yalanım bu”ya dokun' : 'Gönder ✓'; };
      f.querySelectorAll('.tt-lie').forEach(b => b.addEventListener('click', () => { lie = +b.dataset.i; f.querySelectorAll('.tt-in').forEach((l, i) => l.classList.toggle('is-lie', i === lie)); ok(); }));
      tas.forEach(t => t.addEventListener('input', ok)); ok();
      f.addEventListener('submit', async e => {
        e.preventDefault(); go.disabled = true;
        const { error } = await c.rpc('nabiz_ttl_submit', { p_device: DEV, p_s1: tas[0].value, p_s2: tas[1].value, p_s3: tas[2].value, p_lie: lie });
        if (error) { go.disabled = false; return flash(ui.msg, 'Gönderilemedi — bağlantını kontrol et.', true); }
        put(sKey, '1'); zap('up'); draw();
      });
    }
    const tick = () => { const el = $('[data-clock]', ui.inp); if (!el) return; const left = LIMIT - (Date.now() - t0); el.textContent = left > 0 ? `⏱ ${fmt(left)}` : '⏱ süre doldu!'; el.classList.toggle('late', left < 30000); };
    async function refresh() {
      const r = await c.rpc('nabiz_ttl_count'); if (r.data) cnt = r.data;
      if (ctl) { const q = await c.rpc('nabiz_ttl_status', { p_pin: o.pin || '' }); if (q.data) status = q.data; draw(); return; }
      // phones/board: never redraw a half-typed form — only update the counter
      const e = $('.tt-cnt', ui.inp); if (e) e.textContent = `${cnt.n} kişi yazdı`;
    }
    let last = '';
    const stop = onAlert(a => { const k = JSON.stringify(a.ttl_cur || null); if (k === last) return; last = k; cur = a.ttl_cur || null; draw(); if (ctl) refresh(); });
    draw(); refresh();
    const iv = setInterval(() => { if (!cur || ctl) refresh(); }, 4000), tv = setInterval(tick, 500);
    return { local: true, stop: () => { stop(); clearInterval(iv); clearInterval(tv); } };
  }

  /* ---------- STAGES: a staged game the chair runs; every screen shows the current stage + its countdown ---------- */
  function stages(ui, key, ia, proj, o = {}) {
    const ST = ia.stages, ctl = !!o.control, step = parse(key).step;
    let k = -1, at = 0, rows = [], mine = getMine(key);
    ui.n.hidden = true;
    ui.inp.innerHTML = `<div class="sg"><div class="sg-bar">${ST.map((x, i) => `<i data-i="${i}" title="${esc(x.t)}"></i>`).join('')}</div>
      <article class="sg-card"><div class="sg-top mono"><span class="sg-no"></span><span class="sg-clock"></span></div><h4 class="sg-t"></h4><ul class="sg-r"></ul><div class="sg-vote"></div></article>
      ${ctl ? '<div class="dk-nav"><button class="btn ghost sg-prev">← Önceki aşama</button><button class="btn solid sg-next">Sonraki aşama →</button></div>' : ''}</div>`;
    const card = $('.sg-card', ui.inp), fmt = ms => { const x = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(x / 60) + ':' + String(x % 60).padStart(2, '0'); };
    function tally() { const c = ia.teams.map(() => 0); rows.forEach(r => { const i = +r.value; if (c[i] != null) c[i]++; }); return c; }
    function voteUI() {
      const x = ST[k], box = $('.sg-vote', card);
      if (x.vote && !proj && !ctl) {
        box.innerHTML = `<div class="sg-vb">${ia.teams.map((t, i) => `<button class="btn${String(i) === mine ? ' solid' : ''}" data-i="${i}" style="--c:${COLS[i]}">${esc(t)}</button>`).join('')}</div><p class="mono sg-note">${mine != null ? 'Oyun sayıldı ✓ — değiştirmek için başka birine dokun' : 'Kendi takımına oy veremezsin!'}</p>`;
        box.querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
          try { await respond(key, b.dataset.i); mine = b.dataset.i; setMine(key, mine); zap('up'); voteUI(); } catch (e) { flash(ui.msg, 'Gönderilemedi — bağlantını kontrol et.', true); }
        }));
      } else if ((x.results && (proj || ctl)) || (x.vote && ctl)) {
        const c = tally(), mx = Math.max(1, ...c);
        box.innerHTML = `<div class="sg-res">${ia.teams.map((t, i) => `<div class="sg-rr${c[i] === mx && rows.length ? ' top' : ''}" style="--c:${COLS[i]}"><i style="width:${c[i] / mx * 100}%"></i><span>${esc(t)}</span><b class="mono">${c[i]}</b></div>`).join('')}</div><p class="mono sg-note">${rows.length} oy</p>`;
      } else if (x.results) box.innerHTML = '<p class="sg-note mono">Büyük ekrana bak 👀</p>';
      else box.innerHTML = '';
    }
    function show(pos, dir) {
      pos = Math.max(0, Math.min(pos, ST.length - 1));
      const changed = pos !== k; k = pos; const x = ST[k];
      ui.inp.querySelectorAll('.sg-bar i').forEach((b, i) => { b.classList.toggle('done', i < k); b.classList.toggle('on', i === k); });
      $('.sg-no', card).textContent = `AŞAMA ${k + 1} / ${ST.length} · ${x.m} DK`;
      $('.sg-t', card).textContent = x.t;
      $('.sg-r', card).innerHTML = x.r.map(l => `<li>${esc(l)}</li>`).join('');
      card.style.setProperty('--c', COLS[k % COLS.length]);
      if (ctl) { $('.sg-prev', ui.inp).disabled = k === 0; $('.sg-next', ui.inp).disabled = k >= ST.length - 1; }
      voteUI();
      if (changed) { animate(card, { opacity: [0, 1], x: [(dir || 1) * 50, 0] }, { duration: .45, ease: [.2, .8, .2, 1] }); if (!ctl && k > 0) { zap('up'); if (navigator.vibrate) try { navigator.vibrate(40); } catch (e) {} } }
    }
    const tick = () => { const el = $('.sg-clock', card); if (!el || k < 0) return; const left = ST[k].m * 60000 - (Date.now() - at); el.textContent = at ? (left > 0 ? '⏱ ' + fmt(left) : '⏱ süre doldu') : ''; el.classList.toggle('late', at && left < 60000); };
    const stopA = onAlert(a => { const on = a.deck_step === step; at = on && a.deck_at ? new Date(a.deck_at).getTime() : 0; show(on ? a.deck_pos : 0); tick(); });
    if (k < 0) show(0, 1);
    if (ctl) {
      const go = async d => {
        const want = Math.max(0, Math.min(k + d, ST.length - 1)), c = client(); if (!c) return;
        const { error } = await c.rpc('nabiz_deck_set', { p_pin: o.pin || '', p_step: step, p_pos: want });
        if (error) return flash(ui.msg, 'İlerletilemedi: ' + error.message, true);
        at = Date.now(); zap(d > 0 ? 'up' : 'down'); show(want, d);
      };
      $('.sg-next', ui.inp).addEventListener('click', () => go(1));
      $('.sg-prev', ui.inp).addEventListener('click', () => go(-1));
    }
    const tv = setInterval(tick, 500);
    return { set(r) { rows = r; const m = r.find(x => x.device === DEV); mine = m ? m.value : null; if (k >= 0) voteUI(); }, stop: () => { stopA(); clearInterval(tv); } };
  }

  function client() {
    if (sb || !window.supabase) return sb;
    sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: false } });
    let t;
    chan = sb.channel('nabiz-resp')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nabiz_resp' }, () => { clearTimeout(t); t = setTimeout(() => subs.forEach(f => f()), 250); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'nabiz_alert' }, p => { if (p.new) { lastAlert = p.new; aSubs.forEach(f => f(p.new)); } })
      .subscribe();
    const pullAlert = () => sb.from('nabiz_alert').select('deck_step, deck_pos, deck_at, ttl_cur').eq('id', 1).maybeSingle().then(({ data }) => { if (data) { lastAlert = data; aSubs.forEach(f => f(data)); } });
    pullAlert(); setInterval(pullAlert, 6000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pullAlert(); });
    return sb;
  }
  let lastAlert = null; const aSubs = new Set();
  function onAlert(fn) { client(); aSubs.add(fn); if (lastAlert) fn(lastAlert); return () => aSubs.delete(fn); }
  // a widget key is the step index, or "step.slot" for a second widget on the same step
  const parse = k => { const [a, b] = String(k).split('.'); return { step: +a, slot: +(b || 0) }; };
  async function fetchRows(key) {
    const c = client(); if (!c) return [];
    const { step, slot } = parse(key);
    const { data } = await c.from('nabiz_resp').select('device,value,at').eq('step', step).eq('slot', slot).order('at');
    return data || [];
  }
  async function respond(key, value) {
    const c = client(); if (!c) throw new Error('offline');
    const { step, slot } = parse(key);
    const { error } = await c.rpc('nabiz_respond', { p_step: step, p_device: DEV, p_value: String(value), p_slot: slot });
    if (error) throw error;
  }
  async function clear(pin, step) {
    const c = client();
    const { data, error } = await c.rpc('nabiz_clear_resp', { p_pin: pin, p_step: step });
    if (error) throw error; return data;
  }

  /* ---------- shared shell ---------- */
  const LABEL = { phone: 'WHATSAPP GRUBU', stages: 'AŞAMA AŞAMA', ttl: 'İKİ DOĞRU · BİR YALAN', poll: 'CANLI ANKET', scale: 'SEN NEREDESİN?', words: 'KELİME BULUTU', quiz: 'TERİM TESTİ', deck: 'SORU DESTESİ', secret: 'ÇOK GİZLİ', facts: 'KİM SÖYLEDİ?', ask: 'SORU DUVARI', speech: 'KONUŞMA PROVASI', rank: 'SIRALA', mark: 'ANAHTAR KELİMELER' };
  function shell(el, ia, proj) {
    el.innerHTML = `<div class="ia ia-${ia.type}${proj ? ' proj' : ''}">
      <div class="ia-head"><span class="ia-tag mono"><i class="ia-dot"></i>${esc(ia.tag || LABEL[ia.type])}</span><span class="ia-n mono" data-n>0 yanıt</span></div>
      <h3 class="ia-q">${esc(ia.q)}</h3>
      <div class="ia-in" data-in></div>
      <div class="ia-out" data-out></div>
      <p class="ia-msg mono" data-msg></p>
    </div>`;
    const root = $('.ia', el);
    animate(root, { opacity: [0, 1], y: [40, 0], scale: [.96, 1] }, { duration: .7, delay: .5, ease: [.2, .8, .2, 1] });
    return { root, inp: $('[data-in]', root), out: $('[data-out]', root), n: $('[data-n]', root), msg: $('[data-msg]', root) };
  }
  function flash(msg, text, bad) { msg.textContent = text; msg.classList.toggle('bad', !!bad); animate(msg, { opacity: [0, 1], y: [6, 0] }, { duration: .3 }); }
  // Turkish: no plural after a number ("3 yanıt")
  function count(n, rows, word = 'yanıt') { n.textContent = `${rows.length} ${word}`; }

  /* ---------- POLL ---------- */
  function poll(ui, step, ia, proj) {
    let mine = getMine(step), rows = [];
    ui.out.innerHTML = ia.opts.map((o, i) => `<div class="pl-row" style="--c:${COLS[i % COLS.length]}" data-i="${i}">
        <div class="pl-fill"></div><span class="pl-l">${esc(o)}</span><b class="pl-p mono">0%</b></div>`).join('');
    if (!proj) {
      ui.inp.innerHTML = ia.opts.map((o, i) => `<button class="pl-btn" style="--c:${COLS[i % COLS.length]}" data-i="${i}"><i>${String.fromCharCode(65 + i)}</i><span>${esc(o)}</span></button>`).join('');
      animate($$('.pl-btn', ui.inp), { opacity: [0, 1], x: [-30, 0] }, { delay: stagger(.07, { startDelay: .7 }) });
      const vote = async (b, e) => {
        window.FX && FX.ripple && FX.ripple(b, e);
        const v = b.dataset.i; if (v === mine) return;
        try { await respond(step, v); ui.refresh(); mine = v; setMine(step, v); zap('up'); paint(true); flash(ui.msg, 'Oyun sayıldı ✓ — değiştirmek için başka bir seçeneğe dokun'); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      };
      $$('.pl-btn', ui.inp).forEach(b => b.addEventListener('click', e => vote(b, e)));
      $$('.pl-row', ui.out).forEach(b => { b.setAttribute('role', 'button'); b.tabIndex = 0; b.addEventListener('click', e => vote(b, e)); });
    }
    function paint(anim) {
      const tot = rows.length, cnt = ia.opts.map(() => 0);
      rows.forEach(r => { const i = +r.value; if (cnt[i] != null) cnt[i]++; });
      const show = proj || mine != null;
      ui.root.classList.toggle('voted', show);
      const max = Math.max(1, ...cnt);
      $$('.pl-row', ui.out).forEach((row, i) => {
        const p = tot ? Math.round(cnt[i] / tot * 100) : 0;
        $('.pl-fill', row).style.width = (tot ? cnt[i] / (proj ? max : tot) * 100 : 0) + '%';
        $('.pl-p', row).textContent = proj ? `${cnt[i]} · ${p}%` : `${p}%`;
        row.classList.toggle('mine', String(i) === mine);
        row.classList.toggle('top', tot > 0 && cnt[i] === max);
      });
      $$('.pl-btn', ui.inp).forEach(b => b.classList.toggle('on', b.dataset.i === mine));
      count(ui.n, rows, 'oy');
      if (anim && show) animate($$('.pl-row', ui.out), { opacity: [.4, 1] }, { delay: stagger(.05) });
    }
    return { set(r) { rows = r; const m = r.find(x => x.device === DEV); mine = m ? m.value : null; paint(false); }, paint };
  }

  /* ---------- SCALE ---------- */
  function scale(ui, step, ia, proj) {
    let mine = getMine(step), rows = [];
    ui.out.innerHTML = `<div class="sc-track"><div class="sc-grad"></div><div class="sc-dots"></div><div class="sc-avg"><b class="mono">ort.</b></div></div>
      <div class="sc-ends mono"><span>← ${esc(ia.l)}</span><span>${esc(ia.r)} →</span></div>`;
    if (!proj) {
      ui.inp.innerHTML = `<div class="sc-pick"><input type="range" min="0" max="100" value="${mine ?? 50}" aria-label="${esc(ia.q)}"><output class="mono"></output></div>
        <button class="btn solid sc-go">Gönder ✓</button>`;
      const r = $('input', ui.inp), o = $('output', ui.inp);
      const lab = v => v < 20 ? ia.l : v > 80 ? ia.r : v < 42 ? `Biraz “${ia.l}” tarafında` : v > 58 ? `Biraz “${ia.r}” tarafında` : 'Tam ortada';
      const upd = () => { o.textContent = lab(+r.value); r.style.setProperty('--v', r.value + '%'); };
      r.addEventListener('input', upd); upd();
      $('.sc-go', ui.inp).addEventListener('click', async e => {
        window.FX && FX.ripple && FX.ripple(e.currentTarget, e);
        try { await respond(step, r.value); ui.refresh(); mine = r.value; setMine(step, mine); zap('up'); paint(); flash(ui.msg, 'Kaydedildi ✓ — değiştirmek için kaydırıp yeniden gönder'); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      });
    }
    const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
    function paint() {
      const show = proj || mine != null;
      ui.root.classList.toggle('voted', show);
      const dots = $('.sc-dots', ui.out), have = new Map($$('.sc-dot', dots).map(d => [d.dataset.d, d]));
      rows.forEach(r => {
        let d = have.get(r.device);
        if (!d) { d = document.createElement('i'); d.className = 'sc-dot'; d.dataset.d = r.device; d.style.top = (12 + hash(r.device) % 76) + '%'; dots.append(d); animate(d, { scale: [0, 1.6, 1] }, { duration: .5 }); }
        d.style.left = (+r.value) + '%';
        d.classList.toggle('mine', r.device === DEV);
        have.delete(r.device);
      });
      have.forEach(d => d.remove());
      const avgEl = $('.sc-avg', ui.out);
      if (rows.length) { const a = rows.reduce((s, r) => s + +r.value, 0) / rows.length; avgEl.style.left = a + '%'; avgEl.hidden = false; }
      else avgEl.hidden = true;
      count(ui.n, rows);
    }
    return { set(r) { rows = r; const m = r.find(x => x.device === DEV); mine = m ? m.value : null; paint(); }, paint };
  }

  /* ---------- WORDS ---------- */
  function words(ui, step, ia, proj) {
    let rows = [];
    const max = ia.max || 20;
    ui.out.innerHTML = `<div class="wc"><p class="wc-empty mono">İlk kelime bekleniyor…</p></div>`;
    if (!proj) {
      ui.inp.innerHTML = `<form class="wc-form"><input maxlength="${max}" placeholder="${esc(ia.ph || 'Buraya yaz')}" autocomplete="off" autocapitalize="off" enterkeyhint="send"><button class="btn solid">Gönder ✓</button></form>`;
      const f = $('form', ui.inp), inp = $('input', f), mine = getMine(step);
      if (mine) inp.value = mine;
      f.addEventListener('submit', async e => {
        e.preventDefault();
        const v = inp.value.trim(); if (!v) return;
        if (!ia.multi && v.split(/\s+/).length > (ia.words || 1)) { flash(ui.msg, ia.words > 1 ? `En fazla ${ia.words} kelime.` : 'Sadece tek kelime!', true); animate(inp, { x: [0, -8, 8, -4, 0] }, { duration: .35 }); return; }
        try { await respond(step, v); ui.refresh(); setMine(step, v); zap('up'); inp.blur(); flash(ui.msg, `“${v}” duvarda ✓ — değiştirmek için yeniden gönder`); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      });
    }
    const norm = s => s.toLocaleLowerCase('tr-TR').replace(/[.!?,;:"“”‘’']+/g, '').trim();
    function paint() {
      const wc = $('.wc', ui.out), m = new Map();
      rows.forEach(r => { const k = norm(r.value); if (!k) return; const e = m.get(k) || { t: r.value.replace(/[.!?,;]+$/, ''), n: 0, mine: false }; e.n++; if (r.device === DEV) e.mine = true; m.set(k, e); });
      $('.wc-empty', wc) && m.size && $('.wc-empty', wc).remove();
      if (!m.size && !$('.wc-empty', wc)) wc.innerHTML = '<p class="wc-empty mono">İlk kelime bekleniyor…</p>';
      const top = Math.max(1, ...[...m.values()].map(e => e.n));
      const have = new Map($$('.wc-w', wc).map(w => [w.dataset.k, w]));
      [...m.entries()].forEach(([k, e], i) => {
        let w = have.get(k);
        const isNew = !w;
        if (isNew) {
          w = document.createElement('span'); w.className = 'wc-w'; w.dataset.k = k; w.textContent = e.t;
          w.style.setProperty('--c', COLS[[...k].reduce((s, c) => s + c.charCodeAt(0), 0) % COLS.length]);
          w.style.setProperty('--r', ((k.length * 7) % 9 - 4) + 'deg');
          // insert at a random spot so the cloud doesn't read like a list
          const kids = $$('.wc-w', wc); const at = kids[Math.floor(Math.random() * (kids.length + 1))];
          at ? wc.insertBefore(w, at) : wc.append(w);
        }
        const f = (proj ? 1.4 : 1) * (1 + (e.n - 1) / Math.max(1, top - 1 || 1) * 1.8);
        w.style.setProperty('--s', (top === 1 ? 1 : f).toFixed(2));
        w.classList.toggle('mine', e.mine);
        w.dataset.n = e.n > 1 ? '×' + e.n : '';
        if (isNew) animate(w, { scale: [0, 1.25, 1], opacity: [0, 1], filter: ['blur(8px)', 'blur(0px)'] }, { duration: .6, ease: [.2, .8, .2, 1] });
        else if (+w.dataset.last !== e.n) animate(w, { scale: [1.35, 1] }, { type: 'spring', bounce: .5 });
        w.dataset.last = e.n;
        have.delete(k);
      });
      have.forEach(w => animate(w, { opacity: 0, scale: .5 }, { duration: .25 }).then(() => w.remove()));
      count(ui.n, rows, ia.words > 1 ? 'yanıt' : 'kelime');
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- QUIZ (terms) ---------- */
  function quiz(ui, step, ia, proj) {
    let rows = [], done = getMine(step) != null;
    const ROUNDS = ia.rounds || 6;
    ui.out.innerHTML = `<div class="qz-hist"></div><p class="qz-avg mono"></p>`;
    if (!proj) {
      const T = (window.GL_TERMS || []).slice();
      let order = [], k = 0, score = 0, lock = false;
      const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
      const start = () => { order = shuffle(T.map((_, i) => i)).slice(0, ROUNDS); k = 0; score = 0; ui.root.classList.remove('voted'); q(); };
      const q = () => {
        const ans = order[k], opts = shuffle([ans, ...shuffle(T.map((_, i) => i).filter(i => i !== ans)).slice(0, 3)]);
        ui.inp.innerHTML = `<div class="qz-top mono"><span>SORU ${k + 1}/${ROUNDS}</span><span class="qz-sc">💓 ${score}</span></div>
          <div class="qz-bar"><i style="width:${k / ROUNDS * 100}%"></i></div>
          <p class="qz-def">${esc(T[ans].d)}</p>
          <div class="qz-opts">${opts.map(i => `<button class="qz-o" data-i="${i}"><span>${T[i].ic}</span>${esc(T[i].t)}</button>`).join('')}</div>`;
        animate('.qz-def', { opacity: [0, 1], y: [20, 0] }, { duration: .4 });
        animate($$('.qz-o', ui.inp), { opacity: [0, 1], scale: [.85, 1] }, { delay: stagger(.06, { startDelay: .15 }), type: 'spring', bounce: .4 });
        lock = false;
        $$('.qz-o', ui.inp).forEach(b => b.addEventListener('click', () => {
          if (lock) return; lock = true;
          const ok = +b.dataset.i === ans;
          b.classList.add(ok ? 'ok' : 'no');
          if (ok) { score++; zap('up'); animate(b, { scale: [1, 1.08, 1] }, { duration: .35 }); }
          else { zap('down'); animate(b, { x: [0, -10, 10, -6, 0] }, { duration: .4 }); $(`.qz-o[data-i="${ans}"]`, ui.inp).classList.add('ok'); if (navigator.vibrate) try { navigator.vibrate(80); } catch (e) {} }
          $('.qz-sc', ui.inp).textContent = '💓 ' + score;
          setTimeout(() => { k++; k < ROUNDS ? q() : end(); }, ok ? 800 : 1700);
        }));
      };
      const end = async () => {
        const msg = score === ROUNDS ? 'Kusursuz! Nabız tam yerinde 💓' : score >= ROUNDS - 2 ? 'Güçlü nabız!' : score >= ROUNDS / 2 ? 'Fena değil — kartlara bir daha bak.' : 'Nabız zayıf — kartlara geri dön!';
        ui.inp.innerHTML = `<div class="qz-end"><b class="qz-big">${score}<small>/${ROUNDS}</small></b><p>${msg}</p><button class="btn ghost qz-again">Tekrar oyna ↻</button></div>`;
        animate('.qz-big', { scale: [0, 1.2, 1], rotate: [-10, 0] }, { duration: .7 });
        window.FX && FX.bolts && score >= ROUNDS - 1 && FX.bolts(ui.root, '#ffd35a', 6);
        $('.qz-again', ui.inp).addEventListener('click', start);
        done = true; ui.root.classList.add('voted');
        try { await respond(step, score); ui.refresh(); setMine(step, score); } catch (e) { flash(ui.msg, 'Puan gönderilemedi — çevrimdışısın.', true); }
        paint();
      };
      if (!T.length) ui.inp.innerHTML = '<p class="mono muted">Test şu an kullanılamıyor.</p>';
      else if (done) { ui.inp.innerHTML = `<div class="qz-end"><b class="qz-big">${getMine(step)}<small>/${ROUNDS}</small></b><p>Puanın</p><button class="btn ghost qz-again">Tekrar oyna ↻</button></div>`; $('.qz-again', ui.inp).addEventListener('click', start); }
      else { ui.inp.innerHTML = `<button class="btn solid big qz-start">Teste başla ▶</button><p class="mono muted">${ROUNDS} tanım · doğru terimi seç · kazanana sadece şan ve şöhret</p>`; $('.qz-start', ui.inp).addEventListener('click', start); }
    }
    function paint() {
      ui.root.classList.toggle('voted', proj || done);
      rows = rows.filter(r => /^\d+$/.test(r.value) && +r.value <= ROUNDS);
      const h = Array(ROUNDS + 1).fill(0); rows.forEach(r => h[+r.value]++);
      const mx = Math.max(1, ...h), me = getMine(step);
      $('.qz-hist', ui.out).innerHTML = h.map((n, s) => `<div class="qz-col${String(s) === String(me) && !proj ? ' mine' : ''}"><i style="height:${n / mx * 100}%"><b class="mono">${n || ''}</b></i><span class="mono">${s}</span></div>`).join('');
      $('.qz-avg', ui.out).textContent = rows.length ? `Komite ortalaması: ${(rows.reduce((s, r) => s + +r.value, 0) / rows.length).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} / ${ROUNDS}` : 'Henüz puan yok';
      count(ui.n, rows, 'puan');
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- DECK (local question cards) ---------- */
  function deck(ui, step, ia, proj, o = {}) {
    const cards = ia.cards, seq = ia.mode !== 'shuffle';
    if (seq) return deckSync(ui, step, ia, o);
    let k = 0, order = cards.map((_, i) => i);
    if (!seq) for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    ui.n.hidden = true;
    ui.inp.innerHTML = `<div class="dk"><div class="dk-stack"><i></i><i></i><article class="dk-card"><span class="dk-no mono"></span><p class="dk-q"></p></article></div>
      <div class="dk-nav">${seq ? '<button class="btn ghost dk-prev">←</button>' : ''}<button class="btn solid dk-next">${seq ? 'Sonraki tur →' : 'Yeni kart çek 🃏'}</button></div></div>`;
    const card = $('.dk-card', ui.inp);
    const show = (dir = 1) => {
      $('.dk-no', card).textContent = seq ? `TUR ${k + 1} / ${cards.length}` : `KART ${k + 1}`;
      $('.dk-q', card).textContent = cards[order[k % order.length]];
      card.style.setProperty('--c', COLS[k % COLS.length]);
      if (seq) { $('.dk-prev', ui.inp).disabled = k === 0; $('.dk-next', ui.inp).disabled = k >= cards.length - 1; }
      animate(card, { rotateY: [dir * 90, 0], opacity: [0, 1], x: [dir * 60, 0] }, { duration: .5, ease: [.2, .8, .2, 1] });
    };
    $('.dk-next', ui.inp).addEventListener('click', e => { window.FX && FX.ripple && FX.ripple(e.currentTarget, e); zap('up'); k++; if (!seq && k % order.length === 0) order.reverse(); show(1); });
    seq && $('.dk-prev', ui.inp).addEventListener('click', () => { if (k) { zap('down'); k--; show(-1); } });
    show(1);
    return { local: true };
  }

  /* ---------- SECRET (balanced random role per phone) ---------- */
  function secret(ui, step, ia, proj) {
    let rows = [], asked = false;
    const it = ia.items, mineIdx = () => { const i = rows.findIndex(r => r.device === DEV); return i < 0 ? -1 : i % it.length; };
    if (!proj) {
      ui.inp.innerHTML = `<button class="btn solid big sc-get">${esc(ia.btn || 'Gizli kartımı göster')} 🤫</button>`;
      $('.sc-get', ui.inp).addEventListener('click', async e => {
        if (asked) return; asked = true;
        try { await respond(step, 'in'); ui.refresh(); zap('up'); } catch (err) { asked = false; flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Bağlanamadı — tekrar dene.', true); }
      });
    }
    function paint() {
      const cnt = it.map(() => 0); rows.forEach((r, i) => cnt[i % it.length]++);
      ui.out.innerHTML = `<div class="sx-herds">${it.map((x, i) => `<span style="--c:${COLS[i % COLS.length]}"><b>${x.ic}</b>${proj ? esc(x.t) + ' ' : ''}<em class="mono">×${cnt[i]}</em></span>`).join('')}</div>`;
      count(ui.n, rows, 'oyuncu');
      if (proj) return;
      const m = mineIdx();
      if (m < 0) return;
      if (!$('.sx-card', ui.inp) || +$('.sx-card', ui.inp).dataset.m !== m) {
        const x = it[m];
        ui.inp.innerHTML = `<button class="sx-card" data-m="${m}" style="--c:${COLS[m % COLS.length]}"><span class="sx-cover"><b>🔒</b>Görmek için basılı tut<small>kimse görmesin!</small></span>
          <span class="sx-face"><b>${x.ic}</b><strong>${esc(x.t)}</strong><small>${esc(x.s || '')}</small></span></button>`;
        const c = $('.sx-card', ui.inp);
        const on = e => { e.preventDefault(); c.classList.add('peek'); if (navigator.vibrate) try { navigator.vibrate(30); } catch (er) {} };
        const off = () => c.classList.remove('peek');
        c.addEventListener('pointerdown', on); ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => c.addEventListener(ev, off));
        c.addEventListener('contextmenu', e => e.preventDefault());
        animate(c, { scale: [.6, 1], rotate: [-6, 0], opacity: [0, 1] }, { type: 'spring', bounce: .45 });
      }
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- FACTS (anonymous, revealed one by one on the projector) ---------- */
  function facts(ui, step, ia, proj) {
    let rows = [], order = [], k = 0;
    if (!proj) {
      ui.inp.innerHTML = `<form class="wc-form tall"><textarea maxlength="${ia.max || 120}" rows="3" placeholder="${esc(ia.ph || 'Buraya yaz')}"></textarea><button class="btn solid">Şapkaya at 🎩</button></form>`;
      const f = $('form', ui.inp), t = $('textarea', f), mine = getMine(step);
      if (mine) t.value = mine;
      f.addEventListener('submit', async e => {
        e.preventDefault(); const v = t.value.trim(); if (v.length < 3) return;
        try { await respond(step, v); ui.refresh(); setMine(step, v); zap('up'); t.blur(); flash(ui.msg, 'Şapkada ✓ — sakın belli etme 😐'); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      });
    } else {
      ui.out.innerHTML = `<article class="fx-card"><span class="fx-no mono"></span><p class="fx-t"></p></article>
        <div class="dk-nav"><button class="btn ghost fx-prev">←</button><button class="btn solid fx-next">Sonraki bilgi →</button></div>`;
      $('.fx-next', ui.out).addEventListener('click', () => { if (k < order.length - 1) { k++; zap('up'); paint(1); } });
      $('.fx-prev', ui.out).addEventListener('click', () => { if (k > 0) { k--; zap('down'); paint(-1); } });
    }
    function paint(dir) {
      count(ui.n, rows, 'bilgi');
      if (!proj) return;
      const devs = rows.map(r => r.device);
      order = order.filter(d => devs.includes(d));
      devs.filter(d => !order.includes(d)).forEach(d => order.splice(order.length ? k + 1 + Math.floor(Math.random() * (order.length - k)) : 0, 0, d));
      k = Math.min(k, Math.max(0, order.length - 1));
      const r = rows.find(x => x.device === order[k]);
      $('.fx-no', ui.out).textContent = order.length ? `BİLGİ ${k + 1} / ${order.length}` : 'BİLGİLER BEKLENİYOR…';
      $('.fx-t', ui.out).textContent = r ? r.value : 'Delegeler tuhaf bilgilerini telefonlarına yazıyor.';
      $('.fx-prev', ui.out).disabled = k === 0; $('.fx-next', ui.out).disabled = k >= order.length - 1;
      if (dir) animate('.fx-card', { rotateX: [dir * 70, 0], opacity: [0, 1] }, { duration: .5, ease: [.2, .8, .2, 1] });
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- ASK (question wall) ---------- */
  function ask(ui, step, ia, proj) {
    let rows = [];
    if (!proj) {
      ui.inp.innerHTML = `<form class="wc-form tall"><textarea maxlength="${ia.max || 140}" rows="2" placeholder="${esc(ia.ph || 'Sorun…')}"></textarea><button class="btn solid">${esc(ia.btn || 'Paylaş ✓')}</button></form>`;
      const f = $('form', ui.inp), t = $('textarea', f), mine = getMine(step);
      if (mine) t.value = mine;
      f.addEventListener('submit', async e => {
        e.preventDefault(); const v = t.value.trim(); if (v.length < 3) return;
        try { await respond(step, v); ui.refresh(); setMine(step, v); zap('up'); t.blur(); flash(ui.msg, 'Paylaşıldı ✓ — değiştirmek için düzenleyip yeniden paylaş'); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      });
    }
    const EMPTY = `<p class="wc-empty mono">${esc(ia.empty || 'Henüz soru yok.')}</p>`;
    ui.out.innerHTML = `<div class="aw">${EMPTY}</div>`;
    function paint() {
      const aw = $('.aw', ui.out), have = new Map($$('.aw-q', aw).map(q => [q.dataset.d, q]));
      if (rows.length) $('.wc-empty', aw)?.remove(); else if (!$('.wc-empty', aw)) aw.innerHTML = EMPTY;
      [...rows].reverse().forEach((r, i) => {
        let q = have.get(r.device);
        if (!q) { q = document.createElement('div'); q.className = 'aw-q'; q.dataset.d = r.device; q.style.setProperty('--c', COLS[[...r.device].reduce((s, c) => s + c.charCodeAt(0), 0) % COLS.length]); aw.prepend(q); animate(q, { opacity: [0, 1], y: [-20, 0], scale: [.9, 1] }, { duration: .45 }); }
        q.textContent = r.value; q.classList.toggle('mine', r.device === DEV);
        have.delete(r.device);
      });
      have.forEach(q => q.remove());
      count(ui.n, rows, ia.noun || 'soru');
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- RANK (tap the options in order; results = average position) ---------- */
  function rank(ui, step, ia, proj) {
    const N = ia.opts.length;
    let rows = [], order = [];
    const saved = getMine(step); if (saved) order = [...saved].map(Number).filter(i => i < N);
    ui.out.innerHTML = `<div class="rk-res">${ia.opts.map((o, i) => `<div class="rk-row" data-i="${i}" style="--c:${COLS[i % COLS.length]}"><div class="rk-fill"></div><b class="rk-pos mono">–</b><span class="rk-l">${esc(o)}<i class="rk-avg mono"></i></span></div>`).join('')}</div>`;
    if (!proj) {
      ui.inp.innerHTML = `<p class="rk-hint mono">${esc(ia.hint || 'Sırayla dokun — ilk dokunduğun 1 numara olur')}</p>
        <div class="rk-pick">${ia.opts.map((o, i) => `<button class="rk-btn" data-i="${i}" style="--c:${COLS[i % COLS.length]}"><b class="mono"></b><span>${esc(o)}</span></button>`).join('')}</div>
        <div class="rk-bar"><button class="btn ghost rk-reset">Sıfırla</button><button class="btn solid rk-go" disabled>Gönder ✓</button></div>`;
      const btns = $$('.rk-btn', ui.inp), go = $('.rk-go', ui.inp);
      const draw = () => {
        btns.forEach(b => { const k = order.indexOf(+b.dataset.i); b.classList.toggle('on', k >= 0); $('b', b).textContent = k >= 0 ? k + 1 : ''; });
        go.disabled = order.length < N;
        go.textContent = order.length < N ? `${N - order.length} tane kaldı…` : 'Gönder ✓';
      };
      btns.forEach(b => b.addEventListener('click', e => {
        const i = +b.dataset.i, k = order.indexOf(i);
        if (k >= 0) order.splice(k); else { order.push(i); window.FX && FX.ripple && FX.ripple(b, e); animate(b, { scale: [.94, 1] }, { duration: .25 }); }
        if (order.length === N - 1) order.push(...[...Array(N).keys()].filter(x => !order.includes(x)));
        draw();
      }));
      $('.rk-reset', ui.inp).addEventListener('click', () => { order = []; draw(); });
      go.addEventListener('click', async e => {
        if (order.length < N) return;
        window.FX && FX.ripple && FX.ripple(go, e);
        const v = order.join('');
        try { await respond(step, v); ui.refresh(); setMine(step, v); zap('up'); flash(ui.msg, 'Sıralaman kaydedildi ✓ — istediğin zaman değiştirip yeniden gönderebilirsin'); }
        catch (err) { flash(ui.msg, err.message === 'step locked' ? 'Bu adım henüz açılmadı.' : 'Gönderilemedi — bağlantını kontrol et.', true); }
      });
      animate(btns, { opacity: [0, 1], x: [-24, 0] }, { delay: stagger(.06, { startDelay: .6 }) });
      draw();
    }
    function paint() {
      const valid = a => a.length === N && new Set(a).size === N && a.every(i => i >= 0 && i < N);
      const ok = rows.map(r => [...r.value].map(Number)).filter(valid);
      const mineRow = rows.find(r => r.device === DEV);
      ui.root.classList.toggle('voted', proj || !!mineRow);
      const sum = Array(N).fill(0), first = Array(N).fill(0);
      ok.forEach(a => a.forEach((opt, pos) => { sum[opt] += pos + 1; if (pos === 0) first[opt]++; }));
      const avg = sum.map(x => ok.length ? x / ok.length : 0);
      const sorted = [...Array(N).keys()].sort((a, b) => ok.length ? avg[a] - avg[b] : a - b);
      const els = $$('.rk-row', ui.out), before = new Map(els.map(el => [el, el.getBoundingClientRect().top]));
      els.forEach(el => {
        const i = +el.dataset.i, p = sorted.indexOf(i);
        el.style.order = p;
        $('.rk-pos', el).textContent = ok.length ? p + 1 : '–';
        $('.rk-fill', el).style.width = ok.length ? ((N - avg[i]) / (N - 1) * 100) + '%' : '0%';
        $('.rk-avg', el).textContent = ok.length ? `ort. ${avg[i].toLocaleString('tr-TR', { maximumFractionDigits: 1 })}${first[i] ? ` · ${first[i]} kez 1.` : ''}` : '';
        el.classList.toggle('top', ok.length > 0 && p === 0);
        el.classList.toggle('mine', !!mineRow && mineRow.value[0] === String(i));
      });
      els.forEach(el => { const d = before.get(el) - el.getBoundingClientRect().top; if (d && Math.abs(d) < 2000) animate(el, { y: [d, 0] }, { duration: .6, ease: [.2, .8, .2, 1] }); });
      count(ui.n, ok, 'sıralama');
    }
    return { set(r) { rows = r; paint(); }, paint };
  }

  /* ---------- MARK (tap the key words — local; on the projector the chair marks live) ---------- */
  function mark(ui, step, ia, proj) {
    const key = 'gl-mark-' + step;
    let on = new Set(); try { on = new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch (e) {}
    let w = 0;
    ui.out.innerHTML = `<p class="mk-text">${ia.text.split(/(\s+)/).map(p => !p || /^\s+$/.test(p) ? p : `<span class="mk-w" data-w="${w++}">${esc(p)}</span>`).join('')}</p>
      <p class="mk-hint mono">${esc(ia.hint || 'Anahtar kelimelerin altını çizmek için dokun')}</p>`;
    const words = $$('.mk-w', ui.out);
    const draw = () => { words.forEach(s => s.classList.toggle('on', on.has(+s.dataset.w))); ui.n.textContent = `${on.size} işaretli`; };
    words.forEach(s => s.addEventListener('click', () => {
      const i = +s.dataset.w; on.has(i) ? on.delete(i) : on.add(i);
      try { localStorage.setItem(key, JSON.stringify([...on])); } catch (e) {}
      if (on.has(i)) animate(s, { scale: [1.18, 1] }, { duration: .3 });
      draw();
    }));
    draw();
    return { local: true };
  }

  /* ---------- SPEECH (local practice timer) ---------- */
  function speech(ui, step, ia, proj) {
    const P = ia.presets; let cur = 0, left = P[0].s, run = false, last = 0, raf, warned = false, ended = false;
    ui.n.hidden = true;
    ui.inp.innerHTML = `<div class="sp-tabs">${P.map((p, i) => `<button class="sp-tab${i ? '' : ' on'}" data-i="${i}">${esc(p.n)}<small class="mono">${Math.floor(p.s / 60)}:${String(p.s % 60).padStart(2, '0')}</small></button>`).join('')}</div>
      <div class="sp-face"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="sp-bg"/><circle cx="100" cy="100" r="88" class="sp-arc"/></svg><div class="sp-t mono">0:00</div><div class="sp-tip mono"></div></div>
      <div class="dk-nav"><button class="btn ghost sp-reset">Sıfırla</button><button class="btn solid sp-go">Başlat ▶</button></div>`;
    const arc = $('.sp-arc', ui.inp), C2 = 2 * Math.PI * 88; arc.style.strokeDasharray = C2;
    const fmt = v => (v < 0 ? '+' : '') + Math.floor(Math.abs(v) / 60) + ':' + String(Math.floor(Math.abs(v) % 60)).padStart(2, '0');
    function draw() {
      const tot = P[cur].s, face = $('.sp-face', ui.inp);
      $('.sp-t', ui.inp).textContent = fmt(Math.ceil(left));
      arc.style.strokeDashoffset = C2 * (1 - Math.max(0, left) / tot);
      face.classList.toggle('warn', left <= 30 && left > 0); face.classList.toggle('over', left <= 0);
      $('.sp-tip', ui.inp).textContent = left <= 0 ? 'SÜRE BİTTİ — toparla!' : left <= 30 ? 'son 30 saniye' : run ? (P[cur].tip || 'nefes al · göz teması · yavaş konuş') : 'hazır olunca başlat';
    }
    function tick() {
      if (!run) return;
      const now = Date.now(); left -= (now - last) / 1000; last = now;
      if (left <= 30 && !warned) { warned = true; zap('down'); if (navigator.vibrate) try { navigator.vibrate(120); } catch (e) {} }
      if (left <= 0 && !ended) { ended = true; zap('down'); setTimeout(() => zap('down'), 300); if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch (e) {} }
      draw();
    }
    const go = $('.sp-go', ui.inp);
    go.addEventListener('click', () => { run = !run; last = Date.now(); go.textContent = run ? 'Duraklat ❚❚' : 'Başlat ▶'; zap('up'); clearInterval(raf); if (run) raf = setInterval(tick, 200); draw(); });
    const reset = () => { run = false; clearInterval(raf); left = P[cur].s; warned = false; ended = false; go.textContent = 'Başlat ▶'; draw(); };
    $('.sp-reset', ui.inp).addEventListener('click', reset);
    $$('.sp-tab', ui.inp).forEach(b => b.addEventListener('click', () => { $$('.sp-tab', ui.inp).forEach(x => x.classList.toggle('on', x === b)); cur = +b.dataset.i; reset(); zap('up'); }));
    draw();
    return { local: true, stop: () => clearInterval(raf) };
  }

  /* ---------- PHONE: name + number for the committee WhatsApp group. Only the chair ever sees the numbers ---------- */
  function phone(ui, key, ia, proj, o = {}) {
    const ctl = !!o.control, c = client();
    ui.n.hidden = true;
    let stopped = false, iv = 0;
    const cnt = async () => { if (!c) return 0; const { data } = await c.rpc('nabiz_phone_count'); return typeof data === 'number' ? data : 0; };
    if (proj && !ctl) {
      ui.inp.innerHTML = `<div class="ph-board"><div class="ph-ic">📱</div><p class="ph-big">Telefonundan<br>adını + numaranı gönder</p><p class="ph-n mono"><b>0</b> numara geldi</p><p class="ph-lock mono">🔒 numaraları sadece başkanın görür</p></div>`;
      const tick = async () => { const n = await cnt(); if (stopped) return; const b = $('.ph-n b', ui.inp); if (b.textContent !== String(n)) { b.textContent = n; animate(b, { scale: [1.6, 1] }, { type: 'spring', bounce: .5 }); } };
      tick(); iv = setInterval(tick, 3000);
      return { local: true, stop: () => { stopped = true; clearInterval(iv); } };
    }
    if (ctl) {
      ui.inp.innerHTML = `<div class="ph-chair"><p class="ph-n mono"><b>0</b> numara geldi</p><div data-private><div class="ph-list"></div>
        <div class="dk-nav"><button class="btn solid ph-copy">📋 Hepsini kopyala</button><button class="btn ghost ph-vcf">⬇ Rehbere ekle (.vcf)</button></div></div></div>`;
      let rows = [];
      const load = async () => {
        if (!c) return; const { data, error } = await c.rpc('nabiz_phone_list', { p_pin: o.pin || '' });
        if (stopped) return;
        if (error) { $('.ph-list', ui.inp).innerHTML = `<p class="mono muted">Yüklenemedi: ${esc(error.message)}</p>`; return; }
        rows = data || []; $('.ph-n b', ui.inp).textContent = rows.length;
        $('.ph-list', ui.inp).innerHTML = rows.length ? rows.map(r => `<div class="ph-row"><span>${esc(r.name)}</span><a class="mono" href="tel:${esc(r.phone)}">${esc(r.phone)}</a></div>`).join('') : '<p class="mono muted">Henüz numara yok.</p>';
      };
      $('.ph-copy', ui.inp).addEventListener('click', async () => {
        const txt = rows.map(r => `${r.name}: ${r.phone}`).join('\n');
        try { await navigator.clipboard.writeText(txt); flash(ui.msg, `${rows.length} numara kopyalandı ✓`); } catch (e) { flash(ui.msg, 'Kopyalanamadı — listeyi elle seç.', true); }
      });
      $('.ph-vcf', ui.inp).addEventListener('click', () => {
        const v = rows.map(r => `BEGIN:VCARD\r\nVERSION:3.0\r\nFN:${r.name} (Sağlık K.)\r\nN:;${r.name} (Sağlık K.);;;\r\nTEL;TYPE=CELL:${r.phone}\r\nEND:VCARD`).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([v], { type: 'text/vcard' })); a.download = 'saglik-komitesi-rehber.vcf'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
      load(); iv = setInterval(load, 4000);
      return { local: true, stop: () => { stopped = true; clearInterval(iv); } };
    }
    // delegate phone
    let saved = null; try { saved = JSON.parse(localStorage.getItem('gl-phone') || 'null'); } catch (e) {}
    let me = saved && saved.name; if (!me) try { me = localStorage.getItem('gl-name'); } catch (e) {}
    ui.inp.innerHTML = `<form class="ph-form"><label class="mono">ADIN</label><select class="ph-name" required><option value="">Sen kimsin?</option></select>
      <label class="mono">TELEFONUN (WhatsApp)</label><input class="ph-tel" type="tel" inputmode="tel" autocomplete="tel" placeholder="05xx xxx xx xx" maxlength="20" required>
      <button class="btn solid big ph-send" type="submit">Başkanıma gönder 📱</button><p class="ph-lock mono">🔒 Bunu sadece başkanın görür — komitenin WhatsApp grubu için.</p></form>`;
    const sel = $('.ph-name', ui.inp), tel = $('.ph-tel', ui.inp), btn = $('.ph-send', ui.inp);
    if (saved && saved.phone) tel.value = saved.phone;
    (async () => { if (!c) return; const { data } = await c.rpc('nabiz_roster_names'); (data || []).forEach(n => { const op = document.createElement('option'); op.value = op.textContent = n; if (n === me) op.selected = true; sel.append(op); }); })();
    const done = () => { btn.textContent = 'Kaydedildi ✓ — değiştirmek için dokun'; btn.classList.remove('solid'); btn.classList.add('ghost'); };
    if (saved && saved.phone) done();
    $('.ph-form', ui.inp).addEventListener('submit', async e => {
      e.preventDefault();
      const name = sel.value, num = tel.value.replace(/[^0-9+]/g, '');
      if (!name) return flash(ui.msg, 'Önce adını seç.', true);
      if (num.length < 10 || num.length > 16) return flash(ui.msg, 'Bu numara hatalı görünüyor — örn. 0532 123 45 67', true);
      if (!c) return;
      btn.disabled = true;
      const { error } = await c.rpc('nabiz_phone_submit', { p_device: DEV, p_name: name, p_phone: num });
      btn.disabled = false;
      if (error) return flash(ui.msg, 'Gönderilemedi — bağlantını kontrol et.', true);
      try { localStorage.setItem('gl-phone', JSON.stringify({ name, phone: tel.value })); localStorage.setItem('gl-name', name); } catch (e) {}
      zap('up'); done(); flash(ui.msg, 'Tamamdır! Başkanın seni gruba ekleyecek 💬');
    });
    return { local: true };
  }

  const KINDS = { phone, stages, ttl, poll, scale, words, quiz, deck, secret, facts, ask, speech, rank, mark };

  function mountOne(el, step, ia, o) {
    const ui = shell(el, ia, !!o.projector);
    let alive = true, w;
    async function pull() { const r = await fetchRows(step).catch(() => null); if (alive && r && w && w.set) w.set(r); }
    ui.refresh = () => pull();
    w = KINDS[ia.type](ui, step, ia, !!o.projector, o);
    if (w.local) return () => { alive = false; w.stop && w.stop(); };
    pull(); subs.add(pull);
    const iv = setInterval(pull, 6000);
    const vis = () => { if (!document.hidden) pull(); };
    document.addEventListener('visibilitychange', vis);
    return () => { alive = false; subs.delete(pull); clearInterval(iv); document.removeEventListener('visibilitychange', vis); w.stop && w.stop(); };
  }

  function mount(el, step, ia, o = {}) {
    const list = (Array.isArray(ia) ? ia : [ia]).filter(x => x && KINDS[x.type]);
    if (!list.length) { el.innerHTML = ''; el.hidden = true; return () => {}; }
    el.hidden = false; el.innerHTML = '';
    const stops = list.map((x, k) => { const d = document.createElement('div'); d.className = 'ia-slot'; el.append(d); return mountOne(d, k ? `${step}.${k}` : step, x, o); });
    return () => stops.forEach(f => f());
  }

  window.GLIA = { mount, clear, device: DEV };
})();
