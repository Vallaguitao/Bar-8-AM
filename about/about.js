// About page: the camera opens on the hanging lamps, then moves down to Akira while the words appear.
import { scene, captions, start, still, ease, span, clamp } from '../home/scroll.js';
import { goldRoute } from '../home/nav.js';

const PHOTO_H = 2000;
const SHAPE = 1600 / 2000; // width of the photo for each pixel of height
// Where he is in the photo, from 0 to 1: top of his hair, chin, and the middle of his face.
const HAIR = 0.235;
const CHIN = 0.57;
const FACE_X = 0.44;

const wideScreen = matchMedia('(min-aspect-ratio: 5/4)'); // the same rule as in about.css

// Gives the photo's place for the first and last picture: left, top and height in pixels.
function shots(stage, words, bar) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const wide = wideScreen.matches;
  const last = {};
  if (wide) {
    const w = clamp(height * 1.04, width * 0.5, width * 0.74);
    last.h = w / SHAPE;
    last.left = width - w;
    last.top = bar + height * 0.08 - HAIR * last.h;
  } else {
    // Fit his face between the top row and the words, so the text never covers it.
    const from = bar + 8;
    const room = words.offsetTop - 32 - from;
    last.h = clamp(room / (CHIN - HAIR), width / SHAPE, height * 1.5);
    last.left = clamp(width / 2 - FACE_X * last.h * SHAPE, width - last.h * SHAPE, 0);
    last.top = from + Math.max(0, room - (CHIN - HAIR) * last.h) / 2 - HAIR * last.h;
  }
  // The lamps are at the very top of the photo. His face stays on the same vertical line, so the camera only moves down and back.
  const first = { top: 0, h: Math.max(height / (wide ? 0.235 : 0.28), (width / SHAPE) * 1.5) };
  const faceLine = last.left + FACE_X * last.h * SHAPE;
  first.left = clamp(faceLine - FACE_X * first.h * SHAPE, width - first.h * SHAPE, 0);
  return [first, last];
}

if (!still) {
  const section = document.querySelector('.akira');
  const stage = section.querySelector('.scene');
  const portrait = stage.querySelector('.portrait');
  const words = stage.querySelector('.words');
  const speak = captions(stage, 0.05);
  let place = null;
  window.addEventListener('resize', () => { place = null; });
  void document.fonts.ready.then(() => { place = null; });

  scene(section, (p) => {
    place ??= shots(stage, words, document.querySelector('.top').offsetHeight);
    const [first, last] = place;
    const t = ease(span(p, 0.05, 0.5));
    const mix = (key) => first[key] + (last[key] - first[key]) * t;
    portrait.style.transform = `translate3d(${mix('left').toFixed(1)}px, ${mix('top').toFixed(1)}px, 0) scale(${(mix('h') / PHOTO_H).toFixed(4)})`;
    speak(p);
  });
}
goldRoute(document.querySelector('.route'));
start();
