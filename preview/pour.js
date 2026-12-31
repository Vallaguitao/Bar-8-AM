import { scene, captions, start, still, ease } from './scroll.js';

const section = document.querySelector('.story');
const stage = section.querySelector('.stage');
const photo = stage.querySelector('.photo');
const shade = stage.querySelector('.shade');

// Where the camera looks: at = scroll position, x/y = point in the photo (0 to 1), zoom.
const shots = {
  landscape: [
    { at: 0.0, x: 0.5, y: 0.2, zoom: 1.0 },
    { at: 0.34, x: 0.62, y: 0.26, zoom: 1.35 },
    { at: 0.6, x: 0.5, y: 0.4, zoom: 1.45 },
    { at: 0.86, x: 0.5, y: 0.53, zoom: 1.12 },
    { at: 1.0, x: 0.5, y: 0.55, zoom: 1.0 },
  ],
  portrait: [
    { at: 0.0, x: 0.4, y: 0.4, zoom: 1.0 },
    { at: 0.34, x: 0.68, y: 0.3, zoom: 1.7 },
    { at: 0.6, x: 0.5, y: 0.42, zoom: 1.9 },
    { at: 0.86, x: 0.49, y: 0.56, zoom: 1.5 },
    { at: 1.0, x: 0.49, y: 0.56, zoom: 1.25 },
  ],
};

const PHOTO_W = 1333;
const PHOTO_H = 2000;
let width = 0;
let height = 0;
let path = shots.landscape;

function fit() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  path = width > height ? shots.landscape : shots.portrait;
}

function camera(p) {
  let i = 0;
  while (i < path.length - 2 && p > path[i + 1].at) i += 1;
  const a = path[i];
  const b = path[i + 1];
  const t = ease(Math.min(1, Math.max(0, (p - a.at) / (b.at - a.at))));
  const mix = (key) => a[key] + (b[key] - a[key]) * t;

  const scale = Math.max(width / PHOTO_W, height / PHOTO_H) * mix('zoom');
  const w = PHOTO_W * scale;
  const h = PHOTO_H * scale;
  // Keep the photo covering the whole screen, whatever the shape of the device.
  const left = Math.min(0, Math.max(width - w, width / 2 - mix('x') * w));
  const top = Math.min(0, Math.max(height - h, height / 2 - mix('y') * h));
  photo.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
}

if (!still) {
  const speak = captions(stage);
  fit();
  camera(0);
  window.addEventListener('resize', fit);
  scene(section, (p) => {
    camera(p);
    speak(p);
    shade.style.opacity = (0.55 - 0.33 * ease(Math.min(1, p * 4))).toFixed(3);
  });
}
start();
