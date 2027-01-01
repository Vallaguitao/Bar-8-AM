// Scroll engine for the homepage.
// One smoothed scroll value drives every effect, and only transform/opacity change.

export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const ease = (t) => t * t * (3 - 2 * t);

const root = document.documentElement;
const jobs = [];
const layouts = [];
let y = window.scrollY;
let last = 0;
let raf = 0;

function tick(now) {
  const dt = Math.min(50, now - last);
  last = now;
  const gap = window.scrollY - y;
  // Follow the scroll softly, but go straight there after a far jump instead of replaying everything in between.
  const direct = still || Math.abs(gap) < 0.3 || Math.abs(gap) > window.innerHeight * 1.5;
  y = direct ? window.scrollY : y + gap * (1 - Math.exp(-dt / 90));
  for (const job of jobs) job(y);
  raf = y === window.scrollY ? 0 : requestAnimationFrame(tick);
}

function wake() {
  if (raf) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}

function measure() {
  for (const layout of layouts) layout();
  wake();
}

export const pageTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// For anything else that follows the scroll: layout() measures, draw(position) paints.
export function follow(layout, draw) {
  layouts.push(layout);
  jobs.push(draw);
}

// Runs draw(progress) from 0 to 1 while a tall section scrolls past its pinned stage.
export function scene(section, draw) {
  const stage = section.firstElementChild;
  const nav = document.querySelector('.route');
  let top = 0;
  let length = 1;
  layouts.push(() => {
    top = pageTop(section);
    // The scene and the gold line fill one screen. Their heights stay the same when a phone hides its address bar; the window's does not.
    length = Math.max(1, section.offsetHeight - stage.offsetHeight - nav.offsetHeight);
  });
  jobs.push((pos) => draw(clamp((pos - top) / length)));
}

// Text that fades in and out at set points: data-in="0.2" data-out="0.4".
export function captions(stage, fade = 0.07) {
  const items = [...stage.querySelectorAll('[data-in]')].map((el) => ({
    el,
    from: Number(el.dataset.in),
    to: Number(el.dataset.out),
  }));
  return (p) => {
    for (const { el, from, to } of items) {
      const enter = from <= 0 ? 1 : ease(span(p, from, from + fade));
      const leave = to >= 1 ? 0 : ease(span(p, to - fade, to));
      const shown = enter * (1 - leave);
      el.style.opacity = shown.toFixed(3);
      el.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
      el.style.transform = `translate3d(0, ${((1 - enter) * 40 - leave * 40).toFixed(1)}px, 0)`;
    }
  };
}

// Parallax: data-drift is how many pixels the item moves across one screen.
function drift() {
  const items = [...document.querySelectorAll('[data-drift]')].map((el) => ({
    el,
    box: el.closest('.drink'),
    amount: Number(el.dataset.drift),
    middle: 0,
  }));
  layouts.push(() => {
    for (const item of items) item.middle = pageTop(item.box) + item.box.offsetHeight / 2;
  });
  jobs.push((pos) => {
    const view = window.innerHeight;
    for (const { el, middle, amount } of items) {
      const offset = (middle - pos - view / 2) / view;
      if (Math.abs(offset) < 1.2) el.style.transform = `translate3d(0, ${(offset * amount).toFixed(1)}px, 0)`;
    }
  });
}

// The gold line that "pours" down through the best sellers.
function goldLine() {
  const line = document.querySelector('.gold-line');
  if (!line) return;
  const section = line.parentElement;
  let top = 0;
  let height = 1;
  layouts.push(() => {
    top = pageTop(section);
    height = section.offsetHeight;
  });
  jobs.push((pos) => {
    const p = clamp((pos + window.innerHeight * 0.62 - top) / height);
    line.style.transform = `scaleY(${p.toFixed(4)})`;
  });
}

function reveal() {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        seen.unobserve(entry.target);
      }
    },
    { threshold: 0.25 },
  );
  document.querySelectorAll('.reveal').forEach((el) => seen.observe(el));
}

export function start() {
  if (!still) {
    root.classList.add('motion');
    drift();
    goldLine();
    reveal();
  }
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  void document.fonts?.ready.then(measure);
  measure();
}
