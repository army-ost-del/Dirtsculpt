{
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const keys = Object.keys(TERRAIN), img = f => `img/${f}.webp`;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const me = {who: '', terrain: 'all', near: ''};  // what the visitor told us in the opening
  const opts = (o, blank, last) => (last ? '' : `<option value="">${blank}</option>`) + Object.entries(o).map(([k, v]) => `<option value="${k}">${v}</option>`).join('') + (last ? `<option value="">${blank}</option>` : '');
  const names = Object.fromEntries(keys.map(k => [k, TERRAIN[k].name]));

  $('tabs').innerHTML = keys.map(k => `<button type="button" data-k="${k}">${names[k]}</button>`).join('');
  $('area').innerHTML = opts(AREA, 'Everywhere');
  $('p-w').innerHTML = opts(WHO, 'Not sure yet', true);
  $('p-t').innerHTML = keys.slice(1).map(k => `<option value="${k}">${names[k]}</option>`).join('') + '<option value="all">Not sure yet</option>';

  /* The opening: three picks, then a setup menu that stays editable */
  const ASK = [
    {key: 'who', q: 'Who are we sculpting for?', list: {...WHO, '': 'Just looking around'},
     name: 'Golden hour at Woodward', line: 'You’re flying over DirtSculpt’s new skills park lines at Woodward, Pennsylvania. Three quick picks sculpt the rest of this page around your project.'},
    {key: 'terrain', q: 'What do you want to ride?', list: {pump: names.pump, jump: names.jump, trail: names.trail, park: names.park, race: names.race, all: 'A bit of everything'},
     name: 'Pick your terrain', line: 'The dirt below sculpts itself into whatever you point at.'},
    {key: 'near', q: 'Where’s the site?', list: {...AREA, '': 'Not sure yet'},
     name: 'Almost there', line: 'Work in the same area moves to the front, and the dirt changes color with the place.'}
  ];
  let at = 0;
  const plate = (n, l) => { $('tname').textContent = n; $('tline').textContent = l; };
  function step(i, focus) {
    at = i; const done = i >= ASK.length, a = ASK[i];
    $('tgo').textContent = done ? 'See your matches' : 'Skip to the work';
    $('menu').classList.toggle('done', done); $('tplan').hidden = !done; $('hint').classList.toggle('gone', done); $('top3').innerHTML = '';
    if (done) {
      $('menu').innerHTML = `<div id="ask">Your sculpt</div>` + [['who', 'For', opts(WHO, 'Everyone')], ['terrain', 'Terrain', keys.map(k => `<option value="${k}">${names[k]}</option>`).join('')], ['near', 'Where', opts(AREA, 'Anywhere')]]
        .map(([k, l, o]) => `<div class="step set"><label for="s-${k}">${l}</label><button type="button" data-d="-1" aria-label="Previous">◀</button><select id="s-${k}" data-key="${k}">${o}</select><button type="button" data-d="1" aria-label="Next">▶</button></div>`).join('') + '<div class="mini"><button data-go="0">Start over</button></div>';
      for (const k in me) $('s-' + k).value = me[k];
      summary();
    } else {
      $('menu').innerHTML = `<div id="ask">${a.q}<span>${i + 1} of ${ASK.length}</span></div>` + Object.entries(a.list).map(([k, v]) => `<button class="opt" data-v="${k}">${v}</button>`).join('') + (i ? `<div class="mini"><button data-go="${i - 1}">Back</button></div>` : '');
      plate(a.name, a.line);
      if (focus !== 'key' && a.key !== 'terrain') $('menu').querySelector('.opt').classList.add('lit');
    }
    if (focus) (focus === 'key' ? $('menu').querySelector('.opt,select') : $('menu')).focus({preventScroll: true});
  }
  function summary() {
    const T = TERRAIN[me.terrain], best = ranked().filter(b => b.ph).slice(0, 3);
    plate(T.name, T.line);
    $('top3').innerHTML = best.map(b => `<button data-i="${b.i}">${esc(b.n)}</button>`).join('');
  }
  function apply() {
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === me.terrain));
    const T = TERRAIN[me.terrain];
    $('facts').innerHTML = [['Good fit for', T.who], ['Made from', T.made], ['What you get', T.get]].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('');
    $('p-t').value = me.terrain; $('p-w').value = me.who;
    builds(); mail();
  }
  $('menu').addEventListener('click', e => {
    const o = e.target.closest('.opt'), g = e.target.closest('[data-go]');
    if (g) return step(+g.dataset.go, e.detail ? 'point' : 'key');
    if (!o) return;
    const key = ASK[at].key; me[key] = o.dataset.v;
    if (key === 'terrain') Dirt.set(me.terrain); if (key === 'near') Dirt.soil(soilFor(me.near));
    Sky.surge(); apply(); step(at + 1, e.detail ? 'point' : 'key');
  });
  $('menu').addEventListener('change', e => { const k = e.target.dataset.key; if (!k) return; me[k] = e.target.value; if (k === 'terrain') Dirt.set(me.terrain); if (k === 'near') Dirt.soil(soilFor(me.near)); Sky.surge(); apply(); summary(); });
  $('menu').addEventListener('keydown', e => {
    const o = e.target.closest('.opt'), d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (!o || !d) return;
    e.preventDefault(); const all = [...$('menu').querySelectorAll('.opt')]; all[(all.indexOf(o) + d + all.length) % all.length].focus();
  });
  // Pointing at a terrain previews it in the dirt
  let shown = 'all';
  const peek = e => {
    const o = e.target.closest?.('.opt'); if (!o) return;
    $('menu').querySelector('.lit')?.classList.remove('lit');
    if (ASK[at]?.key === 'near') Dirt.soil(soilFor(o.dataset.v));
    if (ASK[at]?.key !== 'terrain' || o.dataset.v === shown) return;
    shown = o.dataset.v; Dirt.set(shown); plate(names[shown], TERRAIN[shown].line);
  };
  $('menu').addEventListener('mouseover', peek); $('menu').addEventListener('focusin', peek);
  $('top3').addEventListener('click', e => { const i = e.target.dataset.i; if (i) open(BUILDS[i]); });
  const pick = k => { me.terrain = k; Dirt.set(k); apply(); if (at >= ASK.length) { $('s-terrain').value = k; summary(); } };
  $('tabs').addEventListener('click', e => { const k = e.target.dataset.k; if (k) pick(k); });
  Dirt.onEdit(on => { $('reset').hidden = !on; $('hint').hidden = on; });
  $('reset').onclick = () => Dirt.set(me.terrain);
  $('over').onclick = () => { step(ASK.length); scrollTo(0, 0); };

  /* Builds */
  const has = b => me.terrain === 'all' || b.t.includes(me.terrain);
  const score = b => (me.near && b.area === me.near ? 3 : 0) + (me.who && b.w.includes(me.who) ? 2 : 0);
  const ranked = () => BUILDS.map((b, i) => ({...b, i})).filter(has).sort((a, b) => score(b) - score(a) || (me.who || me.near ? 0 : (a.big || 9) - (b.big || 9)) || b.s - a.s);
  const why = b => [me.near && b.area === me.near && 'In your area', me.who && b.w.includes(me.who) && WHO[me.who]].filter(Boolean).join(', ');
  const FIRST = 6; let all = false;                // the best six first, everything else a tap away
  function builds() {
    const area = $('area').value, hit = ranked().filter(b => !area || b.area === area);
    const photos = hit.filter(b => b.ph), rest = hit.filter(b => !b.ph), order = all ? photos : photos.slice(0, FIRST), lead = all ? [0, 4, 2][order.length % 3] : 0; // big cards lead, so the rest fill rows of three
    $('grid').innerHTML = order.map((b, i) => `<button class="card${i < lead ? ' big' : ''}" data-i="${b.i}">
      <div class="ph"><img loading="lazy" src="${img(b.ph[0])}" alt="${esc(b.n)}">${b.v ? '<span class="n">Video</span>' : b.ph.length > 1 ? `<span class="n">${b.ph.length} photos</span>` : ''}</div>
      <h3>${esc(b.n)}</h3><p>${esc(b.p)}${b.y ? ', ' + esc(b.y.charAt(0).toLowerCase() + b.y.slice(1)) : ''}</p>${why(b) ? `<p class="why">${why(b)}</p>` : ''}</button>`).join('');
    $('list').innerHTML = rest.map(b => `<li><b>${esc(b.n)}</b><i>${esc(b.y)}</i><span>${esc(b.p)}. ${esc(b.d)}.${(b.l || []).map(l => ` <a href="${esc(l[1])}">${esc(l[0])}</a>`).join('')}</span></li>`).join('');
    $('also').hidden = !rest.length || !all && !!photos.length; const extra = hit.length - order.length; $('morerow').hidden = !all && !extra || all && hit.length <= FIRST && !rest.length || !photos.length; $('more').textContent = all ? 'Show fewer' : `Show all ${hit.length} projects`; $('more').setAttribute('aria-expanded', all); $('none').hidden = !!hit.length;
    $('count').textContent = !hit.length ? '' : extra > 0 && !all && photos.length ? (me.who || me.near ? `Your ${order.length} best matches of ${hit.length}` : `${order.length} of ${hit.length} projects`) : `${hit.length} project${hit.length > 1 ? 's' : ''}`; $('over').hidden = !(me.who || me.near);
  }
  $('more').onclick = () => { all = !all; builds(); if (!all) $('builds').scrollIntoView(); else $('grid').children[FIRST]?.focus({preventScroll: true}); };
  $('area').onchange = builds;
  $('clear').onclick = () => { $('area').value = ''; pick('all'); };
  $('grid').addEventListener('click', e => { const b = e.target.closest('.card'); if (b) open(BUILDS[b.dataset.i]); });

  /* Build details */
  const dlg = $('dlg'), gal = $('d-g');
  const spot = () => Math.round(gal.scrollLeft / (gal.clientWidth || 1));
  const tell = () => { $('d-c').textContent = `${spot() + 1} of ${gal.children.length}`; if (gal.matches('.whole')) $('d-m').textContent = gal.children[spot()]?.alt || ''; };
  const move = d => { const n = gal.children.length, i = (spot() + d + n) % n; gal.scrollTo({left: i * gal.clientWidth, behavior: calm.matches ? 'auto' : 'smooth'}); };
  function open(b, first = 0) {
    gal.classList.toggle('whole', !!b.alt); gal.innerHTML = b.ph.map((p, i) => `<img${b.alt ? ' loading="lazy"' : ''} src="${img(p)}" alt="${esc(b.alt ? b.alt[i] : `${b.n}, photo ${i + 1}`)}">`).join('');
    $('d-nav').hidden = b.ph.length < 2;
    $('d-n').textContent = b.n; $('d-m').textContent = [b.p, b.y, b.t.map(t => TERRAIN[t].name).join(', ')].filter(Boolean).join(' · ');
    $('d-d').textContent = b.d;
    $('d-l').innerHTML = (b.v ? `<button class="btn" data-v="${b.v}">Watch the video</button>` : '') + (b.l || []).map(l => `<a href="${esc(l[1])}">${esc(l[0])}</a>`).join('');
    dlg.showModal(); gal.scrollLeft = first * gal.clientWidth; dlg.scrollTop = 0; tell();
  }
  gal.addEventListener('scroll', tell, {passive: true});
  $('d-p').onclick = () => move(-1); $('d-f').onclick = () => move(1);
  dlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); } if (e.key === 'ArrowRight') { e.preventDefault(); move(1); } });
  $('d-x').onclick = () => dlg.close();
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); const v = e.target.dataset?.v; if (v) { dlg.close(); load(v, true); $('footage').scrollIntoView(); } });

  /* The photo rows: they roll on their own and hold still under a mouse, a finger or the keyboard. Drag either one, tap a photo to see it whole.
     Only the photos on screen and just outside it exist at any moment, so a long gallery stays light on a phone */
  {
    const reel = $('reel'), rows = [...reel.children], whole = {n: 'On the job', alt: GALLERY.map(p => p[3]), ph: GALLERY.map(p => 'gallery/' + p[0]), p: '', y: '', t: [], d: ''}, GAP = 10;
    let near = false, over = false, tabbed = false, rest = 0, stopped = calm.matches, grab = null, moved = 0, last = 0, raf = 0, wide = 0;
    const R = rows.map((el, k) => ({el, speed: k ? 30 : 38, x: 0, v: 0, on: new Map(), all: GALLERY.map((p, n) => ({n, p})).filter(e => e.n % 2 === k), total: 0}));
    const measure = () => { wide = reel.clientWidth; for (const r of R) { const h = r.el.clientHeight, was = r.total; let at = 0; for (const e of r.all) { e.at = at; e.w = Math.round(h * e.p[1] / e.p[2]); at += e.w + GAP; } r.total = at; if (was) r.x *= at / was; for (const b of r.on.values()) b.remove(); r.on.clear(); } };
    const make = e => { const b = document.createElement('button'), i = new Image(); b.type = 'button'; b.dataset.n = e.n; b.style.width = e.w + 'px'; i.alt = e.p[3]; i.draggable = false; i.decoding = 'async'; i.src = img('gallery/s/' + e.p[0]); b.append(i); return b; };
    const lay = r => {
      if (!r.total) return; r.x = (r.x % r.total + r.total) % r.total; const pad = Math.max(500, wide * .6);
      for (const e of r.all) {
        let at = e.at - r.x; if (at > r.total / 2) at -= r.total; if (at + e.w < -pad && at + r.total < wide + pad) at += r.total;
        const show = at + e.w > -pad && at < wide + pad; let b = r.on.get(e.n);
        if (show && !b) { b = make(e); r.on.set(e.n, b); const after = r.all.slice(r.all.indexOf(e) + 1).map(q => r.on.get(q.n)).find(Boolean); r.el.insertBefore(b, after || null); }
        if (show) b.style.transform = `translate3d(${at}px,0,0)`; else if (b) { b.remove(); r.on.delete(e.n); }
      }
    };
    const tick = t => {
      raf = 0; const dt = Math.min(.05, (t - last) / 1000 || 0), hold = stopped || over || tabbed || grab || t < rest || dlg.open; last = t;
      for (const r of R) { if (grab?.r !== r) { const go = hold ? 0 : r.speed; r.v += (go - r.v) * Math.min(1, dt * (Math.abs(r.v) > r.speed ? 3 : 9)); r.x += r.v * dt; } lay(r); }
      if (near) raf = requestAnimationFrame(tick);
    };
    const label = () => { $('roll').textContent = stopped ? 'Play' : 'Pause'; $('roll').setAttribute('aria-label', stopped ? 'Play the photo gallery' : 'Pause the photo gallery'); };
    new ResizeObserver(measure).observe(reel); measure();
    new IntersectionObserver(e => { near = e.at(-1).isIntersecting; if (near) { last = performance.now(); raf ||= requestAnimationFrame(tick); } }, {rootMargin: '400px 0px'}).observe(reel);
    reel.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = true; }); reel.addEventListener('pointerleave', () => { over = false; });
    reel.addEventListener('pointerdown', e => { const r = R.find(q => q.el.contains(e.target)); if (e.button || !r) return; grab = {r, id: e.pointerId, x: e.clientX, t: e.timeStamp}; moved = 0; r.v = 0; });
    addEventListener('pointermove', e => {
      if (grab?.id !== e.pointerId) return; const d = e.clientX - grab.x, r = grab.r; moved += Math.abs(d); if (moved > 6 && !reel.hasPointerCapture(e.pointerId)) { reel.classList.add('held'); reel.setPointerCapture(e.pointerId); }
      r.v = -d / Math.max(.008, (e.timeStamp - grab.t) / 1000); r.x -= d; grab.x = e.clientX; grab.t = e.timeStamp;
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (grab?.id !== e.pointerId) return; const r = grab.r; r.v = moved <= 6 || e.timeStamp - grab.t > 80 ? 0 : Math.max(-1600, Math.min(1600, r.v)); grab = null; reel.classList.remove('held'); if (e.pointerType !== 'mouse') rest = performance.now() + 3000; });       // a finger has no hover: a touch holds it for three seconds
    reel.addEventListener('wheel', e => { const r = R.find(q => q.el.contains(e.target)); if (r && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); r.x += e.deltaX; } }, {passive: false});
    reel.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; tabbed = true; const r = R.find(q => q.el.contains(e.target)); r.el.scrollLeft = reel.scrollLeft = 0; r.x = r.all.find(q => q.n === +e.target.dataset.n).at - 24; });
    reel.addEventListener('focusout', () => { tabbed = false; });
    reel.addEventListener('click', e => { const b = e.target.closest('button'); if (b && moved <= 6 || b && !e.detail) open(whole, +b.dataset.n); });
    $('roll').onclick = () => { stopped = !stopped; label(); }; label();
  }

  /* Footage. YouTube only plays inside a page on a real web address, so previews and local files link out instead. */
  const live = /^https?:$/.test(location.protocol) && self === top && !/claude/.test(location.hostname);
  const icon = '<svg viewBox="0 0 92 92" aria-hidden="true"><circle cx="46" cy="46" r="46"/><path d="M37 28l30 18-30 18z" fill="#110c08"/></svg>';
  function load(id, play) {
    const v = VIDEOS.find(x => x[0] === id), url = `https://www.youtube.com/watch?v=${id}`;
    document.querySelectorAll('#vids button').forEach(b => b.setAttribute('aria-current', b.dataset.v === id));
    $('now').innerHTML = `<b>${esc(v[1])}</b><span>${[v[3], v[2]].filter(Boolean).join(', ')}</span>${live ? '' : `<a href="${url}">Watch on YouTube</a>`}`;
    if (live && play) {
      $('screen').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&list=${UPLOADS}" title="${esc(v[1])}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    } else {
      $('screen').innerHTML = `<img src="${img('yt-' + id)}" alt="">` + (live ? `<button class="play" aria-label="Play ${esc(v[1])}">${icon}</button>` : `<a class="play" href="${url}" aria-label="Watch ${esc(v[1])} on YouTube">${icon}</a>`);
      if (live) $('screen').querySelector('button').onclick = () => load(id, true);
    }
  }
  $('vids').innerHTML = VIDEOS.map(v => `<li><button data-v="${v[0]}"><img loading="lazy" src="${img('yt-' + v[0])}" alt=""><div><b>${esc(v[1])}</b><span>${[v[2], v[3]].filter(Boolean).join(', ')}</span></div></button></li>`).join('');
  $('vids').addEventListener('click', e => { const b = e.target.closest('button'); if (b) load(b.dataset.v, true); });
  const tall = new ResizeObserver(() => $('vids').style.setProperty('--ph', $('screen').offsetHeight + 'px')); tall.observe($('screen'));

  /* Events & Partnerships: each one plays right in its card, one at a time */
  {
    const still = (b, v) => { b.innerHTML = `<img loading="lazy" src="${img('yt-' + v[0])}" alt="">` + (live ? `<button class="play" aria-label="Play ${esc(v[1])}">${icon}</button>` : `<a class="play" href="https://www.youtube.com/watch?v=${v[0]}" aria-label="Watch ${esc(v[1])} on YouTube">${icon}</a>`); };
    $('shows').innerHTML = EVENTS.map(v => `<li><div class="screen"></div><h3>${esc(v[1])}</h3><p>${esc(v[5])}</p><p class="by">${esc(v[4])}, ${v[3]}, ${v[2]}</p></li>`).join('');
    const all = [...$('shows').querySelectorAll('.screen')]; all.forEach((b, i) => still(b, EVENTS[i]));
    $('shows').addEventListener('click', e => {
      const b = e.target.closest('button.play')?.parentElement; if (!b) return; const v = EVENTS[all.indexOf(b)];
      all.forEach((o, i) => { if (o !== b && o.querySelector('iframe')) still(o, EVENTS[i]); });
      b.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${v[0]}?autoplay=1&rel=0&playsinline=1" title="${esc(v[1])}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    });
  }

  /* Press */
const cite = p => `<li><a href="${esc(p[3])}"><b>${esc(p[0])}</b><em>${esc(p[1])}</em><span>${p[2]}</span></a></li>`, lead = PRESS.filter(p => p[4]), others = PRESS.filter(p => !p[4]);
  $('press-top').innerHTML = lead.map(cite).join(''); $('press-list').innerHTML = others.map(cite).join(''); $('press').firstElementChild.textContent = `${others.length} more articles and podcasts`;
  $('story-more').onclick = e => { const open = $('line').classList.toggle('short') === false; $('longer').hidden = !open; e.target.textContent = open ? 'Show the short version' : 'See the full story'; e.target.setAttribute('aria-expanded', open); if (!open) $('roots').scrollIntoView(); };
  if (innerWidth < 700) $('peek').open = false;

  /* The slim bar: slides in once the opening is behind you, and marks the section you are in */
  const bar = $('bar'), stops = [...bar.querySelectorAll('a:not(.mark)')].map(a => [a, $(a.hash.slice(1))]);
  const follow = () => {
    const past = scrollY > document.querySelector('.hero').offsetHeight - 80; bar.classList.toggle('on', past); bar.inert = !past;
    const line = innerHeight * .35, end = scrollY + innerHeight > document.documentElement.scrollHeight - 40; let here = null;
    for (const [a, s] of stops) if (s.getBoundingClientRect().top < line) here = a; if (end) here = stops.at(-1)[0];
    for (const [a] of stops) a === here && past ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  };
  addEventListener('scroll', follow, {passive: true}); addEventListener('resize', follow); follow();

  /* Planner */
  const fields = ['p-j', 'p-s', 'p-n', 'p-l', 'p-m'], KEY = 'dirtsculpt-plan';
  function text() {
    const o = id => $(id).selectedOptions[0].text, v = id => $(id).value.trim();
    return ['Hi Dave,', '', 'I’d like to talk about sculpting something.', '', `Terrain: ${o('p-t')}`, `Who it’s for: ${o('p-w')}`, `The job: ${o('p-j')}`, `Timing: ${o('p-s')}`,
      (v('p-l') || me.near) && `Location: ${v('p-l') || AREA[me.near]}`, v('p-m') && `\n${v('p-m')}`, v('p-n') && `\n${v('p-n')}`].filter((x, i) => x || i < 4).join('\n');
  }
  function mail() {
    const t = text(); $('mail').textContent = t;
    $('send').href = `mailto:dave@dirtsculpt.com?subject=${encodeURIComponent('Sculpting inquiry: ' + $('p-t').selectedOptions[0].text)}&body=${encodeURIComponent(t)}`;
  }
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; for (const f of fields) if (s[f]) $(f).value = s[f]; } catch {}
  $('plan').addEventListener('input', () => { if ($('p-t').value !== me.terrain) pick($('p-t').value); if ($('p-w').value !== me.who) { me.who = $('p-w').value; apply(); if (at >= ASK.length) { $('s-who').value = me.who; summary(); } } mail(); try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(fields.map(f => [f, $(f).value])))); } catch {} });
  $('plan').addEventListener('submit', e => e.preventDefault());
  $('copy').onclick = async () => {
    let ok = true; try { await navigator.clipboard.writeText(text()); } catch { ok = false; getSelection().selectAllChildren($('mail')); }
    $('copy').textContent = ok ? 'Copied' : 'Selected, now copy'; setTimeout(() => { $('copy').textContent = 'Copy the text'; }, 2200);
  };

  /* Arrow steppers beside each select */
  document.addEventListener('click', e => {
    const b = e.target.closest('.step button'); if (!b) return;
    const s = b.parentNode.querySelector('select'), n = s.options.length;
    s.selectedIndex = (s.selectedIndex + +b.dataset.d + n) % n; s.dispatchEvent(new Event('input', {bubbles: true})); s.dispatchEvent(new Event('change', {bubbles: true}));
  });

  load(VIDEOS[0][0]); apply(); step(0);
  Sky.open();
}
