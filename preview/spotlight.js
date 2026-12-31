// A: the drink on the reading line steps into the light.
import { follow, pageTop, start, clamp } from '../home/scroll.js';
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
  words.children[0].textContent = item.el.querySelector('.taste').textContent;
  words.children[1].textContent = item.el.querySelector('.facts').textContent;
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
    for (const title of titles) title.middle = pageTop(title.el) + title.el.offsetHeight / 2;
  },
  (pos) => {
    const eye = pos + reading;
    let best = 0;
    items.forEach(({ middle }, i) => { if (Math.abs(middle - eye) < Math.abs(items[best].middle - eye)) best = i; });
    if (!picked) light(best);
    // The room goes dark while a category title passes, then the light comes back up.
    let near = 1;
    for (const { middle } of titles) near = Math.min(near, Math.abs(middle - pos - view * 0.45) / (view * 0.5));
    const glow = clamp((near - 0.35) / 0.55);
    lamp.style.opacity = (0.12 + 0.88 * glow).toFixed(3);
    words.style.opacity = glow.toFixed(3);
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

goldRoute(document.querySelector('.route'));
start();
