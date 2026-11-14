import * as THREE from 'three';
import type { World } from '../world/build';

/**
 * Realism layer for the 3D scene. Everything here is procedural (no texture downloads) and
 * budgeted for laptop GPUs: one draw call per effect.
 *  - Flood water: animated multi-scale waves, rain ripples, Fresnel sky reflection, sun glint,
 *    muddy depth colour, shoreline foam and flow streaks.
 *  - Storm sky: a moving cloud dome; lightning at night with thunder timed to the flash.
 *  - Spray from the tyres in water, floating debris, lit windows at night.
 */

const NOISE = /* glsl */ `
  float hash12(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * vnoise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
`;

// ------------------------------------------------------------------ water

const waterVertex = /* glsl */ `
  attribute float aArrival;
  attribute float aGround;
  uniform float uLevel;
  uniform float uBase;
  uniform float uVZ;
  varying float vArrival;
  varying float vGround;
  varying vec3 vWorld;
  void main() {
    vec3 p = position;
    p.y = (uLevel - uBase) * uVZ + 0.06;
    vArrival = aArrival;
    vGround = aGround;
    vec4 w = modelMatrix * vec4(p, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const waterFragment = /* glsl */ `
  uniform float uLevel, uTime, uNight, uFlash, uFogNear, uFogFar;
  uniform vec3 uSkyTop, uSkyHorizon, uSunDir, uFogColor;
  varying float vArrival;
  varying float vGround;
  varying vec3 vWorld;
  ${NOISE}
  float waves(vec2 p) {
    float t = uTime;
    float h = sin(dot(p, vec2(0.12, 0.05)) + t * 1.6) * 0.5;
    h += sin(dot(p, vec2(-0.07, 0.15)) + t * 1.2) * 0.35;
    h += vnoise(p * 0.35 + vec2(t * 0.6, t * 0.25)) * 0.8;
    h += vnoise(p * 1.3 - vec2(t * 1.1, 0.0)) * 0.25;
    return h;
  }
  // Rain drops hitting the surface: expanding rings on a jittered grid.
  float ripples(vec2 p) {
    vec2 g = p / 1.6;
    vec2 cell = floor(g);
    vec2 f = fract(g) - 0.5 - (vec2(hash12(cell + 3.1), hash12(cell + 7.7)) - 0.5) * 0.5;
    float t = fract(uTime * 0.9 + hash12(cell));
    float d = length(f);
    return sin(d * 40.0 - t * 18.0) * exp(-d * 9.0) * (1.0 - t);
  }
  float surface(vec2 p) { return waves(p) + ripples(p) * 0.6; }
  void main() {
    if (vArrival > uLevel) discard;
    float depth = uLevel - vGround;
    if (depth < 0.02) discard;
    vec2 p = vWorld.xz;
    float e = 0.25;
    float h0 = surface(p);
    float hx = surface(p + vec2(e, 0.0));
    float hz = surface(p + vec2(0.0, e));
    float s = 0.09 * smoothstep(0.0, 0.6, depth);
    vec3 n = normalize(vec3(-(hx - h0) / e * s, 1.0, -(hz - h0) / e * s));
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
    vec3 R = reflect(-V, n);
    vec3 sky = mix(uSkyHorizon, uSkyTop, clamp(R.y, 0.0, 1.0)) + uFlash * vec3(0.75, 0.8, 1.0);
    float spec = pow(max(dot(R, normalize(uSunDir)), 0.0), 180.0) * (1.0 - uNight) * 2.0;
    // Flood water is muddy: brown in the shallows, near-black where it's deep.
    vec3 mud = vec3(0.17, 0.125, 0.075);
    vec3 deep = vec3(0.055, 0.065, 0.05);
    vec3 body = mix(mud, deep, smoothstep(0.0, 3.0, depth)) * (1.0 - 0.55 * uNight);
    // Light and dark ripples across the surface so it reads as moving water, not a flat colour.
    body *= 0.78 + 0.5 * clamp(0.5 + h0 * 0.32, 0.0, 1.0);
    // Overcast daytime sky is paler than the water should look: tone the reflection down in the day.
    sky *= mix(0.62, 1.0, uNight);
    vec3 col = mix(body, sky, fres * 0.8) + spec;
    // Foam: only a thin line at the very edge of the water, plus faint streaks where the current runs fast.
    float foam = (1.0 - smoothstep(0.01, 0.07, depth)) * (0.5 + 0.5 * vnoise(p * 3.0 + uTime));
    foam += smoothstep(0.74, 0.96, fbm(p * 0.25 + vec2(uTime * 0.35, uTime * 0.1))) * 0.28 * smoothstep(0.12, 0.5, depth);
    col = mix(col, vec3(0.72, 0.7, 0.64) * (1.0 - 0.5 * uNight), clamp(foam, 0.0, 1.0) * 0.55);
    float dist = length(cameraPosition - vWorld);
    col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, dist));
    gl_FragColor = vec4(col, clamp(0.72 + depth * 0.15, 0.72, 0.97));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function makeWaterMaterial(startLevel: number, base: number, vz: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLevel: { value: startLevel },
      uBase: { value: base },
      uVZ: { value: vz },
      uTime: { value: 0 },
      uNight: { value: 1 },
      uFlash: { value: 0 },
      uSkyTop: { value: new THREE.Color('#070a10') },
      uSkyHorizon: { value: new THREE.Color('#1b2533') },
      uSunDir: { value: new THREE.Vector3(-0.4, 0.6, 0.3).normalize() },
      uFogColor: { value: new THREE.Color('#1b2533') },
      uFogNear: { value: 260 },
      uFogFar: { value: 1100 },
    },
    vertexShader: waterVertex,
    fragmentShader: waterFragment,
    transparent: true,
    depthWrite: false,
  });
}

// ------------------------------------------------------------------ sky + lightning

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // always at the far plane
  }
`;
const skyFragment = /* glsl */ `
  uniform vec3 uTop, uHorizon;
  uniform float uTime, uNight, uFlash;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, pow(h, 0.6));
    // Heavy, low storm clouds drifting overhead.
    vec2 uv = d.xz / (d.y + 0.18) * 1.4 + vec2(uTime * 0.012, uTime * 0.006);
    float c = fbm(uv);
    float cloud = smoothstep(0.35, 0.8, c);
    vec3 cloudCol = mix(vec3(0.42, 0.45, 0.5), vec3(0.06, 0.07, 0.09), uNight) * (0.75 + 0.35 * fbm(uv * 2.0 + 4.0));
    col = mix(col, cloudCol, cloud * smoothstep(-0.05, 0.25, d.y));
    // Lightning lights the cloud undersides.
    col += uFlash * vec3(0.7, 0.75, 0.95) * (0.4 + cloud);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class StormSky {
  readonly mesh: THREE.Mesh;
  readonly uniforms: Record<string, THREE.IUniform>;
  flash = 0;
  private night = true;
  private thunderAt: number | null = null;
  private time = 0;
  private flickers = 0;

  constructor() {
    this.uniforms = {
      uTop: { value: new THREE.Color('#05070c') },
      uHorizon: { value: new THREE.Color('#1b2533') },
      uTime: { value: 0 },
      uNight: { value: 1 },
      uFlash: { value: 0 },
    };
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1500, 32, 16),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, fog: false }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  setNight(night: boolean): void {
    this.night = night;
    this.uniforms.uNight!.value = night ? 1 : 0;
    (this.uniforms.uTop!.value as THREE.Color).set(night ? '#05070c' : '#5d6f84');
    (this.uniforms.uHorizon!.value as THREE.Color).set(night ? '#1b2533' : '#9aa8b6');
  }

  /** Advance; returns true on the frame thunder should be heard (light travels faster than sound). */
  update(dt: number, camera: THREE.Vector3): boolean {
    this.time += dt;
    this.mesh.position.copy(camera);
    this.uniforms.uTime!.value = this.time;
    // Strikes: more often at night; a few rapid flickers each, like real return strokes.
    const rate = this.night ? 0.11 : 0.025;
    if (this.flickers <= 0 && this.flash <= 0 && Math.random() < rate * dt) {
      this.flickers = 2 + Math.floor(Math.random() * 3);
      this.thunderAt = this.time + 0.6 + Math.random() * 2.5;
    }
    if (this.flickers > 0 && this.flash < 0.15) {
      this.flash = 0.7 + Math.random() * 0.6;
      this.flickers--;
    }
    this.flash = Math.max(0, this.flash - dt * 7);
    this.uniforms.uFlash!.value = this.flash;
    if (this.thunderAt !== null && this.time >= this.thunderAt) {
      this.thunderAt = null;
      return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ spray

function dropletTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Spray {
  readonly points: THREE.Points;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private next = 0;
  private readonly count = 500;
  private readonly back = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private carry = 0;
  private spraySide = -1;

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.count * 3).fill(-9999), 3).setUsage(THREE.DynamicDrawUsage));
    this.vel = new Float32Array(this.count * 3);
    this.life = new Float32Array(this.count);
    this.points = new THREE.Points(
      geo,
      // Soft round droplets (a radial-gradient sprite), not hard white squares.
      new THREE.PointsMaterial({ color: '#d8d0bd', map: dropletTexture(), size: 0.5, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true }),
    );
    this.points.frustumCulled = false;
  }

  /** Throw water up and back from both rear wheels. */
  emit(car: THREE.Object3D, speed: number, depth: number, dt: number): void {
    const speedAbs = Math.abs(speed);
    const depthFactor = Math.min(1.2, depth * 5);
    this.carry += speedAbs * depthFactor * dt * 83;
    const n = Math.min(40, Math.floor(this.carry));
    this.carry -= Math.floor(this.carry);
    if (n <= 0) return;
    const pos = this.points.geometry.attributes.position as THREE.BufferAttribute;
    const back = this.back.set(0, 0, 1).applyQuaternion(car.quaternion);
    const side = this.side.set(1, 0, 0).applyQuaternion(car.quaternion);
    const p = car.position;
    for (let k = 0; k < n; k++) {
      const i = this.next;
      this.next = (this.next + 1) % this.count;
      const s = this.spraySide;
      this.spraySide = -s;
      pos.setXYZ(i, p.x + back.x * 1.35 + side.x * s * 0.86,
        p.y + 0.23 + back.y * 1.35 + side.y * s * 0.86,
        p.z + back.z * 1.35 + side.z * s * 0.86);
      const rearward = (1.4 + Math.random() * speedAbs * 0.28) * Math.sign(speed);
      const outward = s * (0.6 + depthFactor * 1.4 + speedAbs * 0.10 + Math.random() * 1.15);
      this.vel[i * 3] = back.x * rearward + side.x * outward;
      this.vel[i * 3 + 1] = 1.2 + Math.random() * 1.9 + depthFactor * 2.6 + speedAbs * 0.095;
      this.vel[i * 3 + 2] = back.z * rearward + side.z * outward;
      this.life[i] = 0.38 + Math.random() * 0.35 + depthFactor * 0.11;
    }
  }

  update(dt: number): void {
    const pos = this.points.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.count; i++) {
      if (this.life[i]! <= 0) continue;
      this.life[i]! -= dt;
      if (this.life[i]! <= 0) {
        pos.setXYZ(i, -9999, -9999, -9999);
        continue;
      }
      this.vel[i * 3 + 1]! -= 9.8 * dt;
      pos.setXYZ(i, pos.getX(i) + this.vel[i * 3]! * dt, pos.getY(i) + this.vel[i * 3 + 1]! * dt, pos.getZ(i) + this.vel[i * 3 + 2]! * dt);
    }
    pos.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ floating debris

interface Floater {
  x: number;
  z: number;
  arrival: number;
  phase: number;
  spin: number;
  scale: THREE.Vector3;
}

export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly items: Floater[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly base: number;
  private readonly vz: number;
  private static readonly HIDDEN = new THREE.Vector3(0.0001, 0.0001, 0.0001);

  constructor(world: World, base: number, vz: number, count = 90) {
    this.base = base;
    this.vz = vz;
    const t = world.terrain;
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.35, 1), new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0.05 }), count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const palette = ['#5b4632', '#3d4a3a', '#6b6156', '#2f3b52', '#7a5b3a', '#4a4a4a'].map((c) => new THREE.Color(c));
    // Place debris only where the flood will actually reach.
    for (let tries = 0; this.items.length < count && tries < count * 40; tries++) {
      const c = Math.floor(Math.random() * t.cols);
      const r = Math.floor(Math.random() * t.rows);
      const a = world.arrival[r * t.cols + c]!;
      if (a >= world.schedule.peakLevel - 0.2) continue;
      const k = Math.random();
      this.items.push({
        x: t.minX + c * t.cellX + (Math.random() - 0.5) * t.cellX,
        z: -(t.maxY - r * t.cellY) + (Math.random() - 0.5) * t.cellY,
        arrival: a,
        phase: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.4,
        // Planks, bins and crates: varied proportions.
        scale: k < 0.4 ? new THREE.Vector3(2.2, 0.15, 0.3) : k < 0.7 ? new THREE.Vector3(0.6, 0.9, 0.6) : new THREE.Vector3(1, 0.5, 0.8),
      });
      this.mesh.setColorAt(this.items.length - 1, palette[this.items.length % palette.length]!);
    }
    this.mesh.count = this.items.length;
    this.mesh.frustumCulled = false;
  }

  update(level: number, time: number): void {
    const y = (level - this.base) * this.vz;
    this.items.forEach((it, i) => {
      const afloat = level > it.arrival + 0.15;
      const drift = afloat ? Math.min(6, (level - it.arrival) * 6) : 0;
      this.dummy.position.set(it.x + Math.sin(time * 0.15 + it.phase) * drift, y + Math.sin(time * 1.7 + it.phase) * 0.08, it.z + Math.cos(time * 0.11 + it.phase) * drift);
      this.dummy.rotation.set(Math.sin(time + it.phase) * 0.12, it.phase + time * it.spin, Math.cos(time * 1.3 + it.phase) * 0.1);
      this.dummy.scale.copy(afloat ? it.scale : Debris.HIDDEN);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ lit windows at night

/** Procedural windows on building walls; a random subset glows warm at night. */
export function addWindows(mat: THREE.MeshStandardMaterial, night: THREE.IUniform, water?: THREE.IUniform): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.uniforms.uWaterY = water ?? { value: -1e4 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNorm = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uNight;\nuniform float uWaterY;\nvarying vec3 vWPos;\nvarying vec3 vWNorm;\nfloat whash(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*13758.5453);}',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        if (abs(vWNorm.y) < 0.4) {
          vec2 tdir = normalize(vec2(-vWNorm.z, vWNorm.x));
          float u = dot(vWPos.xz, tdir);
          vec2 cell = vec2(floor(u / 2.6), floor((vWPos.y + 0.4) / 3.1));
          vec2 f = vec2(fract(u / 2.6), fract((vWPos.y + 0.4) / 3.1));
          float hh = whash(cell + floor(vWPos.xz / 40.0));
          float hv = whash(cell * 1.7 + 3.1);
          // Window width varies per bay; a few bays are blank wall, some get a balcony slab.
          float hw = 0.5 - mix(0.2, 0.32, hv);
          float win = step(0.5 - hw, f.x) * step(f.x, 0.5 + hw) * step(0.3, f.y) * step(f.y, 0.82);
          win *= step(0.12, hv);
          vec3 glass = mix(vec3(0.13, 0.17, 0.22), vec3(0.22, 0.28, 0.33), hh);
          // Shuttered / curtained windows in warm colours on some bays.
          glass = mix(glass, vec3(0.34, 0.27, 0.2), step(0.8, hv) * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.88);
          // Sill and floor-slab ledges: thin darker bands break up the flat walls.
          float sill = step(f.y, 0.3) * step(0.26, f.y) * step(0.5 - hw - 0.04, f.x) * step(f.x, 0.5 + hw + 0.04);
          float slab = step(f.y, 0.07) + step(0.96, f.y) * 0.6;
          diffuseColor.rgb *= 1.0 - 0.22 * clamp(slab + sill * 0.6, 0.0, 1.0);
          // Grime streaks under windows and soot toward the ground.
          diffuseColor.rgb *= 1.0 - 0.1 * smoothstep(0.55, 0.0, f.y) * step(0.45, hv) * win;
          float lit = step(0.55, hh);
          // Warm, dimmer rooms (not white panels): each window gets its own brightness, a soft falloff toward
          // the frame (so it reads as a lit room behind glass), and a few are cool TV-blue.
          float inner = smoothstep(0.0, 0.14, min(min(f.x - (0.5 - hw), (0.5 + hw) - f.x), min(f.y - 0.3, 0.82 - f.y)));
          float bright = 0.45 + 0.55 * whash(cell * 2.3 + 9.1);
          vec3 lamp = mix(vec3(1.0, 0.56, 0.24), vec3(0.45, 0.62, 1.0), step(0.9, hv));
          totalEmissiveRadiance += lamp * win * lit * uNight * (0.35 + 0.5 * inner) * bright * 1.05;
        }
        // Flood mark: walls turn muddy brown below the waterline, damp just above it.
        if (abs(vWNorm.y) < 0.9) {
          float below = 1.0 - smoothstep(uWaterY - 0.15, uWaterY + 0.05, vWPos.y);
          float damp = (1.0 - smoothstep(uWaterY, uWaterY + 1.1, vWPos.y)) * 0.35;
          vec3 mud = vec3(0.26, 0.2, 0.13);
          diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - damp), mud, below * 0.82);
        }`,
      );
  };
}

type Scalar = THREE.IUniform<number>;
export interface BuildingWeather {
  night: Scalar;
  waterY: Scalar;
  time: Scalar;
  verticalScale: number;
}
export type WeatherFallback = () => void;

/** Keep the stock program available if a renderer reports a failed custom shader. */
function installWeatherPatch(
  material: THREE.MeshStandardMaterial,
  key: string,
  patch: THREE.Material['onBeforeCompile'],
): WeatherFallback {
  const oldCompile = material.onBeforeCompile;
  const oldKey = material.customProgramCacheKey;
  const baseKey = oldKey.call(material);
  material.onBeforeCompile = function (shader, renderer) {
    oldCompile.call(this, shader, renderer);
    patch.call(this, shader, renderer);
  };
  material.customProgramCacheKey = () => `${baseKey}:evac-weather:${key}`;
  material.needsUpdate = true;
  return () => {
    material.onBeforeCompile = oldCompile;
    material.customProgramCacheKey = oldKey;
    material.needsUpdate = true;
  };
}

/** Model windows carry one centre per connected pane, sampled once for the entire pane. */
export function patchBuildingMaterial(material: THREE.MeshStandardMaterial, weather: BuildingWeather): WeatherFallback {
  const glass = material.name === 'Blue reflected glass';
  const awning = /^Shop awning [1-4]$/.test(material.name);
  return installWeatherPatch(material, glass ? 'pane' : awning ? 'awning' : 'wall', (shader) => {
    shader.uniforms.uNight = weather.night;
    shader.uniforms.uWaterY = weather.waterY;
    shader.uniforms.uEvacWeatherTime = weather.time;
    shader.uniforms.uEvacHeightScale = { value: weather.verticalScale };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vEvacWorld;
      varying float vEvacBase;
      varying float vEvacUp;
      ${glass ? 'attribute vec3 evacPaneCenter; varying vec3 vEvacPane;' : ''}
    `).replace('#include <project_vertex>', `#include <project_vertex>
      mat4 evacModel = modelMatrix;
      #ifdef USE_INSTANCING
        evacModel = modelMatrix * instanceMatrix;
      #endif
      vEvacWorld = (evacModel * vec4(transformed, 1.0)).xyz;
      vEvacBase = evacModel[3].y;
      vEvacUp = abs(inverseTransformDirection(transformedNormal, viewMatrix).y);
      ${glass ? 'vEvacPane = (evacModel * vec4(evacPaneCenter, 1.0)).xyz;' : ''}
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uNight;
      uniform float uWaterY;
      uniform float uEvacWeatherTime;
      uniform float uEvacHeightScale;
      varying vec3 vEvacWorld;
      varying float vEvacBase;
      varying float vEvacUp;
      ${glass ? 'varying vec3 vEvacPane;' : ''}
      float evacHash(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float evacWall = 1.0 - step(0.9, vEvacUp);
      float evacGround = max(0.0, (vEvacWorld.y - vEvacBase) / uEvacHeightScale);
      vec2 evacXZ = vEvacWorld.xz;
      float evacRagged = 0.075 * sin(dot(evacXZ, vec2(4.7, 6.7)))
                       + 0.035 * sin(dot(evacXZ, vec2(13.1, -9.9)));
      float evacHeight = (vEvacWorld.y - uWaterY) / uEvacHeightScale - evacRagged;
      float evacBelow = 1.0 - smoothstep(-0.12, 0.05, evacHeight);
      float evacDamp = 1.0 - smoothstep(0.0, 1.05, evacHeight);
      float evacTide = 1.0 - smoothstep(0.015, 0.09, abs(evacHeight - 0.12));
      float evacStreak = 0.5 + 0.5 * sin(dot(evacXZ, vec2(17.0, 12.1)) + sin(dot(evacXZ, vec2(3.1, -2.9))));
      float evacSplash = 1.0 - smoothstep(0.0, 0.60, evacGround);
      diffuseColor.rgb *= 1.0 - evacWall * (evacSplash * 0.24 + evacStreak * 0.065);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - evacWall * (0.30 * evacDamp + 0.14 * evacTide)),
        vec3(0.26, 0.2, 0.13), evacWall * evacBelow * 0.82);
      roughnessFactor = max(0.12, roughnessFactor - evacWall * (0.08 + 0.16 * evacDamp));
      ${glass ? `
        diffuseColor.rgb += vec3(0.014, 0.032, 0.054) * (1.0 - uNight) * (1.0 - evacDamp);
        roughnessFactor = min(roughnessFactor, 0.34);
      ` : ''}
    `).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      ${glass ? `
        vec3 evacCell = floor(vEvacPane * vec3(0.7, 0.33, 0.7) + 0.037);
        float evacChoice = evacHash(evacCell);
        float evacCool = step(0.85, evacHash(evacCell + 15.7));
        float evacTV = step(0.95, evacHash(evacCell + 54.3));
        float evacFlicker = 1.0 - 0.17 * evacTV * (0.5 + 0.5 * sin(uEvacWeatherTime * 4.1 + evacChoice * 29.0));
        float evacCut = step(vEvacBase + 0.15 * uEvacHeightScale, uWaterY) *
          (1.0 - step(uWaterY + 2.0 * uEvacHeightScale, vEvacPane.y));
        vec3 evacLamp = mix(vec3(1.0, 0.72, 0.38), vec3(0.57, 0.75, 1.0), evacCool);
        totalEmissiveRadiance += evacLamp * (1.35 * uNight * step(0.55, evacChoice) * evacFlicker * (1.0 - evacCut));
      ` : awning ? `
        totalEmissiveRadiance += vec3(1.0, 0.63, 0.30) * (gl_FrontFacing ? 0.06 : 0.19) * uNight * (1.0 - evacBelow);
      ` : ''}
    `);
  });
}

export interface CarWeather {
  wet: Scalar;
  speed: Scalar;
  time: Scalar;
  depth: Scalar;
  mud: Scalar;
  wiper: Scalar;
  travel: Scalar;
  wiperPivots: THREE.Vector4;
}

/** Car-local positions keep droplet size and direction stable on UV-less parts. */
export function addRainOnGlassAndPaint(
  material: THREE.MeshStandardMaterial,
  weather: CarWeather,
  finish: 'paint' | 'glass' | 'windscreen' | 'rubber',
  localMatrix: THREE.Matrix4,
): WeatherFallback {
  const glass = finish === 'glass' || finish === 'windscreen';
  const tyre = finish === 'rubber';
  return installWeatherPatch(material, finish, (shader) => {
    shader.uniforms.uWet = weather.wet;
    shader.uniforms.uSpeed = weather.speed;
    shader.uniforms.uEvacRainTime = weather.time;
    shader.uniforms.uDepth = weather.depth;
    shader.uniforms.uMud = weather.mud;
    shader.uniforms.uEvacWiper = weather.wiper;
    shader.uniforms.uEvacTravel = weather.travel;
    shader.uniforms.uEvacCarLocal = { value: localMatrix };
    shader.uniforms.uEvacWiperPivots = { value: weather.wiperPivots };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform mat4 uEvacCarLocal;
      varying vec3 vEvacCar;
      varying vec3 vEvacCarNormal;
    `).replace('#include <project_vertex>', `#include <project_vertex>
      vEvacCar = (uEvacCarLocal * vec4(transformed, 1.0)).xyz;
      vEvacCarNormal = normalize(mat3(uEvacCarLocal) * objectNormal);
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vEvacCar;
      varying vec3 vEvacCarNormal;
      uniform float uWet;
      uniform float uSpeed;
      uniform float uEvacRainTime;
      uniform float uDepth;
      uniform float uMud;
      uniform float uEvacWiper;
      uniform float uEvacTravel;
      uniform vec4 uEvacWiperPivots;
      vec3 evacDropletHash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yxz + 33.33);
        return fract((q.xxy + q.yzz) * q.zyx);
      }
      float evacWiped(vec2 p, vec2 pivot) {
        vec2 d = p - pivot;
        float angle = atan(d.y, d.x);
        float radius = length(d);
        float inside = smoothstep(-0.13, -0.01, angle) * (1.0 - smoothstep(uEvacWiper + 0.03, uEvacWiper + 0.16, angle));
        return inside * smoothstep(0.07, 0.13, radius) * (1.0 - smoothstep(0.30, 0.42, radius));
      }
    `).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float evacHeight = vEvacCar.y;
      float evacSubmerged = step(0.05, uDepth) * (1.0 - smoothstep(uDepth - 0.04, uDepth + 0.035, evacHeight));
      float evacBand = step(0.05, uDepth) * (1.0 - smoothstep(0.022, 0.13, abs(uDepth - evacHeight)));
      float evacMud = uMud * (1.0 - smoothstep(0.24, 0.52, evacHeight));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.072, 0.037), evacMud * ${glass ? '0.16' : '0.73'});
      diffuseColor.rgb *= 1.0 - evacSubmerged * 0.33 - evacBand * 0.08;
      roughnessFactor = max(0.08, roughnessFactor - uWet * ${tyre ? '0.29' : '0.12'} - evacBand * 0.09);
      ${tyre ? 'diffuseColor.rgb *= 1.0 - uWet * 0.24;' : ''}
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${tyre ? '' : `
        vec3 evacN = abs(vEvacCarNormal);
        vec2 evacUV = vec2(evacN.x > evacN.y ? vEvacCar.y : vEvacCar.x, vEvacCar.z);
        if (evacN.z > max(evacN.x, evacN.y)) evacUV = vEvacCar.xy;
        float evacRunning = smoothstep(1.5, 16.0, abs(uSpeed));
        evacUV.y -= uEvacTravel * (1.0 - step(max(evacN.x, evacN.y), evacN.z));
        evacUV *= ${glass ? '40.0' : '31.0'};
        vec3 evacSeed = evacDropletHash(floor(evacUV));
        vec2 evacDelta = fract(evacUV) - (0.36 + evacSeed.xy * 0.28);
        evacDelta.y /= 1.0 + evacRunning * 2.15;
        float evacRadius = mix(0.11, 0.37, evacSeed.z);
        float evacDist = length(evacDelta) / evacRadius;
        float evacAge = fract(uEvacRainTime * (0.25 + evacSeed.z * 0.41) + evacSeed.x * 9.0);
        float evacLife = smoothstep(0.0, 0.15, evacAge) * (1.0 - smoothstep(0.68, 1.0, evacAge));
        float evacDroplet = step(evacSeed.z, uWet * ${glass ? '0.93' : '0.72'}) * mix(1.0, evacLife, evacRunning);
        ${finish === 'windscreen' ? `
          float evacPlane = dot(vEvacCar.yz, vec2(0.72, 0.69));
          float evacSwept = max(evacWiped(vec2(vEvacCar.x, evacPlane), uEvacWiperPivots.xy),
                                evacWiped(vec2(vEvacCar.x, evacPlane), uEvacWiperPivots.zw));
          evacDroplet *= 1.0 - evacSwept * 0.94 * smoothstep(0.20, 0.29, uWet);
        ` : ''}
        float evacPixel = max(length(dFdx(evacUV)), length(dFdy(evacUV)));
        evacDroplet *= 1.0 - smoothstep(0.36, 0.94, evacPixel);
        float evacDome = (1.0 - smoothstep(0.32, 1.05, evacDist)) * evacDroplet;
        normal = normalize(normal + vec3(evacDelta * (evacDome * 1.8), 0.0));
        float evacRim = smoothstep(0.63, 0.82, evacDist) * (1.0 - smoothstep(0.89, 1.09, evacDist));
        float evacGlint = (1.0 - smoothstep(0.06, 0.31, length(evacDelta / evacRadius - vec2(-0.34, 0.30)))) * evacDroplet;
        diffuseColor.rgb = diffuseColor.rgb * (1.0 - evacRim * evacDroplet * 0.17) + vec3(0.18, 0.23, 0.27) * evacGlint;
      `}
    `);
  });
}
