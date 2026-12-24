// The drone flight behind the opening screen, and the logo that rises out of the dirt in front of it.
const Sky = (() => {
  const v = document.getElementById('sky'), hero = document.querySelector('.hero'), rise = document.getElementById('rise');
  const btn = document.getElementById('still'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const upright = matchMedia('(orientation: portrait)'), CRUISE = .7, SURGE = 2.4;
  let halted = calm || navigator.connection?.saveData, timer = 0, seen = true;

  // two cuts of the flight: a tall one for an upright phone, the wide one for everything else. Turning the phone swaps them mid-flight
  const cut = () => upright.matches ? 'video/hero-tall.mp4' : 'video/hero.mp4', poster = () => { v.poster = upright.matches ? 'img/hero-poster-tall.jpg' : 'img/hero-poster.jpg'; };
  v.muted = true; poster();
  upright.addEventListener('change', () => {
    poster(); if (!v.src) return; const t = v.currentTime; v.src = cut(); v.addEventListener('loadedmetadata', () => { v.currentTime = t; }, {once: true}); if (!halted && seen) play();
  });
  const play = () => { if (!v.src) v.src = cut(); v.defaultPlaybackRate = v.playbackRate = CRUISE; v.play().catch(() => {}); };
  const label = () => { btn.classList.toggle('stopped', !!halted); btn.setAttribute('aria-label', halted ? 'Play the background video' : 'Pause the background video'); };
  btn.onclick = () => { halted = !halted; halted ? v.pause() : play(); label(); };
  const watch = new IntersectionObserver(e => { seen = e[0].isIntersecting; if (!seen) v.pause(); else if (!halted) play(); }); watch.observe(hero);
  label();

  // Each pick flies the drone forward, then it settles back to a cruise
  function surge() {
    if (halted || !seen) return;
    clearInterval(timer); let t = 0; v.playbackRate = SURGE;
    timer = setInterval(() => { t += .05; const k = Math.max(0, 1 - Math.max(0, t - .9) / 1.1); v.playbackRate = CRUISE + (SURGE - CRUISE) * k * k; if (!k) clearInterval(timer); }, 50);
  }

  function open() {
    let been = false; try { been = sessionStorage.getItem('ds-opened'); sessionStorage.setItem('ds-opened', 1); } catch {}
    if (calm || been || scrollY > 40 || location.hash) { rise.remove(); return; }
    rise.style.bottom = `${hero.offsetHeight - Math.min(hero.offsetHeight, innerHeight) * .72}px`; // the logo stands on the flat dirt line
    hero.classList.add('opening'); Dirt.set('away', true);
    const waits = []; let over = false;
    const later = (f, ms) => waits.push(setTimeout(f, ms));
    const end = quick => {
      if (over) return; over = true; waits.forEach(clearTimeout);
      for (const n of ['pointerdown', 'keydown', 'wheel', 'touchmove']) removeEventListener(n, skip);
      hero.classList.remove('opening'); Dirt.set('all');
      const a = rise.getBoundingClientRect(), b = document.querySelector('header img').getBoundingClientRect();
      if (quick) { rise.remove(); return; }
      rise.style.zIndex = 5;
      rise.animate([{transform: 'none', opacity: 1}, {transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`, opacity: 1, offset: .92}, {transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width})`, opacity: 0}], {duration: 1000, easing: 'cubic-bezier(.6,0,.2,1)'}).onfinish = () => rise.remove();
    };
    const skip = () => end(true);
    for (const n of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(n, skip, {passive: true});
    let begun = false; const begin = () => { if (begun) return; begun = true; later(() => { hero.classList.add('up'); Dirt.set('flat'); }, 1500); later(() => end(false), 5600); };
    v.addEventListener('playing', begin, {once: true}); later(begin, 2500);
  }
  return {surge, open};
})();
