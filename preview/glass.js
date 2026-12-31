import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, CircleGeometry,
  CylinderGeometry, Vector2, MeshBasicMaterial, FrontSide, BackSide, RoundedBoxGeometry,
} from './vendor/three.min.js';
import { bowlShape, glassGeometry, glassMaterial, drinkMaterial, surfaceMaterial, citrusTexture, dust } from './glass-parts.js';
import { scene as pin, captions, start, still, ease, span } from './scroll.js';

const section = document.querySelector('.story');
const stage = section.querySelector('.stage');
const canvas = stage.querySelector('canvas');

const BOWL_BOTTOM = 2.34;
const RIM = 3.3;
const FULL = 3.08;
const bowl = bowlShape({ bottom: BOWL_BOTTOM, rim: RIM, radius: 1.42 });
const innerRadius = bowl.inner;
const level = { value: BOWL_BOTTOM };
const time = { value: 0 };

function build() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const world = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const set = new Group(); // everything that moves together
  const turning = new Group(); // the parts that rotate
  world.add(set);
  set.add(turning);

  const shape = glassGeometry(bowl);
  const back = new Mesh(shape, glassMaterial(BackSide, 0.6));
  const front = new Mesh(shape, glassMaterial(FrontSide, 1));
  back.renderOrder = 1;
  front.renderOrder = 4;
  turning.add(back, front);

  const profile = [];
  for (let i = 0; i <= 30; i += 1) {
    const y = BOWL_BOTTOM + ((FULL + 0.02 - BOWL_BOTTOM) * i) / 30;
    profile.push(new Vector2(innerRadius(y) * 0.985, y));
  }
  const drink = new Mesh(new LatheGeometry(profile, 72), drinkMaterial(level, bowl, FULL));
  const surface = new Mesh(new CircleGeometry(1, 72), surfaceMaterial(time));
  surface.rotation.x = -Math.PI / 2;
  const stream = new Mesh(new CylinderGeometry(0.035, 0.022, 1, 12, 1, true), drinkMaterial({ value: 99 }, bowl, FULL));
  set.add(drink, surface, stream);

  const ice = new Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 4, 0.09), glassMaterial(FrontSide, 1.5));
  ice.renderOrder = 3;
  set.add(ice);

  const face = new MeshBasicMaterial({ map: citrusTexture() });
  const peel = new MeshBasicMaterial({ color: 0xd98a12 });
  const citrus = new Mesh(new CylinderGeometry(0.52, 0.52, 0.07, 48), [peel, face, face]);
  set.add(citrus);

  const specks = dust(matchMedia('(pointer: coarse)').matches ? 70 : 130, time);
  world.add(specks);

  let progress = 0;
  let wide = true;
  let ratio = 1;
  let visible = true;
  let raf = 0;
  let before = 0;
  let slow = 0;

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    wide = w > h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    specks.material.uniforms.uScale.value = ratio * (h / 800);
  }

  function pose(p, seconds) {
    const fill = ease(span(p, 0.2, 0.5));
    const iceIn = ease(span(p, 0.5, 0.62));
    const citrusIn = ease(span(p, 0.6, 0.72));
    const aside = ease(span(p, 0.1, 0.24));
    const near = ease(span(p, 0.3, 0.8));

    turning.rotation.y = seconds * 0.22 + p * 5;

    const height = BOWL_BOTTOM + 0.03 + (FULL - BOWL_BOTTOM - 0.03) * fill;
    set.position.set(wide ? Math.min(1.25, camera.aspect * 0.78) * aside : 0, 0, 0);
    level.value = height;
    drink.visible = fill > 0;
    surface.visible = fill > 0;
    surface.position.y = height;
    surface.scale.setScalar(innerRadius(height) * 0.985);

    const pouring = span(p, 0.17, 0.22) * (1 - span(p, 0.47, 0.51));
    stream.visible = pouring > 0.01;
    const top = 7.5;
    const reach = (top - height) * (p < 0.3 ? span(p, 0.17, 0.22) : 1);
    stream.scale.set(pouring, Math.max(0.01, reach), pouring);
    stream.position.y = top - reach / 2;

    ice.visible = iceIn > 0;
    ice.position.set(-0.28, height + 0.02 + (1 - iceIn) * 3.2 + Math.sin(seconds * 1.3) * 0.015, 0.22);
    ice.rotation.set(0.35 + (1 - iceIn) * 3, 0.6 + seconds * 0.12, 0.25 + (1 - iceIn) * 2);

    citrus.visible = citrusIn > 0;
    citrus.position.set(0.98, RIM + 0.14 + (1 - citrusIn) * 2.6, -1.02);
    citrus.rotation.set(Math.PI / 2, (1 - citrusIn) * 3 + 0.25, 0.42 + Math.sin(seconds * 0.5) * 0.12);

    // Wide screens look past the glass to leave room for text. Tall screens look lower, so the glass sits high.
    const far = wide ? 9.4 : 9.6 * Math.max(1.3, 0.64 / camera.aspect);
    const distance = far * (1 - (wide ? 0.24 : 0.06) * near);
    const target = wide ? 1.7 + 0.75 * near : 1.35 - 0.3 * aside + 0.05 * near;
    camera.position.set(0, target + 0.35 + (wide ? 1.7 : 3) * near, distance);
    camera.lookAt(0, target, 0);
  }

  function frame(now) {
    raf = visible ? requestAnimationFrame(frame) : 0;
    const gap = now - before;
    before = now;
    // On a slow device, draw fewer pixels rather than dropping frames.
    slow = gap > 26 && gap < 200 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 45 && ratio > 0.8) {
      ratio = Math.max(0.8, ratio * 0.75);
      slow = 0;
      resize();
    }
    time.value = now / 1000;
    pose(progress, time.value);
    renderer.render(world, camera);
  }

  ratio = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1.5 : 1.75);
  resize();
  window.addEventListener('resize', resize);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(frame);
  }).observe(stage);
  canvas.addEventListener('webglcontextlost', () => stage.classList.replace('is-3d', 'no-3d'));
  pose(0, 0);
  renderer.render(world, camera);
  stage.classList.add('is-3d');
  return (p) => { progress = p; };
}

if (!still) {
  let turn = () => {};
  try {
    turn = build();
  } catch (error) {
    stage.classList.add('no-3d');
    console.warn('3D is not available, showing the still image instead.', error);
  }
  const speak = captions(stage);
  pin(section, (p) => {
    turn(p);
    speak(p);
  });
}
start();
