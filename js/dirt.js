// The dirt in the opening screen: a line you can reshape by dragging, and a rider who rides whatever you build.
// This file holds the ground line, the riding and the sculpting. js/ride.js paints it with real dirt, the bike and Ekim;
// until that has loaded (or where a browser has no WebGL) the flat drawing below stands in, using pictures of the same dirt, bike and rider.
const Dirt = (() => {
  const cv = document.getElementById('dirt'), c = cv.getContext('2d');
  const STEP = 4, still = matchMedia('(prefers-reduced-motion: reduce)');
  let W = 0, H = 0, S = 1, dpr = 1, h = [], goal = [], kind = 'all', edited = false, onEdit = () => {}, seen = true, last = 0, raf = 0, pace = 7;
  let puffs = [], motes = [];
  const r = {x: 0, y: 0, vy: 0, air: false, a: 0, crouch: 0, spin: 0, fly: 0, hang: 1, trick: ''};
  const TRICKS = ['table', 'whip', 'bars'], BIG = ['super', 'nohand', 'super', 'toboggan', 'super', 'flip', 'super', 'tabletop']; let turn = 0, big = 0, skin = null, log = [];
  const showy = T => { const t = BIG[big++ % BIG.length]; return t === 'flip' && T < .7 ? 'nohand' : t; };
  // The full-screen game (js/game.js) stretches the line into a long course and looks at it through a moving camera
  let L = 0, play = false, drive = null, aim = null; const cam = {x: 0, y: 0};

  // Shapes are lists of [length, height, ease]. s = smooth roller, l = straight, k = takeoff, one even radius from the flat up to the lip,
  // d = landing, a straight mellow slope with just the knuckle and the bottom rounded off.
  // jump(height, gap) builds a takeoff with about 40 degrees at the lip, a deck, and a 27 degree landing where he comes down. A dip turns the deck into a gap.
  const jump = (h, gap, dip) => [[1.4 * (h - 14), h, 'k'], ...(dip ? [[gap * .2, dip, 's'], [gap * .45, dip, 'l'], [gap * .35, h - 6, 's']] : [[gap, h - 6, 'l']]), [1.6 * (h - 20), 14, 'd']];
  const FLAT = n => [n, 14, 'l'], ROLL = [[72, 50, 's'], [72, 14, 's']];
  const SHAPE = {
    all:   [[60,14,'s'],[75,54,'s'],[75,14,'s'],FLAT(20),...jump(86,122),FLAT(50),[70,48,'s'],[70,14,'s']],
    pump:  [[75,62,'s'],[75,16,'s']],
    jump:  [FLAT(60),...jump(92,112,48),FLAT(80),...jump(78,112)],
    trail: [[130,-22,'s'],[88,34,'k'],[112,26,'l'],[118,-40,'d'],[80,18,'s'],[90,-34,'s']],
    park:  [[70,50,'s'],[70,16,'s'],[70,50,'s'],[70,14,'s'],FLAT(25),...jump(74,110),FLAT(70),...jump(60,92),FLAT(60)],
    course: [...ROLL,...ROLL,FLAT(45),...jump(74,100),FLAT(80),...ROLL,...ROLL,FLAT(50),...jump(92,108,48),FLAT(100),...jump(70,100),FLAT(80),...ROLL,...ROLL,...ROLL,FLAT(60),...jump(106,112,54),FLAT(120)],
    race:  [FLAT(110),...jump(58,98),FLAT(40),...ROLL,...ROLL,FLAT(40),...jump(84,100,48),FLAT(40)]
  };
  const SMALL = {all: [FLAT(8),...jump(64,96),FLAT(30),[60,40,'s'],[60,14,'s']], jump: [FLAT(8),...jump(74,104),FLAT(40)], park: [[50,42,'s'],[50,14,'s'],...jump(56,86),FLAT(40)]};   // a phone is narrow, so one jump that fits
  const LONG = 1.6;                                                      // stretches the shapes to suit a full-size bike
  const ease = {l: t => t, s: t => (1 - Math.cos(Math.PI * t)) / 2, k: t => t * t, d: t => { const q = .2, m = 1 / (1 - q); return t < q ? m * t * t / 2 / q : t > 1 - q ? 1 - m * (1 - t) ** 2 / 2 / q : m * (t - q / 2); }};

  // A course: roll in off a tall start hill, ride the chosen shapes over and over, run out flat at the end
  function course(k) {
    const n = Math.ceil(L / STEP) + 2, out = new Array(n), seg = [[70, 190, 'l'], [150, 14, 's'], [60, 14, 'l']], end = (L - 14 * px()) / S / LONG, mix = SHAPE[k === 'all' ? 'course' : k];
    let sum = 280; for (let i = 0; sum + mix[i % mix.length][0] < end; i++) { seg.push(mix[i % mix.length]); sum += mix[i % mix.length][0]; }
    seg.push([90, 14, 's'], [1e6, 14, 'l']);
    let i = 0, x0 = 0, from = 190;
    for (let j = 0; j < n; j++) {
      const x = j * STEP / S / LONG; while (x > x0 + seg[i][0]) { x0 += seg[i][0]; from = seg[i][1]; i++; }
      out[j] = (from + (seg[i][1] - from) * ease[seg[i][2]]((x - x0) / seg[i][0]) + 34 + (k === 'trail' ? 40 : 0)) * S;
    }
    return out;
  }
  function shape(k) {
    if (play) return course(k);
    if (k === 'away') return new Array(Math.ceil(W / STEP) + 2).fill(base() - H - 60);
    if (k === 'flat') return new Array(Math.ceil(W / STEP) + 2).fill(base() - Math.min(H, innerHeight) * .72);
    const n = Math.ceil(W / STEP) + 2, out = new Array(n), seg = W < 700 && SMALL[k] ? SMALL[k] : SHAPE[k];
    let i = 0, x0 = 0, from = k === 'race' ? 150 : 14, [len, to, e] = seg[0];
    for (let j = 0; j < n; j++) {
      const x = j * STEP / S;
      while (x > x0 + len * LONG) { x0 += len * LONG; from = to; i = (i + 1) % seg.length; [len, to, e] = seg[i]; }
      let y = from + (to - from) * ease[e]((x - x0) / len / LONG);
      if (k === 'trail') y += 40 + 135 * (1 - x * S / W);
      out[j] = (y + 34) * S;
    }
    return out;
  }
  const base = () => H - (play ? Math.max(118, H * .3) : W < 700 ? 268 : W < 1000 ? 226 : 200);         // where the dirt line starts, measured from the top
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
    W = b.width; H = b.height; dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    const s0 = play && L ? S : 0; S = play ? Math.max(.62, Math.min(1.45, W / 1250, H / 520)) : Math.max(.82, Math.min(1.45, W / 1150));
    if (play) {                                                          // turning a phone keeps the course as built
      if (!L) { L = 150 * px(); lay(kind); }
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
  const paper = (k, plain) => { const i = art[k]; return i.complete && i.naturalWidth ? fill[k] ||= (f => { f.setTransform(new DOMMatrix().scale(.6)); return f; })(c.createPattern(i, 'repeat')) : plain; };
  function trace(off, damp) {
    c.beginPath(); c.moveTo(0, H);
    for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] * damp + off);
    c.lineTo(L, H); c.closePath();
  }
  function rider() {                                                      // four poses side by side: tall, middle, low, Superman
    const i = art.crew; if (!i.complete || !i.naturalWidth) return;
    const f = r.fly / r.hang, n = r.air && (r.k ? r.k.sm > .5 : r.trick === 'super' && f > .22 && f < .82) ? 3 : Math.min(2, r.crouch * 3 | 0), q = i.naturalHeight, k = 3 * px();
    c.save(); c.translate(r.x, r.y - (r.lift || 0)); c.rotate(r.a + (r.turn || 0)); c.drawImage(i, n * q, 0, q, q, -k / 2, -k * 2.07 / 3, k, k); c.restore();
  }
  function draw(t) {
    if (skin) { skin(t); return; }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.translate(-cam.x, cam.y);
    const wild = kind === 'trail';
    trace(-30 * S, .72); c.fillStyle = paper('grass', '#5d6b2e'); c.fill(); c.fillStyle = 'rgba(70,52,10,.38)'; c.fill();
    trace(0, 1); c.fillStyle = wild ? paper('grass', '#5d6b2e') : paper('dirt', '#b3743c'); c.fill(); if (!wild && soil !== 'clay') { c.globalAlpha = .62; c.fillStyle = DIRT[soil].chip; c.fill(); c.globalAlpha = 1; } if (wild) { c.fillStyle = 'rgba(70,52,10,.3)'; c.fill(); }
    // low sun from the left: slopes that face away fall into shade
    c.save(); c.clip();
    for (let i = Math.max(0, cam.x / STEP - 3 | 0), to = Math.min(h.length - 3, (cam.x + W) / STEP + 3); i < to; i += 3) { const d = (h[i + 3] - h[i]) / (3 * STEP), y = base() - Math.max(h[i], h[i + 3]); c.fillStyle = d < 0 ? `rgba(60,26,6,${Math.min(.55, -d * .5)})` : `rgba(255,214,150,${Math.min(.22, d * .2)})`; c.fillRect(i * STEP, y - 2, 3 * STEP + .5, 150 * S); }
    const g = c.createLinearGradient(0, base() - 110 * S, 0, H); g.addColorStop(0, 'rgba(255,205,140,.2)'); g.addColorStop(1, 'rgba(60,28,8,.4)'); c.fillStyle = g; c.fillRect(cam.x, -cam.y - H, W, H * 3); c.restore();
    c.lineJoin = 'round';
    const line = (off, w, col) => { c.beginPath(); for (let i = 0; i < h.length; i++) c.lineTo(i * STEP, base() - h[i] + off); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
    if (kind === 'pump') line(11 * S, 22 * S, '#2f2e30'); else { if (wild) line(12 * S, 24 * S, paper('dirt', '#b3743c')); for (const o of [6, 10, 17, 23]) line(o * S, 1.3, 'rgba(70,34,10,.5)'); }
    if (kind === 'race') {                                                 // race day in the simple drawing: course tape on stakes, a finish banner
      const y = x => at(Math.max(0, Math.min(L, x))), q = 2.4 * px(); c.fillStyle = '#d9cdb8'; for (let x = q / 2; x < L; x += q) c.fillRect(x, y(x) - 52 * S, 3 * S, 40 * S);
      c.beginPath(); for (let x = q / 2; x < L; x += q) c.lineTo(x, y(x) - 46 * S); c.strokeStyle = '#f4c257'; c.lineWidth = 9 * S; c.stroke(); c.setLineDash([14 * S, 46 * S]); c.strokeStyle = '#17110c'; c.stroke(); c.setLineDash([]);
      for (const [x, t] of play ? [[6.1 * px(), 'START'], [L - 9 * px(), 'FINISH']] : [[W * .63, 'FINISH']]) { const g = y(x); c.fillStyle = '#5b5a58'; for (const k of [-112, 106]) c.fillRect(x + k * S, g - 200 * S, 6 * S, 190 * S); c.fillStyle = '#f4c257'; c.fillRect(x - 120 * S, g - 205 * S, 240 * S, 48 * S); c.fillStyle = '#17110c'; c.font = `900 ${36 * S}px Archivo, Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, g - 180 * S); }
    }
    for (const p of puffs) { c.fillStyle = `rgba(206,164,112,${p.l * .4})`; c.beginPath(); c.arc(p.x, p.y, (1.3 - p.l) * 22 * S, 0, 7); c.fill(); }
    rider();
  }

  function ride(dt) {
    const v = (W < 700 ? 335 : 325) * S, G = 640 * S, x = r.x + v * dt, off = 1.3 * px();
    r.spin += v * dt / wr();
    if (x > W + off) { r.x = -off; log = []; [r.y, r.a] = rest(r.x); r.vy = 0; r.air = false; r.fly = 0; r.trick = ''; return; }
    const [g1, slope] = rest(x), climb = Math.max(-1.2 * v, Math.min(1.5 * v, (g1 - rest(r.x)[0]) / dt));
    // a takeoff that ends in a lip throws him: the climb drops away in an instant, where a roller eases off
    if (!r.air) { log.push([dt, climb]); let t = 0; for (const e of log) t += e[0]; while (t > .07) t -= log.shift()[0]; }
    const best = Math.min(0, ...log.map(e => e[1])), lip = !r.air && best < -.4 * v && climb > .8 * best; if (lip) { r.vy = best * 1.32 - G * dt; log = []; }
    r.vy += G * dt; let y = r.y + r.vy * dt;
    if (y >= g1 - (lip ? 0 : .5)) {
      if (r.air && r.vy > 130 * S) { r.thud = Math.min(1, r.vy / (420 * S)); for (let i = 0; i < 12; i++) puffs.push({x: x - wb() + Math.random() * 2 * wb(), y: at(x) - 2, l: 1, vx: v * .25 + (Math.random() - .5) * 90, z: Math.random() - .5}); }
      y = g1; r.vy = climb; r.air = false; r.fly = 0; r.trick = '';
    } else {
      if (!r.air) {                                                        // leaving the ground: how long until he lands, and what fits in that
        let T = 0, u = r.vy, q = y; while (T < 2 && (T < .06 || q < rest(x + v * T)[0])) { T += .02; u += G * .02; q += u * .02; }
        r.hang = Math.max(.2, T); r.trick = T > .56 ? showy(T) : T > .46 ? TRICKS[turn++ % 3] : '';   // enough air: Ekim's signature Superman, or another big one
      }
      r.air = true; r.fly += dt;
    }
    const f = Math.max(0, Math.min(1, (r.fly / r.hang - .06) / .84)); r.turn = r.trick === 'flip' ? -2 * Math.PI * f * f * (3 - 2 * f) : 0;
    r.x = x; r.y = y; r.thud = Math.max(0, (r.thud || 0) - dt * 3);
    const high = r.air && g1 - y > 5 * S, want = high ? Math.atan2(r.vy, v) * .85 : slope;
    r.a += (want - r.a) * Math.min(1, dt * (high ? 6 : 24));
    const bend = (at(x + 50 * S) + at(x - 50 * S)) / 2 - at(x);
    const cr = high ? .5 + .25 * Math.sin(Math.min(1, r.fly / r.hang) * Math.PI) : Math.max(0, Math.min(1, .35 + bend / (26 * S) + r.thud));
    r.crouch += (cr - r.crouch) * Math.min(1, dt * 9);
  }

  // Keep the tyres on the dirt: how deep the lower one would sit with the frame where it is (negative, how far clear of it)
  const dig = () => { const a = r.a + (r.turn || 0), c = wb() * Math.cos(a), s = wb() * Math.sin(a); return Math.max(r.y - s - hub(r.x - c), r.y + s - hub(r.x + c)); };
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
    const b = cv.getBoundingClientRect(), x = e.clientX - b.left + cam.x, y = e.clientY - b.top - cam.y, rad = 44 * S;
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

  const sizes = new ResizeObserver(size); sizes.observe(cv);
  const eyes = new IntersectionObserver(e => { seen = e[0].isIntersecting; last = performance.now(); go(); }); eyes.observe(cv);
  size(); go();
  const lay = k => { kind = k; goal = shape(k); h = goal.slice(); edited = false; onEdit(false); };
  let kept = null;
  return {
    // for js/game.js
    enter(k, step, turned) { play = true; drive = step; aim = turned; cam.x = cam.y = 0; puffs = []; L = 0; kind = k; size(); if (kept?.k === k) { const f = S / kept.S; h = h.map((_, j) => { const q = Math.min(kept.h.length - 1.001, j / f), i = q | 0; return (kept.h[i] + (kept.h[i + 1] - kept.h[i]) * (q - i)) * f; }); goal = h.slice(); edited = true; onEdit(true); } go(); },
    leave(k) { if (edited) kept = {k: kind, S, h: goal.slice()}; edited = false; onEdit(false); play = false; drive = null; aim = null; cam.x = cam.y = 0; puffs = []; r.k = null; r.turn = 0; r.crash = 0; r.air = false; kind = k; W = 0; L = 0; size(); go(); },
    lay(k) { kept = null; lay(k); }, rest, at, hub, wr, wb, cam, grabbing: () => grab !== null, near,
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
if (!window.RIDE) document.head.append(Object.assign(document.createElement('script'), {src: 'js/ride.js'}));
