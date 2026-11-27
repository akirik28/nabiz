/* Nabız FX — animated ECG / heartbeat background + interaction helpers (shared). */
(function () {
  const reduce = !window.GL_BOARD && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const FX = (window.FX = {});

  /* ---------- background: a quiet field of ECG lines; now and then a bright "monitor sweep" runs along one ----------
     Same API as the old power grid: FX.grid(canvas, { density }) → { surge(n), tint(colour) } */
  FX.grid = function (canvas, opts = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const gap = opts.gap || 150;
    let w, h, dpr, lanes = [], sweeps = [], boost = 0, raf = 0, sprites = [], helices = [], ripples = [], T = 0;
    const KINDS = ['capsule', 'capsule', 'pill', 'cross', 'cross', 'cell', 'mol', 'heart', 'drop'];
    const SPR_A = opts.spriteAlpha || (window.GL_BOARD ? .26 : .28);
    function mkSprite(anyY) {
      const k = KINDS[Math.floor(Math.random() * KINDS.length)];
      const depth = rnd(.45, 1.15);
      return { k, x: rnd(-40, w + 40), y: anyY ? rnd(-40, h + 40) : h + rnd(40, 160), vx: rnd(-.12, .12), vy: -rnd(.12, .38) * depth,
        r: rnd(0, 6.28), vr: rnd(-.006, .006), s: rnd(14, 32) * depth, a: SPR_A * rnd(.55, 1.1) * depth, ph: rnd(0, 6.28),
        c: k === 'cross' || k === 'mol' ? colors[0] : k === 'heart' || k === 'drop' || k === 'cell' ? colors[2] : (Math.random() < .5 ? colors[0] : colors[1]) };
    }
    const colors = opts.colors || ['#2ee6b8', '#5ab8ff', '#ff5a6e'];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const hash = n => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    // one heartbeat, u = 0..1 → offset (negative = up)
    function ecg(u) {
      if (u > .10 && u < .18) return -.12 * Math.sin(Math.PI * (u - .10) / .08);           // P
      if (u >= .24 && u < .26) return .14 * (u - .24) / .02;                                // Q
      if (u >= .26 && u < .285) return .14 - 1.14 * (u - .26) / .025;                       // R up
      if (u >= .285 && u < .31) return -1 + 1.32 * (u - .285) / .025;                       // R down
      if (u >= .31 && u < .335) return .32 - .32 * (u - .31) / .025;                        // S
      if (u > .44 && u < .58) return -.22 * Math.sin(Math.PI * (u - .44) / .14);            // T
      return 0;
    }
    const amp = () => 1 + Math.min(boost, 30) * .02;
    function laneY(L, x) {
      const g = x + L.off, k = Math.floor(g / L.P), u = g / L.P - k;
      const big = hash(k * 7 + L.seed) < L.p;
      return L.y + ecg(u) * L.A * (big ? 1 : .16) * amp();
    }
    function size() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.max(3, Math.round(h / gap));
      lanes = Array.from({ length: n }, (_, i) => ({ y: (i + .5) * h / n + rnd(-gap * .15, gap * .15), P: rnd(380, 720), off: rnd(0, 2000), v: rnd(.25, .55), A: rnd(16, 30), p: rnd(.3, .65), seed: (i + 1) * 131 }));
      sweeps = sweeps.filter(s => lanes.includes(s.L));
      const want = Math.round(Math.min(40, Math.max(12, w * h / 42000)) * (opts.sprites || 1));
      while (sprites.length < want) sprites.push(mkSprite(true));
      sprites.length = Math.min(sprites.length, want);
      helices = [{ x: w * rnd(.03, .1), y: h * .5, len: Math.min(560, h * .8), v: rnd(.01, .02) }, { x: w * rnd(.9, .97), y: h * .45, len: Math.min(480, h * .7), v: rnd(.012, .022) }];
      if (reduce) draw();
    }
    function trace(L, x0, x1) {
      ctx.beginPath();
      for (let x = x0, first = true; x <= x1; x += 3, first = false) { const y = laneY(L, x); first ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    }
    function spawn() {
      if (!lanes.length) return;
      const L = lanes[Math.floor(Math.random() * lanes.length)];
      sweeps.push({ L, x: -20, speed: rnd(2.6, 5), len: rnd(200, 380), c: colors[Math.random() < .7 ? 0 : (Math.random() < .6 ? 1 : 2)] });
    }
    function rr(x, y, ww, hh, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + ww, y, x + ww, y + hh, r); ctx.arcTo(x + ww, y + hh, x, y + hh, r); ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + ww, y, r); ctx.closePath(); }
    function heartPath(z) { ctx.beginPath(); ctx.moveTo(0, z * .35); ctx.bezierCurveTo(-z * 1.1, -z * .35, -z * .5, -z * 1.05, 0, -z * .45); ctx.bezierCurveTo(z * .5, -z * 1.05, z * 1.1, -z * .35, 0, z * .35); ctx.closePath(); }
    function drawSprite(p) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.globalAlpha = p.a; ctx.strokeStyle = p.c; ctx.fillStyle = p.c; ctx.lineWidth = 1.6;
      const z = p.s;
      if (p.k === 'capsule') {
        rr(-z, -z * .42, z * 2, z * .84, z * .42); ctx.stroke();
        ctx.save(); ctx.clip(); ctx.globalAlpha = p.a * .55; ctx.fillRect(-z, -z, z, z * 2); ctx.restore();
        ctx.beginPath(); ctx.moveTo(0, -z * .42); ctx.lineTo(0, z * .42); ctx.stroke();
      } else if (p.k === 'pill') {
        ctx.beginPath(); ctx.arc(0, 0, z * .62, 0, 6.29); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-z * .45, 0); ctx.lineTo(z * .45, 0); ctx.stroke();
      } else if (p.k === 'cross') {
        const a = z * .28, b = z * .8; ctx.beginPath(); ctx.moveTo(-a, -b); ctx.lineTo(a, -b); ctx.lineTo(a, -a); ctx.lineTo(b, -a); ctx.lineTo(b, a); ctx.lineTo(a, a); ctx.lineTo(a, b); ctx.lineTo(-a, b); ctx.lineTo(-a, a); ctx.lineTo(-b, a); ctx.lineTo(-b, -a); ctx.lineTo(-a, -a); ctx.closePath(); ctx.stroke();
        ctx.globalAlpha = p.a * .35; ctx.fill();
      } else if (p.k === 'cell') {
        ctx.beginPath(); ctx.ellipse(0, 0, z * .8, z * .62, 0, 0, 6.29); ctx.stroke(); ctx.globalAlpha = p.a * .5; ctx.beginPath(); ctx.ellipse(0, 0, z * .38, z * .26, 0, 0, 6.29); ctx.stroke();
      } else if (p.k === 'mol') {
        const R = z * .6; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; i ? ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R) : ctx.moveTo(R, 0); } ctx.stroke();
        ctx.beginPath(); ctx.moveTo(R, 0); ctx.lineTo(R * 1.8, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(R * 1.95, 0, z * .14, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-R * .5, -R * .87); ctx.lineTo(-R * .9, -R * 1.6); ctx.stroke(); ctx.beginPath(); ctx.arc(-R * .95, -R * 1.72, z * .12, 0, 6.29); ctx.fill();
      } else if (p.k === 'heart') {
        const beat = 1 + .14 * Math.max(0, Math.sin(T * 3.2 + p.ph)) ** 8; ctx.scale(beat, beat); heartPath(z * .7); ctx.stroke(); ctx.globalAlpha = p.a * .35; ctx.fill();
      } else if (p.k === 'drop') {
        ctx.beginPath(); ctx.moveTo(0, -z * .8); ctx.bezierCurveTo(z * .55, -z * .1, z * .6, z * .55, 0, z * .62); ctx.bezierCurveTo(-z * .6, z * .55, -z * .55, -z * .1, 0, -z * .8); ctx.stroke();
      }
      ctx.restore();
    }
    function drawHelix(H) {
      const n = 26, step = H.len / n, top = H.y - H.len / 2, amp = 22;
      ctx.save(); ctx.lineWidth = 1.4;
      for (let strand = 0; strand < 2; strand++) {
        ctx.beginPath();
        for (let i = 0; i <= n * 3; i++) { const y = top + i * step / 3, ph = i / 3 * .55 + T * H.v * 60 + strand * Math.PI; const x = H.x + Math.sin(ph) * amp; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
        ctx.strokeStyle = strand ? colors[1] : colors[0]; ctx.globalAlpha = SPR_A * .9; ctx.stroke();
      }
      for (let i = 0; i <= n; i++) {
        const y = top + i * step, ph = i * .55 + T * H.v * 60, x1 = H.x + Math.sin(ph) * amp, x2 = H.x + Math.sin(ph + Math.PI) * amp;
        const front = Math.cos(ph); ctx.globalAlpha = SPR_A * (.35 + .4 * Math.abs(front)); ctx.strokeStyle = colors[2];
        ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
        ctx.globalAlpha = SPR_A * 1.3; ctx.fillStyle = front > 0 ? colors[0] : colors[1]; ctx.beginPath(); ctx.arc(x1, y, 2.2, 0, 6.29); ctx.fill();
      }
      ctx.restore();
    }
    function draw() {
      ctx.clearRect(0, 0, w, h);
      // health layer under the ECG traces: DNA, floating pills/crosses/cells, heartbeat ripples
      helices.forEach(drawHelix);
      sprites.forEach(drawSprite);
      ripples.forEach(r => { ctx.save(); ctx.globalAlpha = r.a * (1 - r.t); ctx.strokeStyle = r.c; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, 8 + r.t * r.R, 0, 6.29); ctx.stroke(); ctx.restore(); });
      ctx.globalAlpha = 1;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      // the quiet baseline: thin mint traces, very low opacity
      ctx.lineWidth = 1.3; ctx.strokeStyle = colors[0]; ctx.globalAlpha = opts.alpha || .13;
      lanes.forEach(L => { trace(L, 0, w); ctx.stroke(); });
      ctx.globalAlpha = 1;
      // bright sweeps
      sweeps.forEach(s => {
        const head = s.x, tail = head - s.len;
        const g = ctx.createLinearGradient(tail, 0, head, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, s.c);
        ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.globalAlpha = opts.sweepAlpha || .4;
        ctx.shadowColor = s.c; ctx.shadowBlur = 10;
        trace(s.L, Math.max(0, tail), Math.min(w, head)); ctx.stroke();
        if (head > 0 && head < w) { ctx.globalAlpha = .85; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(head, laneY(s.L, head), 2.4, 0, 7); ctx.fill(); }
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      });
    }
    function frame() {
      T += 1 / 60;
      const sp = 1 + boost * .05;
      sprites.forEach((p, i) => { p.x += p.vx * sp + Math.sin(T * .6 + p.ph) * .15; p.y += p.vy * sp; p.r += p.vr * sp; if (p.y < -60 || p.x < -80 || p.x > w + 80) sprites[i] = mkSprite(false); });
      ripples.forEach(r => { r.t += .012; }); ripples = ripples.filter(r => r.t < 1);
      if (Math.random() < .006 + boost * .002 && ripples.length < 4) ripples.push({ x: rnd(w * .1, w * .9), y: rnd(h * .15, h * .85), R: rnd(120, 260), t: 0, a: .35, c: Math.random() < .6 ? colors[2] : colors[0] });
      lanes.forEach(L => { L.off += L.v * (1 + boost * .04); });
      sweeps.forEach(s => { s.x += s.speed * (1 + boost * .06); });
      sweeps = sweeps.filter(s => s.x - s.len < w + 10);
      const want = Math.max(1, Math.round((opts.density || 9) / 4)) + Math.floor(boost / 8);
      if (sweeps.length < want && Math.random() < .02 + boost * .01) spawn();
      boost *= .985;
      draw();
      raf = requestAnimationFrame(frame);
    }
    size(); addEventListener('resize', size);
    spawn();
    if (reduce) draw(); else frame();
    document.addEventListener('visibilitychange', () => { if (reduce) return; cancelAnimationFrame(raf); if (!document.hidden) raf = requestAnimationFrame(frame); });
    return {
      // a burst of heartbeats (step unlocked, button pressed …)
      surge(n = 14) { if (reduce) return; boost = Math.max(boost, n); ripples.push({ x: w / 2, y: h / 2, R: Math.max(w, h) * .45, t: 0, a: .4, c: colors[2] }); if (sweeps.length < lanes.length) for (let i = 0; i < Math.min(3, Math.ceil(n / 10)); i++) spawn(); },
      // recolour the main trace colour (used for the live day's colour)
      tint(c) { if (c) { colors[0] = c; sweeps.forEach(s => { if (Math.random() < .6) s.c = c; }); if (reduce) draw(); } }
    };
  };

  /* ---------- cursor glow (desktop) ---------- */
  FX.cursor = function () {
    if (!fine || reduce) return;
    const dot = document.createElement('div'); dot.className = 'cur-dot';
    const ring = document.createElement('div'); ring.className = 'cur-ring';
    document.body.append(ring, dot);
    let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y;
    addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; dot.style.transform = `translate(${x}px,${y}px)`; }, { passive: true });
    (function loop() { rx += (x - rx) * .16; ry += (y - ry) * .16; ring.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener('pointerover', e => { ring.classList.toggle('big', !!e.target.closest('a,button,.tilt,[data-hover]')); });
  };

  /* ---------- tilt + spotlight cards ---------- */
  FX.tilt = function (sel = '.tilt') {
    if (!fine || reduce) return;
    document.querySelectorAll(sel).forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', px * 100 + '%'); el.style.setProperty('--my', py * 100 + '%');
        el.style.transform = `perspective(900px) rotateX(${(.5 - py) * 7}deg) rotateY(${(px - .5) * 9}deg) translateZ(0)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  };

  /* ---------- magnetic buttons ---------- */
  FX.magnetic = function (sel = '.btn, .mag') {
    if (!fine || reduce) return;
    document.querySelectorAll(sel).forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .22}px, ${(e.clientY - r.top - r.height / 2) * .3}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  };

  /* ---------- split text into animatable spans ---------- */
  FX.split = function (el, mode = 'chars') {
    const text = el.textContent; el.setAttribute('aria-label', text); el.textContent = '';
    const out = [];
    text.split(/(\s+)/).forEach(word => {
      if (/^\s+$/.test(word)) { el.append(document.createTextNode(' ')); return; }
      const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      if (mode === 'words') { w.textContent = word; out.push(w); }
      else for (const ch of word) { const c = document.createElement('span'); c.className = 'ch'; c.textContent = ch; w.append(c); out.push(c); }
      el.append(w);
    });
    return out;
  };

  /* ---------- scramble text (decoder effect) ---------- */
  FX.scramble = function (el, final, dur = 900) {
    const glyphs = '01#%&*+=<>/\\|ABCDEFGHJKLMNPQRSTUVWXYZ';
    const start = performance.now();
    final = final ?? el.dataset.final ?? el.textContent;
    el.dataset.final = final;
    (function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      let s = '';
      for (let i = 0; i < final.length; i++) {
        s += (i < p * final.length || final[i] === ' ') ? final[i] : glyphs[(Math.random() * glyphs.length) | 0];
      }
      el.textContent = s;
      if (p < 1) requestAnimationFrame(tick);
    })(start);
  };

  /* ---------- WebAudio blips (no files needed) ---------- */
  let ac;
  FX.audio = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
  FX.zap = function (kind = 'up') {
    // 'up' = a short monitor beep, 'down' = a low double heartbeat
    try {
      const a = FX.audio(), now = a.currentTime;
      const blip = (t, f0, f1, dur, vol, type) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, now + t); o.frequency.exponentialRampToValueAtTime(f1, now + t + dur);
        g.gain.setValueAtTime(.0001, now + t); g.gain.exponentialRampToValueAtTime(vol, now + t + .015);
        g.gain.exponentialRampToValueAtTime(.0001, now + t + dur);
        o.connect(g).connect(a.destination); o.start(now + t); o.stop(now + t + dur + .05);
      };
      if (kind === 'down') { blip(0, 140, 60, .22, .35, 'sine'); blip(.26, 120, 50, .26, .28, 'sine'); }
      else { blip(0, 880, 940, .16, .16, 'sine'); blip(0, 1760, 1800, .1, .03, 'triangle'); }
    } catch (e) {}
  };
  FX.reduce = reduce; FX.fine = fine;
})();

/* ===================================================================
   Nabız motion pack — illustrated SVG "hero art" per step kind,
   screen sweeps, spark bursts and charge-up helpers. Uses Motion.
   =================================================================== */
(function () {
  const FX = window.FX, M = window.Motion || {};
  const reduce = FX.reduce;
  const NS = 'http://www.w3.org/2000/svg';
  const rnd = (a, b) => a + Math.random() * (b - a);

  /* ---------- SVG art per kind ---------- */
  const ART = {
    welcome: () => `
      <g class="a-rings"><circle cx="120" cy="100" r="34"/><circle cx="120" cy="100" r="58"/><circle cx="120" cy="100" r="82"/></g>
      <g class="a-orbit"><circle cx="120" cy="18" r="4"/><circle cx="202" cy="100" r="3"/><circle cx="62" cy="158" r="3.5"/></g>
      <path class="a-draw a-bolt" pathLength="1" d="M120 146C76 118 70 86 86 70c12-12 28-8 34 6 6-14 22-18 34-6 16 16 10 48-34 76z"/>
      <path class="a-draw" pathLength="1" d="M30 104h46l8-14 10 30 12-52 10 40 8-4h86"/>`,
    en: () => `
      <rect class="a-draw" pathLength="1" x="46" y="58" width="132" height="84" rx="14"/>
      <rect class="a-fill" x="180" y="84" width="12" height="32" rx="4"/>
      ${[0, 1, 2, 3].map(i => `<rect class="a-cell" x="${56 + i * 30}" y="68" width="22" height="64" rx="6"/>`).join('')}
      <path class="a-bolt2" d="M112 70h16v22h22v16h-22v22h-16v-22h-22v-16h22z"/>`,
    tb: () => {
      const pts = [[120, 26], [184, 62], [184, 138], [120, 174], [56, 138], [56, 62]];
      const lines = pts.map((p, i) => { const q = pts[(i + 1) % 6]; return `<path class="a-draw" pathLength="1" d="M${p[0]} ${p[1]}L${q[0]} ${q[1]}"/>`; }).join('')
        + pts.map(p => `<path class="a-draw a-thin" pathLength="1" d="M120 100L${p[0]} ${p[1]}"/>`).join('');
      const route = 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
      return lines + pts.map(p => `<circle class="a-node" cx="${p[0]}" cy="${p[1]}" r="9"/>`).join('') +
        `<circle class="a-node a-hub" cx="120" cy="100" r="14"/>
         <circle class="a-sig" r="5"><animateMotion dur="3.2s" repeatCount="indefinite" path="${route}"/></circle>
         <circle class="a-sig v" r="4"><animateMotion dur="2.4s" begin="1s" repeatCount="indefinite" path="M120 100L184 62L120 100L56 138L120 100"/></circle>`;
    },
    cw: () => {
      // 2x2 puzzle: squares with knobs
      const P = (x, y, k) => `<g class="a-piece" data-k="${k}"><rect x="${x}" y="${y}" width="58" height="58" rx="8"/></g>`;
      return P(63, 43, 0) + P(123, 43, 1) + P(63, 103, 2) + P(123, 103, 3) +
        `<g class="a-knobs"><circle cx="121" cy="72" r="9"/><circle cx="92" cy="101" r="9"/><circle cx="152" cy="101" r="9"/><circle cx="121" cy="132" r="9"/></g>
         <path class="a-draw a-check" pathLength="1" d="M98 100l16 16 30-34"/>`;
    },
    topic: () => {
      // a pharmacy shelf: boxes blink in and out (some go missing — shortages), an ECG runs underneath
      let s = '<rect class="a-draw" pathLength="1" x="34" y="24" width="172" height="146" rx="10"/>';
      [70, 118, 166].forEach(y => { s += `<path class="a-slot" d="M40 ${y}h160"/>`; });
      [24, 72, 120].forEach(y0 => {
        for (let j = 0; j < 6; j++) {
          const hgt = 22 + ((j * 7 + y0) % 3) * 6;
          s += `<rect class="a-led" x="${44 + j * 26}" y="${y0 + 44 - hgt}" width="18" height="${hgt}" rx="3" style="animation-delay:${(Math.random() * 2).toFixed(2)}s;animation-duration:${(1.4 + Math.random() * 2.6).toFixed(2)}s"/>`;
        }
      });
      s += `<path class="a-air" d="M14 188h70l6-10 8 18 8-28 7 20h113"/>`;
      return s;
    },
    ga: () => {
      let s = '';
      const rows = [[46, 9], [66, 12], [86, 15], [106, 18]];
      rows.forEach(([r, n], ri) => {
        for (let i = 0; i < n; i++) {
          const a = Math.PI * (i / (n - 1)), x = 120 - Math.cos(a) * r * 1.0, y = 170 - Math.sin(a) * r * 1.2;
          s += `<circle class="a-seat" data-a="${(i / (n - 1)).toFixed(3)}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${4 + ri * .5}"/>`;
        }
      });
      s += `<rect class="a-fill" x="104" y="166" width="32" height="16" rx="4"/><path class="a-draw" pathLength="1" d="M20 186H220"/>`;
      return s;
    }
  };

  FX.art = function (host, kind) {
    const stops = [];
    host.innerHTML = '';
    const key = ART[kind] ? kind : 'welcome';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 240 200'); svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('art', 'art-' + key);
    svg.innerHTML = ART[key]();
    host.append(svg);
    if (!M.animate) return () => {};
    const A = (t, k, o) => { const c = M.animate(t, k, o); stops.push(c); return c; };
    const q = s => [...svg.querySelectorAll(s)];
    const loop = { repeat: Infinity };
    // everything draws in
    A(q('.a-draw'), { strokeDashoffset: [1, 0] }, { duration: reduce ? 0 : 1.1, delay: M.stagger(.08, { startDelay: .2 }), ease: [.6, 0, .2, 1] });
    A(svg, { opacity: [0, 1], scale: [.85, 1] }, { duration: .6 });
    if (reduce) return () => stops.forEach(s => s.stop && s.stop());

    if (key === 'welcome') {
      q('.a-rings circle').forEach((c, i) => A(c, { scale: [.8, 1.25], opacity: [.9, 0] }, { ...loop, duration: 2.4, delay: i * .8, ease: 'easeOut' }));
      A(svg.querySelector('.a-orbit'), { rotate: [0, 360] }, { ...loop, duration: 14, ease: 'linear' });
      A(svg.querySelector('.a-bolt'), { fillOpacity: [0, 1, .6, 1] }, { duration: 1.2, delay: 1.1 });
    }
    if (key === 'en') {
      q('.a-cell').forEach((c, i) => A(c, { opacity: [.12, 1, 1, .12] }, { ...loop, duration: 2.6, times: [0, .15 + i * .12, .85, 1], delay: .9, ease: 'easeInOut' }));
      A(svg.querySelector('.a-bolt2'), { scale: [1, 1.18, 1], opacity: [.6, 1, .6] }, { ...loop, duration: 1.3, ease: 'easeInOut' });
    }
    if (key === 'tb') {
      A(q('.a-node'), { scale: [0, 1] }, { delay: M.stagger(.09, { startDelay: .5 }), type: 'spring', bounce: .6 });
      q('.a-node').forEach((n, i) => A(n, { opacity: [1, .45, 1] }, { ...loop, duration: 1.8, delay: 1.4 + i * .3 }));
    }
    if (key === 'cw') {
      const from = [[-70, -50], [70, -50], [-70, 50], [70, 50]];
      q('.a-piece').forEach((p, i) => A(p, { x: [from[i][0], 0], y: [from[i][1], 0], rotate: [rnd(-40, 40), 0], opacity: [0, 1] }, { delay: .25 + i * .14, type: 'spring', bounce: .45, duration: .9 }));
      A(svg.querySelector('.a-knobs'), { opacity: [0, 1] }, { delay: 1.1 });
      // one piece lifts and snaps back, forever
      const pcs = q('.a-piece');
      let k = 0, alive = true;
      stops.push({ stop() { alive = false; } });
      (async function wiggle() {
        await new Promise(r => setTimeout(r, 1800));
        while (alive) {
          const p = pcs[k++ % 4];
          await M.animate(p, { y: [0, -14, 0], rotate: [0, rnd(-8, 8), 0] }, { duration: .7, ease: 'easeInOut' });
          if (!alive) break;
          M.animate(svg.querySelector('.a-check'), { strokeDashoffset: [1, 0], opacity: [1, 1, 0] }, { duration: 1.1 });
          await new Promise(r => setTimeout(r, 1300));
        }
      })();
    }
    if (key === 'topic') {
      A(svg.querySelector('.a-air'), { strokeDashoffset: [0, -40] }, { ...loop, duration: 1.2, ease: 'linear' });
    }
    if (key === 'ga') {
      const seats = q('.a-seat');
      A(seats, { scale: [0, 1] }, { delay: M.stagger(.012, { startDelay: .3 }), type: 'spring', bounce: .5 });
      seats.forEach(s => A(s, { fillOpacity: [.15, 1, .15] }, { ...loop, duration: 2.8, delay: 1 + (+s.dataset.a) * 1.4, ease: 'easeInOut' }));
    }
    return () => stops.forEach(s => s && s.stop && s.stop());
  };

  /* ---------- full-screen electric sweep (step transitions) ---------- */
  FX.sweep = function (color = '#2ee6b8', dir = 1) {
    if (reduce || !M.animate) return Promise.resolve();
    const el = document.createElement('div');
    el.className = 'fx-sweep';
    el.style.setProperty('--c', color);
    el.innerHTML = '<i></i><b></b>';
    document.body.append(el);
    const line = el.querySelector('i'), wash = el.querySelector('b');
    M.animate(wash, { opacity: [0, .5, 0] }, { duration: .55 });
    return M.animate(line, { x: dir > 0 ? ['-10vw', '110vw'] : ['110vw', '-10vw'] }, { duration: .55, ease: [.7, 0, .3, 1] })
      .then(() => el.remove());
  };

  /* ---------- crackling bolts across a fixed overlay ---------- */
  /* ---------- heartbeat traces racing across a fixed overlay (name kept for compatibility) ---------- */
  FX.bolts = function (host, color = '#2ee6b8', n = 5) {
    if (reduce || !M.animate || !host) return;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('fx-bolts'); svg.style.setProperty('--c', color);
    for (let i = 0; i < n; i++) {
      const y0 = rnd(8, 92); let x = 0, d = `M0 ${y0.toFixed(1)}`;
      while (x < 100) {
        x += rnd(8, 16); d += `L${Math.min(x, 100).toFixed(1)} ${y0.toFixed(1)}`;
        if (x < 92 && Math.random() < .6) { const a = rnd(5, 11); d += `l1 2l1.4 ${(-a - 2).toFixed(1)}l1.4 ${(a + 4).toFixed(1)}l1 -4`; x += 4.8; }
      }
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', '1');
      svg.append(p);
      M.animate(p, { strokeDashoffset: [1, 0], opacity: [1, 1, 0] }, { duration: .5, delay: i * .07, ease: 'easeOut' });
    }
    host.append(svg);
    setTimeout(() => svg.remove(), 1200);
  };

  /* ---------- spark burst from a point (fixed coords) ---------- */
  FX.sparks = function (x, y, color = '#ffd35a', n = 14) {
    if (reduce || !M.animate) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'fx-spark'; s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.setProperty('--c', color);
      document.body.append(s);
      const a = rnd(0, Math.PI * 2), d = rnd(30, 110);
      M.animate(s, { x: [0, Math.cos(a) * d], y: [0, Math.sin(a) * d + 20], scale: [1, 0], opacity: [1, 0] }, { duration: rnd(.5, .9), ease: [.1, .7, .3, 1] })
        .then(() => s.remove());
    }
  };

  /* ---------- ripple inside an element ---------- */
  FX.ripple = function (el, e, color) {
    if (reduce || !M.animate || !el) return;
    const r = el.getBoundingClientRect();
    const x = (e && e.clientX ? e.clientX : r.left + r.width / 2) - r.left, y = (e && e.clientY ? e.clientY : r.top + r.height / 2) - r.top;
    const d = document.createElement('span'); d.className = 'fx-ripple';
    const size = Math.hypot(r.width, r.height) * 2;
    Object.assign(d.style, { left: x - size / 2 + 'px', top: y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    if (color) d.style.setProperty('--c', color);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.append(d);
    M.animate(d, { scale: [0, 1], opacity: [.55, 0] }, { duration: .8, ease: 'easeOut' }).then(() => d.remove());
  };
})();
