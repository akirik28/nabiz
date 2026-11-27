/* Chair — Energy meter control. Results are private: blurred until you hold 👁, never part of the projector view. */
(function () {
  const C = window.NABIZ;
  const $ = (s, r = document) => r.querySelector(s);
  const sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { persistSession: false } });
  const pin = () => { try { return sessionStorage.getItem('glc-pin') || ''; } catch (e) { return ''; } };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hm = t => t ? new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '';
  const day = t => new Date(t).toLocaleDateString('tr-TR', { weekday: 'short' });
  const colour = v => v < 25 ? '#ff5a6e' : v < 50 ? '#ff9a5a' : v < 75 ? '#ffd35a' : '#5ab8ff';
  const R = 80, LEN = Math.PI * R;

  let open = false, round = 0, rounds = [], busy = false, roster = [], kindNow = 'energy';
  const FACE = ['', '😫', '😕', '😐', '🙂', '🤩'];
  const dcol = v => ['#ff5a6e', '#ff5a6e', '#ff9a5a', '#ffd35a', '#5ab8ff', '#2ee6b8'][Math.round(v)] || '#2ee6b8';

  async function state() {
    const { data } = await sb.from(C.table).select('energy_open, energy_round, energy_kind').eq('id', 1).maybeSingle();
    if (data) { open = !!data.energy_open; round = data.energy_round || 0; kindNow = data.energy_kind || 'energy'; }
  }
  async function stats() {
    if (!pin()) return;
    const { data, error } = await sb.rpc('nabiz_energy_stats', { p_pin: pin() });
    if (!error && Array.isArray(data)) rounds = data;
  }
  async function loadRoster() {
    if (roster.length || !pin()) return;
    const { data } = await sb.rpc('nabiz_get_roster', { p_pin: pin() });
    if (data) roster = String(data).split('\n').map(s => s.trim()).filter(Boolean);
  }
  async function refresh() { await Promise.all([state(), stats(), loadRoster()]); paint(); }

  function paint() {
    const cur = rounds.find(r => r.id === round) || null;
    const last = open ? cur : rounds[0];
    const isDb = last && last.kind === 'debrief';
    $('#en-state').textContent = open ? `${kindNow === 'debrief' ? '🗣 Değerlendirme' : '💓 Enerji ölçer'} her telefonda açık · açılış ${hm(cur && cur.opened_at)}` : 'Kapalı — telefonlar serbest';
    $('#db-open').hidden = open; $('#db-q').disabled = open;
    $('#en-state').classList.toggle('on', open);
    $('#en-open').hidden = open; $('#en-close').hidden = !open; $('#en-label').disabled = open;
    $('#en-n').textContent = last ? `${last.n} yanıt` : '0 yanıt';
    $('#en-which').textContent = last ? `${isDb ? '🗣 Değerlendirme' : '💓 Enerji'} · ${open ? 'bu tur' : `son tur · ${day(last.opened_at)} ${hm(last.opened_at)}`}${last.question ? ' · ' + last.question : last.label ? ' · ' + last.label : ''}` : 'Henüz tur yok';
    const v = last && last.n ? last.avg : null;
    const val = $('#en-arc');
    val.setAttribute('stroke-dashoffset', v == null ? LEN : LEN * (1 - (isDb ? (v - 1) / 4 * 100 : v) / 100));
    val.setAttribute('stroke', v == null ? 'transparent' : 'url(#enGradC)');
    $('#en-avg').textContent = v == null ? '—' : isDb ? `${FACE[Math.round(v)]} ${v}/5` : v + '%';
    const bins = last ? last.bins : [0, 0, 0, 0, 0], mx = Math.max(1, ...bins);
    $('#en-bins').innerHTML = bins.map((b, i) => `<div><i style="height:${b / mx * 100}%;background:${isDb ? dcol(i + 1) : colour(i * 20 + 10)}"></i><b class="mono">${isDb ? FACE[i + 1] + ' ' : ''}${b}</b></div>`).join('');
    $('#en-hist').innerHTML = rounds.length ? rounds.map(r => `<tr><td class="mono">${day(r.opened_at)} ${hm(r.opened_at)}</td><td>${r.kind === 'debrief' ? '🗣 ' : '🔋 '}${esc(r.question || r.label || '—')}</td><td class="mono">${r.n}</td><td class="mono priv"><b style="color:${r.n ? (r.kind === 'debrief' ? dcol(r.avg) : colour(r.avg)) : 'inherit'}">${r.n ? (r.kind === 'debrief' ? r.avg + '/5' : r.avg + '%') : '—'}</b></td></tr>`).join('') : '<tr><td colspan="4" class="muted">Henüz kayıt yok.</td></tr>';
    // projection card (counts only)
    $('#en-proj-t').textContent = open ? (kindNow === 'debrief' ? 'NASILDI? Telefonundan 1–5 arası seç' : 'Telefonunu al — enerjin ne durumda?') : 'Kapalı';
    $('#en-proj-n').textContent = open && cur ? `${cur.n}${roster.length ? ' / ' + roster.length : ''} kişi gönderdi` : '';
    // private: who marked what
    const ppl = last && Array.isArray(last.people) ? [...last.people].sort((a, b) => b.value - a.value) : [];
    $('#en-pn').textContent = ppl.length ? `${ppl.length} isimli` : '';
    $('#en-people').innerHTML = ppl.length ? ppl.map(p => (isDb ? `<div class="en-p" style="--c:${dcol(p.value)}"><i style="width:${p.value * 20}%"></i><span>${esc(p.name)}</span><b>${FACE[p.value]} ${p.value}</b></div>` : `<div class="en-p" style="--c:${colour(p.value)}"><i style="width:${p.value}%"></i><span>${esc(p.name)}</span><b>${p.value}%</b></div>`)).join('') : '<p class="muted">Henüz yanıt yok.</p>';
    const got = new Set(ppl.map(p => p.name)), miss = roster.filter(n => !got.has(n));
    $('#en-miss').textContent = last && roster.length && miss.length ? `Göndermeyenler: ${miss.join(', ')}` : '';
    const badge = $('#r-energy');
    if (badge) { badge.hidden = !open; badge.querySelector('b').textContent = cur ? cur.n : 0; }
  }

  async function set(o, kind) {
    if (busy) return; busy = true;
    const { error } = await sb.rpc('nabiz_energy_set', { p_pin: pin(), p_open: o, p_label: $('#en-label').value, p_kind: kind || 'energy', p_question: kind === 'debrief' ? ($('#db-q').value || 'Bugün senin için nasıldı?') : null });
    busy = false;
    if (error) { alert('Ölçer değiştirilemedi: ' + error.message); return; }
    window.FX && FX.zap && FX.zap(o ? 'up' : 'down');
    if (!o) $('#en-label').value = '';
    refresh();
  }
  $('#en-open').addEventListener('click', () => set(true));
  $('#db-open').addEventListener('click', () => set(true, 'debrief'));
  window.GL_debriefAsk = async q => { $('#db-q').value = q; await set(true, 'debrief'); };
  window.GL_meterClose = () => set(false);
  $('#en-close').addEventListener('click', () => set(false));

  const box = $('#en-pane');

  // projection mode: only what may be projected is visible (default ON, remembered on this device)
  const pmBtn = $('#pm-btn');
  let pm = true; try { pm = localStorage.getItem('glc-pmode') !== '0'; } catch (e) {}
  function setPm(on) {
    pm = on; document.body.classList.toggle('pmode', on);
    pmBtn.setAttribute('aria-pressed', on);
    pmBtn.querySelector('span').textContent = on ? 'Yansıtma modu' : 'Özel mod';
    pmBtn.title = on ? 'Sadece yansıtılabilecek şeyler görünür. Özel mod için tıkla.' : 'İsimler dahil her şey görünür. Yansıtmadan önce tıkla.';
    try { localStorage.setItem('glc-pmode', on ? '1' : '0'); } catch (e) {}
    const onPane = document.querySelector('.pane.on');
    if (on && onPane && onPane.hasAttribute('data-private')) document.querySelector('.tabs button[data-tab="steps"]').click();
  }
  pmBtn.addEventListener('click', () => { setPm(!pm); window.FX && FX.zap && FX.zap(pm ? 'down' : 'up'); });
  setPm(pm);

  refresh();
  setInterval(() => { if (!document.hidden && (open || box.closest('.pane.on'))) refresh(); }, 4000);
  setInterval(() => { if (!document.hidden) state().then(paint); }, 15000);
})();
