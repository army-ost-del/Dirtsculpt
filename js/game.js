// The dirt game, full screen: ride Ekim down a long course you can reshape. 
// two thumbs: lean and spin on the left, Pump and tricks on the right. All speed comes from the slopes and from Pump.
(() => {
  const $ = id => document.getElementById(id), box = $('game'), hero = document.querySelector('.hero'), root = document.documentElement, PI = Math.PI;
  // ---- everything worth tuning by feel lives here. Speeds are metres a second, angles radians, times seconds
  const TUNE = {
    gravity: 9, pump: 6.5, roll: .035, climb: .1, magnet: .24,         // no pedals and no brakes: slopes, Pump held on a downhill, rolling drag, the bit lost climbing without it, and how much a launch bends to find the landing
    crawl: 3, top: 13,                                   // he never stalls, and never gets silly
    window: .15, tilt: .15, pop: 1.5, charge: .3,         // the moments at the lip that count, how far leaning turns the launch, the kick for letting go of Pump there, how long to load it
    flip: 8.4, spin: 5.2, spinHold: 10, rush: 13, snap: 25 * Math.PI / 180, slam: 3.4,        // turning speeds: a spin winds up while held, and rush is the fastest he will hurry to finish a turn. slam: how many extra gravities Pump adds in the air
    enter: .15, leave: .2,                                 // getting into a held trick, and the trip back to the bike
    clean: .35, wheel: .96, bail: 1.05,                    // landing within 20 degrees, one wheel to 55, bail past 60
    dead: .14, low: .12, high: .86, middle: .55,           // manuals: how far the stick moves before a wheel comes up, the lowest and highest angle it asks for, and how far above the axles he turns in a flip
    link: .4                                               // how long after a clean landing you can still pull into a manual and keep the combo
  };
  // flick the pad (or arrows): up, right, down, left. The second set sits behind the switch (or Shift)
  const TRICK = {
    sm: {n: 'Superman', p: 300}, bar: {n: 'Barspin', p: 200, spin: .36}, td: {n: 'Tabletop', p: 240}, whip: {n: 'Tailwhip', p: 320, spin: .52},
    nh: {n: 'No-hander', p: 220}, bf: {n: 'Bikeflip', p: 480, spin: .62}, tb: {n: 'Toboggan', p: 280}, nac: {n: 'Nac-nac', p: 260}
  };
  const SET = [{u: 'sm', r: 'bar', d: 'td', l: 'whip'}, {u: 'nh', r: 'bf', d: 'tb', l: 'nac'}];
  const rest0 = () => ({sm: 0, nh: 0, td: 0, tb: 0, nac: 0, bar: 0, whip: 0, bf: 0});
  let on = false, mode = 'ride', back = 'all', g = null, best = 0, popT = 0, tipT = 0, over = false, set2 = false;
  try { best = +localStorage.getItem('ds-best2') || 0; } catch {}
  const norm = a => a - 2 * PI * Math.round(a / (2 * PI)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---- what the player is asking for right now, whatever they play with
  const key = {}, touch = {lean: 0, pull: 0, spin: 0, pump: false, dir: '', fresh: false}, pad = {lean: 0, pull: 0, spin: 0, pump: false, dir: '', mod: false}, ask = {lean: 0, pull: 0, spin: 0, pump: false, slam: false, dir: '', mod: false}, down = {};
  let turnNo = 0; const SHOW = ['sm', 'bar', 'nh', 'whip', 'sm', 'td', 'bf', 'nac'];
  let keyed = 0;
  function listen(dt) {
    gamepad(); const k = n => key[n] ? 1 : 0;
    ask.lean = clamp(k('front') - k('back') + touch.lean + pad.lean, -1, 1); ask.spin = clamp(k('right') - k('left') + touch.spin + pad.spin, -1, 1);
    // on the ground the same stick sets the angle of a manual (back) or nose manual (forward): 1 is as high as he can hold, past that he goes over.
    // a key has no in-between, so it eases up to a comfortable angle; with Shift it pulls all the way
    const kb = (k('front') - k('back')) * (key.mod ? 1.25 : .62); keyed += clamp(kb - keyed, -dt * 4.5, dt * 4.5); ask.pull = keyed + touch.pull + pad.pull;
    ask.slam = !!(key.pump || pad.pump || touch.pump && !touch.dir);
    ask.pump = !!(key.pump || touch.pump || pad.pump); ask.dir = key.u ? 'u' : key.r ? 'r' : key.d ? 'd' : key.l ? 'l' : touch.dir || pad.dir; ask.mod = !!key.mod !== set2 || pad.mod;
  }

  const money = n => Math.round(n).toLocaleString('en-US');
  const score = () => { box.querySelector('#g-score b').textContent = money(g.score); box.querySelector('#g-score span').textContent = best ? 'Best ' + money(best) : ''; };
  const pop = (a, b, t = 1.7) => { if (mode === 'build') return; const p = $('g-pop'); p.textContent = a; if (b) { const e = document.createElement('b'); e.textContent = b; p.append(e); } p.classList.add('on'); popT = t; };
  const tip = (t, s = 6) => { $('g-tip').textContent = t; $('g-tip').style.opacity = t ? 1 : 0; tipT = s; };

  function put(x, speed, fresh) {                                          // set him on his wheels at x
    const {r} = Dirt.now(), [y, a] = Dirt.rest(x);
    Object.assign(r, {x, y, a, vy: 0, air: false, crouch: .4, fly: 0, hang: 1, trick: '', turn: 0, yaw: 0, man: 0, crash: 0, ox: 0, oy: 0, rag: null, k: rest0()});
    if (fresh) { g = {score: 0, tricks: 0, crashes: 0, long: 0, high: 0}; over = false; $('g-end').hidden = true; }
    Object.assign(g, {y, u: speed, vx: 0, w: 0, rot: 0, yaw: 0, yw: 0, log: [], base: a, th: 0, up: 0, hop: 0, man: 0, side: 0, face: 1, amt: 0, over: 0, manT: 0, slam: 0, ref: a, mid: 0, past: [], load: 0, full: 0, let: 9, was: false, cv: 0, t: '', cyc: 0, need: false, wait: 0, c: null, link: 0}); score(); chain();
  }

  // ---- combos: every trick adds points and one to the multiplier; nothing counts until he rides it out
  function add(id, name, pts, n = 1) {
    const c = g.c ||= {list: [], pts: 0, mult: 0}; let e = c.list.at(-1)?.id === id ? c.list.at(-1) : null; const old = c.list.filter(q => q.id === id).length > (e ? 1 : 0);
    if (!e) c.list.push(e = {id, name, n: 0}); if (n > e.n) { if (!old) c.mult += n - e.n; c.pts += (n - e.n) * pts * (old ? .5 : 1); e.n = n; if (id !== 'man') g.tricks++; } chain();       // seen it already: half points, and no extra on the multiplier
    return e;
  }
  const title = e => e.id === 'spin' ? e.n * 360 : e.id === 'flip' || e.id === 'front' || TRICK[e.id]?.spin ? ['', '', 'Double ', 'Triple ', 'Quad '][Math.min(4, e.n)] + e.name : e.name;
  function chain() {
    if (g?.c && lesson >= 2) { const l = g.c.list.at(-1)?.id; if (lesson === 2 && TRICK[l]) help(2); else if (lesson === 3 && (l === 'spin' || l === 'flip' || l === 'front')) help(3); else if (lesson === 4 && l === 'man') help(4); }
    const e = $('g-chain'), c = g?.c; if (!c || mode === 'build') { e.hidden = true; return; } e.hidden = false; $('g-pop').classList.remove('on'); const l = c.list.map(title);
    e.firstElementChild.textContent = (l.length > 4 ? '… + ' : '') + l.slice(-4).join(' + '); e.lastElementChild.textContent = `${money(c.pts)} × ${c.mult}`;
  }
  function bank(clean) {
    const c = g.c; g.c = null; g.link = 0; chain(); if (!c || !c.mult) return; const n = c.pts * c.mult * (clean ? 1.1 : 1); if (mode === 'ride') { g.score += n; score(); }
    pop(c.list.length > 2 ? `${c.mult} trick combo` : c.list.map(title).join(' + '), '+' + money(n) + (clean ? ' clean' : ''));
  }

  function land(s, sl) {
    const {r, px} = s, k = r.k, off = norm(r.a - sl), crooked = Math.abs(norm(g.yaw)), T = g.t && TRICK[g.t], c = Math.cos(sl), q = Math.sin(sl);
    const busy = g.t && (T.spin ? k[g.t] % 1 > .08 && k[g.t] % 1 < .9 : k[g.t] > .3), quiet = Math.abs(g.rot) < 1.2 && Math.abs(ask.lean) < .3;       // hands off the lean, he rides out anything
    r.air = false; Dirt.dust(r.x, 8, g.vx * .2);
    if (busy) return crash(s, 'Still in the trick', 'Let go sooner'); if (crooked > TUNE.snap) return crash(s, crooked > 1.9 ? 'Landed backwards' : 'Landed sideways', 'Spin it earlier');
    if (Math.abs(off) > (quiet ? 1.5 : TUNE.bail)) return crash(s, '', off > 0 ? 'Too far forward' : 'Too far back');
    g.long = Math.max(g.long, r.fly); g.yaw = norm(g.yaw); g.yw = 0; r.yaw = g.yaw; r.ox = r.oy = 0; Object.assign(k, rest0()); g.t = ''; g.need = true;
    const clean = Math.abs(off) < TUNE.clean; g.u = clamp((g.vx * c + r.vy * q) / px, 1.6, TUNE.top) * (1 - .25 * Math.max(0, Math.abs(off) - .2)) + (clean && g.c ? .5 : 0); if (g.hop) g.u = Math.max(g.u, g.from);
    r.thud = Math.min(1, r.vy / (5 * px)); r.a = norm(r.a); g.base = r.a; r.fly = 0; g.slam = 0; g.rot = 0; g.hop = 0; g.up = 0; g.log = [];
    const way = over || Math.abs(ask.pull) < TUNE.dead ? 0 : -Math.sign(ask.pull);                    // still holding the stick over: he comes down on one wheel and stays there
    if (way) { g.side = g.face = way; g.man = 1; g.th = clamp(-way * r.a, -.6, 1.2); g.over = 0; g.manT = 0; g.amt = Math.min(1, Math.abs(ask.pull)); if (g.c) add('man', way > 0 ? 'Manual' : 'Nose manual', 100, 1); }
    else if (g.c) { if (clean) g.link = TUNE.link; else bank(false); }
  }
  function crash(s, why, how) {
    const {r, px} = s, sl = Dirt.rest(r.x)[1], u = Math.max(2.5, ((r.air || g.vx ? g.vx : g.u * px) * Math.cos(sl) + r.vy * Math.sin(sl)) / px);           // he keeps the speed he came in with, along the dirt
    r.hit = {vx: u * Math.cos(sl), vy: -u * Math.sin(sl), cause: why && why !== 'Looped out' && why !== 'Over the bars' ? 'bail' : norm(r.a - sl) > 0 ? 'bars' : 'loop'}; r.rag = null; r.air = false; r.man = 0; g.u = 0; r.crash = .001; g.crashes++; g.rot = 0; g.side = 0; g.c = null; chain();
    r.a = norm(r.a); Dirt.dust(r.x, 16, 40); pop(why || 'Crash', how, 1.4); }

  // is there an edge under him, or just a rounded roller?
  const lip = (x, px) => { const e = .15 * px; for (let q = x - e; q < x + .6 * px; q += e) if ((Dirt.at(q + e) - 2 * Dirt.at(q) + Dirt.at(q - e)) / e > .42) return true; return false; };

  // how far the front end has to come up, with one wheel at x, for the other wheel to clear the dirt in front of it
  const clear = (x, px, f = 1, gap = .16) => { const b = 2 * Dirt.wb(), y = Dirt.hub(x); let a = 0; for (let i = 0; i < 3; i++) a = Math.max(a, Math.asin(clamp((y - Dirt.hub(x + f * b * Math.cos(a)) + gap * px) / b, -1, .97))); return a; };

  // the logo hangs in the open sky: under the buttons, above the hill, as big as that leaves room for
  let hung = '';
  function hang({W, H, h, base}) {
    const hill = Math.round(Dirt.hill ?? base - Math.max(...h) * .8), key = [W, H, hill] + ''; if (key === hung) return; hung = key;
    const top = box.querySelector('.top').getBoundingClientRect().bottom + 8, room = Math.max(30, hill - 6 - top), high = Math.min(room, Math.min(W * (W < H ? .84 : .66), 900) / 6.065), e = $('g-logo');
    e.style.width = high * 6.065 + 'px'; e.style.top = top + (room - high) * .6 + 'px';
  }

  function step(dt) {
    const s = Dirt.now(), {r, px, W, H, L, cam} = s; if (!g) return; hang(s);
    listen(dt);
    if (popT > 0 && (popT -= dt) <= 0) $('g-pop').classList.remove('on');
    if (tipT > 0 && (tipT -= dt) <= 0) $('g-tip').style.opacity = 0;
    if (mode === 'build') {
      const v = clamp((down.front || key.front || key.r ? 1 : 0) - (down.back || key.back || key.l ? 1 : 0) + pad.lean, -1, 1); cam.x = clamp(cam.x + v * dt * W * .9, 0, L - W);
      cam.y += (0 - cam.y) * Math.min(1, dt * 5);
      ride(s, dt / 2); ride(s, dt / 2);
      // round and round over the stretch you are looking at
      if (r.x > Math.min(cam.x + W + 1.2 * px, L - 8.5 * px) || r.x < cam.x - 2.5 * px) { put(Math.max(1.4 * px, cam.x - 1.2 * px), 8.5); }
      return;
    }
    dt /= 2; for (let i = 0; i < 2; i++) ride(s, dt); dt *= 2; stage(r);
    const vx = r.air ? g.vx : g.u * px, look = clamp(r.x - W * (W < H ? .27 : .31) + vx * .12, 0, L - W);
    cam.x += (look - cam.x) * Math.min(1, dt * 5);
    const room = 1.5 * px + 70, up = Math.max(0, room - r.y); cam.y += (up - cam.y) * Math.min(1, dt * (up > cam.y ? 7 : 3));
  }

  // the round pad says Pump on the ground and shows the four tricks in the air
  let shown = '';
  function stage(r) { const n = (r.air ? 'air' : 'dirt') + +ask.mod; if (n === shown) return; shown = n; const p = $('g-pad'); p.classList.toggle('air', r.air); for (const e of p.querySelectorAll('[data-d]')) e.textContent = TRICK[SET[+ask.mod][e.dataset.d]].n; $('g-set').classList.toggle('two', ask.mod); $('g-set').setAttribute('aria-pressed', ask.mod); }

  function ride(s, dt) {
    const {r, px, L} = s, G = 9 * px * (r.air ? g.hop === 1 ? 17 / 9 : g.hop === 2 ? 13 / 9 : 1 : 1), bots = mode === 'build', lean = bots ? 0 : ask.lean, spin = bots ? 0 : ask.spin, held = !bots && ask.pump;
    if (r.crash) {
      r.crash += dt; r.ox *= 1 - Math.min(1, dt * 6); r.oy *= 1 - Math.min(1, dt * 6); if (!held) g.fresh = true;
      if (r.rag) {                                                                    // Woodline's ragdoll is playing (js/rag.js): follow him until he comes to rest
        r.x = clamp(r.rag.x * px, 1.4 * px, L - 9 * px); if (r.rag.hit > 3 && !(g.puff > 0)) { Dirt.dust(r.x, 6 + r.rag.hit, 30); g.puff = .14; } g.puff -= dt;
        if (r.rag.done || r.crash > 4 || r.crash > .7 && held && g.fresh) put(again(r.x, px), 5); return;
      }
      const x = Math.min(L - 3 * px, r.x + Math.max(0, 1.6 - r.crash * 2.4) * px * dt), [y, a] = Dirt.rest(x);
      g.fall = r.y < y - 2 ? (g.fall || 0) + G * dt : 0; r.x = x; r.y = Math.min(y, r.y + g.fall * dt); r.a += norm(a - r.a) * Math.min(1, dt * 8);
      if (r.crash > 1.7 || (r.crash > .7 && held && g.fresh)) put(again(r.x, px), 5); return;
    }
    // remember the last moments: a lean or a spin held just before the lip counts
    g.past.push([dt, lean, spin]); let span = 0; for (const e of g.past) span += e[0]; while (span > TUNE.window) span -= g.past.shift()[0];
    const wound = i => { let n = 0, t = 0; for (const e of g.past) { n += e[i] * e[0]; t += e[0]; } return t ? n / t : 0; };
    let tapped = false; if (held) { g.load = g.was ? g.load + dt : 0; g.airPress = g.was ? g.airPress : r.air; } else { if (g.was) { tapped = g.load < .2 && !g.airPress; g.full = Math.min(1, g.load / TUNE.charge); g.let = 0; } else g.let += dt; } g.was = held;
    const end = r.x > L - 8 * px;
    if (!r.air) {
      const [, sl] = Dirt.rest(r.x), q = Math.sin(sl), up = g.side !== 0; g.yaw *= Math.exp(-14 * dt); r.yaw = g.yaw;
      // speed comes from the dirt: gravity, and Pump held down a backside. In Sculpt mode he keeps his own steady pace so he can loop
      if (held && q > .1 && !lesson && (g.squeeze = (g.squeeze || 0) + dt) > .5) help(0);
      if (end) g.u += (-g.u * 1.6 + 5 * q) * dt;
      else if (bots) g.u += ((g.u < 9 ? 9 * (1 - g.u / 9.6) : -.35 * (g.u - 9)) + 8 * q) * dt;
      else g.u += (TUNE.gravity * q + (held && q > .05 ? TUNE.pump * q : 0) - TUNE.roll * g.u * (g.u > 10 ? 1 + (g.u - 10) * 2.2 : 1) + (q < 0 && !held ? TUNE.gravity * TUNE.climb * q : 0)) * dt;
      g.u = clamp(g.u, end ? 0 : bots ? 1.6 : TUNE.crawl, TUNE.top);
      const v = g.u * px * Math.cos(sl), x = r.x + v * dt, [y1, s1] = Dirt.rest(x), climb = clamp((y1 - g.y) / dt, -1.6 * g.u * px, 1.6 * g.u * px); r.spin += g.u * dt / .256 * (Math.cos(g.yaw) < 0 ? -1 : 1);
      if (end && !over && g.u < .7) { if (g.c) bank(true); return finish(); }
      const ledge = climb < -1.6 * px && [0, .5, 1, 1.5].some(e => lip(x + e * px, px)), hop = tapped && !over && !end && !ledge ? up ? 2 : 1 : 0; let vy = r.vy + G * dt;
      if (hop) vy = climb * .3 - (hop === 2 ? 4.1 : 3.7) * px;                          // a tap of Pump: a quick, low bunnyhop. Out of a manual it is floatier, with room for a trick
      const y = g.y + vy * dt, log = g.log; log.push([dt, climb, g.u * px]); let t = 0; for (const e of log) t += e[0]; while (t > .07) t -= log.shift()[0];
      const top = Math.min(...log.map(e => e[1])), off = !hop && !end && y < y1 && top < -1.6 * px && climb > .76 * top && lip(x, px);
      if (hop || off) {
        r.air = true; r.fly = 0; r.hang = 1; r.x = x; g.vx = v; g.hop = hop; g.rot = 0; g.yw = 0; g.w = hop ? -3 : 0; g.up = g.y - r.y; g.log = []; g.link = 0; g.need = false; g.f0 = g.y0 = 0; g.way = 0; g.slam = 0; g.ref = r.a; g.mid = 0; const L0 = wound(1), S0 = wound(2);
        if (off) {                                                                    // the lip: lean turns the launch, letting go of Pump right here adds pop, and a wind-up carries over
          vy = top * 1.06; g.kick = false; const on = log.find(e => e[1] === top); g.vx = Math.sqrt(Math.max(.05 * on[2] ** 2, on[2] ** 2 - top * top)); g.lipA = Math.atan2(-top, g.vx);
          const size = Math.hypot(g.vx, vy), at = Math.atan2(-vy, g.vx) - TUNE.tilt * L0; g.vx = size * Math.cos(at); vy = -size * Math.sin(at); if (Math.abs(L0) > .45 && 2 * -vy / G > .55) g.w = L0 * 4.6; g.free = Math.abs(L0) > .45; g.aim2 = g.free ? 0 : Dirt.far(x); g.v0 = 0;
        } else { g.vx += (hop === 1 ? 1.1 : .5) * px * clamp((9.5 - g.u) / 2.5, 0, 1) * Math.cos(sl); g.from = Math.min(g.u + .9, Math.max(g.u, 9)); }
        if (Math.abs(S0) > .3) { g.yw = S0 * TUNE.spin; g.way = Math.sign(S0); } if (hop === 2 && lesson === 5) help(5); g.side = 0; r.vy = vy; if (off) kick(r, px); vy = r.vy; g.y += vy * dt;
      } else { r.x = x; g.y = y1; r.vy = climb; }
      if (!r.air) {
        const b = Dirt.wb(); g.base += norm(s1 - g.base) * Math.min(1, dt * 22);
        // one wheel up for exactly as long as the stick is held over, at the angle the stick asks for. Let go and he is back on two
        const pull = bots || over || end ? 0 : ask.pull, far = Math.abs(pull), way = far < TUNE.dead ? 0 : -Math.sign(pull);
        if (g.side && way !== g.side) { g.side = 0; if (g.c) g.link = Math.max(g.link, .12); }
        if (!g.side && way && (g.man < .15 || g.face === way) && sl > -.5) { g.side = g.face = way; g.manT = 0; g.over = 0; if (g.man < .05) g.th = -way * g.base; if (g.c) add('man', way > 0 ? 'Manual' : 'Nose manual', 100, 1); }       // on a takeoff, leaning is for the launch
        if (g.side) {
          g.manT += dt; g.amt = clamp((far - TUNE.dead) / (1 - TUNE.dead), 0, 1); g.over = Math.max(0, g.over + dt * (far > 1.02 ? .9 + 2 * Math.min(1, (far - 1) / .3) : -3));       // held past the balance point he tips, ease off and he saves it
          if (g.manT > .5) { const n = g.side > 0 ? 'Manual' : 'Nose manual', l = g.c?.list.at(-1), e = l?.id === 'man' ? l : add('man', n, 100, 1); e.name = n; g.c.pts += 160 * g.amt * dt; chain(); }
          if (g.over > 1) return g.side > 0 ? crash(s, 'Looped out', 'Pulled too far back') : crash(s, 'Over the bars', 'Pushed too far forward');
        }
        if (g.link > 0 && !g.side && (g.link -= dt) <= 0) bank(true);
        g.man += ((g.side ? 1 : 0) - g.man) * Math.min(1, dt * (g.side ? 13 : 14));
        if (g.man < .002) { g.man = 0; g.th = 0; r.a = g.base; r.y = g.y; }
        else {
          const f = g.face, C = b * Math.cos(g.th), on = x - f * C; gap = .16 * Math.min(1, g.amt * 2.5); let to = TUNE.low + (TUNE.high - TUNE.low) * g.amt + g.over * .5 - f * .5 * Dirt.rest(on)[1]; for (const t of f > 0 ? [0, .06, .12, .18] : [0, .05]) to = Math.max(to, clear(on + v * t, px, f, gap));
          g.th += (clamp(to, -.6, 1.35) - g.th) * Math.min(1, dt * 14); if (g.man > .9) g.th = Math.max(g.th, Math.min(1.35, clear(x - f * b * Math.cos(g.th), px, f, 0)));       // the wheel that is up never clips the next face
          const m = g.man * g.man * (3 - 2 * g.man); r.a = g.base + norm(-f * g.th - g.base) * m; r.y = g.y + (Dirt.hub(x - f * b * Math.cos(r.a)) - b * Math.sin(Math.abs(r.a)) * (Math.sign(-r.a) === f ? 1 : -1) - g.y) * m;
        }
      }
      const bend = (Dirt.at(x + .7 * px) + Dirt.at(x - .7 * px)) / 2 - Dirt.at(x); r.thud = Math.max(0, (r.thud || 0) - dt * 3);
      const c = clamp((held ? .82 : .35) + bend / (.35 * px) + r.thud - (g.let < .25 && g.full > .4 ? .5 : 0), 0, 1); g.cv += ((c - r.crouch) * 260 - g.cv * 24) * dt; r.crouch = clamp(r.crouch + g.cv * dt, 0, 1);       // his legs are the suspension
    } else {
      if (!g.hop && r.fly < TUNE.window * .7) kick(r, px);
      // Pump in the air pulls him down, hard, for as long as it is held. Still holding it from the takeoff only counts once he is going long
      const press = !bots && ask.slam && r.fly > .06 && (g.airPress || (g.aim2 ? g.down > g.aim2 + .3 * px : r.fly > .45)); g.slam = clamp(g.slam + (press ? dt / .16 : -dt / .08), 0, 1); if (g.slam === 1) help(6);
      if (!g.slam) magnet(r, px, G, dt);
      const drop = 1 + TUNE.slam * g.slam;
      r.fly += dt; r.vy += G * drop * dt; r.x += g.vx * dt; g.y += r.vy * dt; r.spin += g.vx / px * dt / .256 * (Math.cos(g.yaw) < 0 ? -1 : 1); g.man *= 1 - Math.min(1, dt * 6); g.up *= Math.exp(-9 * dt);
      const [y1, sl] = Dirt.rest(r.x); let t = 0, x = r.x, y = g.y, vy = r.vy;
      while (t < 2 && y < Dirt.at(x) - .25 * px) { t += .03; x += g.vx * .03; vy += G * drop * .03; y += vy * .03; } g.t2 = t; g.down = x;                 // where he is going to come down
      g.high = Math.max(g.high, (y1 - g.y) / px);
      // flips. A small air, or the last moment of a big one, only tips the bike: enough to set it down on one wheel
      const ahead = Dirt.rest(x)[1], near = norm(ahead - r.a), glide = norm(Math.atan2(r.vy, g.vx) * .7 - r.a), off = t > .45 ? glide : near, lone = Math.abs(norm(g.rot)) < .9, d = Math.sign(lean || g.rot || 1), rem = ((d * near) % (2 * PI) + 2 * PI) % (2 * PI), need = rem / Math.max(.05, t - .08);
      const again = g.f0 && Math.abs(near) < .9 && 2 * PI / TUNE.rush > t - .1, turning = Math.abs(lean) > .45 && !again && (Math.abs(g.w) > 4 && !(t < .3 && lone) || t + r.fly > .62 && t > .34);          // no air left for another one: he spots the landing
      // let go and he levels out, or carries a flip he is halfway through on round to the landing
      const w = turning ? d * (.5 + .5 * Math.abs(lean)) * TUNE.flip * (Math.abs(g.rot) > 1.9 && need < TUNE.rush ? Math.max(1, need / TUNE.flip) : 1) : lean ? clamp((near + lean * .62) * 9, -7, 7) : Math.abs(g.rot) > 1.9 && Math.abs(near) > 1 && need < TUNE.rush ? d * Math.max(6, need) : Math.abs(off) < 2 ? clamp(off * 7, -7, 7) : g.w * (1 - dt);
      g.w += (w - g.w) * Math.min(1, dt * (turning ? 9 : 14)); r.a += g.w * dt; g.rot += g.w * dt; r.y = g.y - g.up;
      // he turns around the middle of himself and the bike, not around the axles: the middle flies the smooth line and the wheels swing round it
      g.ref += norm((t > .35 ? Math.atan2(r.vy, g.vx) * .7 : ahead) - g.ref) * Math.min(1, dt * 7); { g.mid += ((Math.abs(near) < 1.1 ? Math.min(1, t / .16) : 1) - g.mid) * Math.min(1, dt * 22); const m = TUNE.middle * px * g.mid; r.ox = m * (Math.sin(g.ref) - Math.sin(r.a)); r.oy = m * (Math.cos(r.a) - Math.cos(g.ref)); }
      const f = Math.floor(Math.abs(g.rot) / (2 * PI) + .14); if (f > g.f0) { g.f0 = f; add(g.rot < 0 ? 'flip' : 'front', g.rot < 0 ? 'Backflip' : 'Frontflip', 500, f); }
      // spins are whole turns, so he always comes down facing forward. Hold for more; let go, or run low on air, and he hurries round to finish the one he is on
      { const TAU = 2 * PI, room = Math.max(.04, t - .08); if (spin) g.way = Math.sign(spin); const e = g.way, on = e * g.yaw, done = Math.round(on / TAU) * TAU, square = Math.abs(on - done) < .3;
        if (spin && !(square && TAU / TUNE.rush > room)) { const need = (Math.ceil((on + .3) / TAU) * TAU - on) / room; g.yw += (spin * TUNE.spinHold - g.yw) * Math.min(1, dt * 3.2); if (e * g.yw < TUNE.spin) g.yw = e * TUNE.spin; if (need < TUNE.rush && e * g.yw < need) g.yw = e * need; g.yaw += g.yw * dt; }
        else if (g.yw) { const next = Math.ceil((on - .3) / TAU) * TAU, to = (next - on) / room < TUNE.rush ? next : done, gap = to - on, v = Math.min(TUNE.rush, Math.max(Math.abs(gap) / room, Math.min(Math.max(Math.abs(g.yw), TUNE.spin), 2.2 + Math.abs(gap) * 12))) * dt; if (Math.abs(gap) <= v + .01) { g.yaw = e * to; g.yw = 0; } else g.yaw += e * Math.sign(gap) * v; } }
      const h = Math.floor(Math.abs(g.yaw) / (2 * PI) + .07); if (h > g.y0) { g.y0 = h; add('spin', 'Spin', 300, h); } r.yaw = g.yaw;
      r.crouch += ((lean || g.slam > .3 ? .85 : .5) - r.crouch) * Math.min(1, dt * 7);
      tricks(r, dt, t, bots); r.man = 0;
      if (g.y >= y1) { g.y = r.y = y1; const o = [r.ox, r.oy]; land(s, sl); if (r.crash) [r.ox, r.oy] = o; }
    }
    r.man = r.air || r.crash ? 0 : g.man * g.face * (.45 + .55 * (g.amt || 0));
  }

  // Close enough is good enough: a launch that would come down near the landing is eased onto it
  function magnet(r, px, G, dt) {
    if (g.hop || !g.aim2 || r.x > g.aim2) return; const drop = Dirt.rest(g.aim2)[0] - g.y, d = r.vy * r.vy + 2 * G * drop; if (d <= 0) return;
    const T = (-r.vy + Math.sqrt(d)) / G; if (T < .1) return; g.v0 ||= g.vx; const want = (g.aim2 - r.x) / T, f = want / g.v0; if (f > 1.5 || f < .55) return;
    g.vx += (clamp(want, g.v0 * (1 - TUNE.magnet), g.v0 * (1 + TUNE.magnet)) - g.vx) * Math.min(1, dt * 7);
  }

  // After a bail he starts again from the top of the last slope, with the speed to try it again
  function again(x, px) {
    const e = .25 * px; for (let q = x; q > Math.max(1.4 * px, x - 22 * px); q -= e) { const m = (Dirt.at(q + e) - Dirt.at(q - e)) / (2 * e); if (m < .06 && Dirt.at(q + 3 * px) - Dirt.at(q) > .9 * px && Dirt.at(q + 1.5 * px) - Dirt.at(q) > .2 * px) return q; }
    return x < 24 * px ? 1.6 * px : x;
  }

  // Letting go of Pump right at the lip kicks him up off the face: more for more speed, a fuller squeeze and closer timing
  function kick(r, px) {
    if (g.kick || g.was || g.full < .3 || g.let > TUNE.window) return; g.kick = true; if (lesson === 1) help(1); const near = 1 - Math.abs(g.let) / TUNE.window * .6, n = TUNE.pop * px * near * g.full * clamp(g.u / 7, .5, 1.3);
    r.vy -= n * Math.cos(g.lipA); g.vx -= n * Math.sin(g.lipA) * .5; Dirt.dust(r.x, 6, g.vx * .1); $('g-pad').classList.remove('hit'); void $('g-pad').offsetWidth; $('g-pad').classList.add('hit');
  }

  // One trick at a time. Tap a spinning one for one turn, hold it for more; hold a pose for as long as you dare
  function tricks(r, dt, t, bots) {
    const k = r.k; let want = ask.dir ? SET[+ask.mod][ask.dir] : '';
    if (bots) { if (r.fly < dt * 1.5) { g.plan = t > .62 ? SHOW[turnNo++ % SHOW.length] : ''; } want = g.plan && t > (TRICK[g.plan].spin ? TRICK[g.plan].spin + .12 : .34) ? g.plan : ''; }
    if (!want) g.need = false;                                             // a flick held since the last landing has to be let go first
    if (g.t) {
      const T = TRICK[g.t], hold = want === g.t;
      if (T.spin) { const was = Math.floor(k[g.t]); k[g.t] += dt * (hold ? 1 / T.spin : clamp((1 - k[g.t] % 1) / Math.max(.05, t - .05), 1 / T.spin, 1.7 / T.spin)); if (Math.floor(k[g.t]) > was) { add(g.t, T.n, T.p, g.cyc + Math.floor(k[g.t])); if (!hold) { k[g.t] = 0; g.t = ''; } } }
      else { k[g.t] = clamp(k[g.t] + (hold ? dt / TUNE.enter : -dt / TUNE.leave), 0, 1); if (k[g.t] > .8 && hold) { const e = g.scored ? g.c?.list.at(-1) : add(g.t, T.n, T.p, g.cyc + 1); g.scored = true; if (e) { g.c.pts += T.p * dt * 1.2; chain(); } } if (!k[g.t]) g.t = ''; }
    } else if (want && !g.need && r.fly > .04) { g.t = want; g.scored = false; const e = g.c?.list.at(-1); g.cyc = e?.id === want ? e.n : 0; }
    $('g-pad').classList.toggle('late', !bots && !!g.t && t < .34);
  }

  function finish() {
    over = true; tip(''); $('g-pop').classList.remove('on'); const n = Math.round(g.score / 10) * 10, record = n > best; if (record) { best = n; try { localStorage.setItem('ds-best2', n); } catch {} }
    const e = $('g-end'); e.querySelector('h2').textContent = record ? 'New best' : g.crashes ? 'Run done' : 'Clean run';
    e.querySelector('p').textContent = `${n.toLocaleString('en-US')} points, ${g.tricks} trick${g.tricks === 1 ? '' : 's'}, ${g.crashes} crash${g.crashes === 1 ? '' : 'es'}, longest air ${g.long.toFixed(1)} seconds`; score(); e.hidden = false; $('g-again').focus({preventScroll: true});
  }

  function turn(m) {
    mode = m; for (const k in down) down[k] = false; const s = Dirt.now();
    $('g-ride').setAttribute('aria-pressed', m === 'ride'); $('g-build').setAttribute('aria-pressed', m === 'build');
    box.querySelectorAll('.ridebar').forEach(e => { e.hidden = m !== 'ride'; }); box.querySelectorAll('.buildbar').forEach(e => { e.hidden = m !== 'build'; });
    $('g-end').hidden = true; $('g-pop').classList.remove('on');
    quiet(); g.c = null; g.side = 0; chain(); const seen = s.r.x > s.cam.x && s.r.x < s.cam.x + s.W && !s.r.crash;
    if (m === 'build') { if (over) put(s.cam.x + 1.4 * s.px, 5.6, true); tip('Drag to sculpt while Ekim rides it. Drag the sky or use the arrows to move along the course.', 6); }
    else { if (over || !seen) { const x = clamp(s.cam.x + s.W * .16, 1.4 * s.px, s.L - 16 * s.px); put(x, x < 4 * s.px ? 1.6 : 5.6, over); } help(); }
  }
  const top = () => { const s = Dirt.now(); s.cam.x = s.cam.y = 0; put(1.4 * s.px, 1.6, true); };

  function enter() {
    if (on) return; on = true; back = Dirt.now().kind; if (!TERRAIN[back]) back = 'all';
    scrollTo(0, 0); root.classList.add('playing'); box.hidden = false; still(true); $('g-line').value = back;
    Dirt.enter(back, step, k => { if (g) { g.y *= 1; const s = Dirt.now(); g.y = s.r.air ? s.r.y : Dirt.rest(s.r.x)[0]; } });
    g = null; chip(); top(); g.score = 0; turn('ride'); $('g-ride').focus({preventScroll: true});
    try { history.pushState({dirt: 1}, ''); } catch {}
    if (matchMedia('(pointer: coarse)').matches) root.requestFullscreen?.().catch(() => {});
  }
  function leave(popped) {
    if (!on) return; on = false; root.classList.remove('playing'); box.hidden = true; still(false); g = null; Dirt.leave(back);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!popped) try { if (history.state?.dirt) history.back(); } catch {}
    (getComputedStyle($('play2')).display === 'none' ? $('play') : $('play2')).focus({preventScroll: true});
  }
  const still = v => { for (const e of document.querySelectorAll('header,main>section:not(.hero),footer.foot')) e.inert = v; };
  addEventListener('popstate', () => leave(true));
  $('play').onclick = $('play2').onclick = enter; $('g-x').onclick = () => leave();
  $('g-ride').onclick = () => { if (mode !== 'ride') turn('ride'); }; $('g-build').onclick = () => { if (mode !== 'build') turn('build'); };
  $('g-top').onclick = () => { const m = mode; top(); if (m === 'build') turn('ride'); }; $('g-again').onclick = top; $('g-shape').onclick = () => { top(); turn('build'); };
  const chip = () => $('g-dirt').style.setProperty('--dirt', DIRT[Dirt.soil()].chip);
  $('g-dirt').onclick = () => { const k = Object.keys(DIRT), s = k[(k.indexOf(Dirt.soil()) + 1) % k.length]; Dirt.soil(s); chip(); tip(DIRT[s].name, 2.5); };
  $('g-line').innerHTML = Object.entries(TERRAIN).map(([k, t]) => `<option value="${k}">${k === 'all' ? 'A bit of everything' : t.name}</option>`).join('');
  $('g-line').onchange = e => { const s = Dirt.now(); Dirt.lay(e.target.value); back = e.target.value; s.cam.x = 0; put(1.4 * s.px, 1.6); e.target.blur(); };

  // round buttons for looking around in Sculpt mode
  for (const b of box.querySelectorAll('[data-k]')) {
    const set = v => { down[b.dataset.k] = v; b.classList.toggle('down', v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} set(true); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  // one thumb pad: follows the finger from press to lift, even when it slides off
  const thumb = (e, move, up) => {
    let id = null; const at = ev => { const b = e.getBoundingClientRect(); return [ev.clientX - b.left - b.width / 2, ev.clientY - b.top - b.height / 2, b.width, b.height]; };
    e.addEventListener('pointerdown', ev => { ev.preventDefault(); if (id !== null) return; id = ev.pointerId; try { e.setPointerCapture(id); } catch {} move(at(ev), true, ev); });
    e.addEventListener('pointermove', ev => { if (ev.pointerId === id) move(at(ev), false, ev); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, ev => { if (ev.pointerId === id) { id = null; up(); } });
    e.addEventListener('contextmenu', ev => ev.preventDefault());
  };
  // left thumb, one stick: side to side flips, up and down spins, and the corners do both
  const st = $('g-stick').firstElementChild, knob = st.querySelector('i'), mark = (x = 0, y = 0) => { knob.style.transform = `translate(${x}px,${y}px)`; for (const b of st.querySelectorAll('u')) b.classList.toggle('down', b.dataset.s ? +b.dataset.s === touch.spin : Math.sign(touch.lean) === +b.dataset.l); };
  thumb($('g-stick'), (_, first, ev) => {
    const b = st.getBoundingClientRect(), R = b.width * .36; let x = ev.clientX - b.left - b.width / 2, y = ev.clientY - b.top - b.height / 2; const far = Math.hypot(x, y); if (far > R) { x *= R / far; y *= R / far; }
    const raw = (ev.clientX - b.left - b.width / 2) / R; touch.pull = Math.sign(raw) * (Math.min(1, Math.abs(raw)) + Math.max(0, Math.abs(raw) - 1.35));       // rim of the stick: as high as he holds. Dragged clear off the pad: over he goes
    const out = far > R * .3, f = clamp(Math.abs(x) / R * 1.15, 0, 1) * Math.sign(x);
    touch.lean = out && Math.abs(x) > Math.abs(y) * .5 ? f : 0; touch.spin = out && Math.abs(y) > Math.abs(x) * .7 ? Math.sign(y) : 0; mark(x, y);
  }, () => { touch.lean = touch.pull = touch.spin = 0; mark(); });
  // right thumb: Pump on the dirt. In the air, a direction is a trick
  let from0 = [0, 0], air0 = false;
  thumb($('g-pad'), ([x, y, w], first) => {
    const air = !!Dirt.now().r.air; if (first) { air0 = air; from0 = air ? [0, 0] : [x, y]; } const dx = x - from0[0], dy = y - from0[1], far = Math.hypot(dx, dy) > w * (air0 ? .17 : .14);
    touch.dir = far ? Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'r' : 'l' : dy > 0 ? 'd' : 'u' : ''; touch.pump = true; $('g-pad').classList.add('down');
  }, () => { touch.pump = false; touch.dir = ''; $('g-pad').classList.remove('down'); });
  $('g-set').addEventListener('pointerdown', e => { e.preventDefault(); set2 = !set2; }); $('g-set').addEventListener('click', e => { if (!e.detail) set2 = !set2; });
  function quiet() { for (const k in down) down[k] = false; for (const k in key) key[k] = false; touch.lean = touch.pull = touch.spin = 0; touch.pump = false; touch.dir = ''; mark(); $('g-pad').classList.remove('down'); }

  const KEYS = {a: 'back', d: 'front', q: 'left', e: 'right', ' ': 'pump', w: 'left', s: 'right', ArrowUp: 'u', ArrowRight: 'r', ArrowDown: 'd', ArrowLeft: 'l', Shift: 'mod'};
  addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') return leave();
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.target.closest?.('select')) return;
    if (e.key === ' ' && e.target.closest?.('button') && (mode === 'build' || over)) return;
    e.preventDefault(); key[k] = true;
  });
  addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) { key[k] = false; if (on && e.key === ' ' && mode === 'ride' && !over) e.preventDefault(); } });
  addEventListener('blur', quiet);
  // gamepad: left stick leans, A pumps, triggers spin, right stick or d-pad throws tricks, a bumper switches the set
  function gamepad() {
    let p = null; try { p = [...navigator.getGamepads()].find(Boolean); } catch {}
    const b = i => !!p?.buttons[i]?.pressed, ax = i => p?.axes[i] || 0, X = ax(2), Y = ax(3), far = Math.hypot(X, Y) > .5;
    pad.lean = Math.abs(ax(0)) > .2 ? ax(0) : 0; pad.pull = Math.abs(ax(0)) > .1 ? ax(0) / .93 : 0; pad.spin = (b(7) ? 1 : 0) - (b(6) ? 1 : 0); pad.pump = b(0); pad.mod = b(4) || b(5);
    pad.dir = far ? Math.abs(X) > Math.abs(Y) ? X > 0 ? 'r' : 'l' : Y > 0 ? 'd' : 'u' : b(12) ? 'u' : b(15) ? 'r' : b(13) ? 'd' : b(14) ? 'l' : '';
  }
  // coaching, one line at a time: it moves on when he has done the thing
  const COACH = [['Squeeze Pump down every backside. That is your speed.', 'Hold Space down every backside. That is your speed.'], ['Hold Pump up the face, let go right at the lip.', 'Hold Space up the face, let go right at the lip.'],
    ['In the air, flick the Pump pad for a trick. Let go to land.', 'In the air, press an arrow for a trick. Let go to land.'], ['Left thumb: side to side flips, up or down spins.', 'A and D flip. W and S spin.'],
    ['On the ground, stick back is a manual, forward a nose manual. The bike follows your thumb.', 'On the ground, hold A to manual, D to nose manual. Let go for two wheels.'], ['Tap Pump in a manual to hop out into another trick.', 'Tap Space in a manual to hop out into another trick.'],
    ['Going long? Hold Pump in the air to pull down onto the landing.', 'Going long? Hold Space in the air to pull down onto the landing.']];
  let lesson = 0; try { lesson = +localStorage.getItem('ds-lesson') || 0; } catch {}
  function help(n) { if (n !== undefined && n !== lesson || mode === 'build') return; if (n !== undefined) { lesson++; try { localStorage.setItem('ds-lesson', lesson); } catch {} } const l = COACH[lesson]; tip(l ? l[matchMedia('(pointer: coarse)').matches ? 0 : 1] : '', 14); }

  // looking around in build mode: drag the sky, or scroll
  const cv = $('dirt'); let from = null;
  cv.addEventListener('pointerdown', e => { if (on && mode === 'build' && !Dirt.near(e)) { from = [e.pointerId, e.clientX, Dirt.cam.x]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { const s = Dirt.now(); s.cam.x = clamp(from[2] + (from[1] - e.clientX) * 1.4, 0, s.L - s.W); } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { from = null; });
  hero.addEventListener('wheel', e => { if (!on) return; e.preventDefault(); if (mode === 'build') { const s = Dirt.now(); s.cam.x = clamp(s.cam.x + e.deltaY + e.deltaX, 0, s.L - s.W); } }, {passive: false});
})();
