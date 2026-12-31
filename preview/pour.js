import { scene, captions, start, still, ease, clamp } from './scroll.js';
import { photoCamera } from './photo-camera.js';

const section = document.querySelector('.story');
const stage = section.querySelector('.stage');
const shade = stage.querySelector('.shade');

if (!still) {
  const camera = photoCamera(stage, stage.querySelector('.photo'));
  const speak = captions(stage);
  scene(section, (p) => {
    camera(p);
    speak(p);
    shade.style.opacity = (0.55 - 0.33 * ease(clamp(p * 4))).toFixed(3);
  });
}
start();
