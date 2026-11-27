/* Sadece chair: plan. GL_STEPS'ten (assets/js/steps.js) üretilir, böylece canlı adımlarla hep aynıdır.
   Oturum blokları (İstanbul saati) + blok içindeki boşluklar TAMPON olarak gösterilir. */
(function () {
  const DATES = { 1: '2026-11-27', 2: '2026-11-28', 3: '2026-11-29', 4: '2026-11-30' };
  const NAMES = { 1: '1. Gün · Tanışma', 2: '2. Gün · Komite Çalışması I', 3: '3. Gün · Komite Çalışması II', 4: '4. Gün · Genel Kurul' };
  const BLOCKS = {
    1: [['16:20', '17:15', 'Komite oryantasyonu · "Ben → Sen"'], ['17:35', '19:00', 'Komite çalışması · "Çatışma → Biz"']],
    2: [['12:45', '13:30', 'Blok 1 · konu'], ['13:30', '14:15', 'Öğle arası (tahmini)'], ['14:15', '16:15', 'Blok 2 · öğren + oyna'], ['16:15', '18:30', 'Blok 3 · problemler']],
    3: [['09:00', '10:30', 'Blok 1 · amaç + giriş'], ['10:30', '12:30', 'Blok 2 · işlem hükümleri'], ['12:30', '13:30', 'Öğle (tahmini)'], ['13:30', '16:20', 'Blok 3 · AKT\'yi bitir'], ['16:20', '19:30', 'Blok 4 · GA hazırlığı']],
    4: [['09:00', '19:00', 'Genel Kurul + Kapanış']]
  };
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const plan = {};
  [1, 2, 3, 4].forEach(d => {
    const steps = GL_STEPS.map((s, i) => ({ ...s, i })).filter(s => s.d === d);
    const used = new Set();
    const blocks = BLOCKS[d].map(([s, e, t]) => {
      const S = toMin(s), E = toMin(e);
      const inBlock = steps.filter(x => !used.has(x.i) && toMin(x.t) >= S && toMin(x.t) < E);
      inBlock.forEach(x => used.add(x.i));
      const items = [];
      let cur = inBlock.length ? Math.min(S, toMin(inBlock[0].t)) : S;
      inBlock.forEach(x => {
        const st = toMin(x.t);
        if (st > cur) items.push([fmt(cur), '⏱ TAMPON', st - cur]);
        const k = GL_KINDS[x.k] || {};
        items.push([x.t, `${k.ic || ''} ${x.title}${x.ia ? ' 📊' : ''}${x.vid ? ' 🎬' : ''}`, x.m, x.i]);
        cur = Math.max(cur, st + x.m);
      });
      if (d !== 4 && cur < E) items.push([fmt(cur), '⏱ TAMPON', E - cur]);
      return { s, e, t, items };
    }).filter(b => b.items.length);
    const left = steps.filter(x => !used.has(x.i));
    if (left.length) blocks.push({ s: left[0].t, e: '', t: 'Diğer', items: left.map(x => [x.t, x.title, x.m, x.i]) });
    plan[DATES[d]] = { name: NAMES[d], blocks };
  });
  window.GL_PLAN = plan;
  window.GL_CUT = ['Hızlı Tanışma → 8 dk (−4)', 'Kör Hayvan Oyunu (−7; grupları chair kartla dağıtır)', 'Kovan / Ninja enerjileri (−5 her biri)', 'Kriz Masası → 4 kart (−15)', 'Sırt Çantalı Beyin Fırtınası → 12 dk (−8)', '4. Rotasyon · Eşleştir → 25 dk (−15)', 'Genel Kurul provası → 30 dk (−15)'];
  window.GL_NEVER = ['Altın Kurallar + Bayrak', 'Kayıp Kutu + En çok kim sorumlu? + debrief', 'Konu videosu', 'Uzman grupları', 'Amaç cümlesi', 'Banka / Hastane / Mezarlık', 'Son kontrol', 'Konuşma hazırlığı'];
})();
