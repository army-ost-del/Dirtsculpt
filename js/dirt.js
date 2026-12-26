// The dirt in the opening screen: a line you can reshape by dragging, and a rider who rides whatever you build.
// This file holds the ground line, the riding and the sculpting. js/ride.js paints it with real dirt, the bike and Ekim;
// until that has loaded (or where a browser has no WebGL) the flat drawing below stands in, using pictures of the same dirt, bike and rider.
const Dirt = (() => {
  const cv = document.getElementById('dirt'), c = cv.getContext('2d');
  const STEP = 4, still = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, S = 1, dpr = 1, h = [], goal = [], kind = 'all', edited = false, onEdit = () => {}, seen = true, last = 0, raf = 0, pace = 7;
  let puffs = [], motes = [];
  const r = {x: 0, y: 0, vx: 0, vy: 0, air: false, a: 0, crouch: 0, spin: 0, fly: 0, hang: 1, trick: ''};
  const TRICKS = ['table', 'whip', 'bars'], BIG = ['super', 'nohand', 'super', 'toboggan', 'super', 'flip', 'super', 'tabletop']; let turn = 0, big = 0, skin = null, log = [];
  const showy = T => { const t = BIG[big++ % BIG.length]; return t === 'flip' && T < .7 ? 'nohand' : t; };
  // The full-screen game (js/game.js) stretches the line into a long course and looks at it through a moving camera
  let L = 0, play = false, drive = null, aim = null; const cam = {x: 0, y: 0};

  const ease = {s: t => (1 - Math.cos(Math.PI * t)) / 2};

  // ---- the lines, in metres. Everything is an arc or a long wave, so it flows:
  // a lip is one even radius from the flat up to 50-odd degrees, a landing rolls over, drops and runs out through one long radius into the next.
  const RUN = 260, GATE = 12.2, rad = d => d * Math.PI / 180;
  const flow = {
    flat: (y, n) => [[n, () => y]],
    roll: (y, len, up, to = y) => [[len / 2, t => y + (up - y) * ease.s(t)], [len / 2, t => up + (to - up) * ease.s(t)]],
    lip: (y, up, deg = 54) => { const R = (up - y) / (1 - Math.cos(rad(deg))), n = R * Math.sin(rad(deg)); return [[n, t => y + R - Math.sqrt(R * R - (t * n) ** 2)]]; },
    gap: (y, len, dip, to = y) => [[len * .42, t => y + (dip - y) * ease.s(t)], [len * .16, () => dip], [len * .42, t => dip + (to - dip) * ease.s(t)]],
    down: (y, to, deg = 44, over = 1.5, out = 5) => { const a = rad(deg), s = Math.sin(a), c = 1 - Math.cos(a), k = Math.min(1, (y - to) / ((over + out) * c)), r = over * k, R = out * k, mid = y - to - (r + R) * c, m = mid / Math.tan(a);
      return [[r * s, t => y - r + Math.sqrt(r * r - (t * r * s) ** 2)], ...(m > .01 ? [[m, t => y - r * c - mid * t]] : []), [R * s, t => to + R - Math.sqrt(R * R - ((1 - t) * R * s) ** 2)]]; }
  };
  const table = (up, len, o = {}) => [['lip', up, o.lip], ['gap', len, o.dip ?? up * .46, o.to ?? up], ['down', o.end ?? 0, o.deg]], wave = (up, len, n = 1) => Array.from({length: n}, () => ['roll', len, up]), run = n => [['flat', n]];
  const LINE = {
    all:   [...wave(1.3, 9.5, 2), ...run(2), ...table(2.03, 4.7), ...run(3), ...wave(1.2, 9), ...run(1.5), ...table(2.49, 5.5), ...run(3.5), ...table(2.71, 5.9), ...run(2.5), ...wave(1.4, 10, 2), ...run(2), ...table(3.05, 6.8, {lip: 56}), ...run(4)],
    pump:  [...wave(1.25, 8.6, 3), ...run(1.5), ...table(1.47, 3.4, {lip: 46, dip: .95, deg: 36}), ...run(2), ...wave(1.45, 10, 2)],
    jump:  [...run(1), ...table(2.37, 5.3), ...run(3.5), ...table(2.82, 6.1), ...run(4), ...table(3.16, 7.0, {lip: 56}), ...run(3), ...wave(1.4, 10), ...run(1)],
    trail: [...table(2.26, 4.9, {to: 2.9}), ...run(2.5), ...wave(1.5, 11), ...run(1), ...table(2.94, 6.6, {to: 2.3}), ...run(2.5), ...table(2.03, 4.9, {to: 2.7, lip: 53}), ...run(3)],
    park:  [...wave(1.2, 9, 2), ...run(2), ...table(1.81, 4.5, {dip: 1.5}), ...run(3), ...table(2.37, 5.3, {dip: 1.9}), ...run(3)],
    race:  [...wave(1.2, 8.4, 3), ...run(2), ...table(1.92, 4.7, {dip: 1.4, lip: 52}), ...run(3.5), ...table(2.49, 5.7), ...run(3), ...wave(1.4, 9.6, 2), ...run(1.5)]
  };
  // The opening screen shows one stretch of the same: waves under the menu on the left, the big jump out in the open on the right
  const SHOW = {
    all:   [...wave(1, 9.5), ...run(1.6), ...table(2.5, 5.6), ...run(2.5), ...wave(1.2, 9), ...run(1), ...table(2.2, 5)],
    pump:  [...wave(1.1, 8.6), ...wave(1.5, 9.6, 6)],
    jump:  [...run(3.2), ...table(1.3, 3.2, {lip: 46, deg: 38}), ...run(1.6), ...table(2.6, 5.4), ...run(3), ...table(2.4, 5.4)],
    trail: [...run(1), ...wave(1.1, 9.5, 1), ...run(1), ...table(2, 5, {to: 2.6}), ...run(2), ...wave(1.5, 11), ...table(2.2, 5)],
    park:  [...wave(1, 9), ...run(2), ...table(2.1, 5, {dip: 1.9}), ...run(3), ...table(1.6, 4.2, {dip: 1.5}), ...run(3)],
    race:  [...wave(1, 9), ...run(1), ...table(2.2, 5), ...run(5.5), ...wave(1.2, 8.4, 3)]
  };
  const TIGHT = {                                                          // a phone is narrow, so one jump that fits
    all: [...run(.9), ...table(2.1, 4.4), ...run(1), ...wave(1.1, 8)], pump: wave(1.2, 6.6, 3), jump: [...run(.7), ...table(2.4, 4.6), ...run(2)], trail: [...run(.7), ...table(1.8, 4.2, {to: 2.3}), ...run(2)],
    park: [...run(.7), ...table(1.9, 4.6, {dip: 1.7}), ...run(2)], race: [...run(3.5), ...table(1.7, 3.8), ...run(2)]
  };
  // lay pieces end to end; `more` says when to stop
  function pour(n, y, mix, more, lead = []) {
    const out = new Array(n), seg = [], P = px(); let sum = 0;
    const add = ([what, ...a]) => { for (const [len, f] of flow[what](y, ...a)) { seg.push([sum, len, f]); sum += len; y = f(1); } };
    lead.forEach(add); for (let i = 0; more(sum, mix[i % mix.length][0]); i++) add(mix[i % mix.length]);
    add(['flat', 1e4]);
    for (let i = 0, j = 0; j < n; j++) { const x = j * STEP / P; while (x > seg[i][0] + seg[i][1]) i++; out[j] = (seg[i][2]((x - seg[i][0]) / seg[i][1]) + .65) * P; }
    return out;
  }
  // The game's course: roll in off a tall start hill, ride the set over and over, run out flat at the end
  const course = k => pour(Math.ceil(L / STEP) + 2, 4.2, LINE[k] || LINE.all, (sum, next) => sum + ({lip: 20, gap: 0, down: 0}[next] ?? 10) <= RUN - 15, [['flat', 2.2], ['down', 0, 40, 2.6, 6.5], ['flat', 3]]);
  function shape(k) {
    if (play) return course(k);
    const n = Math.ceil((W + 8 * px()) / STEP) + 2;                        // a little further than the screen, so he can see where he is landing
    if (k === 'away') return new Array(n).fill(base() - H - 60);
    if (k === 'flat') return new Array(n).fill(base() - Math.min(H, innerHeight) * .72);
    return pour(n, 0, (W < 700 ? TIGHT : SHOW)[k], sum => sum < W / px() + 8);
  }
  const card = document.querySelector('.plate'); let under = 212;         // on a phone, either way up, the dirt sits just above the info card
  const base = () => H - (play ? H * (W < H ? .27 : .17) : W < 700 || innerHeight < 561 && W < 1100 ? under + 78 : W < 1250 ? 176 : 138);         // where the dirt line starts, measured from the top
  const at = x => { const f = Math.max(0, Math.min(h.length - 1.001, x / STEP)), i = f | 0; return base() - (h[i] + (h[i + 1] - h[i]) * (f - i)); };

  // Bike measurements in screen pixels: px per metre, wheel radius, half the wheelbase
  const px = () => 74 * S, wr = () => .256 * px(), wb = () => .477 * px();
  // How high a wheel's centre sits when it rests on the ground at x
  function hub(x) {
    const R = wr(); let y = 1e9;
    for (let d = -R; d <= R; d += R / 5) y = Math.min(y, at(x + d) - Math.sqrt(Math.max(0, R * R - d * d)));
    return y;
  }
  const rest = x => { const b = wb(), p = hub(x - b), q = hub(x + b); return [(p + q) / 2, Math.atan2(q - p, 2 * b)]; };

  function size() {
    const b = cv.getBoundingClientRect(), w0 = W;
    if (!b.width) return;
    W = b.width; H = b.height; if (!play) under = card.offsetHeight || under; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const s0 = play && L ? S : 0; S = play ? Math.max(.42, Math.min(1.2, W / 1580, H / 700)) : W < 700 ? .43 : Math.max(.52, Math.min(.9, W / 2100));
    if (play) {                                                          // turning a phone keeps the course as built
      if (!L) { L = RUN * px(); lay(kind); }
      else if (s0 !== S) { const k = S / s0, old = goal; L *= k; goal = Array.from({length: Math.ceil(L / STEP) + 2}, (_, j) => { const f = Math.min(old.length - 1.001, j / k), i = f | 0; return (old[i] + (old[i + 1] - old[i]) * (f - i)) * k; }); h = goal.slice(); r.x *= k; r.y = rest(r.x)[0]; cam.x *= k; aim?.(k); }
    } else if (w0 !== W || !L) {
      L = W; goal = shape(kind); h = goal.slice(); edited = false; onEdit(false); r.x = W * (W < 1000 ? .3 : .52); [r.y, r.a] = rest(r.x); r.vy = 0; }
    motes = Array.from({length: 34}, () => [Math.random() * W, Math.random() * H * .8, .7 + Math.random() * 1.5, Math.random() * 6]);
    draw(0);
  }

  let soil = 'clay';
  // ---- the flat drawing
  const pic = src => { const i = new Image(); i.src = src; return i; }, fill = {};
  const art = {dirt: pic('img/dirt/flat.webp'), grass: pic('img/dirt/grass.webp'), crew: pic('models/ekim-flat.webp')};
  const paper = (k, plain) => { const i = art[k]; return i.complete && i.naturalWidth ? fill[k] ||= (f => { f.setTransform(new DOMMatrix().scale(k === 'dirt' ? .5 : .32)); return f; })(c.createPattern(i, 'repeat')) : plain; };
  function trace(off, damp) {
    c.beginPath(); c.moveTo(0, H);
    for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] * damp + off);
    c.lineTo(L, H); c.closePath();
  }
  function rider() {                                                      // four poses side by side: tall, middle, low, Superman
    const i = art.crew; if (!i.complete || !i.naturalWidth) return;
    const f = r.fly / r.hang, n = r.air && (r.k ? r.k.sm > .5 : r.trick === 'super' && f > .22 && f < .82) ? 3 : Math.min(2, r.crouch * 3 | 0), q = i.naturalHeight, k = 3 * px();
    c.save(); c.translate(r.x + (r.ox || 0), r.y + (r.oy || 0) - (r.lift || 0)); c.rotate(r.a + (r.turn || 0)); if (r.yaw) { const f = Math.cos(r.yaw); c.scale(Math.abs(f) < .12 ? .12 : f, 1); } c.drawImage(i, n * q, 0, q, q, -k / 2, -k * 2.07 / 3, k, k); c.restore();
  }
  function draw(t) {
    if (skin) { skin(t); return; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.translate(-cam.x, cam.y);
    const wild = kind === 'trail';
    // the grass bank behind: a soft, slow version of the same line
    { const y0 = base() - 1.35 * px(); c.beginPath(); c.moveTo(cam.x, H - cam.y); for (let x = 0; x <= W + 8; x += 8) { const X = cam.x + x; c.lineTo(X, y0 + Math.sin(X / px() * .34) * .22 * px() + Math.sin(X / px() * .83 + 1) * .1 * px()); } c.lineTo(cam.x + W + 8, H - cam.y); c.closePath(); c.fillStyle = paper('grass', '#5d6b2e'); c.fill(); c.fillStyle = 'rgba(70,58,8,.42)'; c.fill(); }
    trace(0, 1); c.fillStyle = wild ? paper('grass', '#5d6b2e') : paper('dirt', '#b3743c'); c.fill(); if (!wild && soil !== 'clay') { c.globalAlpha = .62; c.fillStyle = DIRT[soil].chip; c.fill(); c.globalAlpha = 1; } if (wild) { c.fillStyle = 'rgba(70,52,10,.3)'; c.fill(); }
    // low sun from the left: slopes that face away fall into shade
    c.save(); c.clip();
    { const q = 2, reach = 1.9 * px(); for (let i = Math.max(4, cam.x / STEP - 3 | 0), to = Math.min(h.length - 7, (cam.x + W) / STEP + 3); i < to; i += q) {
      const d = (h[i + 6] - h[i - 4]) / (10 * STEP), y = base() - Math.max(h[i], h[i + q]) - 2, f = c.createLinearGradient(0, y, 0, y + reach), col = d < 0 ? '60,26,6' : '255,214,150', k = d < 0 ? Math.min(.5, -d * .42) : Math.min(.2, d * .18);
      f.addColorStop(0, `rgba(${col},${k})`); f.addColorStop(.45, `rgba(${col},${k * .6})`); f.addColorStop(1, `rgba(${col},0)`); c.fillStyle = f; c.fillRect(i * STEP, y, q * STEP, reach + 2); } }
    const g = c.createLinearGradient(0, base() - 110 * S, 0, H); g.addColorStop(0, 'rgba(255,215,150,.12)'); g.addColorStop(1, 'rgba(70,34,8,.16)'); c.fillStyle = g; c.fillRect(cam.x, -cam.y - H, W, H * 3); c.restore();
    c.lineJoin = 'round';
    const line = (off, w, col) => { c.beginPath(); for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] + off); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (kind === 'pump') line(11 * S, 22 * S, '#2f2e30'); else { if (wild) line(12 * S, 24 * S, paper('dirt', '#b3743c')); for (const o of [6, 10, 17, 23]) line(o * S, 1.3, 'rgba(110,62,20,.4)'); }
    if (kind === 'race') {                                                 // race day in the simple drawing: course tape on stakes, a finish banner
      const y = x => at(Math.max(0, Math.min(L, x))), q = 2.4 * px(); c.fillStyle = '#d9cdb8'; for (let x = q / 2; x < L; x += q) c.fillRect(x, y(x) - 52 * S, 3 * S, 40 * S);
      c.beginPath(); for (let x = q / 2; x < L; x += q) c.lineTo(x, y(x) - 46 * S); c.strokeStyle = '#f4c257'; c.lineWidth = 9 * S; c.stroke(); c.setLineDash([14 * S, 46 * S]); c.strokeStyle = '#17110c'; c.stroke(); c.setLineDash([]);
      for (const [x, t] of play ? [[GATE * px(), 'START'], [L - 9 * px(), 'FINISH']] : [[W < 700 ? 1.95 * px() : W * .87, 'FINISH']]) { const g = y(x); c.fillStyle = '#5b5a58'; for (const k of [-112, 106]) c.fillRect(x + k * S, g - 200 * S, 6 * S, 190 * S); c.fillStyle = '#f4c257'; c.fillRect(x - 120 * S, g - 205 * S, 240 * S, 48 * S); c.fillStyle = '#17110c'; c.font = `900 ${36 * S}px Archivo, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, g - 180 * S); }
    }
    for (const p of puffs) { c.fillStyle = `rgba(206,164,112,${p.l * .4})`; c.beginPath(); c.arc(p.x, p.y, (1.3 - p.l) * 22 * S, 0, 7); c.fill(); }
    rider();
  }

  // the next landing past a lip, a little way down its slope: across the gap, up to the crest, over the other side
  function far(x) {
    const P = px(), e = .25 * P; let rose = false;
    for (let q = x + 1.2 * P; q < x + 15 * P; q += e) { const m = (at(q + e) - at(q)) / e; if (m < -.12) rose = true; else if (rose && m > .5) return q + .7 * P; }
    return 0;
  }
  function ride(dt) {
    // a steady roll that slows a little toward the tops; in the air he keeps whatever he left the lip with
    const P = px(), G = 9 * P, sl = rest(r.x)[1], high0 = Math.max(0, (base() - r.y) / P - .9), v = r.air ? r.vx : Math.max(6.2, 7.4 - .6 * high0) * P * Math.cos(sl), x = r.x + v * dt, off = 1.3 * P;
    r.spin += v * dt / wr();
    if (x > W + off) { r.x = -off; log = []; [r.y, r.a] = rest(r.x); r.vy = 0; r.air = false; r.fly = 0; r.trick = ''; r.turn = r.ox = r.oy = 0; return; }
    const [g1, slope] = rest(x), climb = Math.max(-1.6 * v, Math.min(1.6 * v, (g1 - rest(r.x)[0]) / dt));
    // a takeoff that ends in a lip throws him: the climb drops away in an instant, where a roller eases off
    if (!r.air) { log.push([dt, climb]); let t = 0; for (const e of log) t += e[0]; while (t > .07) t -= log.shift()[0]; }
    const best = Math.min(0, ...log.map(e => e[1])), lip = !r.air && best < -.4 * v && climb > .8 * best; if (lip) {                                                                // aim for the far side of the gap, so he always comes down on the landing
      const to = far(x), T = to ? (to - x) / v : 0, vy = to ? (rest(to)[0] - r.y) / T - G * T / 2 : 0; r.vx = v; r.vy = (to && vy < -2.5 * P && vy > -10.5 * P ? vy : best * 1.2) - G * dt; log = []; }
    r.vy += G * dt; let y = r.y + r.vy * dt;
    if (y >= g1 - (lip ? 0 : .5)) {
      if (r.air && r.vy > 130 * S) { r.thud = Math.min(1, r.vy / (420 * S)); for (let i = 0; i < 12; i++) puffs.push({x: x - wb() + Math.random() * 2 * wb(), y: at(x) - 2, l: 1, vx: v * .25 + (Math.random() - .5) * 90, z: Math.random() - .5}); }
      y = g1; r.vy = climb; r.air = false; r.fly = 0; r.trick = '';
    } else {
      if (!r.air) {                                                        // leaving the ground, off a lip or because the dirt dropped away under him: how long until he lands, and what fits in that
        r.vx = v;
        let T = 0, u = r.vy, q = y; while (T < 2 && (T < .06 || q < rest(x + v * T)[0])) { T += .02; u += G * .02; q += u * .02; }
        r.hang = Math.max(.2, T); r.trick = T > .56 ? showy(T) : T > .46 ? TRICKS[turn++ % 3] : '';   // enough air: Ekim's signature Superman, or another big one
      }
      r.air = true; r.fly += dt;
    }
    const f = Math.max(0, Math.min(1, (r.fly / r.hang - .06) / .84)); r.turn = r.trick === 'flip' ? -2 * Math.PI * f * f * (3 - 2 * f) : 0;
    r.x = x; r.y = y; r.thud = Math.max(0, (r.thud || 0) - dt * 3);
    const high = r.air && g1 - y > 5 * S, want = high ? Math.atan2(r.vy, v) * .85 : slope;
    r.a += (want - r.a) * Math.min(1, dt * (high ? 6 : 24));
    { const m = .55 * P, b = r.a + r.turn; r.ox = m * (Math.sin(r.a) - Math.sin(b)); r.oy = m * (Math.cos(b) - Math.cos(r.a)); }       // a flip turns around the middle of him and the bike
    const bend = (at(x + 50 * S) + at(x - 50 * S)) / 2 - at(x);
    const cr = high ? .5 + .25 * Math.sin(Math.min(1, r.fly / r.hang) * Math.PI) : Math.max(0, Math.min(1, .35 + bend / (26 * S) + r.thud));
    r.crouch += (cr - r.crouch) * Math.min(1, dt * 9);
  }

  // Keep the tyres on the dirt: how deep the lower one would sit with the frame where it is (negative, how far clear of it)
  const dig = () => { const a = r.a + (r.turn || 0), c = wb() * Math.cos(a), s = wb() * Math.sin(a), x = r.x + (r.ox || 0), y = r.y + (r.oy || 0); return Math.max(y - s - hub(x - c), y + s - hub(x + c)); };
  function seat(dt) {
    if (r.crash || !h.length) { r.lift = 0; return; }
    const d = dig(); r.lift = r.air ? Math.max(0, d, (r.lift || 0) * Math.exp(-14 * dt)) : Math.max(-.3 * px(), d);
  }

  function tick(ms) {
    raf = 0; const dt = Math.min(.034, (ms - last) / 1000 || 0); last = ms;
    for (let i = 0; i < h.length; i++) h[i] += (goal[i] - h[i]) * Math.min(1, dt * pace);
    if (drive) drive(dt); else if (!still.matches) { ride(dt / 2); ride(dt / 2); } else [r.y, r.a] = rest(r.x);
    seat(dt);
    puffs = puffs.filter(p => (p.l -= dt * 1.7) > 0); for (const p of puffs) p.x += p.vx * dt;
    draw(still.matches && !play ? 0 : ms / 1000);
    go();
  }
  const go = () => { if (seen && !raf) raf = requestAnimationFrame(tick); };

  // sculpting
  let grab = null;
  const push = e => {
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left + cam.x, y = e.clientY - b.top - cam.y, rad = play ? .85 * px() : Math.max(32, 44 * S);
    const want = Math.max(10, Math.min(base() - 90, base() - y));
    for (let i = 0; i < h.length; i++) { const d = (i * STEP - x) / rad; if (Math.abs(d) < 3) { goal[i] += (want - goal[i]) * Math.exp(-d * d) * .5; h[i] = goal[i]; } }
    if (!edited) { edited = true; onEdit(true); }
  };
  const near = e => { const b = cv.getBoundingClientRect(), d = e.clientY - b.top - cam.y - at(e.clientX - b.left + cam.x); return kind !== 'flat' && kind !== 'away' && d > -70; };
  // A finger that lands on the dirt shapes it; anywhere else it scrolls the page as usual
  cv.addEventListener('touchstart', e => { const f = e.touches[0]; if (e.touches.length === 1 && e.cancelable && near(f)) e.preventDefault(); }, {passive: false});
  cv.addEventListener('pointerdown', e => {
    if (!near(e)) return;
    grab = e.pointerId; cv.setPointerCapture(grab); if (e.pointerType === 'mouse') push(e);
  });
  cv.addEventListener('pointermove', e => { if (e.pointerId === grab) { push(e); } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { grab = null; });

  const sizes = new ResizeObserver(size); sizes.observe(cv); sizes.observe(card);
  const eyes = new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); go(); }); eyes.observe(cv);
  size(); go();
  const lay = k => { kind = k; goal = shape(k); h = goal.slice(); edited = false; onEdit(false); };
  let kept = null;
  return {
    // for js/game.js
    enter(k, step, turned) { play = true; drive = step; aim = turned; cam.x = cam.y = 0; puffs = []; L = 0; kind = k; size(); if (kept?.k === k) { const f = S / kept.S; h = h.map((_, j) => { const q = Math.min(kept.h.length - 1.001, j / f), i = q | 0; return (kept.h[i] + (kept.h[i + 1] - kept.h[i]) * (q - i)) * f; }); goal = h.slice(); edited = true; onEdit(true); } go(); },
    leave(k) { if (edited) kept = {k: kind, S, h: goal.slice()}; edited = false; onEdit(false); play = false; drive = null; aim = null; cam.x = cam.y = 0; puffs = []; r.k = null; r.turn = 0; r.yaw = 0; r.man = 0; r.crash = 0; r.ox = r.oy = 0; r.air = false; kind = k; W = 0; L = 0; size(); go(); },
    lay(k) { kept = null; lay(k); }, gate: GATE, rest, at, far, hub, wr, wb, cam, grabbing: () => grab !== null, near,
    dust(x, n, v = 0) { for (let i = 0; i < n; i++) puffs.push({x: x + (Math.random() - .5) * 2 * wb(), y: at(x) - 2, l: 1, vx: v + (Math.random() - .5) * 90, z: Math.random() - .5}); },
    set(k, now) { pace = k === 'flat' ? 3 : kind === 'flat' ? 4 : 7; kind = k; goal = shape(k); if (now) { h = goal.slice(); r.x = W * (W < 1000 ? .1 : .5); [r.y, r.a] = rest(r.x); r.vy = 0; } edited = false; onEdit(false); go(); },
    onEdit(f) { onEdit = f; },
    soil(k) { if (k && DIRT[k]) { soil = k; go(); } return soil; },
    // for js/ride.js: everything needed to paint a frame, and a way to take over the painting
    now: () => ({W, H, L, cam, play, S, STEP, h, kind, soil, r, puffs, motes, base: base(), px: px()}),
    poke: () => draw(performance.now() / 1000),
    paint(f) { skin = f; cv.style.transition = 'opacity .4s .5s'; cv.style.opacity = f ? 0 : 1; draw(performance.now() / 1000); }
  };
})();
if (!window.RIDE) document.head.append(Object.assign(document.createElement('script'), {src: 'js/ride.js' + new URL(document.currentScript.src).search}));
