// Woodline's ragdoll crash (R45J), cut down for the site. When Ekim goes down, he and the bike become two loose bodies:
// he is 15 points (rigid torso, a loose head, two-bone arms and legs), the bike is six. Both keep the speed they crashed at,
// get a kick that fits what went wrong, and tumble over the dirt until they settle. js/ride.js poses him and the bike from the points.
const RAGDOLL = (T, height) => {
  const V3 = T.Vector3, NR = 15, N = 21, G = 12, UP = new V3(0, 1, 0);
  const PEL = 0, BEL = 1, SHL = 2, SHR = 3, HPL = 4, HPR = 5, HEAD = 6, ELL = 7, ELR = 8, WRL = 9, WRR = 10, KNL = 11, KNR = 12, ANL = 13, ANR = 14, BF = 15, BR = 16;
  const MASS = [14, 10, 6, 6, 7, 7, 5, 2, 2, 1.2, 1.2, 4, 4, 2.5, 2.5, 3, 3, 1, 1, 2, 1], w = MASS.map(m => 1 / m);
  const RAD = [.13, .14, .09, .09, .09, .09, .12, .05, .05, .05, .05, .06, .06, .06, .06, .256, .256, .04, .04, .10, .06];
  const list = () => Array.from({length: N}, () => new V3()), x = list(), p = list(), v = list(), vp = list(), gn = list(), gh = new Float32Array(N), cont = new Uint8Array(N);
  let C = [], ign = new Set(), cap = 20, t = 0, still = 0, left = 0; const f = new V3(1, 0, 0), a = new V3(), b = new V3(), c = new V3(), e = new V3();
  const normal = (X, Z, out) => { const q = .3; return out.set(height(X - q, Z) - height(X + q, Z), 2 * q, height(X, Z - q) - height(X, Z + q)).normalize(); };
  const len = (i, j) => x[i].distanceTo(x[j]), hold = (i, j, lo = 1, hi = 1) => { const L = len(i, j); C.push([i, j, L * lo, L * hi, 1]); };
  const lift = (i0, i1) => { let need = 0; for (let i = i0; i < i1; i++) need = Math.max(need, height(x[i].x, x[i].z) + RAD[i] - x[i].y); need = Math.min(need, 1.5); for (let i = i0; i < i1; i++) x[i].y += need; };
  const launch = (i0, i1, lin, om) => { c.set(0, 0, 0); let m = 0; for (let i = i0; i < i1; i++) { c.addScaledVector(x[i], MASS[i]); m += MASS[i]; } c.divideScalar(m); for (let i = i0; i < i1; i++) v[i].copy(lin).add(b.crossVectors(om, a.subVectors(x[i], c))); };

  // pts: where the 21 points are at the moment of the crash. vx, vy: speed in metres a second. cause: bars (nose first), loop (tail first), bail (caught in a trick)
  function begin(pts, vx, vy, cause) {
    pts.forEach((q, i) => x[i].copy(q)); C = []; ign = new Set(); t = still = left = 0; cont.fill(0);
    const v0 = new V3(vx, vy, 0), s = new V3(0, 0, 1), side = Math.random() < .5 ? -1 : 1, r = .85 + Math.random() * .3; cap = Math.max(v0.length(), 8) + 6;
    x[BEL].copy(x[PEL]).lerp(a.addVectors(x[SHL], x[SHR]).multiplyScalar(.5), .5);
    for (let i = NR; i < N; i++) for (let j = i + 1; j < N; j++) hold(i, j);
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) hold(i, j);
    for (const [j, lo, hi] of [[SHL, .92, 1.06], [SHR, .92, 1.06], [PEL, .95, 1.02], [BEL, .9, 1.08]]) hold(HEAD, j, lo, hi);
    for (const [i, j, k, lo] of [[SHL, ELL, WRL, .35], [SHR, ELR, WRR, .35], [HPL, KNL, ANL, .4], [HPR, KNR, ANR, .4]]) { hold(i, j); hold(j, k); const L = len(i, j) + len(j, k); C.push([i, k, lo * L, .99 * L, 1]); }
    for (const [i, j, L] of [[KNL, KNR, .14], [ANL, ANR, .14], [WRL, WRR, .1], [WRL, BEL, .16], [WRR, BEL, .16], [ELL, BEL, .17], [ELR, BEL, .17], [KNL, SHL, .25], [KNR, SHR, .25], [HEAD, KNL, .2], [HEAD, KNR, .2]]) C.push([i, j, L, 1e9, .5]);
    lift(NR, N); lift(0, NR);
    const kb = {bars: .45, loop: .55, bail: .7}[cause], kr = {bars: .92, loop: .6, bail: .88}[cause], om = new V3(), lin = new V3();
    if (cause === 'bars') om.copy(s).multiplyScalar(-6 * r); else if (cause === 'loop') om.copy(s).multiplyScalar(3.2 * r); else om.copy(f).multiplyScalar(side * 5 * r).addScaledVector(UP, (Math.random() - .5) * 4);
    launch(NR, N, lin.copy(v0).multiplyScalar(kb).addScaledVector(UP, cause === 'bars' ? 1.2 : .6), om);
    lin.copy(v0).multiplyScalar(kr);
    if (cause === 'bars') { lin.addScaledVector(UP, 2.4 * r).addScaledVector(f, .8).addScaledVector(s, side * .5); om.copy(s).multiplyScalar(-4.6 * r); }
    else if (cause === 'loop') { lin.addScaledVector(UP, 1.2).addScaledVector(f, -1.2).addScaledVector(s, side * .4); om.copy(s).multiplyScalar(3.4 * r); }
    else { lin.addScaledVector(s, side * 1.5 * r).addScaledVector(UP, 1.6); om.copy(f).multiplyScalar(side * 4 * r).addScaledVector(UP, side * (1 + Math.random() * 2)); }
    launch(0, NR, lin, om);
    for (let i = 0; i < NR; i++) for (let k = NR; k < N; k++) if (len(i, k) < RAD[i] + RAD[k] + .05) ign.add(i * 64 + k);
  }
  function solve() { for (const [i, j, lo, hi, k] of C) { e.subVectors(x[j], x[i]); const L = e.length(), to = L < lo ? lo : L > hi ? hi : L; if (L < 1e-6 || to === L) continue; const q = (L - to) / (L * (w[i] + w[j])) * k; x[i].addScaledVector(e, w[i] * q); x[j].addScaledVector(e, -w[j] * q); } }
  function collide() {
    for (let i = 0; i < N; i++) { const h = gh[i] + RAD[i]; if (x[i].y < h) { x[i].y += (h - x[i].y) * gn[i].y; cont[i] = 1; } }
    for (let i = 0; i < NR; i++) for (let k = NR; k < N; k++) { e.subVectors(x[k], x[i]); const L = e.length(), rr = RAD[i] + RAD[k], key = i * 64 + k; if (ign.has(key)) { if (L > rr + .12) ign.delete(key); continue; } if (L >= rr || L < 1e-6) continue; const q = (L - rr) / (L * (w[i] + w[k])); x[i].addScaledVector(e, w[i] * q); x[k].addScaledVector(e, -w[k] * q); }
  }
  function sub(h) {
    for (let i = 0; i < N; i++) { v[i].y -= G * h; v[i].multiplyScalar(1 - .12 * h); vp[i].copy(v[i]); p[i].copy(x[i]); x[i].addScaledVector(v[i], h); gh[i] = height(x[i].x, x[i].z); cont[i] = 0; if (x[i].y < gh[i] + RAD[i] + .25) normal(x[i].x, x[i].z, gn[i]); else gn[i].copy(UP); }
    for (let n = 0; n < 8; n++) { solve(); if (n >= 4) collide(); }
    collide(); let hit = 0, e0 = 0, e1 = 0; const fw = a.subVectors(x[BF], x[BR]).normalize().clone();
    for (let i = 0; i < N; i++) {
      v[i].subVectors(x[i], p[i]).divideScalar(h);
      if (cont[i]) {
        const nn = gn[i], was = vp[i].dot(nn), vn = v[i].dot(nn), bike = i >= NR, vt = b.copy(v[i]).addScaledVector(nn, -vn), rub = (bike ? .6 : .55) * (Math.max(0, -was) + G * h * nn.y);
        if (i < 7 || bike) hit = Math.max(hit, -was);
        if (i === BF || i === BR) { const along = vt.dot(fw); vt.addScaledVector(fw, -along); const L = vt.length(); if (L > 1e-6) vt.multiplyScalar(Math.max(0, L - rub) / L); vt.addScaledVector(fw, along * Math.max(0, 1 - 3 * h)); }   // wheels roll along, grip across
        else { const L = vt.length(); if (L > 1e-6) vt.multiplyScalar(Math.max(0, L - rub) / L * (bike ? 1 : 1 - 1.1 * h)); }
        v[i].copy(vt).addScaledVector(nn, was < -1 ? -was * (bike ? .22 : .1) : Math.min(Math.max(0, vn) * .3, .8));
      }
      const lim = Math.min(vp[i].length() + 70 * h, cap), L = v[i].length(); if (L > lim && L > 1e-6) v[i].multiplyScalar(lim / L);
      e0 += MASS[i] * vp[i].lengthSq(); e1 += MASS[i] * v[i].lengthSq();
    }
    if (e1 > e0 && e1 > 1e-6) { const q = Math.sqrt(e0 / e1); for (const o of v) o.multiplyScalar(q); }      // the solver may move things apart, never add energy
    return hit;
  }
  // run it on by dt seconds. Returns the hardest knock, and whether he has come to rest
  function step(dt) {
    left = Math.min(.1, left + dt); let hit = 0; const h = 1 / 120; while (left >= h) { left -= h; t += h; hit = Math.max(hit, sub(h)); }
    let k = 0, m = 0; for (let i = 0; i < NR; i++) { k += MASS[i] * v[i].lengthSq(); m += MASS[i]; } still = Math.sqrt(k / m) < .6 ? still + dt : 0;
    return {hit, done: t > 1.4 && still > .4 || t > 3.6 || !isFinite(x[0].x + x[0].y)};
  }
  return {begin, step, x, v};
};
