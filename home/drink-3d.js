import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, SphereGeometry, Object3D, Vector3,
  LatheGeometry, CircleGeometry, CylinderGeometry, Vector2, ShaderMaterial, MeshBasicMaterial,
  FrontSide, BackSide, DoubleSide, RoundedBoxGeometry,
} from './vendor/three.min.js';
import {
  bowlShape, glassGeometry, glassMaterial, drinkMaterial, surfaceMaterial, citrusTexture, dust, studio,
} from './glass-parts.js';
import { ease, span, clamp } from './scroll.js';

const RIM = 3.5;
const BOTTOM = 2.42;
const FULL = 3.3;
const bowl = bowlShape({ bottom: BOTTOM, rim: RIM, radius: 1.2 });
const HALF_VIEW = Math.tan((15 * Math.PI) / 180); // half of the 30 degree lens

// Where the glass sits in the photo (0 to 1), so the 3D glass can take its place exactly.
const PHOTO_GLASS = { x: 0.4905, rimY: 0.4435, rimWidth: 0.205 };

// Camera stops. gx/gy move the glass, d is distance, ty is the height the camera looks at, up is how far above it stands.
const stops = {
  wide: [
    { at: 0.36, gx: 1.15, gy: 0, d: 14, ty: 3.25, up: 0.6 },
    { at: 0.49, gx: 1.15, gy: 0, d: 13, ty: 3.05, up: 1.4 },
    { at: 0.6, gx: 1.0, gy: -1, d: 15.6, ty: 2.85, up: 1.2 },
    { at: 0.75, gx: 1.0, gy: -1, d: 14.8, ty: 2.85, up: 2.2 },
    { at: 0.88, gx: 0, gy: 0, d: 9.8, ty: 1.95, up: 1.5 },
    { at: 1, gx: 0, gy: 0, d: 9.2, ty: 2.0, up: 1.9 },
  ],
  // Upright screens differ a lot in height, so the first four stops say what must fit instead of d and ty:
  // the scene from its top to its bottom, half its width, and which words it stays above.
  tall: [
    { at: 0.36, gx: 0, gy: 0, up: 0.8, top: 6.55, bottom: -0.2, half: 2.15, words: 0 },
    { at: 0.49, gx: 0, gy: 0, up: 2, top: 6.55, bottom: -0.3, half: 2.1, words: 0 },
    { at: 0.6, gx: -0.75, gy: -1, up: 1.5, top: 6.65, bottom: -1.3, half: 2.3, words: 1 },
    { at: 0.75, gx: -0.75, gy: -1, up: 2.8, top: 6.65, bottom: -1.4, half: 2.25, words: 1 },
    { at: 0.88, gx: 0, gy: 0, d: 13.6, ty: 1.35, up: 2.4 },
    { at: 1, gx: 0, gy: 0, d: 13.2, ty: 1.35, up: 3 },
  ],
};

const vertexShader = `
  uniform float uTime;
  uniform float uWobble;
  uniform vec2 uSlice; // bottom and top of this layer, or 0,0 for other objects
  varying vec3 vNormalW;
  varying vec3 vPos;
  void main() {
    vec3 p = position;
    vec3 n = normal;
    if (uSlice.y > 0.0) {
      // As the drink opens, each layer pulls itself into a rounded pool.
      float t = clamp((p.y - uSlice.x) / (uSlice.y - uSlice.x), 0.0, 1.0) * 2.0 - 1.0;
      float edge = pow(max(0.0, 1.0 - pow(abs(t), 2.6)), 0.385);
      float tight = mix(1.0, edge, uWobble);
      p.xz *= tight;
      n = normalize(vec3(n.xz * tight, n.y + uWobble * t * (1.0 - tight) * 1.6));
    }
    p.y += uWobble * (sin(p.x * 4.0 + uTime * 1.7) + cos(p.z * 5.0 - uTime * 1.3)) * 0.035;
    p.xz *= 1.0 + uWobble * sin(uTime * 1.1 + p.y * 6.0) * 0.02;
    #ifdef USE_INSTANCING
      vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vNormalW = mat3(modelMatrix) * mat3(instanceMatrix) * n;
    #else
      vec4 world = modelMatrix * vec4(p, 1.0);
      vNormalW = mat3(modelMatrix) * n;
    #endif
    vPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const time = { value: 0 };

const liquid = (colour, wobble, layer = [0, 0]) => new ShaderMaterial({
  uniforms: { uTime: time, uWobble: wobble, uSlice: { value: new Vector2(...layer) }, uColour: { value: new Vector3(...colour) } },
  vertexShader,
  fragmentShader: `${studio}
    uniform vec3 uColour;
    void main() {
      vec3 view = normalize(cameraPosition - vPos);
      vec3 n = normalize(vNormalW);
      float facing = max(0.0, dot(n, view));
      float rim = pow(1.0 - facing, 2.2);
      // Deep in the middle, glowing at the edges, with sharp studio highlights: reads as liquid, not plastic.
      vec3 colour = mix(uColour * uColour * 0.75, uColour, 0.25 + 0.75 * rim);
      colour += uColour * 0.30 * max(0.0, n.y);
      colour += studio(reflect(-view, n)) * (0.20 + 0.6 * rim);
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

const copper = () => new ShaderMaterial({
  side: DoubleSide,
  uniforms: { uTime: time, uWobble: { value: 0 }, uSlice: { value: new Vector2(0, 0) } },
  vertexShader,
  fragmentShader: `${studio}
    void main() {
      vec3 view = normalize(cameraPosition - vPos);
      vec3 n = normalize(vNormalW);
      float facing = abs(dot(n, view));
      vec3 light = studio(reflect(-view, n)) * 1.05 + vec3(0.10) + vec3(0.22) * facing;
      gl_FragColor = vec4(vec3(1.0, 0.56, 0.33) * light, 1.0);
    }`,
});

const lathe = (points, sides = 72) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), sides);

// One layer of the drink: a slice of the bowl with a closed top and bottom.
function slice(from, to) {
  const points = [[0, from]];
  for (let i = 0; i <= 18; i += 1) {
    const y = from + ((to - from) * i) / 18;
    points.push([bowl.inner(y) * 0.985, y]);
  }
  points.push([0, to]);
  const geometry = lathe(points.filter(([x], i) => i === 0 || i === points.length - 1 || x > 0.01));
  return geometry;
}

// Same "random" value every time, so the drops do not jump when the page is resized.
const scatter = (i, salt) => Math.abs(Math.sin(i * 127.1 + salt * 311.7) * 43758.5453) % 1;
const bump = (p, a, b, c, d) => ease(span(p, a, b)) * (1 - ease(span(p, c, d)));

export function build(stage, canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const world = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  const set = new Group();
  const turning = new Group();
  world.add(set);
  set.add(turning);

  const shape = glassGeometry(bowl);
  const back = new Mesh(shape, glassMaterial(BackSide, 0.6));
  const front = new Mesh(shape, glassMaterial(FrontSide, 1));
  back.renderOrder = 1;
  front.renderOrder = 4;
  turning.add(back, front);

  const level = { value: BOTTOM };
  const profile = [];
  for (let i = 0; i <= 30; i += 1) {
    const y = BOTTOM + ((FULL + 0.02 - BOTTOM) * i) / 30;
    profile.push([bowl.inner(y) * 0.985, y]);
  }
  const drink = new Mesh(lathe(profile), drinkMaterial(level, bowl, FULL));
  const surface = new Mesh(new CircleGeometry(1, 72), surfaceMaterial(time));
  surface.rotation.x = -Math.PI / 2;
  const stream = new Mesh(new CylinderGeometry(0.045, 0.024, 1, 12, 1, true), drinkMaterial({ value: 99 }, bowl, FULL));
  set.add(drink, surface, stream);

  // The three ingredients, bottom to top: brandy, Cointreau, lemon juice.
  const wobble = { value: 0 };
  const cuts = [BOTTOM, 2.76, 3.03, FULL];
  const colours = [[0.72, 0.29, 0.04], [0.95, 0.52, 0.1], [0.98, 0.8, 0.28]];
  const layers = colours.map((colour, i) => {
    const mesh = new Mesh(slice(cuts[i], cuts[i + 1]), liquid(colour, wobble, [cuts[i], cuts[i + 1]]));
    set.add(mesh);
    return mesh;
  });
  const tags = ['brandy', 'cointreau', 'lemon'].map((name) => stage.querySelector(`[data-tag="${name}"]`));

  const iceMaterial = glassMaterial(FrontSide, 1.7);
  const iceShape = new RoundedBoxGeometry(0.46, 0.46, 0.46, 4, 0.08);
  const ice = [new Mesh(iceShape, iceMaterial), new Mesh(iceShape, iceMaterial), new Mesh(iceShape, iceMaterial)];
  ice.forEach((cube) => { cube.renderOrder = 3; set.add(cube); });
  const iceHome = [[-0.95, 6.15, 0.3], [0.1, 6.5, -0.4], [-0.35, 5.95, 0.7]];

  const face = new MeshBasicMaterial({ map: citrusTexture() });
  const peel = new MeshBasicMaterial({ color: 0xd98a12 });
  const citrus = new Mesh(new CylinderGeometry(0.46, 0.46, 0.065, 48), [peel, face, face]);
  set.add(citrus);

  // Copper shaker, like the one in the photo. Its pouring lip is the origin, so the stream always meets it.
  const tin = new Mesh(lathe([[0, 0], [0.4, 0], [0.45, 0.05], [0.47, 0.3], [0.6, 2.2], [0.63, 2.24], [0.62, 2.28], [0.585, 2.2], [0.45, 0.3], [0, 0.12]]), copper());
  tin.position.set(0.62, -2.28, 0);
  const shaker = new Group();
  shaker.add(tin);
  set.add(shaker);
  let lip = RIM + 1.7;

  const jigger = new Mesh(lathe([[0.36, 0], [0.38, 0.02], [0.15, 0.68], [0.13, 0.74], [0.15, 0.8], [0.31, 1.32], [0.29, 1.32], [0.1, 0.78], [0.1, 0.7], [0.34, 0.02], [0.36, 0]]), copper());
  set.add(jigger);

  // Drops that burst outwards when the drink opens.
  const DROPS = 64;
  const drops = new InstancedMesh(new SphereGeometry(1, 14, 10), liquid([0.93, 0.55, 0.12], { value: 0 }), DROPS);
  drops.frustumCulled = false;
  set.add(drops);
  const seeds = Array.from({ length: DROPS }, (_, i) => ({
    angle: scatter(i, 1) * Math.PI * 2,
    reach: 0.8 + 1.5 * scatter(i, 2),
    height: 2.9 + 3.9 * scatter(i, 3),
    size: 0.02 + 0.075 * scatter(i, 4) ** 3,
  }));
  const dummy = new Object3D();

  const specks = dust(matchMedia('(pointer: coarse)').matches ? 60 : 120, time);
  world.add(specks);

  const point = new Vector3();
  let width = 1;
  let height = 1;
  let wide = true;
  let tall = stops.tall;
  let progress = 0;
  let photoBox = null;
  let ratio = Math.min(window.devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 2 : 1.75);
  let visible = true;
  let raf = 0;
  let before = 0;
  let slow = 0;

  // Upright screens: as large as possible with the whole scene between the top of the screen and the words.
  function fitTall() {
    const words = [...stage.querySelectorAll('.side')].map((caption) => caption.offsetTop - 14);
    return stops.tall.map((stop) => {
      if (stop.words === undefined) return stop;
      const floor = words[stop.words];
      const perUnit = Math.min((floor - 14) / (stop.top - stop.bottom), width / 2 / stop.half);
      return { ...stop, d: height / (2 * HALF_VIEW * perUnit), ty: stop.bottom + (floor - height / 2) / perUnit };
    });
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    wide = width > height;
    // Never more than 5 million pixels, so a 4K screen stays smooth.
    const sharpness = Math.min(ratio, Math.sqrt(5e6 / (width * height)));
    renderer.setPixelRatio(sharpness);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    tall = fitTall();
    lip = RIM + (wide ? 1.7 : 1.05); // held closer to the glass on upright screens, so the whole shaker shows
    specks.material.uniforms.uScale.value = sharpness * (height / 800);
  }

  // The camera stop that lays the 3D glass exactly over the glass in the photo.
  function overPhoto() {
    const rim = PHOTO_GLASS.rimWidth * photoBox.w;
    const perUnit = rim / (bowl.radius * 2);
    const x = photoBox.left + PHOTO_GLASS.x * photoBox.w;
    const y = photoBox.top + PHOTO_GLASS.rimY * photoBox.h;
    return {
      at: 0.3,
      gx: (x - width / 2) / perUnit,
      gy: 0,
      d: height / (2 * HALF_VIEW * perUnit),
      ty: RIM - (height / 2 - y) / perUnit,
      up: 0.35,
    };
  }

  function view(p) {
    const path = [overPhoto(), ...(wide ? stops.wide : tall)];
    let i = 0;
    while (i < path.length - 2 && p > path[i + 1].at) i += 1;
    const a = path[i];
    const b = path[i + 1];
    const t = ease(clamp((p - a.at) / (b.at - a.at)));
    const mix = (key) => a[key] + (b[key] - a[key]) * t;
    // Narrow landscape screens keep the glass a little closer to the middle.
    const side = wide ? Math.min(1, camera.aspect / 1.6) : 1;
    set.position.set(mix('gx') * (i === 0 ? 1 - t + t * side : side), mix('gy'), 0);
    const ty = mix('ty');
    camera.position.set(0, ty + mix('up'), mix('d'));
    camera.lookAt(0, ty, 0);
  }

  function pose(p, seconds) {
    view(p);
    const fill = ease(span(p, 0.352, 0.465));
    const open = bump(p, 0.51, 0.6, 0.755, 0.83);
    const shaking = bump(p, 0.31, 0.345, 0.47, 0.51);
    const falling = span(p, 0.344, 0.356); // only once the shaker has arrived, so the two always touch
    const pouring = falling * (1 - span(p, 0.45, 0.47));
    const splash = Math.sin(Math.PI * span(p, 0.8, 0.9));
    turning.rotation.y = seconds * 0.2 + p * 6;

    const top = BOTTOM + 0.02 + (FULL - BOTTOM - 0.02) * fill;
    level.value = top + set.position.y;
    const whole = open < 0.002;
    drink.visible = whole && fill > 0;
    surface.visible = whole && fill > 0;
    surface.position.y = top;
    surface.scale.setScalar(bowl.inner(top) * 0.985);

    shaker.visible = shaking > 0.005;
    shaker.position.set(0.05 + (1 - shaking) * 3.4, lip + (1 - shaking) * 2.6, 0);
    shaker.rotation.z = 0.9 + 1.0 * shaking + 0.08 * pouring;
    stream.visible = pouring > 0.01;
    const reach = (lip - top) * falling;
    stream.scale.set(pouring, Math.max(0.01, reach), pouring);
    stream.position.set(0.02, lip - reach / 2, 0);

    wobble.value = open;
    layers.forEach((mesh, i) => {
      mesh.visible = !whole;
      const lift = ease(clamp(open * 1.5 - (2 - i) * 0.25));
      mesh.position.y = lift * (1.42 + i * 0.44) + Math.sin(seconds * 0.9 + i * 1.6) * 0.045 * open;
      mesh.rotation.y = seconds * 0.25 * (i % 2 ? -1 : 1);
    });

    ice.forEach((cube, i) => {
      cube.visible = open > 0.03;
      const [x, y, z] = iceHome[i];
      cube.position.set(x * open, 3.1 + (y - 3.1) * open + Math.sin(seconds + i * 2) * 0.05, z * open);
      cube.rotation.set(seconds * 0.2 + i, seconds * 0.27 + i * 2, i * 0.7);
      cube.scale.setScalar(clamp(open * 1.6));
    });

    const citrusIn = ease(span(p, 0.5, 0.58));
    const settled = ease(span(p, 0.76, 0.85));
    citrus.visible = citrusIn > 0;
    const floatY = 7.05 + Math.sin(seconds * 0.8) * 0.06 + (1 - citrusIn) * 2.5;
    citrus.position.set(0.72 + (0.83 - 0.72) * settled, floatY + (RIM + 0.13 - floatY) * settled, -0.87 * settled);
    citrus.rotation.set(Math.PI / 2 - 0.35 * (1 - settled), (1 - settled) * (seconds * 0.4 + p * 8) + 0.25, 0.42);

    // On the left of the glass, or in the empty lower right corner on upright screens.
    const reachX = HALF_VIEW * camera.position.z * camera.aspect;
    const away = (1 - open) * 4;
    const sway = Math.sin(seconds * 0.7) * 0.07;
    jigger.visible = open > 0.01;
    if (wide) jigger.position.set(-Math.min(2.5, reachX - 0.35) - away, 1.75 + sway, -0.5);
    else jigger.position.set(2 + away, 0.6 + sway, -1);
    jigger.rotation.set(0.3, seconds * 0.3, 0.45);

    drops.visible = open > 0.01 || splash > 0.01;
    if (drops.visible) {
      const bursting = open > 0.01;
      seeds.forEach((s, i) => {
        const turn = s.angle + seconds * 0.05;
        if (bursting) {
          const r = s.reach * open;
          const spread = wide ? 1 : 0.7; // upright screens: clear of the labels
          dummy.position.set(Math.cos(turn) * r * spread, 3 + (s.height - 3) * open + Math.sin(seconds + i) * 0.05, Math.sin(turn) * r);
          dummy.scale.setScalar(s.size * clamp(open * 2));
        } else {
          const r = 0.5 + s.reach * 0.35 * splash;
          dummy.position.set(Math.cos(turn) * r, FULL + splash * (0.15 + (s.height - 2.9) * 0.16), Math.sin(turn) * r);
          dummy.scale.setScalar(s.size * 0.8 * splash);
        }
        dummy.updateMatrix();
        drops.setMatrixAt(i, dummy.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;
    }

    // Labels follow the layers on screen.
    const shown = ease(span(p, 0.585, 0.63)) * (1 - ease(span(p, 0.73, 0.76)));
    set.updateMatrixWorld();
    camera.updateMatrixWorld();
    tags.forEach((tag, i) => {
      tag.style.opacity = shown.toFixed(3);
      tag.style.visibility = shown < 0.01 ? 'hidden' : 'visible';
      if (shown < 0.01) return;
      const middle = (cuts[i] + cuts[i + 1]) / 2;
      point.set(bowl.inner(cuts[i + 1]) + 0.08, middle + layers[i].position.y, 0).add(set.position).project(camera);
      tag.style.transform = `translate3d(${((point.x + 1) / 2 * width).toFixed(1)}px, ${((1 - point.y) / 2 * height).toFixed(1)}px, 0) translateY(-50%)`;
    });
  }

  function frame(now) {
    // Nothing is drawn while the photo is telling the story or the page has moved on.
    if (!visible || progress < 0.25) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
    const gap = now - before;
    before = now;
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
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  resize();
  window.addEventListener('resize', () => { resize(); wake(); });
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(stage);
  window.dispatchEvent(new Event('resize')); // redraw the page at the current scroll position

  return (p, box) => {
    progress = p;
    photoBox = box;
    wake();
  };
}
