// The dirt in the opening screen: a line you can reshape by dragging, and a rider who rides whatever you build.
const Dirt = (() => {
  const cv = document.getElementById('dirt'), c = cv.getContext('2d');
  const STEP = 4, still = matchMedia('(prefers-reduced-motion: reduce)');
  const CAP = {all:'#e0ab6c', pump:'#2b2b2d', jump:'#e8b877', trail:'#5d6b2e', park:'#d99f5f', race:'#eab56f'};
  let W = 0, H = 0, S = 1, dpr = 1, h = [], goal = [], kind = 'all', edited = false, onEdit = () => {}, seen = true, last = 0, raf = 0, pace = 7;
  let specks = [], puffs = [], motes = [];
  const r = {x: 0, y: 0, vy: 0, air: false, a: 0, crouch: 0};

  // Shapes are lists of [length, height, ease]. u = concave lip, s = smooth roll, l = straight.
  const SHAPE = {
    all:   [[70,20,'s'],[90,58,'s'],[80,18,'s'],[90,96,'u'],[14,96,'l'],[95,14,'s'],[70,92,'s'],[130,24,'s'],[80,52,'s'],[80,20,'s']],
    pump:  [[75,62,'s'],[75,16,'s']],
    jump:  [[95,16,'s'],[95,112,'u'],[12,112,'l'],[75,12,'s'],[60,106,'s'],[14,104,'l'],[115,14,'s']],
    trail: [[130,-22,'s'],[70,34,'u'],[70,34,'l'],[110,-40,'s'],[80,18,'s'],[90,-34,'s']],
    park:  [[70,50,'s'],[70,16,'s'],[70,50,'s'],[70,16,'s'],[60,82,'u'],[90,82,'l'],[90,20,'s'],[80,66,'u'],[50,14,'s'],[100,14,'l']],
    race:  [[150,14,'s'],[70,66,'u'],[70,66,'l'],[70,18,'s'],[55,48,'s'],[55,18,'s'],[55,48,'s'],[55,18,'s'],[80,104,'u'],[16,104,'l'],[110,12,'s']]
  };
  const ease = {l: t => t, s: t => (1 - Math.cos(Math.PI * t)) / 2, u: t => t ** 1.9};

  function shape(k) {
    if (k === 'away') return new Array(Math.ceil(W / STEP) + 2).fill(base() - H - 60);
    if (k === 'flat') return new Array(Math.ceil(W / STEP) + 2).fill(base() - Math.min(H, innerHeight) * .72);
    const n = Math.ceil(W / STEP) + 2, out = new Array(n), seg = SHAPE[k];
    let i = 0, x0 = 0, from = k === 'race' ? 150 : 30, [len, to, e] = seg[0];
    for (let j = 0; j < n; j++) {
      const x = j * STEP / S;
      while (x > x0 + len) { x0 += len; from = to; i = (i + 1) % seg.length; [len, to, e] = seg[i]; }
      let y = from + (to - from) * ease[e]((x - x0) / len);
      if (k === 'trail') y += 40 + 135 * (1 - x * S / W);
      out[j] = (y + 34) * S;
    }
    return out;
  }
  const base = () => H - (W < 700 ? 268 : W < 1000 ? 226 : 200);         // where the dirt line starts, measured from the top
  const at = x => { const f = Math.max(0, Math.min(h.length - 1.001, x / STEP)), i = f | 0; return base() - (h[i] + (h[i + 1] - h[i]) * (f - i)); };

  function size() {
    const b = cv.getBoundingClientRect(), w0 = W;
    if (!b.width) return;
    W = b.width; H = b.height; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    S = Math.max(.78, Math.min(1.35, W / 1150));
    if (w0 !== W) { goal = shape(kind); h = goal.slice(); edited = false; onEdit(false); r.x = W * (W < 1000 ? .3 : .52); r.y = at(r.x); r.vy = 0; }
    let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    specks = Array.from({length: W / 5 | 0}, () => [rnd() * W, 16 + rnd() * 230, .8 + rnd() * 2.6, rnd() > .5]);
    motes = Array.from({length: 34}, () => [rnd() * W, rnd() * H * .8, .7 + rnd() * 1.5, rnd() * 6]);
    draw(0);
  }

  function trace(off, damp) {
    c.beginPath(); c.moveTo(0, H);
    for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] * damp + off);
    c.lineTo(W, H); c.closePath();
  }

  function rider() {
    const k = S * 1.05, R = 8.5 * k, wb = 15 * k;
    const p = r.crouch, L = (x, y) => c.lineTo(x * k, y * k), M = (x, y) => { c.beginPath(); c.moveTo(x * k, y * k); };
    c.save(); c.translate(r.x, r.y); c.rotate(r.a); c.translate(0, -R - 3 * S); c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#17110c'; c.lineWidth = 2.6 * k;
    for (const x of [-wb, wb]) { c.beginPath(); c.arc(x, 0, R, 0, 7); c.stroke(); }
    c.strokeStyle = '#f4c257'; c.lineWidth = 2.2 * k;
    M(-15, 0); L(-1, 1); L(9, -13); L(-6, -11); L(-15, 0); c.stroke(); M(-6, -11); L(-1, 1); c.stroke(); M(15, 0); L(9, -14); L(8, -20); c.stroke();
    const hx = -9 - p * 3, hy = -25 + p * 9, sx = 2, sy = -39 + p * 9;
    c.strokeStyle = '#2f3a4c'; c.lineWidth = 5 * k; M(hx, hy); L(3, -13 + p * 2); L(1, 2); c.stroke();
    c.strokeStyle = '#efe4d1'; c.lineWidth = 6.4 * k; M(hx, hy); L(sx, sy); c.stroke();
    c.lineWidth = 3.6 * k; M(sx, sy + 1); L(7, -30 + p * 5); L(8, -21); c.stroke();
    c.fillStyle = '#17110c'; c.beginPath(); c.arc((sx + 4) * k, (sy - 7) * k, 5.8 * k, 0, 7); c.fill();
    c.fillRect((sx + 4) * k, (sy - 9) * k, 9 * k, 2.6 * k);
    c.restore();
  }

  function draw(t) {
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,226,170,.55)';
    for (const m of motes) { c.beginPath(); c.arc((m[0] + t * 9 * m[2]) % W, m[1] + Math.sin(t * .7 + m[3]) * 8, m[2], 0, 7); c.fill(); }
    // soil: sunlit top, darker layers below
    const top = base() - 150 * S, g = c.createLinearGradient(0, top, 0, H);
    g.addColorStop(0, '#d3965a'); g.addColorStop(.5, '#b3743c'); g.addColorStop(1, '#8a5227');
    trace(0, 1); c.fillStyle = g; c.fill();
    trace(34, .8); c.fillStyle = 'rgba(94,50,20,.2)'; c.fill();
    trace(84, .5); c.fillStyle = 'rgba(94,50,20,.24)'; c.fill();
    for (const s of specks) { const y = at(s[0]) + s[1]; if (y < H) { c.fillStyle = s[3] ? 'rgba(255,220,165,.4)' : 'rgba(70,36,14,.4)'; c.beginPath(); c.ellipse(s[0], y, s[2] * 1.5, s[2], 0, 0, 7); c.fill(); } }
    // riding surface
    c.beginPath(); for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] + 3);
    c.lineJoin = 'round'; c.strokeStyle = CAP[kind] || CAP.all; c.lineWidth = kind === 'pump' ? 13 : 7; c.stroke();
    if (kind === 'trail') { c.strokeStyle = '#76863a'; c.lineWidth = 1.6; c.beginPath(); for (const s of specks) { const y = at(s[0]) + 2; c.moveTo(s[0], y); c.lineTo(s[0] + s[2], y - 6 - s[2] * 2); } c.stroke(); }
    for (const p of puffs) { c.fillStyle = `rgba(232,196,146,${p.l * .7})`; c.beginPath(); c.arc(p.x, p.y, (1.3 - p.l) * 15 * S, 0, 7); c.fill(); }
    rider();
  }

  function ride(dt) {
    const v = (W < 700 ? 175 : 235) * S, G = 780 * S, x = r.x + v * dt;
    if (x > W + 40) { r.x = -36; r.y = at(0); r.vy = 0; r.air = false; return; }
    const g0 = at(r.x), g1 = at(x), climb = Math.max(-1.35 * v, Math.min(1.6 * v, (g1 - g0) / dt));
    r.vy += G * dt; let y = r.y + r.vy * dt;
    if (y >= g1 - .4) {
      if (r.air && r.vy > 140 * S) for (let i = 0; i < 7; i++) puffs.push({x: x - 10 + Math.random() * 20, y: g1 - 2, l: 1, vx: -30 + Math.random() * 50});
      y = g1; r.vy = climb; r.air = false;
    } else r.air = true;
    r.x = x; r.y = y;
    const w = 15 * S, want = r.air && at(x) - y > 6 ? Math.atan2(r.vy, v) * .8 : Math.atan2(at(x + w) - at(x - w), 2 * w);
    r.a += (want - r.a) * Math.min(1, dt * (r.air ? 7 : 20));
    const bend = (at(x + 40 * S) + at(x - 40 * S)) / 2 - at(x);
    const cr = r.air ? .55 : Math.max(0, Math.min(1, .35 + bend / (26 * S)));
    r.crouch += (cr - r.crouch) * Math.min(1, dt * 9);
  }

  function tick(ms) {
    raf = 0; const dt = Math.min(.034, (ms - last) / 1000 || 0); last = ms;
    for (let i = 0; i < h.length; i++) h[i] += (goal[i] - h[i]) * Math.min(1, dt * pace);
    if (!still.matches) { ride(dt / 2); ride(dt / 2); } else { r.y = at(r.x); r.a = Math.atan2(at(r.x + 15) - at(r.x - 15), 30); }
    puffs = puffs.filter(p => (p.l -= dt * 1.7) > 0); for (const p of puffs) p.x += p.vx * dt;
    draw(still.matches ? 0 : ms / 1000);
    go();
  }
  const go = () => { if (seen && !raf) raf = requestAnimationFrame(tick); };

  // sculpting
  let grab = null;
  const push = e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, rad = 44 * S;
    const want = Math.max(10, Math.min(base() - 90, base() - y));
    for (let i = 0; i < h.length; i++) { const d = (i * STEP - x) / rad; if (Math.abs(d) < 3) { goal[i] += (want - goal[i]) * Math.exp(-d * d) * .5; h[i] = goal[i]; } }
    if (!edited) { edited = true; onEdit(true); }
  };
  cv.addEventListener('pointerdown', e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    if (kind === 'flat' || kind === 'away' || y < at(x) - 70) return;
    grab = e.pointerId; cv.setPointerCapture(grab); if (e.pointerType === 'mouse') push(e);
  });
  cv.addEventListener('pointermove', e => { if (e.pointerId === grab) push(e); });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { grab = null; });

  const sizes = new ResizeObserver(size); sizes.observe(cv);
  const eyes = new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); go(); }); eyes.observe(cv);
  size(); go();
  return {
    set(k, now) { pace = k === 'flat' ? 3 : kind === 'flat' ? 4 : 7; kind = k; goal = shape(k); if (now) { h = goal.slice(); r.x = W * (W < 1000 ? .1 : .5); r.y = at(r.x); r.vy = 0; } edited = false; onEdit(false); go(); },
    onEdit(f) { onEdit = f; }
  };
})();
