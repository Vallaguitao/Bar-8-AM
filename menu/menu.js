// The menu: the drink on the reading line steps into the light.
import { follow, pageTop, start, clamp, ease, still } from '../home/scroll.js';
import { goldRoute } from '../home/nav.js';

const spot = document.querySelector('.spot');
const lamp = spot.querySelector('.lamp');
const frames = [...spot.querySelectorAll('.frame')];
const words = spot.querySelector('.spot-words');
const items = [...document.querySelectorAll('.item')].map((el) => ({ el, photo: el.querySelector('img'), middle: 0 }));
const titles = [...document.querySelectorAll('.chapter-title')].map((el) => ({ el, middle: 0 }));

let lit = -1;
let front = 0;
let reading = 0;
let view = 1;
let timer = 0;

const load = (item) => {
  if (!item || item.ready) return;
  item.ready = new Image();
  item.ready.src = item.photo.src;
};

function photograph(item) {
  const next = frames[1 - front];
  const img = next.querySelector('img');
  img.src = item.photo.src;
  next.style.cssText = item.el.getAttribute('style');
  const show = () => {
    if (items[lit] !== item) return; // already scrolled on to another drink
    frames[front].classList.remove('is-on');
    next.classList.add('is-on');
    front = 1 - front;
  };
  img.decode().then(show, show);
}

function light(i) {
  if (i === lit) return;
  items[lit]?.el.classList.remove('is-lit');
  lit = i;
  const item = items[i];
  item.el.classList.add('is-lit');
  // Copy both languages; the page language decides which one shows.
  words.replaceChildren(...['.taste', '.facts'].map((part) => item.el.querySelector(part).cloneNode(true)));
  // During a fast scroll, wait until it settles instead of flashing every photo.
  clearTimeout(timer);
  timer = setTimeout(() => {
    photograph(item);
    for (const step of [1, 2, -1, 3]) load(items[i + step]);
  }, 70);
}

follow(
  () => {
    view = window.innerHeight;
    // Where the eye reads: the middle of the list beside the photo, or just below the photo on upright screens.
    const strip = spot.getBoundingClientRect();
    reading = strip.width < window.innerWidth * 0.9 ? view * 0.44 : strip.height + Math.max((view - strip.height) * 0.2, 80);
    for (const item of items) item.middle = pageTop(item.el) + item.el.offsetHeight / 2;
    // Measured from the category, because the title itself is moved below.
    for (const title of titles) title.middle = pageTop(title.el.parentElement) + title.el.offsetHeight / 2;
  },
  (pos) => {
    const eye = pos + reading;
    let best = 0;
    items.forEach(({ middle }, i) => { if (Math.abs(middle - eye) < Math.abs(items[best].middle - eye)) best = i; });
    if (!picked) light(best);
    // Between categories the last drink goes out completely, then the title lights up alone,
    // and the next drink only appears once the title has gone. DARK is the moment both are out.
    const DARK = 0.28; // distance from the middle of the screen, in screens
    let near = 1;
    for (const title of titles) {
      const off = (title.middle - pos) / view - 0.45;
      near = Math.min(near, Math.abs(off));
      const shown = ease(clamp((DARK - Math.abs(off)) / 0.16));
      if (shown === 0 && title.shown === 0) continue;
      title.shown = shown;
      title.el.style.opacity = shown.toFixed(3);
      // It drifts at half speed, so it seems to hang in the room while the list moves on.
      if (!still) title.el.style.transform = `translate3d(0, ${(-off * view * 0.5).toFixed(1)}px, 0) scale(${(0.94 + 0.06 * shown).toFixed(4)})`;
    }
    const glow = ease(clamp((near - DARK) / 0.14));
    lamp.style.opacity = glow.toFixed(3);
    lamp.classList.toggle('is-dark', glow === 0); // the next photo is swapped in unseen
  },
);

// Pointing at or tapping a drink lights it too, until the page scrolls again.
let picked = false;
window.addEventListener('scroll', () => { picked = false; }, { passive: true });
document.querySelector('.menu').addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse' || (!event.movementX && !event.movementY)) return;
  choose(event);
});
document.querySelector('.menu').addEventListener('click', choose);
function choose(event) {
  const i = items.findIndex(({ el }) => el.contains(event.target));
  if (i < 0) return;
  picked = true;
  light(i);
}

// Language switch. The choice is remembered for the next visit.
const root = document.documentElement;
const buttons = document.querySelectorAll('.switch button');
function speak(language) {
  root.lang = language;
  document.title = language === 'ja' ? 'Bar 8 AM - メニュー' : 'Bar 8 AM - Menu';
  document.querySelector('.badge').href = language === 'ja' ? 'about-jp.html' : 'about-en.html';
  for (const button of buttons) button.setAttribute('aria-pressed', button.value === language);
}
speak(root.lang);
document.querySelector('.switch').addEventListener('click', ({ target }) => {
  const language = target.closest('button')?.value;
  if (!language || language === root.lang) return;
  // The two languages have different line lengths, so keep the same drink at the same height.
  const { el } = items[lit];
  const height = el.getBoundingClientRect().top;
  const atTop = window.scrollY < 2;
  const settle = () => {
    if (!atTop) window.scrollTo({ top: pageTop(el) - height, behavior: 'instant' });
    window.dispatchEvent(new Event('resize')); // measure the list again
  };
  speak(language);
  settle();
  // Once more when that language's fonts have arrived, unless the reader has already scrolled on.
  const here = window.scrollY;
  document.fonts.ready.then(() => { if (Math.abs(window.scrollY - here) < 2) settle(); });
  try { localStorage.setItem('menu-language', language); } catch { /* storage is blocked: the switch still works */ }
});

goldRoute(document.querySelector('.route'));
start();
