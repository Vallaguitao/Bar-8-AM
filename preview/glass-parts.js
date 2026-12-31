// Building blocks for the 3D glass, shared by glass.js and combined.js.
import {
  Points, LatheGeometry, BufferGeometry, BufferAttribute, Vector2, ShaderMaterial, CanvasTexture,
  SRGBColorSpace, DoubleSide, CustomBlending, AddEquation, OneFactor,
} from './vendor/three.min.js';

// A bowl described by its inner radius at each height. Preview B is a wide coupe, the combined page a rounder one.
export function bowlShape({ bottom, rim, radius, round }) {
  const inner = (y) => {
    const t = Math.min(1, Math.max(0, (y - bottom) / (rim - bottom)));
    return radius * (round ? Math.sqrt(1 - (1 - t) ** 2.2) : t ** 0.46);
  };
  return { bottom, rim, radius, inner };
}

export function glassGeometry(bowl) {
  const { bottom: BOWL_BOTTOM, rim: RIM, radius: RIM_RADIUS, inner: innerRadius } = bowl;
  const stem = BOWL_BOTTOM / 2.34;
  const points = [[0, 0], [0.5, 0], [0.92, 0.015], [0.95, 0.035], [0.9, 0.06], [0.5, 0.1], [0.2, 0.17], [0.1, 0.3], [0.075, 0.6], [0.07, 1.2], [0.078, 1.75], [0.12, 2.05], [0.22, 2.2]].map(([x, y]) => [x, y * stem]);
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
    if (y < BOWL_BOTTOM + 0.02) continue;
    const depth = 0.032 * Math.min(1, (y - BOWL_BOTTOM - 0.02) / 0.1) * Math.max(0, 1 - (y - BOWL_BOTTOM - 0.02) / 0.6);
    const k = 1 + (depth * Math.cos(Math.atan2(z, x) * 28)) / r;
    pos.setXYZ(i, x * k, y, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ---------- Light: soft boxes are written into the shader, so no image files are needed ----------
export const vertexShader = `
  varying vec3 vNormalW;
  varying vec3 vPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPos = world.xyz;
    vNormalW = mat3(modelMatrix) * normal;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

export const studio = `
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

// Light needs matching opacity. Some browsers throw away colour that is brighter than its opacity,
// which made the whole glass disappear on those screens.
const glow = `
  vec4 glow(vec3 light) {
    light = clamp(light, 0.0, 1.0);
    return vec4(light, max(light.r, max(light.g, light.b)));
  }`;

// Adds light on top of whatever is behind it, like real clear glass. Works over the page's own text too.
export const glassMaterial = (side, gain) => new ShaderMaterial({
  side,
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
  uniforms: { uGain: { value: gain } },
  vertexShader,
  fragmentShader: `${studio}${glow}
    uniform float uGain;
    void main() {
      vec3 view = normalize(cameraPosition - vPos);
      vec3 n = normalize(vNormalW);
      if (dot(n, view) < 0.0) n = -n;
      float edge = pow(1.0 - dot(n, view), 2.6);
      vec3 light = studio(reflect(-view, n)) * (0.16 + 0.84 * edge);
      light += vec3(0.95, 0.80, 0.48) * edge * 0.42;
      gl_FragColor = glow(light * uGain);
    }`,
});

export const drinkMaterial = (level, bowl, full) => new ShaderMaterial({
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
      float depth = clamp((vPos.y - ${bowl.bottom.toFixed(2)}) / ${(full - bowl.bottom).toFixed(2)}, 0.0, 1.0);
      float facing = dot(n, view);
      vec3 colour = mix(vec3(0.34, 0.11, 0.01), vec3(0.84, 0.47, 0.08), depth);
      colour *= 0.3 + 0.85 * facing * facing;
      colour += studio(reflect(-view, n)) * 0.22;
      gl_FragColor = vec4(colour, 1.0);
    }`,
});

export const surfaceMaterial = (time) => new ShaderMaterial({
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

export function citrusTexture() {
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

export function dust(count, time) {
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
    blendSrcAlpha: OneFactor,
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
      ${glow}
      varying float vGlow;
      void main() {
        float d = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
        gl_FragColor = glow(vec3(0.95, 0.72, 0.28) * d * d * vGlow);
      }`,
  }));
}
