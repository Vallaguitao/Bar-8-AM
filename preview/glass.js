import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, Points, LatheGeometry, CircleGeometry,
  CylinderGeometry, BufferGeometry, BufferAttribute, Vector2, ShaderMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, FrontSide, BackSide, DoubleSide, CustomBlending, AddEquation,
  OneFactor, ZeroFactor, RoundedBoxGeometry,
} from './vendor/three.min.js';
import { scene as pin, captions, start, still, ease, span } from './scroll.js';

const section = document.querySelector('.story');
const stage = section.querySelector('.stage');
const canvas = stage.querySelector('canvas');

// ---------- Glass shape (all sizes in scene units) ----------
const BOWL_BOTTOM = 2.34;
const RIM = 3.3;
const RIM_RADIUS = 1.42;
const FULL = 3.08;
const innerRadius = (y) => RIM_RADIUS * Math.pow(Math.max(0, (y - BOWL_BOTTOM) / (RIM - BOWL_BOTTOM)), 0.46);

function glassGeometry() {
  const points = [[0, 0], [0.5, 0], [0.92, 0.015], [0.95, 0.035], [0.9, 0.06], [0.5, 0.1], [0.2, 0.17], [0.1, 0.3], [0.075, 0.6], [0.07, 1.2], [0.078, 1.75], [0.12, 2.05], [0.22, 2.2]];
  for (let i = 0; i <= 26; i += 1) {
    const y = BOWL_BOTTOM + ((RIM - BOWL_BOTTOM) * i) / 26;
    points.push([innerRadius(y) + 0.04 + 0.2 * Math.exp(-i / 2.5), y]);
  }
  points.push([RIM_RADIUS + 0.025, RIM + 0.02], [RIM_RADIUS, RIM]);
  for (let i = 26; i >= 0; i -= 1) {
    const y = BOWL_BOTTOM + ((RIM - BOWL_BOTTOM) * i) / 26;
    points.push([innerRadius(y), y]);
  }
  const geometry = new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), 168);

  // Cut-glass ribs on the lower bowl, so the turning catches the light.
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (y < 2.36) continue;
    const depth = 0.032 * Math.min(1, (y - 2.36) / 0.1) * Math.max(0, 1 - (y - 2.36) / 0.6);
    const k = 1 + (depth * Math.cos(Math.atan2(z, x) * 28)) / r;
    pos.setXYZ(i, x * k, y, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ---------- Light: soft boxes are written into the shader, so no image files are needed ----------
const vertexShader = `
  varying vec3 vNormalW;
  varying vec3 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNormalW = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const studio = `
  varying vec3 vNormalW;
  varying vec3 vPos;
  float band(float v, float c, float w, float s) { return smoothstep(w + s, w, abs(v - c)); }
  vec3 studio(vec3 d) {
    float a = atan(d.x, d.z);
    vec3 c = vec3(1.0, 0.94, 0.80) * 1.7 * band(a, 1.05, 0.12, 0.10) * band(d.y, 0.15, 0.5, 0.3);
    c += vec3(1.0, 0.76, 0.34) * 1.4 * band(a, -1.3, 0.22, 0.18) * band(d.y, 0.1, 0.5, 0.3);
    c += vec3(1.0, 0.80, 0.42) * 0.9 * band(abs(a), 2.5, 0.16, 0.3) * band(d.y, 0.0, 0.6, 0.3);
    c += vec3(1.0, 0.85, 0.55) * 0.5 * smoothstep(0.6, 1.0, d.y);
    c += vec3(0.55, 0.36, 0.12) * 0.3 * smoothstep(0.0, -0.9, d.y);
    return c;
  }`;

// Adds light on top of whatever is behind it, like real clear glass. Works over the page's own text too.
const glassMaterial = (side, gain) => new ShaderMaterial({
  side,
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
  uniforms: { uGain: { value: gain } },
  vertexShader,
  fragmentShader: `${studio}
    uniform float uGain;
    void main() {
      vec3 view = normalize(cameraPosition - vPos);
      vec3 n = normalize(vNormalW);
      if (dot(n, view) < 0.0) n = -n;
      float edge = pow(1.0 - dot(n, view), 2.6);
      vec3 light = studio(reflect(-view, n)) * (0.16 + 0.84 * edge);
      light += vec3(0.95, 0.80, 0.48) * edge * 0.42;
      gl_FragColor = vec4(light * uGain, 0.0);
    }`,
});

const level = { value: BOWL_BOTTOM };
const time = { value: 0 };

const drinkMaterial = new ShaderMaterial({
  side: DoubleSide,
  uniforms: { uLevel: level },
  vertexShader,
  fragmentShader: `${studio}
    uniform float uLevel;
    void main() {
      if (vPos.y > uLevel) discard;
      vec3 view = normalize(cameraPosition - vPos);
      vec3 n = normalize(vNormalW);
      if (dot(n, view) < 0.0) n = -n;
      float depth = clamp((vPos.y - ${BOWL_BOTTOM.toFixed(2)}) / ${(FULL - BOWL_BOTTOM).toFixed(2)}, 0.0, 1.0);
      float facing = dot(n, view);
      vec3 colour = mix(vec3(0.34, 0.11, 0.01), vec3(0.84, 0.47, 0.08), depth);
      colour *= 0.3 + 0.85 * facing * facing;
      colour += studio(reflect(-view, n)) * 0.22;
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

const surfaceMaterial = new ShaderMaterial({
  side: DoubleSide,
  uniforms: { uTime: time },
  vertexShader: `
    varying vec2 vUvC;
    void main() { vUvC = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    varying vec2 vUvC;
    uniform float uTime;
    void main() {
      float r = length(vUvC);
      float ripple = sin(r * 26.0 - uTime * 2.2) * 0.025 * (1.0 - r);
      vec3 colour = mix(vec3(0.80, 0.43, 0.07), vec3(0.95, 0.68, 0.22), smoothstep(0.3, 1.0, r) + ripple);
      colour += vec3(1.0, 0.85, 0.5) * 0.35 * smoothstep(0.55, 0.0, length(vUvC - vec2(-0.35, 0.35)));
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

function citrusTexture() {
  const size = 256;
  const art = document.createElement('canvas');
  art.width = size;
  art.height = size;
  const c = art.getContext('2d');
  const disc = (r, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(128, 128, r, 0, 7); c.fill(); };
  disc(128, '#d98a12');
  disc(116, '#f7e3b0');
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const wedge = c.createRadialGradient(128, 128, 10, 128, 128, 106);
    wedge.addColorStop(0, '#f8c65a');
    wedge.addColorStop(1, '#eda023');
    c.fillStyle = wedge;
    c.beginPath();
    c.moveTo(128 + Math.cos(a + 0.31) * 12, 128 + Math.sin(a + 0.31) * 12);
    c.arc(128, 128, 104, a + 0.05, a + 0.58);
    c.fill();
  }
  const texture = new CanvasTexture(art);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function dust(count) {
  const spots = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    spots[i * 3] = (Math.random() - 0.5) * 11;
    spots[i * 3 + 1] = Math.random() * 6 - 0.6;
    spots[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.5;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(spots, 3));
  return new Points(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    uniforms: { uTime: time, uScale: { value: 1 } },
    vertexShader: `
      uniform float uTime;
      uniform float uScale;
      varying float vGlow;
      void main() {
        vec3 p = position;
        p.y += sin(uTime * 0.25 + p.x * 3.0) * 0.18;
        p.x += cos(uTime * 0.18 + p.z * 2.0) * 0.14;
        vGlow = 0.35 + 0.35 * sin(uTime * 0.9 + p.x * 9.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uScale * 34.0 / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vGlow;
      void main() {
        float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(0.95, 0.72, 0.28) * d * d * vGlow, 0.0);
      }`,
  }));
}

function build() {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const world = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  const set = new Group(); // everything that moves together
  const turning = new Group(); // the parts that rotate
  world.add(set);
  set.add(turning);

  const shape = glassGeometry();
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
  const drink = new Mesh(new LatheGeometry(profile, 72), drinkMaterial);
  const surface = new Mesh(new CircleGeometry(1, 72), surfaceMaterial);
  surface.rotation.x = -Math.PI / 2;
  const stream = new Mesh(new CylinderGeometry(0.035, 0.022, 1, 12, 1, true), drinkMaterial.clone());
  stream.material.uniforms.uLevel = { value: 99 };
  set.add(drink, surface, stream);

  const ice = new Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 4, 0.09), glassMaterial(FrontSide, 1.5));
  ice.renderOrder = 3;
  set.add(ice);

  const face = new MeshBasicMaterial({ map: citrusTexture() });
  const peel = new MeshBasicMaterial({ color: 0xd98a12 });
  const citrus = new Mesh(new CylinderGeometry(0.52, 0.52, 0.07, 48), [peel, face, face]);
  set.add(citrus);

  const specks = dust(matchMedia('(pointer: coarse)').matches ? 70 : 130);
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
