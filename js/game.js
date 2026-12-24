// The dirt game, full screen: ride Ekim down a long course you can reshape. Same buttons as Woodline:
// A hops and throws the Superman in the air, Y no-hander, X tabletop, B toboggan, lean back or forward to pump, manual and flip.
(() => {
  const $ = id => document.getElementById(id), box = $('game'), hero = document.querySelector('.hero'), root = document.documentElement, PI = Math.PI;
  const NAME = {sm: 'Superman', nh: 'No-hander', td: 'Tabletop', tb: 'Toboggan'}, KEY = {sm: 'a', nh: 'y', td: 'x', tb: 'b'}, WORTH = {sm: 300, nh: 180, td: 240, tb: 220};
  const down = {}, pads = {}; let on = false, mode = 'ride', back = 'all', g = null, best = 0, popT = 0, tipT = 0, over = false;
  try { best = +localStorage.getItem('ds-best') || 0; } catch {}
  const norm = a => a - 2 * PI * Math.round(a / (2 * PI)), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const held = k => mode === 'build' ? bot === k : !!(down[k] || pads[k]);       // while you shape the dirt he rides by himself
  let bot = '', turnNo = 0; const SHOW = ['a', 'y', 'a', 'b', 'a', 'x'];

  const score = () => { box.querySelector('#g-score b').textContent = Math.round(g.score).toLocaleString('en-US'); box.querySelector('#g-score span').textContent = best ? 'Best ' + best.toLocaleString('en-US') : ''; };
  const pop = (a, b, t = 1.7) => { if (mode === 'build') return; const p = $('g-pop'); p.textContent = a; if (b) { const e = document.createElement('b'); e.textContent = b; p.append(e); } p.classList.add('on'); popT = t; tip(''); };
  const tip = (t, s = 6) => { $('g-tip').textContent = t; $('g-tip').style.opacity = t ? 1 : 0; tipT = s; };

  function put(x, speed, fresh) {                                          // set him on his wheels at x
    const {r} = Dirt.now(), [y, a] = Dirt.rest(x);
    Object.assign(r, {x, y, a, vy: 0, air: false, crouch: .4, fly: 0, hang: 1, trick: '', turn: 0, crash: 0, rag: null, k: {sm: 0, nh: 0, td: 0, tb: 0}});
    if (fresh) { g = {score: 0, tricks: 0, crashes: 0, long: 0}; over = false; $('g-end').hidden = true; }
    Object.assign(g, {y, u: speed, vx: 0, w: 0, rot: 0, log: [], base: a, th: 0, up: 0, hop: false, man: 0, manT: 0, tk: {}, wait: 0, safe: x}); score();
  }

  function land(s, sl) {
    const {r, px} = s, off = norm(r.a - sl), busy = Math.max(r.k.sm, r.k.nh * .8, r.k.td, r.k.tb);
    r.air = false; Dirt.dust(r.x, 8, g.vx * .2);
    const loose = Math.abs(g.rot) < 1.2 && (r.fly < .62 || !held('back') && !held('front'));      // hands off the lean, he rides out anything
    if (Math.abs(off) > (loose ? 1.6 : 1) || busy > .72) return crash(s, busy > .72 ? 'Still in the trick' : '');
    const flips = Math.round(Math.abs(g.rot) / (2 * PI)), names = [], c = Math.cos(sl), q = Math.sin(sl); let pts = 0;
    if (flips) { names.push((flips > 1 ? ['', '', 'Double ', 'Triple '][Math.min(3, flips)] : '') + (g.rot < 0 ? 'Backflip' : 'Frontflip')); pts += 500 * flips * flips; }
    for (const [k, t] of Object.entries(g.tk)) { names.push(NAME[k]); pts += WORTH[k] + 400 * t; }
    if (r.fly > 1.15) { names.push('Big air'); pts += 150; }
    const clean = Math.abs(off) < .2; if (names.length) {
      pts = Math.round(pts * (1 + .5 * (names.length - 1)) * (clean ? 1.25 : 1) / 10) * 10; if (mode === 'ride') { g.score += pts; g.tricks += names.length; score(); }
      pop(names.join(' + '), `+${pts.toLocaleString('en-US')}${clean ? ' clean landing' : ''}`);
    }
    g.long = Math.max(g.long, r.fly);
    g.u = clamp((g.vx * c + r.vy * q) / px, 1.6, 12) * (1 - .3 * Math.abs(off)) + (clean && names.length ? .8 : 0); if (g.hop) g.u = Math.max(g.u, g.from);
    r.thud = Math.min(1, r.vy / (5 * px)); r.a = norm(r.a); g.base = r.a; r.fly = 0; g.hop = false; g.up = 0;
    if (held('back') && r.a < sl) { g.man = 1; g.th = -r.a; }                       // still pulling back: he sets the back wheel down and rolls on in the manual
    g.rot = 0; g.tk = {};
  }
  function crash(s, why) {
    const {r, px} = s, sl = Dirt.rest(r.x)[1], u = Math.max(2.5, (g.vx * Math.cos(sl) + r.vy * Math.sin(sl)) / px);           // he keeps the speed he came in with, along the dirt
    r.hit = {vx: u * Math.cos(sl), vy: -u * Math.sin(sl), cause: why ? 'bail' : norm(r.a - sl) > 0 ? 'bars' : 'loop'}; r.rag = null; g.u = 0; r.crash = .001; g.crashes++; g.rot = 0; g.tk = {}; r.a = norm(r.a); Dirt.dust(r.x, 16, 40); pop(why || 'Crash', why ? 'Let go before you land' : 'Land with both wheels down', 1.4); }

  // is there an edge under him, or just a rounded roller?
  const lip = (x, px) => { const e = .15 * px; for (let q = x - e; q < x + .6 * px; q += e) if ((Dirt.at(q + e) - 2 * Dirt.at(q) + Dirt.at(q - e)) / e > .42) return true; return false; };

  // how far the front end has to come up, with the back wheel at x, for the front wheel to clear the dirt in front of it
  const clear = (x, px) => { const b = 2 * Dirt.wb(), y = Dirt.hub(x); let a = 0; for (let i = 0; i < 3; i++) a = Math.max(a, Math.asin(clamp((y - Dirt.hub(x + b * Math.cos(a)) + .16 * px) / b, -1, .97))); return a; };

  // the logo hangs in the open sky: under the buttons, above the hill, as big as that leaves room for
  let hung = '';
  function hang({W, H, h, base}) {
    const hill = Math.round(Dirt.hill ?? base - Math.max(...h) * .8), key = [W, H, hill] + ''; if (key === hung) return; hung = key;
    const top = box.querySelector('.top').getBoundingClientRect().bottom + 8, room = Math.max(30, hill - 6 - top), high = Math.min(room, Math.min(W * (W < H ? .84 : .66), 900) / 6.065), e = $('g-logo');
    e.style.width = high * 6.065 + 'px'; e.style.top = top + (room - high) * .6 + 'px';
  }

  function step(dt) {
    const s = Dirt.now(), {r, px, W, H, L, cam} = s; if (!g) return; hang(s);
    gamepad();
    if (popT > 0 && (popT -= dt) <= 0) $('g-pop').classList.remove('on');
    if (tipT > 0 && (tipT -= dt) <= 0) $('g-tip').style.opacity = 0;
    if (mode === 'build') {
      const v = (down.front || pads.front ? 1 : 0) - (down.back || pads.back ? 1 : 0); cam.x = clamp(cam.x + v * dt * W * .9, 0, L - W);
      cam.y += (0 - cam.y) * Math.min(1, dt * 5);
      ride(s, dt / 2); ride(s, dt / 2);
      // round and round over the stretch you are looking at
      if (r.x > Math.min(cam.x + W + 1.2 * px, L - 8.5 * px) || r.x < cam.x - 2.5 * px) { bot = ''; put(Math.max(1.4 * px, cam.x - 1.2 * px), 5.6); }
      return;
    }
    dt /= 2; for (let i = 0; i < 2; i++) ride(s, dt); dt *= 2;
    const vx = r.air ? g.vx : g.u * px, look = clamp(r.x - W * (W < H ? .3 : .34) + vx * .22, 0, L - W);
    cam.x += (look - cam.x) * Math.min(1, dt * 5);
    const room = 1.5 * px + 70, up = Math.max(0, room - r.y); cam.y += (up - cam.y) * Math.min(1, dt * (up > cam.y ? 7 : 3));
  }

  function ride(s, dt) {
    const {r, px, L} = s, G = (g?.hop && r.air ? 17 : 9) * px, lean = (held('front') ? 1 : 0) - (held('back') ? 1 : 0);
    r.man = r.air || r.crash ? 0 : g.man;
    if (r.crash) {
      r.crash += dt;
      if (r.rag) {                                                                    // Woodline's ragdoll is playing (js/rag.js): follow him until he comes to rest
        r.x = clamp(r.rag.x * px, 1.4 * px, L - 9 * px); if (r.rag.hit > 3 && !(g.puff > 0)) { Dirt.dust(r.x, 6 + r.rag.hit, 30); g.puff = .14; } g.puff -= dt;
        if (r.rag.done || r.crash > 4 || r.crash > .9 && held('a') && g.fresh) { put(r.x, 4); g.wait = .5; } if (!held('a')) g.fresh = true; return;
      }
      const x = Math.min(L - 3 * px, r.x + Math.max(0, 1.6 - r.crash * 2.4) * px * dt), [y, a] = Dirt.rest(x);
      g.fall = r.y < y - 2 ? (g.fall || 0) + G * dt : 0; r.x = x; r.y = Math.min(y, r.y + g.fall * dt); r.a += norm(a - r.a) * Math.min(1, dt * 8);
      if (r.crash > 1.7 || (r.crash > .8 && held('a'))) { put(r.x, 3); g.wait = .4; }
      return;
    }
    if (g.wait > 0) g.wait -= dt;
    if (!held('a')) g.fresh = true;
    if (!r.air) {
      const [y0, sl] = Dirt.rest(r.x), end = r.x > L - 8 * px;
      // he pedals up to speed on his own; leaning the right way through the dirt pumps for more
      g.u += ((end ? -g.u * 1.6 : g.u < 6.3 ? 6 * (1 - g.u / 6.6) : -.35 * (g.u - 6.3)) + 5 * Math.sin(sl) + (end ? 0 : 7 * lean * Math.sin(sl))) * dt; g.u = clamp(g.u, end ? 0 : 1.6, 12);
      const v = g.u * px * Math.cos(sl), x = r.x + v * dt, [y1, s1] = Dirt.rest(x), climb = clamp((y1 - g.y) / dt, -1.6 * g.u * px, 1.6 * g.u * px); r.spin += g.u * dt / .256;
      if (end && !over && g.u < .7) return finish();
      const hop = mode === 'ride' && held('a') && g.fresh && !g.wait && !over && !end; let vy = r.vy + G * dt;
      // A on the ground: a quick, low bunnyhop that drives him forward. Off the lip of a jump it adds to the pop instead
      let big = false; if (hop) { big = climb < -1.6 * px && [0, .5, 1, 1.5].some(e => lip(x + e * px, px)); vy = big ? climb * .9 - 4.1 * px : climb * .3 - 3.7 * px; g.fresh = false; }
      const y = g.y + vy * dt;
      // a lip throws him; rollers he soaks up, leaning back or not
      const log = g.log ||= []; log.push([dt, climb]); let q = 0; for (const e of log) q += e[0]; while (q > .07) q -= log.shift()[0];
      const top = Math.min(...log.map(e => e[1]));
      if (hop || (!end && y < y1 && (top < -1.6 * px && climb > (lean > 0 ? .5 : .76) * top && lip(x, px)))) { r.air = true; r.fly = 0; r.hang = 1; if (!hop && top < -1.6 * px) vy = top * 1.06; g.log = []; g.hop = hop && !big; g.from = g.hop ? Math.min(g.u + .9, Math.max(g.u, 9)) : 0; g.vx = v + (g.hop ? 1.1 * px * clamp((9.5 - g.u) / 2.5, 0, 1) * Math.cos(sl) : 0); g.w = g.hop ? -3.2 : 0; g.up = g.y - r.y; g.ride = g.man > .5 && g.manT > .6; g.rot = 0; g.tk = {}; r.vy = vy; g.y += vy * dt; r.x = x; }
      else { r.x = x; g.y = y1; r.vy = climb; }
      // lean back and he manuals: the back wheel follows the dirt while the front stays up, over the crest and past the next face
      if (!r.air) {
        const b = Dirt.wb(), want = lean < 0 && !end; g.base += norm(s1 - g.base) * Math.min(1, dt * 22); g.man += ((want ? 1 : 0) - g.man) * Math.min(1, dt * (want ? 11 : 6));
        if (g.man < .002) { g.man = 0; g.th = -g.base; r.a = g.base; r.y = g.y; }
        else {
          const back = x - b * Math.cos(g.th); let to = .40 - .45 * Dirt.rest(back)[1]; for (const t of [0, .06, .12, .18]) to = Math.max(to, clear(back + v * t, px) + .04);
          g.th += (clamp(to, .18, 1.3) - g.th) * Math.min(1, dt * 9); if (g.man > .9) g.th = Math.max(g.th, Math.min(1.3, clear(x - b * Math.cos(g.th), px)));
          const m = g.man * g.man * (3 - 2 * g.man); r.a = g.base + norm(-g.th - g.base) * m; r.y = g.y + (Dirt.hub(x - b * Math.cos(r.a)) - b * Math.sin(-r.a) - g.y) * m;
        }
      }
      if (g.man > .5 && lean < 0) { g.manT += dt; if (g.manT > .8) { g.score += 90 * dt; score(); if (!g.said) { g.said = true; pop('Manual', '', .9); } } } else { g.manT = 0; g.said = false; }
      const bend = (Dirt.at(x + .7 * px) + Dirt.at(x - .7 * px)) / 2 - Dirt.at(x); r.thud = Math.max(0, (r.thud || 0) - dt * 3);
      const c = clamp(.35 + bend / (.35 * px) + r.thud + lean * Math.sin(sl) * .5, 0, 1); r.crouch += (c - r.crouch) * Math.min(1, dt * 9);
    } else {
      r.fly += dt; r.vy += G * dt; r.x += g.vx * dt; g.y += r.vy * dt; r.spin += g.vx / px * dt / .256; g.man *= 1 - Math.min(1, dt * 6); g.up *= Math.exp(-9 * dt); if (lean >= 0) g.ride = false;      // came off the lip in a manual: flips wait for a fresh pull
      const [y1, sl] = Dirt.rest(r.x); let t = 0, x = r.x, y = g.y, vy = r.vy;
      while (t < 2 && y < Dirt.at(x) - .25 * px) { t += .03; x += g.vx * .03; vy += G * .03; y += vy * .03; }                 // where he is going to come down
      if (mode === 'build') { if (r.fly < dt * 1.5) bot = t > .62 ? SHOW[turnNo++ % SHOW.length] : ''; else if (t < .34) bot = ''; }
      const near = norm(Dirt.rest(x)[1] - r.a), off = t > .45 ? norm(Math.atan2(r.vy, g.vx) * .7 - r.a) : near;
      // a flip needs the height for it; off a roller or a hop, leaning only tips the bike
      const spin = lean && !g.ride && (t + r.fly > .62 || Math.abs(g.rot) > 2), w = spin ? lean * 8.4 : lean ? clamp((off + lean * .3) * 7, -7, 7) : Math.abs(off) < 1.5 ? clamp(off * 7, -7, 7) : g.w;   // let go and he levels out by himself
      g.w += (w - g.w) * Math.min(1, dt * (spin ? 9 : 14)); r.a += g.w * dt; g.rot += g.w * dt; r.y = g.y - g.up;
      r.crouch += ((lean ? .85 : .5) - r.crouch) * Math.min(1, dt * 7);
      if (g.y >= y1) { g.y = r.y = y1; land(s, sl); }
    }
    // tricks: hold to hold it, let go to pull it back in. One at a time, A first, as in Woodline
    const air = r.air && r.fly > .08, call = !air ? '' : held('a') && !g.hop && (g.fresh || r.fly > .25 || mode === 'build') ? 'sm' : held('y') ? 'nh' : held('x') ? 'td' : held('b') ? 'tb' : '';
    for (const k in r.k) { const free = !Object.keys(r.k).some(o => o !== k && r.k[o] > .15), go = call === k && free; r.k[k] += ((go ? 1 : 0) - r.k[k]) * (1 - Math.exp(-(go ? 7.5 : 11) * dt)); if (r.k[k] < .002) r.k[k] = 0; if (r.air && r.k[k] > .6) g.tk[k] = (g.tk[k] || 0) + dt; }
  }

  function finish() {
    over = true; tip(''); $('g-pop').classList.remove('on'); const n = Math.round(g.score / 10) * 10, record = n > best; if (record) { best = n; try { localStorage.setItem('ds-best', n); } catch {} }
    const e = $('g-end'); e.querySelector('h2').textContent = record ? 'New best' : g.crashes ? 'Run done' : 'Clean run';
    e.querySelector('p').textContent = `${n.toLocaleString('en-US')} points, ${g.tricks} trick${g.tricks === 1 ? '' : 's'}, longest air ${g.long.toFixed(1)} seconds`; score(); e.hidden = false; $('g-again').focus({preventScroll: true});
  }

  function turn(m) {
    mode = m; for (const k in down) down[k] = false; const s = Dirt.now();
    $('g-ride').setAttribute('aria-pressed', m === 'ride'); $('g-build').setAttribute('aria-pressed', m === 'build');
    box.querySelectorAll('.ridebar').forEach(e => { e.hidden = m !== 'ride'; }); box.querySelectorAll('.buildbar').forEach(e => { e.hidden = m !== 'build'; });
    $('g-end').hidden = true; $('g-pop').classList.remove('on');
    bot = ''; const seen = s.r.x > s.cam.x && s.r.x < s.cam.x + s.W && !s.r.crash;
    if (m === 'build') { if (over) put(s.cam.x + 1.4 * s.px, 5.6, true); tip('Drag to sculpt while Ekim rides it. Drag the sky or use the arrows to move along the course.', 6); }
    else { if (over || !seen) { const x = clamp(s.cam.x + s.W * .16, 1.4 * s.px, s.L - 16 * s.px); put(x, x < 4 * s.px ? 1.6 : 5.6, over); } tip('ontouchstart' in window ? 'Hold back to manual, flip off the jumps. A hops, or hold it off a jump for the Superman. Let go to land.' : 'Hold left to manual, or to flip off a jump. Z or Space hops, or hold it off a jump for the Superman. X, C and V are the other tricks.', 7); }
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

  // fingers and mouse on the round buttons
  for (const b of box.querySelectorAll('[data-k]')) {
    const set = v => { down[b.dataset.k] = v; b.classList.toggle('down', v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} set(true); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => set(false));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  const KEYS = {ArrowLeft: 'back', ArrowRight: 'front', a: 'back', d: 'front', z: 'a', ' ': 'a', ArrowUp: 'a', x: 'x', f: 'y', y: 'y', c: 'y', v: 'b', b: 'b'};
  addEventListener('keydown', e => {
    if (!on || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') return leave();
    const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (!k || e.target.closest?.('select')) return;
    if (e.key === ' ' && e.target.closest?.('button') && (mode === 'build' || over)) return;
    e.preventDefault(); down[k] = true;
  });
  addEventListener('keyup', e => { const k = KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]; if (k) { down[k] = false; if (on && e.key === ' ' && mode === 'ride' && !over) e.preventDefault(); } });
  addEventListener('blur', () => { for (const k in down) down[k] = false; });
  function gamepad() {
    let p = null; try { p = [...navigator.getGamepads()].find(Boolean); } catch {}
    const b = i => !!p?.buttons[i]?.pressed, x = p?.axes[0] || 0, y = p?.axes[1] || 0;
    pads.a = b(0); pads.b = b(1); pads.x = b(2); pads.y = b(3); pads.back = b(14) || x < -.4 || y > .5; pads.front = b(15) || x > .4 || y < -.5;
  }

  // looking around in build mode: drag the sky, or scroll
  const cv = $('dirt'); let from = null;
  cv.addEventListener('pointerdown', e => { if (on && mode === 'build' && !Dirt.near(e)) { from = [e.pointerId, e.clientX, Dirt.cam.x]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (from?.[0] === e.pointerId) { const s = Dirt.now(); s.cam.x = clamp(from[2] + (from[1] - e.clientX) * 1.4, 0, s.L - s.W); } });
  for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { from = null; });
  hero.addEventListener('wheel', e => { if (!on) return; e.preventDefault(); if (mode === 'build') { const s = Dirt.now(); s.cam.x = clamp(s.cam.x + e.deltaY + e.deltaX, 0, s.L - s.W); } }, {passive: false});
})();
