// The Serve: the bartender photo pours, then the scene turns into a 3D drink that opens up layer by layer.
import { scene as pin, captions, start, still, ease, span, clamp } from './scroll.js';
import { photoCamera } from './photo-camera.js';

const section = document.querySelector('.story');
const stage = section.querySelector('.stage');
const photo = stage.querySelector('.photo');
const shade = stage.querySelector('.shade');
const canvas = stage.querySelector('canvas');
const progressBar = stage.querySelector('.progress');

const PHOTO_END = 0.3; // the part of the story told by the photo

function has3D() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'));
  } catch {
    return false;
  }
}

if (!still) {
  const with3D = has3D();
  // Without 3D the story is shorter and stays with the photo.
  if (!with3D) stage.classList.add('no-3d');
  section.classList.toggle('long', with3D);

  const camera = photoCamera(stage, photo);
  const speak = captions(stage, 0.022);
  let glass = null;
  let failed = !with3D;

  if (with3D) {
    // The photo shows straight away while the 3D part loads behind it.
    import('./combined-3d.js')
      .then(({ build }) => { glass = build(stage, canvas); })
      .catch((error) => {
        failed = true;
        section.classList.remove('long');
        stage.classList.add('no-3d');
        window.dispatchEvent(new Event('resize'));
        console.warn('3D is not available, staying with the photo.', error);
      });
  }

  pin(section, (progress) => {
    const p = failed ? progress * PHOTO_END * 0.8 : progress;
    const box = camera(clamp(p / PHOTO_END));
    const toGlass = glass ? ease(span(p, 0.275, 0.335)) : 0;
    photo.style.opacity = (1 - toGlass).toFixed(3);
    photo.style.visibility = toGlass === 1 ? 'hidden' : 'visible';
    shade.style.opacity = ((0.55 - 0.33 * ease(clamp(p * 14))) * (1 - toGlass)).toFixed(3);
    canvas.style.opacity = glass ? ease(span(p, 0.262, 0.31)).toFixed(3) : '0';
    progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    speak(p);
    glass?.(p, box);
  });
}
start();
