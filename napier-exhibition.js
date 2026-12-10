/* ============================================================
   napier-exhibition.js — the Napier project page only.

   ① The nav stays hidden over the hero and appears once it has mostly scrolled away
     (the same behaviour as the home page).
   ② The journey: whichever stop is in the middle of the screen becomes "active",
     and the dot with the same number lights up on the pinned floor plan.
   ③ The 3D rod box in Prototype 01, loaded only when you get near it.

   Both use IntersectionObserver: the browser tells us when an element crosses a line,
   instead of us measuring positions on every scroll event.
   ============================================================ */


/* ① NAV ------------------------------------------------------ */
const nxNav = document.querySelector('[data-nav]');
const nxHero = document.querySelector('[data-nx-hero]');

if (nxNav && nxHero) {
  new IntersectionObserver(
    ([entry]) => nxNav.classList.toggle('is-visible', !entry.isIntersecting),
    { threshold: 0.4 }   // nav appears once less than 40% of the hero is still on screen
  ).observe(nxHero);
} else if (nxNav) {
  nxNav.classList.add('is-visible');
}

/* The hero montage plays only while it is on screen, and not at all for people who
   ask their system for reduced motion (they see the poster frame, the original rods). */
const nxVideo = nxHero && nxHero.querySelector('video');
if (nxVideo) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    nxVideo.removeAttribute('autoplay');
    nxVideo.pause();
  } else {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) nxVideo.play().catch(() => {});
      else nxVideo.pause();
    }).observe(nxHero);
  }
}


/* ② JOURNEY --------------------------------------------------
   rootMargin shrinks the "viewport" the observer watches to a thin band across the
   middle of the screen (45% cut off at the top, 45% at the bottom). A stop counts as
   active while it overlaps that band — i.e. while it is the one you are reading.
   ------------------------------------------------------------ */
const journey = document.querySelector('.nx-journey');

if (journey) {
  const stops = journey.querySelectorAll('.nx-stop');
  const dots = journey.querySelectorAll('.nx-dot');

  function activate(n) {
    stops.forEach((s) => s.classList.toggle('is-active', s.dataset.stop === n));
    dots.forEach((d) => d.classList.toggle('is-active', d.dataset.stop === n));
  }

  const stopObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => { if (e.isIntersecting) activate(e.target.dataset.stop); });
    },
    { rootMargin: '-45% 0px -45% 0px' }
  );

  stops.forEach((s) => stopObserver.observe(s));
  activate('1');
  journey.classList.add('is-live');   // only now does the CSS dim the other stops

  /* The plan should let go exactly when stop 09's number reaches the plan's top edge.
     CSS makes the last stop at least as tall as the plan, which is enough when its
     content is short. Now that the stops are wider, the 09 render can make that stop
     taller than the plan, and the plan would stay pinned too long. A sticky element
     stops when its margin box reaches the end of its column, so a bottom margin of
     exactly the overflow makes it let go earlier, at the right moment. */
  const plan = journey.querySelector('.nx-plan');
  const last = stops[stops.length - 1];
  const lastNum = last && last.querySelector('.nx-stop__num');
  const desktop = window.matchMedia('(min-width: 901px)');

  function fitRelease() {
    plan.style.marginBottom = '0px';
    if (!desktop.matches) return;
    const fromNumToEnd = last.getBoundingClientRect().bottom - lastNum.getBoundingClientRect().top;
    const extra = fromNumToEnd - plan.getBoundingClientRect().height;
    if (extra > 0) plan.style.marginBottom = extra + 'px';
  }

  if (plan && lastNum) {
    new ResizeObserver(fitRelease).observe(last);
    window.addEventListener('resize', fitRelease);
    fitRelease();
  }
}



/* ③ 3D ROD BOX -----------------------------------------------
   three.js is about 550 KB, so nothing is downloaded until the stage is within
   400px of the screen. import() fetches the module at that moment, not on page load.

   The model has four states — packed, unpacking, open, packing — and tells us each
   time it changes. The hint line and the button follow it.
   ------------------------------------------------------------ */
const rodStage = document.querySelector('[data-rodbox]');

if (rodStage) {
  const hint = document.querySelector('[data-rodbox-hint]');
  const toggle = document.querySelector('[data-rodbox-toggle]');
  const caption = document.querySelector('[data-rodbox-caption]');
  let box = null;

  // The same words the screens version used
  const HINTS = {
    packed: 'Double-tap the box to unpack it',
    unpacking: 'Unpacking…',
    open: 'Drag any piece  ·  double-tap to pack it up',
    packing: 'Packing…',
  };

  function show(state) {
    hint.textContent = HINTS[state];
    toggle.textContent = state === 'open' || state === 'packing' ? 'Pack up' : 'Unpack';
    toggle.disabled = state === 'unpacking' || state === 'packing';   // mid-animation
  }

  const loader = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    loader.disconnect();   // load once
    hint.textContent = 'Opening the box…';
    try {
      const { mountRodBox } = await import('./napier-exhibition/rodbox.js');
      box = await mountRodBox(rodStage, { onStateChange: show });
      show(box.state);
      toggle.hidden = false;
    } catch (err) {
      console.error(err);
      hint.textContent = '';
      caption.textContent = 'This browser could not draw the 3D model (WebGL is unavailable).';
    }
  }, { rootMargin: '400px 0px' });
  loader.observe(rodStage);

  toggle.addEventListener('click', () => {
    if (!box) return;
    if (box.state === 'packed') box.unpack();
    else if (box.state === 'open') box.pack();
  });
}
