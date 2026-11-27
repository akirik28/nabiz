/* Sadece chair: plan. GL_STEPS'ten (assets/js/steps.js) üretilir, böylece canlı adımlarla hep aynıdır.
   Oturum blokları (İstanbul saati) + blok içindeki boşluklar TAMPON olarak gösterilir. */
(function () {
  const DATES = { 1: '2026-11-27', 2: '2026-11-28', 3: '2026-11-29', 4: '2026-11-30' };
  const NAMES = { 1: '1. Gün · Icebreaker', 2: '2. Gün · Komite Çalışması I', 3: '3. Gün · Komite Çalışması II', 4: '4. Gün · Genel Kurul' };
  const BLOCKS = {
    1: [['17:20', '19:30', 'Komite oryantasyonu · sadece icebreaker → video']],
    2: [['09:00', '10:45', 'Komite 1'], ['10:45', '12:20', 'Kahve · seminer · kahve'], ['12:20', '13:20', 'Komite 2'], ['13:20', '14:20', 'Öğle'], ['14:20', '16:00', 'Komite 3'], ['16:00', '16:20', 'Kahve'], ['16:20', '17:30', 'Komite 4'], ['17:30', '17:50', 'Kahve'], ['17:50', '19:00', 'Komite 5']],
    3: [['09:00', '11:00', 'Komite 1'], ['11:00', '11:30', 'Kahve'], ['11:30', '13:00', 'Komite 2'], ['13:00', '14:00', 'Öğle'], ['14:00', '15:45', 'Komite 3'], ['15:45', '16:15', 'Kahve'], ['16:15', '17:30', 'Komite 4'], ['17:30', '17:45', 'Kahve'], ['17:45', '19:30', 'Komite 5']],
    4: [['09:00', '19:30', 'Genel Kurul (4 oturum) + Kapanış']]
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
  window.GL_CUT = ['1. gün: Hiç … yaptın mı? → 6 dk (−6)', '1. gün: Sessiz Sıra (−10)', '1. gün: Bunu kim yazdı? (−10)', 'Kriz Masası → 4 kart (−15)', 'Sırt Çantalı Beyin Fırtınası → 12 dk (−8)', '3. Rotasyon · Eşleştir → 30 dk (−15)', 'Genel Kurul provası → 30 dk (−15)'];
  window.GL_NEVER = ['1. gün sonu: konu videosu', 'Altın Kurallar + Bayrak', 'Kayıp Kutu + En çok kim sorumlu? + debrief', 'Uzman grupları', 'Amaç cümlesi', 'Banka / Hastane / Mezarlık', 'Son kontrol', 'Konuşma hazırlığı'];
})();
