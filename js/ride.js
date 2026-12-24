// Real dirt, the BMX and Ekim, all from the game Woodline, painted with three.js over the ground line in js/dirt.js.
// One metre is `px` screen pixels at the ride line (z = 0), so whatever is dragged on screen is exactly where the dirt goes.
(() => {
  if (window.RIDE) return; window.RIDE = true;
  const flat = document.getElementById('dirt');
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('could not load ' + src)); document.head.append(s); });
  // While a preview is being reviewed, say on the page why the simple drawing is showing
  const note = why => { console.warn('3D dirt:', why); if (!/claudeusercontent|localhost/.test(location.hostname)) return; let n = document.getElementById('why'); if (!why) { n?.remove(); return; }
    if (!n) { n = document.createElement('p'); n.id = 'why'; n.style.cssText = 'font-size:14px;opacity:.8;margin:10px 0 0'; document.querySelector('.plate').append(n); } n.textContent = 'Preview note: simple dirt showing, ' + why; };
  const say = e => note(String(e?.message || e).slice(0, 160));
  const wait = load('js/lib/three.min.js').then(() => load('js/lib/GLTFLoader.js'));
  const crewFiles = ['bike', 'ekim'].map(n => load(`models/${n}.js`)); crewFiles.forEach(p => p.catch(() => {}));
  // light = 0 is the full picture; 1 is a gentler second try if the graphics card gives up on the first
  const begin = light => wait.then(() => build(light)).catch(say);
  let tries = 0; begin(0);

  const noise = (() => {                                                  // smooth value noise, 0 to 1
    const f = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    return (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      return (f(i, j) * (1 - u) + f(i + 1, j) * u) * (1 - v) + (f(i, j + 1) * (1 - u) + f(i + 1, j + 1) * u) * v; };
  })();
  const smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

  async function build(light) {
    const T = THREE, cv = document.createElement('canvas'); cv.id = 'dirt3d'; cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;opacity:0;transition:opacity .4s';
    let gl; try { gl = new T.WebGLRenderer({canvas: cv, alpha: true, antialias: !light}); } catch (e) { throw new Error('this browser would not start 3D graphics (WebGL). ' + (e.message || '')); }
    gl.outputEncoding = T.sRGBEncoding; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.setClearColor(0, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(); cam.matrixAutoUpdate = true;
    const small = light || Math.min(innerWidth, innerHeight) < 600, MOST = light ? 9e5 : 2.6e6;

    // golden hour: low warm sun from the left, cool sky fill
    const sun = new T.DirectionalLight(0xffc88a, 2.35), sky = new T.HemisphereLight(0xb9c4d6, 0x7a4c28, .62);
    sun.castShadow = true; sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); sun.shadow.radius = 3; sun.shadow.normalBias = .02;
    scene.add(sun, sun.target, sky);
    const room = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(5, 24, 12), new T.ShaderMaterial({side: T.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 p; void main(){ vec3 c = mix(vec3(.30,.17,.08), mix(vec3(1.,.66,.36), vec3(.42,.52,.68), smoothstep(.0,.6,p.y)), smoothstep(-.12,.06,p.y)); c += vec3(6.,3.9,2.) * pow(max(0., dot(p, normalize(vec3(-.62,.5,.6)))), 60.); gl_FragColor = vec4(c, 1.); }'}));
    room.add(dome); const pm = new T.PMREMGenerator(gl), env = pm.fromScene(room, .02).texture; pm.dispose();

    const tl = new T.TextureLoader(), tex = (n, srgb) => tl.loadAsync(`img/dirt/${n}.webp`).then(t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); if (srgb) t.encoding = T.sRGBEncoding; return t; });
    const [tDirt, tGrass, tRuts, tClay, tPats, tRoots] = await Promise.all([tex('dirt', 1), tex('grass', 1), tex('ruts'), tex('clay'), tex('pats'), tex('roots')]);

    // ---- ground
    const U = {tDirt: {value: tDirt}, tGrass: {value: tGrass}, tRuts: {value: tRuts}, tClay: {value: tClay}, tPats: {value: tPats}, tRoots: {value: tRoots}, uPave: {value: 0}, uWoods: {value: 0}, uTime: {value: 0}, uFar: {value: 5}, uTint: {value: new T.Vector3(...DIRT.clay.tint)}, uMix: {value: 0}};
    const soil = new T.MeshStandardMaterial({roughness: .93, metalness: 0});
    soil.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = position; vWN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vM; varying vec3 vWN; uniform sampler2D tDirt, tGrass, tRuts, tClay, tPats, tRoots; uniform float uPave, uWoods, uFar, uMix; uniform vec3 uTint;
        vec3 gN; float gR;
        float hh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float nn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hh(i), hh(i + vec2(1,0)), f.x), mix(hh(i + vec2(0,1)), hh(i + vec2(1,1)), f.x), f.y); }
        // adds one sculpted relief: s.xy slope, s.z hollows dark and high spots light
        float relief(sampler2D t, vec2 uv, vec3 a, vec3 b, float w, inout vec3 bump){ vec3 s = texture2D(t, uv).xyz; vec2 n = s.xy * 2. - 1.; bump += (a * n.x + b * n.y) * w; return s.z * w; }`)
      .replace('#include <map_fragment>', `
        vec3 N = normalize(vWN), X = vec3(1,0,0), Y = vec3(0,1,0), Z = vec3(0,0,1); vec2 p = vM.xz;
        vec3 w3 = pow(abs(N), vec3(4.)); w3 /= w3.x + w3.y + w3.z;
        vec3 c = texture2D(tDirt, vM.zy * .28).rgb * w3.x + texture2D(tDirt, p * .28).rgb * w3.y + texture2D(tDirt, vM.xy * .28).rgb * w3.z;
        float side = abs(p.y + (nn(vec2(p.x * .3, 1.3)) - .5) * .35);
        float steep = 1. - smoothstep(.70, .93, N.y);
        float ru = (1. - smoothstep(.8, 1.22, side)) * (1. - uPave), sv = steep * (1. - ru), cl = max(0., 1. - ru - sv);
        float rt = uWoods * smoothstep(.30, .62, nn(p * .45 + 4.)) * .8; ru *= 1. - rt; cl *= 1. - rt; sv *= 1. - rt;
        vec3 bump = vec3(0); float hi = 0.;
        hi += relief(tRuts, vec2((p.y + 1.2) / 2.4, p.x / 6.4), Z, X, ru, bump);
        hi += relief(tClay, vec2(p.x, -p.y) / 2.4, X, -Z, cl, bump);
        hi += relief(tRoots, vec2(p.x, -p.y) / 2.6, X, -Z, rt, bump);
        hi += relief(tPats, vec2(vM.x, vM.y) / 2.6, X, Y, sv * w3.z / (w3.z + w3.x + w3.y * .5), bump) + relief(tPats, vec2(vM.x, -vM.z) / 2.6 + .4, X, -Z, sv * (1. - w3.z / (w3.z + w3.x + w3.y * .5)), bump);
        c *= .80 + .34 * (nn(p * .35) * .6 + nn(p * 1.1 + 4.) * .4);
        c = mix(c, c * vec3(1.09, .97, .84), smoothstep(.45, .85, nn(p * .5 + 3.1)));
        c *= .42 + .92 * clamp(hi, 0., 1.);
        c *= 1. + (nn(p * 9.) * .5 + nn(p * 23.) * .5 - .5) * .22;
        c = mix(c, c * .62, step(.965, hh(floor(vM.xz * 44. + vM.y * 31.))) * .7);
        c = mix(c, c * vec3(.80,.72,.64), smoothstep(.1, .75, steep) * .55);                       // fresh-cut faces are damper
        c = mix(c, vec3(dot(c, vec3(.3, .55, .15))) * 1.15, uMix) * uTint;                        // Woodline's warm clay, or whatever dirt was picked
        gR = .93;
        // paved pump track: dark asphalt with a dirt shoulder
        float pv = uPave * (1. - smoothstep(1.02, 1.12, side + (nn(p * 7.) - .5) * .12));
        float ag = hh(floor(p * 70.)) * .5 + nn(p * 30.) * .5; vec3 as = vec3(.050,.050,.054) * (.7 + .8 * ag) + vec3(.03,.022,.014) * smoothstep(.5, .9, nn(p * 1.3));
        c = mix(c, as, pv); bump *= 1. - .93 * pv; gR = mix(gR, .72, pv);
        // grass takes over away from the line
        float gn = nn(p * .8 + 9.) * .8 + nn(p * 3.1) * .45, gs = mix(2.35, .62, uWoods);
        float gr = smoothstep(gs + .15, gs + .75, -p.y + gn * .9 - .5) + uWoods * smoothstep(.75, 1.3, p.y + gn * .7 - .4); gr = clamp(gr, 0., 1.) * (1. - pv);
        vec3 g = texture2D(tGrass, p * .42).rgb * vec3(.80, .66, .36) * (.55 + .7 * nn(p * .6)); c = mix(c, g, gr); bump *= 1. - .7 * gr;
        gN = normalize(N + bump * 1.6);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);');
    };
    const ground = new T.Mesh(new T.BufferGeometry(), soil); ground.receiveShadow = ground.castShadow = true; ground.frustumCulled = false; scene.add(ground);

    // ---- grass tufts: a dozen bent blades, planted along the far bank (and down both sides of a wooded trail)
    const blades = (() => {
      const P = [], C = [], n = 13; let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < n; i++) {
        const a = rnd() * 6.28, x = (rnd() - .5) * .34, z = (rnd() - .5) * .16, H = .16 + rnd() * .24, lean = (rnd() - .4) * .2, w = .011 + rnd() * .008, dx = Math.cos(a) * w, dz = Math.sin(a) * w * .4, k = .7 + rnd() * .5;
        const mid = [x + lean * .35, H * .6, z], top = [x + lean, H, z];
        P.push(x - dx, -.03, z - dz, x + dx, -.03, z + dz, mid[0] + dx * .8, mid[1], mid[2] + dz, x - dx, -.03, z - dz, mid[0] + dx * .8, mid[1], mid[2] + dz, mid[0] - dx * .8, mid[1], mid[2] - dz, mid[0] - dx * .8, mid[1], mid[2] - dz, mid[0] + dx * .8, mid[1], mid[2] + dz, ...top);
        const lo = [.075 * k, .085 * k, .020 * k], me = [.15 * k, .165 * k, .038 * k], hi = [.33 * k, .30 * k, .10 * k]; C.push(...lo, ...lo, ...me, ...lo, ...me, ...me, ...me, ...me, ...hi);
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(P.map((v, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
    })();
    const turf = new T.MeshStandardMaterial({vertexColors: true, roughness: .85, side: T.DoubleSide});
    turf.onBeforeCompile = s => { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += position.y * position.y * .9 * (sin(uTime * 1.7 + instanceMatrix[3].x * .9) + .5 * sin(uTime * 3.9 + instanceMatrix[3].x * 2.7)) * .5;'); };
    let tufts = null, spots = [];

    // ---- layout: world is in metres, x right, y up, z toward the viewer
    let G = null, sig = '', M = null;
    const xs = [], zs = [], lane = [], floor = [], mins = [];
    function layout(s) {
      const {W, H, px} = s, D = Math.max(W * 1.15, 24 * px) / px, gy = (H - s.base) / px + 1, eye = gy + D * .30;
      cam.position.set(W / px / 2, eye, D); const n = .5, f = D + 40, k = n / D;
      cam.projectionMatrix.makePerspective(-W / px / 2 * k, W / px / 2 * k, (H / px - eye) * k, -eye * k, n, f); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      cam.updateMatrixWorld();
      const back = 5.2, reach = 1 + (back + 1) / D, w = W / px, x0 = w / 2 - w / 2 * reach - .5, x1 = s.L / px - w / 2 + w / 2 * reach + .5, step = s.play ? small ? .2 : .15 : Math.max(.085, (x1 - x0) / 420), fine = s.play && small ? .2 : .12;
      xs.length = zs.length = 0; for (let x = x0; x <= x1 + step; x += step) xs.push(x);
      for (let z = -back; z < -1.9; z += .22) zs.push(z); for (let z = -1.9; z < 2.6; z += fine) zs.push(z); for (let z = 2.6, d = .16; z < D * (s.play ? .72 : .82); z += d, d *= 1.07) zs.push(z);
      const nx = xs.length, nz = zs.length, idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
      for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + nx; idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; }
      const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1));
      const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3);
      g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(nor, 3).setUsage(T.DynamicDrawUsage));
      ground.geometry.dispose(); ground.geometry = g;
      // the parts of the shape that never change: how far a spot is outside the lane, and its own small lumps
      M = {eye, gy, half: (x1 - x0 - s.L / px + w) / 2, was: null, pos, nor, nx, nz, out: new Float32Array(nx * nz), lump: new Float32Array(nx * nz), w, D, x0, x1};
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const x = xs[i], z = zs[j], v = j * nx + i, hw = (z < 0 ? 1.25 : 1.05) + (noise(x * .5, z < 0 ? 3 : 8) - .5) * .5, o = Math.max(0, Math.abs(z) - hw);
        M.out[v] = o; M.lump[v] = ((noise(x * .45, z * .45 + 20) - .5) * .42 + (noise(x * 1.6, z * 1.6) - .5) * .13) * smooth(0, 1.6, o) + (noise(x * 2.2, z * 2.2 + 7) - .5) * .035 + (z < 0 ? smooth(3, 5, -z) * .35 : 0);
        pos[v * 3] = x; pos[v * 3 + 2] = z;
      }
      // plant
      if (tufts) { scene.remove(tufts); tufts.dispose(); }
      let r = 5; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; spots = [];
      const bank = Math.min(s.play ? small ? 1700 : 2800 : 900, Math.round((x1 - x0) * 22)), verge = Math.min(s.play ? small ? 1200 : 1900 : 420, Math.round((x1 - x0) * 12));
      for (let i = 0; i < bank; i++) { const x = x0 + rnd() * (x1 - x0), z = -back + .05 + Math.pow(rnd(), 1.7) * 2.5; if (noise(x * .8, z) > .24) spots.push([x, z, .45 + rnd() * rnd() * .95, rnd() * 6.28, 0]); }
      for (let i = 0; i < verge; i++) { const f = rnd() < .35, x = x0 + rnd() * (x1 - x0); spots.push([x, f ? 1.15 + rnd() * 1.6 : -.95 - rnd() * 1.9, .45 + rnd() * .5, rnd() * 6.28, 1]); }
      tufts = new T.InstancedMesh(blades, turf, spots.length); tufts.frustumCulled = false; tufts.receiveShadow = true; scene.add(tufts);
      // sun covers the whole strip
      const C = sun.shadow.camera; C.left = -M.half * .86 - 1; C.right = -C.left; C.top = s.play ? 10 : 7; C.bottom = -7; C.near = .5; C.far = 60 + w; C.updateProjectionMatrix();
      sharp(s);
    }
    // how fine a picture to draw. A slow device gets fewer pixels, but never so few that the dirt turns to mush
    const sharp = ({W, H}) => { const full = Math.min(2, devicePixelRatio || 1, Math.sqrt(MOST / (W * H))); gl.setPixelRatio(Math.max(Math.min(full, 1.15), full * quality)); gl.setSize(W, H, false); };

    const O = new T.Object3D(); let woods = 0;
    function mould(s) {                                                    // lay the dirt over the current line
      const {pos, nor, nx, nz, out, lump} = M, {h, STEP, px, H, base} = s, low = (H - base) / px, n = h.length;
      const at = x => { const f = Math.max(0, Math.min(n - 1.001, x * px / STEP)), i = f | 0; return low + (h[i] + (h[i + 1] - h[i]) * (f - i)) / px; };
      const step = xs[1] - xs[0], k = Math.round(1.7 / step), edge = i => Math.max(0, Math.min(nx - 1, i));
      // only the stretch that changed since last time
      let a0 = 0, b0 = nx - 1;
      if (M.was && M.was.length === n) { let p = 0, q = n - 1; while (p < n && Math.abs(M.was[p] - h[p]) < .02) p++; if (p === n) return; while (Math.abs(M.was[q] - h[q]) < .02) q--; a0 = edge(Math.floor((p * STEP / px - xs[0]) / step) - 2 * k - 3); b0 = edge(Math.ceil((q * STEP / px - xs[0]) / step) + 2 * k + 3); }
      M.was = h.slice();
      for (let i = edge(a0 - 2 * k - 2); i <= edge(b0 + 2 * k + 2); i++) lane[i] = at(xs[i]);
      // the ground beside the line: follows its low points, smoothly
      for (let i = edge(a0 - k - 1); i <= edge(b0 + k + 1); i++) { let m = 1e9; for (let j = -k; j <= k; j += 2) m = Math.min(m, lane[edge(i + j)]); mins[i] = m; }
      for (let i = a0; i <= b0; i++) { let run = 0; for (let j = -k; j <= k; j++) run += mins[edge(i + j)]; floor[i] = run / (2 * k + 1) - .06; }
      const lift = (i, v) => { const a = lane[i], b = floor[i], d = Math.abs(a - b), t = smooth(0, .45 + Math.min(d, .8) * 1.35 + Math.max(0, d - .8) * .45, out[v]); return a + (b - a) * t + lump[v]; };
      for (let j = 0; j < nz; j++) for (let i = a0, v = j * nx + a0; i <= b0; i++, v++) pos[v * 3 + 1] = lift(i, v);
      for (let j = 0; j < nz; j++) { const ja = Math.max(0, j - 1), jb = Math.min(nz - 1, j + 1), dz = zs[jb] - zs[ja];
        for (let i = a0, v = j * nx + a0; i <= b0; i++, v++) { const a = i ? i - 1 : 0, b = i < nx - 1 ? i + 1 : i, gx = (pos[(j * nx + b) * 3 + 1] - pos[(j * nx + a) * 3 + 1]) / (xs[b] - xs[a]), gz = (pos[(jb * nx + i) * 3 + 1] - pos[(ja * nx + i) * 3 + 1]) / dz, l = 1 / Math.hypot(gx, 1, gz);
          nor[v * 3] = -gx * l; nor[v * 3 + 1] = l; nor[v * 3 + 2] = -gz * l; } }
      const g = ground.geometry; g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
      let jz = 0; spots.forEach(([x, z, k, a, trail], q) => {
        const i = edge(Math.round((x - xs[0]) / step)); if (i < a0 || i > b0) return; for (jz = 0; jz < nz - 1 && zs[jz] < z; jz++);
        O.position.set(x, pos[(jz * nx + i) * 3 + 1], z); O.rotation.set(0, a > 3.14 ? .5 : -.5, 0); O.scale.setScalar(k * (trail ? woods : 1) + 1e-4); O.updateMatrix(); tufts.setMatrixAt(q, O.matrix);
      });
      tufts.instanceMatrix.needsUpdate = true;
      // how high up the screen the hill and its grass reach, so the logo can hang in the sky above them
      if (s.play) {
        const {eye, D} = M, up = (y, z) => H - (eye + (y - eye) * D / (D - z)) * px, from = Math.max(11, s.W / px * .3), to = s.L / px - from; let top = H;          // the tall start hill never gets behind it
        for (let j = 0; j < nz && zs[j] < -2.4; j++) for (let i = 0; i < nx; i += 3) if (xs[i] > from && xs[i] < to) top = Math.min(top, up(pos[(j * nx + i) * 3 + 1], zs[j]));
        spots.forEach(([x, z, k, a, trail], q) => { if (trail || x < from || x > to) return; tufts.getMatrixAt(q, O.matrix); top = Math.min(top, up(O.matrix.elements[13] + k * .38, z)); });
        Dirt.hill = top;
      }
    }

    // ---- the bike and Ekim
    const rig = new T.Group(); scene.add(rig); let crew = null;
    const glb = (n, i) => crewFiles[i].then(() => new Promise((ok, no) => { const b = Uint8Array.from(atob(MODELS[n]), c => c.charCodeAt(0)); new T.GLTFLoader().parse(b.buffer, '', g => ok(g.scene), no); }));
    Promise.all([glb('bike', 0), glb('ekim', 1)]).then(([bike, ekim]) => { crew = mount(bike, ekim); Dirt.poke(); }).catch(e => note('Ekim did not load: ' + e.message));

    function mount(bike, man) {
      const V = (x, y, z) => new T.Vector3(x, y, z), q1 = new T.Quaternion(), q2 = new T.Quaternion(), a = V(), b = V(), d = V();
      for (const m of [bike, man]) m.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.frustumCulled = false; const t = o.material; t.envMap = env; t.envMapIntensity = m === man ? .5 : 1; const skin = m === man ? 'ekim' : {Plastic_Black: 1, Tyre: 1, Saddle: 1, Decals: 1}[t.name] && 'bike-' + t.name.toLowerCase().replace('_', '-');
        if (skin) { t.map = tl.load(`models/${skin}.webp`, () => Dirt.poke()); t.map.flipY = false; t.map.encoding = T.sRGBEncoding; t.map.wrapS = t.map.wrapT = T.RepeatWrapping; t.map.anisotropy = 4; }
        if (t.name === 'Paint_Purple') t.color.setHex(0xc62828).convertSRGBToLinear(); if (t.name === 'Grip_Color') t.color.setHex(0xd32f2f).convertSRGBToLinear();
        if (m === man) { t.metalness = 0; t.roughness = .8; t.color.setRGB(.62, .64, .68); } });
      // body space: metres, front = +z, both wheel hubs at y = .256. Turned so the front points right on screen.
      const body = new T.Group(); body.add(bike, man); bike.position.y = man.position.y = 0; body.rotation.y = Math.PI / 2;
      const tilt = new T.Group(); tilt.add(body); body.position.y = -.256; rig.add(tilt);
      const get = n => bike.getObjectByName(n), fork = get('Fork'), front = get('Front_Wheel'), rear = get('Rear_Wheel'), crank = get('Crank'), pedal = [get('Pedal_L'), get('Pedal_R')], fork0 = fork.quaternion.clone(), front0 = front.quaternion.clone();
      const steerAxis = V(0, 1, 0), grip = [V(.32, .395, .02), V(-.32, .395, .02)];
      const bone = n => { let f = null; man.traverse(o => { if (o.isBone && o.name === 'mixamorig' + n) f = o; }); return f; };
      const B = {}; for (const n of ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) B[n] = bone(n);
      const LIMB = ['Left', 'Right'].map(s => ({arm: bone(s + 'Arm'), fore: bone(s + 'ForeArm'), hand: bone(s + 'Hand'), mid: bone(s + 'HandMiddle1'), up: bone(s + 'UpLeg'), leg: bone(s + 'Leg'), foot: bone(s + 'Foot'), toe: bone(s + 'ToeBase'),
        fingers: ['Index', 'Middle', 'Ring', 'Pinky'].flatMap(f => [1, 2, 3].map(i => bone(s + 'Hand' + f + i))).filter(Boolean)}));
      const bind = []; man.traverse(o => { if (o.isBone) bind.push([o, o.position.clone(), o.quaternion.clone()]); });
      const SC = 1.49; man.scale.setScalar(SC);
      const inBody = (o, v) => body.worldToLocal(o.getWorldPosition(v));
      // turn a bone (in body space) by quaternion q
      const pq = new T.Quaternion(), bq = new T.Quaternion(), twist = (o, q) => { body.getWorldQuaternion(bq).invert(); o.parent.getWorldQuaternion(pq).premultiply(bq); q2.copy(pq).invert().multiply(q).multiply(pq); o.quaternion.premultiply(q2); o.updateMatrixWorld(true); };
      const pitch = (o, r) => twist(o, q1.setFromAxisAngle(d.set(1, 0, 0), r));
      const aim = (o, child, to) => { inBody(o, a); inBody(child, b); b.sub(a).normalize(); d.copy(to).sub(a).normalize(); twist(o, q1.setFromUnitVectors(b, d)); };
      const reach = (o1, o2, o3, to, pole) => {                              // two-bone reach: elbow or knee bends toward the pole
        const p1 = inBody(o1, V()), p2 = inBody(o2, V()), p3 = inBody(o3, V()), l1 = p1.distanceTo(p2), l2 = p2.distanceTo(p3), dir = to.clone().sub(p1), len = Math.min(dir.length(), (l1 + l2) * .995); dir.normalize();
        const x = (l1 * l1 - l2 * l2 + len * len) / (2 * len), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
        aim(o1, o2, p1.clone().addScaledVector(dir, x).addScaledVector(n, y)); aim(o2, o3, p1.addScaledVector(dir, len));
      };
      // ---- crashing: Woodline's ragdoll takes over from whatever pose he was in
      const height = (X, Z) => { const step = xs[1] - xs[0], u = Math.max(0, Math.min(xs.length - 1.001, (X - xs[0]) / step)), i = u | 0; let j = 0; while (j < zs.length - 2 && zs[j + 1] < Z) j++; const g = Math.max(0, Math.min(1, (Z - zs[j]) / (zs[j + 1] - zs[j]))), n = M.nx, at = q => { const o = (q * n + i) * 3 + 1; return M.pos[o] + (M.pos[o + 3] - M.pos[o]) * (u - i); }; return at(j) * (1 - g) + at(j + 1) * g; };
      const rag = RAGDOLL(T, height), P = rag.x; let limp = null;
      const world = o => o.getWorldPosition(V()), frameOf = (up, side) => { const Y = up.clone().normalize(), X = side.clone().addScaledVector(Y, -side.dot(Y)).normalize(); return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, X.clone().cross(Y))); };
      const chest = p => frameOf(p[2].clone().add(p[3]).multiplyScalar(.5).sub(p[0]), p[2].clone().sub(p[3])), frame = p => frameOf(p[15].clone().sub(p[16]), p[17].clone().sub(p[18]));
      function fall(s) {
        const {r} = s, [l, k] = LIMB, pts = [B.Hips, B.Hips, l.arm, k.arm, l.up, k.up, B.Head, l.fore, k.fore, l.hand, k.hand, l.leg, k.leg, l.foot, k.foot, front, rear].map(world);
        pts.push(...grip.map(q => fork.localToWorld(q.clone())), pedal.map(world).reduce((m, o) => m.add(o)).multiplyScalar(.5), bike.localToWorld(V(0, .66, -.22)));
        limp = {t: r.crash, bones: bind.map(([o]) => [o, o.position.clone(), o.quaternion.clone()]), mid: pts[15].clone().add(pts[16]).multiplyScalar(.5), bikeAt: world(bike), bikeQ: bike.getWorldQuaternion(new T.Quaternion())};
        const hit = r.hit || {vx: 4, vy: 0, cause: 'bail'}; rag.begin(pts, hit.vx, hit.vy, hit.cause); limp.chest = chest(P).invert(); limp.frame = frame(P).invert(); limp.rigQ = body.getWorldQuaternion(new T.Quaternion());
      }
      function tumble(s) {
        const {r} = s; if (!limp || r.crash < limp.t) fall(s);
        const got = rag.step(r.crash - limp.t); limp.t = r.crash;
        r.rag = {x: P[0].x, hit: got.hit, done: got.done};
        rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0); tilt.rotation.set(0, 0, 0); rig.updateMatrixWorld(true);
        // the bike goes with its six points
        const back = body.getWorldQuaternion(new T.Quaternion()).invert(), turn = frame(P).multiply(limp.frame), mid = P[15].clone().add(P[16]).multiplyScalar(.5);
        bike.quaternion.copy(back).multiply(turn).multiply(limp.bikeQ); bike.position.copy(body.worldToLocal(limp.bikeAt.clone().sub(limp.mid).applyQuaternion(turn).add(mid))); bike.updateMatrixWorld(true);
        const roll = (rag.v[15].x * (P[15].x - P[16].x) + rag.v[15].y * (P[15].y - P[16].y)) / .954; r.spin += roll / .256 * .016; front.quaternion.copy(front0).multiply(q1.setFromAxisAngle(d.set(1, 0, 0), r.spin)); rear.quaternion.setFromAxisAngle(d.set(1, 0, 0), r.spin);
        // Ekim: chest and hips from the rigid points, then the neck, elbows, hands, knees and feet
        for (const [o, p, q] of limp.bones) { o.position.copy(p); o.quaternion.copy(q); } body.updateMatrixWorld(true);
        const Q = back.clone().multiply(chest(P)).multiply(limp.chest).multiply(limp.rigQ), at = i => body.worldToLocal(P[i].clone());
        B.Hips.position.copy(at(0)).divideScalar(SC); B.Hips.updateMatrixWorld(true); twist(B.Hips, Q);
        const neck = at(6), n0 = inBody(B.Neck, V()), h0 = inBody(B.Head, V()).sub(n0).normalize(), h1 = neck.sub(n0).normalize(), nod = new T.Quaternion().setFromUnitVectors(h0, h1), ang = 2 * Math.acos(Math.min(1, Math.abs(nod.w))); if (ang > .8) nod.slerp(new T.Quaternion(), 1 - .8 / ang); twist(B.Neck, nod);
        LIMB.forEach((m, i) => { aim(m.arm, m.fore, at(7 + i)); aim(m.fore, m.hand, at(9 + i)); aim(m.up, m.leg, at(11 + i)); aim(m.leg, m.foot, at(13 + i)); });
      }
      let back = 0;
      return s => {
        if (s.r.crash && s.r.k && rig.userData.on) return tumble(s);
        limp = null; s.r.rag = null; rig.userData.on = true;
        const {r, px} = s, c = r.crouch, e = r.air && r.trick && !r.k ? Math.sin(Math.PI * smooth(.06, .94, r.fly / r.hang)) : 0, t = r.trick, f = r.fly / r.hang;
        // how far into each trick he is, 0 to 1. The game holds them; on the page they are thrown to fit the jump
        const held = r.air && !r.k ? smooth(.04, .34, f) * (1 - smooth(.66, .95, f)) : 0, {sm, nh, td, tb, bar = 0, whip = 0, bf = 0, nac = 0} = r.k || {sm: t === 'super' ? held : 0, nh: t === 'nohand' ? held : 0, td: t === 'tabletop' ? held : 0, tb: t === 'toboggan' ? held : 0}, mix = (a, b, q = sm) => a + (b - a) * q;
        const spin1 = q => { q %= 1; return q * q * (3 - 2 * q) * .5 + q * .5; }, bell = q => q % 1 ? Math.min(1, Math.min(q % 1, 1 - q % 1) * 6) : 0, TAU = Math.PI * 2, ab = bell(bar), aw = bell(whip), af = bell(bf), loose = Math.max(nh, ab, af), kicks = Math.max(aw, af);     // spinning tricks: how far round, and how far off the bike
        body.rotation.y = Math.PI / 2 + (r.yaw || 0); const fwd = Math.cos(r.yaw || 0);
        rig.position.set((r.x + (r.ox || 0)) / px, (s.H - r.y - (r.oy || 0) + (r.lift || 0)) / px, 0); rig.rotation.set(0, 0, -r.a - (r.turn || 0));
        tilt.rotation.set(t === 'table' ? -1.0 * e : t === 'whip' ? -.25 * e : 0, t === 'whip' ? -.75 * e : t === 'table' ? .22 * e : 0, 0);
        const steer = (t === 'bars' ? .8 * e : t === 'table' ? -.5 * e : t === 'whip' ? .5 * e : 0) + 1.6 * td + 1.35 * tb - .45 * nac + TAU * spin1(bar);
        fork.quaternion.copy(fork0).multiply(q1.setFromAxisAngle(steerAxis, steer));
        front.quaternion.copy(front0).multiply(q1.setFromAxisAngle(d.set(1, 0, 0), r.spin)); rear.quaternion.setFromAxisAngle(d.set(1, 0, 0), r.spin);
        for (const [o, p, q] of bind) { o.position.copy(p); o.quaternion.copy(q); }
        // the bike under him. Superman: pushed out ahead. Tabletop: laid flat beside him. Toboggan: nose dipped.
        const roll = 1.2 * td, dip = .62 * tb;
        bike.rotation.set(dip, 0, roll);
        bike.position.set(.8 * Math.sin(1.25 * td), .03 * sm + (.62 * (1 - Math.cos(1.25)) + .15) * td + .34 * tb, .16 * sm - .10 * tb - .12 * td);
        if (whip % 1) { const a = TAU * spin1(whip), axis = steerAxis.clone().applyQuaternion(fork0).normalize(), p0 = fork.position.clone().multiply(bike.scale), R = q1.setFromAxisAngle(axis, a).clone(); bike.quaternion.copy(R); bike.position.copy(p0).sub(p0.clone().applyQuaternion(R)); fork.quaternion.copy(fork0).multiply(q1.setFromAxisAngle(steerAxis, -a)); }       // the frame goes round, the bars stay in his hands
        if (bf % 1) { const a = TAU * spin1(bf), p0 = V(0, .42, 0), R = q1.setFromAxisAngle(d.set(0, 0, 1), a).clone(); bike.quaternion.copy(R); bike.position.copy(p0).sub(p0.clone().applyQuaternion(R)); bike.position.y -= .34 * af; }
        if (nac) { bike.rotation.y += .34 * nac; bike.rotation.z += .30 * nac; }
        rig.updateMatrixWorld(true);
        // hips: up and forward when he stands tall, back and down when he soaks up the dirt
        const rise = Math.max(-.3, Math.min(.8, -Math.sin(r.a) * fwd)) * (r.air && r.k ? .3 : 1), H0 = B.Hips;
        let hipY = .99 - .27 * c, hipZ = -.20 - .16 * c + rise * .16, lean = .70 + .26 * c + rise * .45;
        // manual: hips back over the rear wheel, arms long
        back += ((r.man || 0) * fwd - back) * .18; const bk = Math.abs(back); hipY = mix(hipY, .90 - .1 * c, bk); hipZ = mix(hipZ, back > 0 ? -.47 : .06, bk); lean = mix(lean, back > 0 ? .78 : .62, bk);
        hipY += .10 * kicks; hipY = mix(hipY, .94, nac); hipZ = mix(hipZ, -.22, nac);
        hipY = mix(mix(mix(hipY, .92, nh), .88, td), .92, tb); hipZ = mix(mix(hipZ, -.12, nh), -.50, tb); lean = mix(mix(lean, .55, nh), .95, tb);
        let y = mix(hipY, 1.0) + .10 * Math.sin(Math.PI * sm), z = mix(hipZ, -.42);
        H0.position.set(0, y / SC, z / SC); H0.updateMatrixWorld(true);
        pitch(H0, mix(lean * .5, 1.62)); pitch(B.Spine, mix(lean * .22, -.16)); pitch(B.Spine1, mix(lean * .2, -.11)); pitch(B.Spine2, mix(lean * .16, 0)); pitch(B.Neck, mix(-lean * .3, -.55)); pitch(B.Head, mix(-lean * .52, -.42) - .3 * nh);
        // whatever the bike does, his body goes with it far enough that the hands that should be holding on can
        const hold = [0, 1].map(i => { const k = i ? -1 : 1; return tb && i ? body.worldToLocal(bike.localToWorld(V(-.05, .66, -.22))).lerp(body.worldToLocal(fork.localToWorld(grip[i].clone())), 1 - tb) : body.worldToLocal(fork.localToWorld(grip[i].clone())).add(V(-k * .005, .040, -.052)); });
        if (loose < .98) for (let n = 0; n < 4; n++) {
          const pull = V(); let far = 0;
          LIMB.forEach((m, i) => { const p1 = inBody(m.arm, V()), p2 = inBody(m.fore, V()), p3 = inBody(m.hand, V()), to = hold[i].clone().sub(p1), over = to.length() - (p1.distanceTo(p2) + p2.distanceTo(p3)) * .985; if (over > 0) { pull.addScaledVector(to.normalize(), over); far++; } });
          if (!far) break;
          H0.position.addScaledVector(pull, (1 - loose) / SC / (far > 1 ? 1.4 : 1)); H0.updateMatrixWorld(true);
        }
        LIMB.forEach((m, i) => {
          const k = i ? -1 : 1, foot = inBody(pedal[i], V()); foot.x += k * .02; const ankle = foot.clone().add(V(0, .125, -.115));
          const toe = foot.clone().add(V(k * .015, .034, .03));
          if (sm) { const hip = inBody(m.up, V()), far = hip.clone().add(V(-k * .03, .05, -.70)); ankle.lerp(far, sm).y += .12 * Math.sin(Math.PI * sm); toe.lerp(far.add(V(0, -.05, -.13)), sm); }   // legs laid out straight behind
          if (kicks) { const up = inBody(m.up, V()).add(V(k * .10, -.40, .20)); ankle.lerp(up, kicks); toe.lerp(up.clone().add(V(0, -.05, .15)), kicks); }                      // feet up out of the way
          if (nac && i) { const over = V(.46, .62, -.52); ankle.lerp(over, nac).y += .28 * Math.sin(Math.PI * nac); toe.lerp(over.clone().add(V(.05, .05, .14)), nac); }                // the far leg comes over the back wheel to our side
          reach(m.up, m.leg, m.foot, ankle, V(k * .42, mix(.25, -1), mix(1, .1))); aim(m.foot, m.toe, toe);
          const g = body.worldToLocal(fork.localToWorld(grip[i].clone())), wrist = g.clone().add(V(-k * .005, .040, -.052)), palm = g.clone().add(V(-k * .005, .022, .045));
          if (nh) { const sh = inBody(m.arm, V()); wrist.lerp(sh.clone().add(V(k * .36, .10, -.20)), nh); palm.lerp(sh.add(V(k * .46, .14, -.24)), nh); }           // arms thrown wide
          { const o = Math.max(ab, af); if (o) { const sh = inBody(m.arm, V()).add(V(k * .16, -.12, .34)); wrist.lerp(sh, o); palm.lerp(sh.clone().add(V(0, .02, .09)), o); } }       // hands clear while it goes round, then back on
          if (tb && i) { const seat = body.worldToLocal(bike.localToWorld(V(-.05, .66, -.22))); wrist.lerp(seat, tb); palm.lerp(seat.clone().add(V(.04, -.06, .05)), tb); }   // one hand back on the seat
          reach(m.arm, m.fore, m.hand, wrist, V(k * 1, mix(.35, -.2), -.35)); aim(m.hand, m.mid, palm);
          for (const f of m.fingers) f.rotateX(.95 * (1 - nh * .7));
        });
      };
    }

    // ---- dust off the tyres and gold specks in the air
    const soft = (() => { const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(k); })();
    const dust = Array.from({length: 40}, () => { const m = new T.Sprite(new T.SpriteMaterial({map: soft, color: 0x8f6840, transparent: true, depthWrite: false, opacity: 0})); m.visible = false; scene.add(m); return m; });
    const flecks = Array.from({length: small ? 14 : 30}, () => { const m = new T.Sprite(new T.SpriteMaterial({map: soft, color: 0xffdc9a, transparent: true, depthWrite: false, opacity: .55})); scene.add(m); return m; });

    // ---- start and finish flags
    const flags = [Dirt.gate, -9].map(at => {
      const k = document.createElement('canvas'); k.width = 96; k.height = 384; const x = k.getContext('2d'); x.fillStyle = '#f4c257'; x.fillRect(0, 0, 96, 384); x.fillStyle = '#17110c'; x.translate(48, 192); x.rotate(-Math.PI / 2); x.font = '800 50px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(at < 0 ? 'FINISH' : 'DIRTSCULPT', 0, 4, 350);
      const map = new T.CanvasTexture(k); map.encoding = T.sRGBEncoding; const g = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(.022, .026, 3.1, 8), new T.MeshStandardMaterial({color: 0x2a2520, roughness: .5})), cloth = new T.Mesh(new T.PlaneGeometry(.56, 2.2), new T.MeshStandardMaterial({map, side: T.DoubleSide, roughness: .8}));
      pole.position.y = 1.5; cloth.geometry.translate(.29, 0, 0); cloth.position.y = 1.92; pole.castShadow = cloth.castShadow = true; g.add(pole, cloth); g.visible = false; scene.add(g); return [g, at];
    });

    // ---- race day: a start gantry with lights, a finish arch, course tape, arrows ahead of the jumps and signs pegged to their sides
    const race = (() => {
      const all = new T.Group(); all.visible = false; scene.add(all); const ink = '#17110c', gold = '#f4c257', pale = '#f4ead8';
      const paint = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; const m = new T.CanvasTexture(k); m.encoding = T.sRGBEncoding; m.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy()); const x = k.getContext('2d'); f(x, w, h); return [m, () => { f(x, w, h); m.needsUpdate = true; }]; };
      const words = (x, t, cx, cy, size, col, wide) => { x.fillStyle = col; x.font = `900 ${size}px Archivo, Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, cx, cy + size * .05, wide); };
      const checks = (x, x0, y0, w, h, n) => { const q = h / n; for (let j = 0; j < n; j++) for (let i = 0; i * q < w; i++) { x.fillStyle = (i + j) % 2 ? ink : pale; x.fillRect(x0 + i * q, y0 + j * q, Math.min(q, w - i * q) + .5, q + .5); } };
      const mark = new Image(); let ready = false;
      const logo = (x, cx, cy, w, col) => { const h = w / 6.065; if (!ready) return words(x, 'DIRTSCULPT', cx, cy, h * .9, col, w); const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); const y = k.getContext('2d'); y.drawImage(mark, 0, 0, w, h); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, w, h); x.drawImage(k, cx - w / 2, cy - h / 2); };
      const art = [
        paint(1024, 224, (x, w, h) => { x.fillStyle = gold; x.fillRect(0, 0, w, h); checks(x, 0, 0, 150, h, 4); checks(x, w - 168, 0, 168, h, 4); words(x, 'START', w / 2, h / 2, 170, ink, 660); }),
        paint(1024, 224, (x, w, h) => { x.fillStyle = gold; x.fillRect(0, 0, w, h); checks(x, 0, 0, 150, h, 4); checks(x, w - 168, 0, 168, h, 4); words(x, 'FINISH', w / 2, h / 2, 170, ink, 660); }),
        paint(1024, 330, (x, w, h) => { x.fillStyle = ink; x.fillRect(0, 0, w, h); x.fillStyle = gold; x.fillRect(0, 0, w, 20); x.fillRect(0, h - 20, w, 20); logo(x, w / 2, h / 2, 900, pale); }),
        paint(1024, 64, (x, w, h) => { x.fillStyle = gold; x.fillRect(0, 0, w, h); checks(x, 0, 0, 128, h, 2); checks(x, 512, 0, 128, h, 2); logo(x, 320, h / 2, 300, ink); logo(x, 832, h / 2, 300, ink); }),
        paint(256, 160, (x, w, h) => { x.fillStyle = ink; x.fillRect(0, 0, w, h); x.strokeStyle = gold; x.lineWidth = 30; for (const o of [44, 112, 180]) { x.beginPath(); x.moveTo(o, 24); x.lineTo(o + 46, h / 2); x.lineTo(o, h - 24); x.stroke(); } })
      ];
      mark.onload = () => { ready = mark.naturalWidth > 0; for (const a of art) a[1](); }; mark.src = 'img/logo.svg'; document.fonts?.load('900 40px Archivo').then(() => art.forEach(a => a[1]())).catch(() => {});
      const vinyl = (m, o) => new T.MeshStandardMaterial({map: m, roughness: .7, side: T.DoubleSide, ...o}), metal = new T.MeshStandardMaterial({color: 0x5b5a58, roughness: .45, metalness: .5}), wood = new T.MeshStandardMaterial({color: 0xd9cdb8, roughness: .8});
      const bar = (g, w, h, d, x, y, z, m = metal) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
      const arch = n => { const g = new T.Group(), sign = new T.Mesh(new T.PlaneGeometry(3.3, .72), vinyl(art[n][0])); for (const k of [-1, 1]) { for (const o of [-.09, .09]) bar(g, .05, 2.75, .05, k * 1.55 + o, 1.2, 0); for (let y = .1; y < 2.5; y += .3) { const b = bar(g, .03, .34, .03, k * 1.55, y, 0); b.rotation.z = .6 * (Math.round(y / .3) % 2 ? 1 : -1); } bar(g, .5, .08, .5, k * 1.55, -.06, 0); }
        bar(g, 3.3, .05, .05, 0, 1.86, 0); bar(g, 3.3, .05, .05, 0, 2.56, 0); sign.position.set(0, 2.21, .06); sign.castShadow = true; g.add(sign); all.add(g); return g; };
      const start = arch(0), finish = arch(1), lamps = [0xff3322, 0xffb020, 0xffb020, 0x48e05a].map((c, i) => { const m = new T.Mesh(new T.SphereGeometry(.075, 14, 10), new T.MeshStandardMaterial({color: new T.Color(c).multiplyScalar(.3), emissive: c, emissiveIntensity: .08, roughness: .4})); m.position.set(1.98, 1.5 - i * .21, .1); start.add(m); return m; });
      bar(start, .24, .94, .1, 1.98, 1.185, 0, new T.MeshStandardMaterial({color: 0x17110c, roughness: .6})); bar(start, .05, 1, .05, 1.98, .3, 0);
      // tape between stakes
      const MAX = 1200, tapeG = new T.BufferGeometry(); tapeG.setAttribute('position', new T.BufferAttribute(new Float32Array(MAX * 6), 3)); tapeG.setAttribute('normal', new T.BufferAttribute(new Float32Array(MAX * 6).map((_, i) => i % 3 === 2 ? 1 : 0), 3)); tapeG.setAttribute('uv', new T.BufferAttribute(new Float32Array(MAX * 4), 2));
      { const q = []; for (let i = 0; i < MAX - 1; i++) q.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); tapeG.setIndex(q); } art[3][0].wrapS = T.RepeatWrapping;
      const tape = new T.Mesh(tapeG, vinyl(art[3][0])); tape.frustumCulled = false; tape.castShadow = true; all.add(tape);
      const stakes = new T.InstancedMesh(new T.CylinderGeometry(.022, .022, .95, 6), wood, 130); stakes.frustumCulled = false; stakes.castShadow = true; all.add(stakes);
      const NX = 16, NZ = 7, signs = Array.from({length: 24}, () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1, NX, NZ), vinyl(art[2][0], {polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4})); m.frustumCulled = false; m.receiveShadow = true; all.add(m); return m; });
      const arrows = Array.from({length: 24}, () => { const g = new T.Group(), p = new T.Mesh(new T.PlaneGeometry(.62, .39), vinyl(art[4][0])); p.position.set(0, .86, .03); p.castShadow = true; bar(g, .05, 1.1, .04, 0, .45, 0, wood); g.add(p); all.add(g); return g; });
      const ground = (X, Z) => { const st = xs[1] - xs[0], u = Math.max(0, Math.min(xs.length - 1.001, (X - xs[0]) / st)), i = u | 0; let j = 0; while (j < zs.length - 2 && zs[j + 1] < Z) j++; const f = Math.max(0, Math.min(1, (Z - zs[j]) / (zs[j + 1] - zs[j]))), at = q => { const o = (q * M.nx + i) * 3 + 1; return M.pos[o] + (M.pos[o + 3] - M.pos[o]) * (u - i); }; return at(j) * (1 - f) + at(j + 1) * f; };
      let up = 0;
      // everything stands on the dirt as it is right now, so it moves when the course is sculpted
      function place(s) {
        const W = s.W / s.px, L = s.L / s.px, P = tapeG.attributes.position.array, V = tapeG.attributes.uv.array, Z = -1.5, gap = 2.4, x0 = s.play ? 0 : -1, x1 = Math.min(L + 1, x0 + gap * 129), n = Math.min(MAX, Math.ceil((x1 - x0) / (gap / 8)) + 1); let along = 0, py = 0;
        for (let i = 0; i < n; i++) { const x = x0 + i * gap / 8, a = x0 + Math.floor(i / 8) * gap, f = i % 8 / 8, y = (ground(a, Z) + (ground(a + gap, Z) - ground(a, Z)) * f), Y = Math.max(y + .72 - .07 * Math.sin(Math.PI * f), ground(x, Z) + .3); if (i) along += Math.hypot(gap / 8, Y - py); py = Y;
          for (const k of [0, 1]) { const o = (i * 2 + k) * 3; P[o] = x; P[o + 1] = Y - k * .15; P[o + 2] = Z + .03; V[(i * 2 + k) * 2] = along / 2.4; V[(i * 2 + k) * 2 + 1] = 1 - k; } }
        tapeG.setDrawRange(0, (n - 1) * 6); tapeG.attributes.position.needsUpdate = tapeG.attributes.uv.needsUpdate = true;
        for (let i = 0; i < 130; i++) { const x = x0 + i * gap; O.position.set(x, x <= x1 ? ground(x, Z) + .38 : -99, Z); O.rotation.set(0, 0, 0); O.scale.setScalar(1); O.updateMatrix(); stakes.setMatrixAt(i, O.matrix); } stakes.instanceMatrix.needsUpdate = true;
        // tops wide enough to carry a sign
        const tops = [], st = xs[1] - xs[0]; let from = -1; for (let i = 1; i < xs.length - 1; i++) { const flat = lane[i] - floor[i] > .5 && Math.abs(lane[i + 1] - lane[i - 1]) / (2 * st) < .3 && xs[i] > (s.play ? 15 : s.W > 1000 ? W * .4 : .3) && xs[i] < (s.play ? L - 11 : W - .3); if (flat && from < 0) from = i; if (!flat && from >= 0) { const w = xs[i] - xs[from]; if (w > 1.15) tops.push([(xs[i] + xs[from]) / 2, Math.min(2.9, Math.max(1.9, w * 1.05))]); from = -1; } }
        signs.forEach((m, q) => { const t = tops[q]; m.visible = !!t; if (!t) return; const a = m.geometry.attributes.position, [X, w] = t; let k = 0; for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++, k++) { const x = X + (i / NX - .5) * w, z = 1.38 + j / NZ * w * .30; a.setXYZ(k, x, ground(x, z) + .045, z); } a.needsUpdate = true; m.geometry.computeVertexNormals(); });
        arrows.forEach((g, q) => { const t = tops[q], x = t ? t[0] - 4.4 : 0; g.visible = !!t && x > (s.play ? 8 : .4); if (g.visible) g.position.set(x, ground(x, -1.95), -1.95); });
        const a = s.play ? Dirt.gate : -99, b = s.play ? L - 9 : W < 16 ? 1.95 : W * .87; start.position.set(a, Math.max(ground(a - 1.55, -1.9), ground(a + 1.55, -1.9)), -1.9); finish.position.set(b, Math.max(ground(b - 1.55, -1.9), ground(b + 1.55, -1.9)), -1.9); start.visible = !!s.play;
      }
      let sum = null;
      return (s, dt, now) => {
        const on = s.kind === 'race'; up = dt < 0 ? +on : Math.max(0, Math.min(1, up + (on ? 1 : -1.6) * dt * 2.2)); all.visible = up > .01; if (!all.visible) { sum = null; return; }
        if (on && sum !== now + '|' + sig) { sum = now + '|' + sig; place(s); }
        const e = up * up * (3 - 2 * up); all.scale.set(1, e, 1); all.position.y = M.gy * .9 * (1 - e);
        const go = !s.play || s.r.x > 2.6 * s.px; lamps.forEach((m, i) => { m.material.emissiveIntensity = (i === 3) === go ? 1.1 : .04; });
      };
    })();

    // ---- one frame
    const tint = new T.Vector3(), haze = new T.Color();
    let quality = 1, was = 0, frames = 0, slow = 0, last = 0, good = 0, pave = 0, prev = '';
    function frame(t) {
      const s = Dirt.now(); if (!s.W) return;
      const size = `${s.W}|${s.H}|${s.L}|${s.px}|${s.base}`; let dirty = false; if (size !== sig) { sig = size; layout(s); dirty = true; }
      const first = !prev, ease = prev ? 1 - Math.exp(-Math.min(.5, Math.max(0, t - was)) * 5) : 1; was = t; U.uPave.value += ((s.kind === 'pump' ? 1 : 0) - U.uPave.value) * ease;
      const mud = DIRT[s.soil]; tint.set(...mud.tint); U.uTint.value.lerp(tint, ease * .6 + (ease === 1 ? .4 : 0)); U.uMix.value += (mud.mix - U.uMix.value) * (ease === 1 ? 1 : ease * .6); haze.set(mud.chip).multiplyScalar(.72);
      const w = s.kind === 'trail' ? 1 : 0; if (Math.abs(w - woods) > .004) { woods = Math.abs(w - woods) < .02 ? w : woods + (w - woods) * ease; dirty = true; M.was = null; } U.uWoods.value = woods; prev = s.kind;
      let sum = 0; for (let i = 0; i < s.h.length; i++) sum += s.h[i] * (1 + (i % 7) * .31); if (dirty || Math.abs(sum - (G ?? 1e9)) > .3) { G = sum; mould(s); }
      race(s, first ? -1 : ease ? Math.min(.1, -Math.log(1 - Math.min(.99, ease)) / 5) : 0, G);
      U.uTime.value = t;
      // look where the game's camera looks, and keep the sun's shadows around it
      const cx = s.cam.x / s.px, cy = s.cam.y / s.px, mid = s.W / s.px / 2 + cx; cam.position.x = mid; cam.position.y = M.eye + cy;
      const snap = Math.round(mid * 8) / 8; sun.target.position.set(snap, M.gy * .6, 0); sun.position.set(snap - 15, M.gy * .6 + 8.2, 8.5); sun.target.updateMatrixWorld();
      for (const [f, at] of flags) { f.visible = !!s.play && s.kind !== 'race'; if (s.play) { const x = at < 0 ? s.L / s.px + at : at, i = Math.max(0, Math.min(xs.length - 1, Math.round((x - xs[0]) / (xs[1] - xs[0])))); f.position.set(x, floor[i], -1.75); f.children[1].rotation.y = Math.sin(t * 2.1 + at) * .22; } }
      rig.visible = !!crew && s.r.y < s.H + 200; if (crew) crew(s);
      dust.forEach((m, i) => { const p = s.puffs[s.puffs.length - 1 - i]; m.visible = !!p; if (!p) return; m.material.color.copy(haze); const k = 1.25 - p.l; m.position.set(p.x / s.px, (s.H - p.y) / s.px + k * .35, p.z * .7 + .2); m.scale.setScalar(.15 + k * .95); m.material.opacity = p.l * .34; });
      flecks.forEach((m, i) => { const q = s.motes[i]; if (!q) return; m.position.set(cx + ((q[0] + t * 9 * q[2]) % s.W) / s.px, cy + (s.H - q[1] - Math.sin(t * .7 + q[3]) * 8) / s.px, 1); m.scale.setScalar(.035 * q[2]); });
      gl.render(scene, cam);
      // if a device cannot keep up, draw fewer pixels
      // (one stutter while things load does not count, and a device that catches up gets its sharp picture back)
      const now = performance.now(); if (dirty) frames = slow = 0; else if (last && now - last < 120) { frames++; slow += now - last; if (frames === 90) { const ms = slow / 90, q = quality; if (ms > 32) { quality = Math.max(.55, quality * .8); good = -4; } else if (ms < 19 && quality < 1 && ++good > 2) { quality = Math.min(1, quality * 1.2); good = 0; } if (q !== quality) sharp(s); frames = slow = 0; } } last = now;
    }
    // The card gave up: show the simple drawing, and try once more with a lighter picture
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); Dirt.paint(null); cv.remove(); gl.dispose(); note('the graphics card stopped, bringing the 3D picture back');
      // phones do this when a tab goes to the back: wait until the page is in front again, then start over with a lighter picture
      const back = () => { if (document.visibilityState !== 'visible') return document.addEventListener('visibilitychange', back, {once: true}); if (++tries <= 6) setTimeout(() => begin(1), 700 * tries); }; back(); });
    frame(performance.now() / 1000); if (gl.getContext().isContextLost()) return;
    flat.after(cv); Dirt.paint(frame); if (light) note(''); requestAnimationFrame(() => { cv.classList.add('on'); cv.style.opacity = 1; });
  }
})();
