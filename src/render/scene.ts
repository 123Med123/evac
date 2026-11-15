import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { World, XY } from '../world/build';
import { heightAt } from '../world/geo';
import { EDGE_MARGIN } from '../game/drive';
import { buildBuildingGeometry } from './buildings';
import { Props } from './props';
import { TownModels } from './townModels';
import { addWindows, addRainOnGlassAndPaint, Debris, makeWaterMaterial, Spray, StormSky, type CarWeather, type WeatherFallback } from './realism';

/**
 * The 3D neighbourhood, plain three.js. Budget for venue laptops on integrated GPUs:
 * all buildings in ONE merged mesh, all roads in ONE mesh, flood water as ONE shader mesh,
 * no post-processing, pixel ratio capped at 1.5.
 *
 * Axes: three.x = metres east, three.z = −(metres north), three.y = height above the area's
 * lowest point × VZ. Terrain relief is exaggerated slightly so the valley reads on screen.
 */

export const VZ = 1.5;

export interface CarPose {
  x: number;
  y: number;
  heading: number;
  speed: number;
  depth: number;
  braking?: boolean;
}

const ROAD_WIDTH: Record<string, number> = {
  motorway: 14,
  trunk: 12,
  primary: 10,
  secondary: 9,
  tertiary: 8,
  residential: 6.5,
  unclassified: 6,
  living_street: 5,
  service: 4,
};

function labelSprite(text: string, color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = '700 44px "Space Grotesk Variable", system-ui, sans-serif';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48;
  c.width = w;
  c.height = 76;
  ctx.font = font;
  ctx.fillStyle = 'rgba(7,11,18,0.82)';
  ctx.beginPath();
  ctx.roundRect(0, 0, w, 76, 18);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#eef3fb';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 24, 40);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(w / 6, 76 / 6, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export class EvacRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(58, 1, 0.5, 4000);
  private readonly base: number;
  private readonly waterUniforms: Record<string, THREE.IUniform>;
  private readonly car: THREE.Group;
  private readonly carLights: THREE.SpotLight;
  private readonly rain: THREE.LineSegments;
  private readonly rainSeeds: Float32Array;
  private readonly neighbourBeacon: THREE.Group;
  private readonly beacons: THREE.Group[] = [];
  private homeBeacon!: THREE.Group;
  private markersHidden = false;

  /** Show or hide the shelter / home / rescue markers and their labels (hidden on the game-over screen). */
  setMarkersVisible(visible: boolean): void {
    this.markersHidden = !visible;
    for (const b of this.beacons) b.visible = visible;
    this.homeBeacon.visible = visible;
  }
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private readonly observer: ResizeObserver;
  private time = 0;
  private shake = 0;
  private overview = 1;
  private bodyMat!: THREE.MeshPhysicalMaterial;
  /** Lamp lenses that glow at night (from the detailed car model). */
  private lampMats: { mat: THREE.MeshStandardMaterial; color: THREE.Color; night: number; day: number; brake: boolean }[] = [];
  private readonly carWeather: CarWeather = {
    wet: { value: 0 }, speed: { value: 0 }, time: { value: 0 },
    depth: { value: 0 }, mud: { value: 0 }, wiper: { value: 0 }, travel: { value: 0 },
    wiperPivots: new THREE.Vector4(-0.318, 0.17, 0.318, 0.17),
  };
  private readonly wipers: THREE.Group[] = [];
  private readonly wiperAxis = new THREE.Vector3(0, -0.69, 0.72).normalize();
  private readonly lightForward = new THREE.Vector3();
  private readonly beamOpacity = { value: 0.06 };
  private wheelRadius = 0.42;
  private disposed = false;
  private readonly hemi: THREE.HemisphereLight;
  private readonly sun: THREE.DirectionalLight;
  private readonly sky = new StormSky();
  private readonly spray = new Spray();
  private debris!: Debris;
  private props!: Props;
  /** Scene parts that make up the town, for the "Export 3D town" button. */
  private readonly exportParts: THREE.Object3D[] = [];
  private buildingsMesh!: THREE.Mesh;
  private townModels!: TownModels;
  private readonly weatherFallbacks: WeatherFallback[] = [];
  private weatherFailed = false;
  private readonly nightU = { value: 1 };
  /** Water surface height in scene units; buildings stain below it. */
  private readonly waterY = { value: -1e4 };
  private wheels: THREE.Object3D[] = [];
  private lastHeading = 0;
  private roll = 0;
  private pitch = 0;
  // Quality governor: if frames take too long, render fewer pixels (and give them back when it recovers).
  private basePixelRatio = 1;
  private pixelScale = 1;
  private frameEma = 1 / 60;
  private slowFor = 0;
  private fastFor = 0;
  private baseHemi = 0.9;
  /** Called when a thunderclap should be heard (a moment after the flash). */
  onThunder: (() => void) | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly world: World,
  ) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 1.5, powerPreference: 'high-performance' });
    this.renderer.debug.onShaderError = () => {
      this.weatherFailed = true;
    };
    this.renderer.setPixelRatio(dpr);
    this.basePixelRatio = dpr;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    let lo = Infinity;
    for (const h of world.terrain.heights) lo = Math.min(lo, h);
    this.base = lo;

    // Storm light: overcast sky, cool light, fog that swallows the edge of the map.
    const sky = new THREE.Color('#1b2533');
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, 260, 1100);
    this.hemi = new THREE.HemisphereLight('#9fb4cc', '#2a2a22', 1.1);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#dfe8f5', 1.4);
    this.sun.position.set(-300, 500, 200);
    this.scene.add(this.sun);

    {
      const m = this.buildTerrain();
      this.scene.add(m);
      this.exportParts.push(m);
    }
    const water = this.buildWater();
    this.waterUniforms = (water.material as THREE.ShaderMaterial).uniforms;
    this.scene.add(water);
    {
      const m = this.buildRoads();
      this.scene.add(m);
      this.exportParts.push(m);
    }
    {
      const m = this.buildRoadMarkings();
      this.scene.add(m);
      this.exportParts.push(m);
    }
    // A neutral studio-style environment gives wet roads, paint and glass something to reflect (no asset download).
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.3;
    pmrem.dispose();
    this.buildingsMesh = this.buildBuildings();
    this.scene.add(this.buildingsMesh);
    this.exportParts.push(this.buildingsMesh);
    {
      const m = this.buildBarriers();
      this.scene.add(m);
      this.exportParts.push(m);
    }
    // Real building models replace matching box footprints near home, once they have loaded.
    this.townModels = new TownModels(world, this.base, VZ, {
      night: this.nightU, waterY: this.waterY, time: this.waterUniforms.uTime!, verticalScale: VZ,
    }, (restore) => this.registerWeather(restore), (skip) => {
      this.buildingsMesh.geometry.dispose();
      this.buildingsMesh.geometry = buildBuildingGeometry(world.buildings, this.base, VZ, skip);
    });
    this.scene.add(this.townModels.group);
    this.exportParts.push(this.townModels.group);
    this.buildRivers();
    this.scene.add(this.sky.mesh);
    this.debris = new Debris(world, this.base, VZ);
    this.scene.add(this.debris.mesh, this.spray.points);

    // Shelters: green light columns with names, visible over the rooftops.
    world.shelters.forEach((s, i) => {
      const g = this.beacon(s.x, s.y, '#3ddc97', `${i === 0 ? 'SHELTER' : 'Shelter'} · ${s.name}`);
      this.beacons.push(g);
      this.scene.add(g);
    });
    // Whoever needs rescuing right now: an orange column that moves to each new mission.
    const home = world.nodes[world.home]!;
    this.neighbourBeacon = this.beacon(home.x, home.y, '#ffb547', 'Needs a ride!');
    this.neighbourBeacon.visible = false;
    this.scene.add(this.neighbourBeacon);
    this.homeBeacon = this.beacon(home.x, home.y, '#eef3fb', 'Home', 18);
    this.scene.add(this.homeBeacon);
    this.props = new Props(world, (x, y) => this.toV(x, y), this.neighbourBeacon);
    this.scene.add(this.props.group);
    this.exportParts.push(this.props.group);

    this.car = this.buildCar();
    this.scene.add(this.car);
    this.exportParts.push(this.car);
    this.carLights = new THREE.SpotLight('#fff4d6', 60, 90, 0.5, 0.6, 1.2);
    this.scene.add(this.carLights, this.carLights.target);

    // Rain: streaks in a box that follows the camera.
    const drops = 1600;
    this.rainSeeds = new Float32Array(drops * 3);
    for (let i = 0; i < drops; i++) this.rainSeeds.set([(Math.random() - 0.5) * 160, Math.random() * 70, (Math.random() - 0.5) * 160], i * 3);
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(drops * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: '#a9bccf', transparent: true, opacity: 0.35 }));
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);

    const start = this.toV(home.x, home.y);
    this.camPos.set(start.x - 120, start.y + 220, start.z + 200);
    this.camLook.copy(start);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement ?? canvas);
    this.resize();
  }

  private registerWeather(restore: WeatherFallback): void {
    if (this.weatherFailed) restore();
    else this.weatherFallbacks.push(restore);
  }

  /** World metres → three.js position on the ground. */
  toV(x: number, y: number, lift = 0): THREE.Vector3 {
    return new THREE.Vector3(x, (heightAt(this.world.terrain, x, y) - this.base) * VZ + lift, -y);
  }

  resize(): void {
    const el = this.canvas.parentElement ?? this.canvas;
    const w = Math.max(1, el.clientWidth);
    const h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  splash(): void {
    this.shake = Math.max(this.shake, 0.6);
  }

  /** 0 = chase camera, 1 = high overview (intro and end of a run). */
  setOverview(v: number): void {
    this.overview = v;
  }

  /** Car paint from the equipped shop skin. */
  setSkin(color: string): void {
    this.bodyMat.color.set(color);
  }

  /** Day (light theme) vs storm night (dark theme): sky, fog and light follow the colour theme the player chose. */
  setTheme(theme: 'light' | 'dark'): void {
    const day = theme === 'light';
    const sky = new THREE.Color(day ? '#8fa6bd' : '#1b2533');
    this.scene.background = sky;
    if (this.scene.fog instanceof THREE.Fog) this.scene.fog.color = sky;
    this.baseHemi = day ? 1.5 : 0.75;
    this.hemi.intensity = this.baseHemi;
    this.sun.intensity = day ? 2.0 : 0.6;
    this.renderer.toneMappingExposure = day ? 1.1 : 0.95;
    this.carLights.intensity = day ? 20 : 90;
    for (const l of this.lampMats) {
      l.mat.emissive.copy(l.color);
      l.mat.emissiveIntensity = day ? l.day : l.night;
    }
    this.sky.setNight(!day);
    this.scene.environmentIntensity = day ? 0.4 : 0.14;
    this.props.setNight(!day);
    this.nightU.value = day ? 0 : 1;
    const w = this.waterUniforms;
    w.uNight!.value = day ? 0 : 1;
    (w.uSkyTop!.value as THREE.Color).set(day ? '#5d6f84' : '#05070c');
    (w.uSkyHorizon!.value as THREE.Color).set(day ? '#9aa8b6' : '#1b2533');
    (w.uFogColor!.value as THREE.Color).copy(sky);
  }

  /** Watch the frame time; sustained slowness lowers the render resolution, sustained headroom raises it again. */
  private governQuality(frameSeconds: number): void {
    // Ignore long stalls (tab hidden, window dragged): they say nothing about the GPU.
    if (frameSeconds <= 0 || frameSeconds > 0.25) return;
    this.frameEma += (frameSeconds - this.frameEma) * 0.06;
    if (this.frameEma > 0.03) {
      this.slowFor += frameSeconds;
      this.fastFor = 0;
    } else if (this.frameEma < 0.019) {
      this.fastFor += frameSeconds;
      this.slowFor = 0;
    } else {
      this.slowFor = 0;
      this.fastFor = 0;
    }
    let next = this.pixelScale;
    if (this.slowFor > 2.5 && this.pixelScale > 0.55) next = Math.max(0.55, this.pixelScale * 0.8);
    else if (this.fastFor > 8 && this.pixelScale < 1) next = Math.min(1, this.pixelScale * 1.15);
    if (next !== this.pixelScale) {
      this.pixelScale = next;
      this.slowFor = 0;
      this.fastFor = 0;
      this.renderer.setPixelRatio(this.basePixelRatio * this.pixelScale);
      this.resize();
    }
  }

  render(car: CarPose, level: number, rescue: { x: number; y: number } | null, frameSeconds: number): void {
    const dt = Math.min(frameSeconds, 0.1);
    this.time += dt;
    this.governQuality(frameSeconds);
    this.waterUniforms.uLevel!.value = level;
    this.waterY.value = (level - this.base) * VZ;
    this.waterUniforms.uTime!.value = this.time;
    const rain = this.carWeather;
    const speed = Math.abs(car.speed);
    rain.wet.value = Math.min(1, this.time / 20);
    rain.speed.value = speed;
    rain.time.value = this.time;
    rain.depth.value = car.depth;
    rain.travel.value = (rain.travel.value + speed * dt * 0.038) % 120;
    if (speed > 0.8 && car.depth > 0.05) {
      rain.mud.value = Math.min(1, rain.mud.value + dt * Math.min(0.42, car.depth * speed * 0.10));
    }
    const sweep = rain.wet.value > 0.2 ? (0.5 - 0.5 * Math.cos(this.time * Math.PI * 2)) * 1.34 : 0;
    rain.wiper.value = sweep;
    for (const wiper of this.wipers) wiper.quaternion.setFromAxisAngle(this.wiperAxis, sweep);
    for (const lamp of this.lampMats) {
      lamp.mat.emissiveIntensity = (this.nightU.value ? lamp.night : lamp.day) + (car.braking && lamp.brake ? 2.7 : 0);
    }
    this.beamOpacity.value = (0.045 + this.nightU.value * 0.11) * (0.65 + 0.35 * rain.wet.value);

    // Car: sit on the road, or float and bob when the water is deep.
    const groundY = (heightAt(this.world.terrain, car.x, car.y) - this.base) * VZ;
    const waterY = (level - this.base) * VZ;
    const floating = car.depth > 0.05;
    // Sit on the road surface (roads are drawn 0.25 above the terrain), not buried in it.
    const y = floating ? Math.max(groundY + 0.25, waterY - 0.4) + Math.sin(this.time * 4) * 0.08 : groundY + 0.25;
    const bounce = floating ? 0 : Math.sin(this.time * (9 + speed * 0.7)) * Math.min(0.026, speed * 0.0018);
    this.car.position.set(car.x, y + bounce, -car.y);
    this.car.rotation.order = 'YXZ';
    this.car.rotation.y = car.heading - Math.PI / 2;
    // Pitch with the slope: compare the ground 2.2 m ahead and behind.
    const hx = Math.cos(car.heading);
    const hy = Math.sin(car.heading);
    const ahead = heightAt(this.world.terrain, car.x + hx * 2.2, car.y + hy * 2.2) * VZ;
    const behind = heightAt(this.world.terrain, car.x - hx * 2.2, car.y - hy * 2.2) * VZ;
    const slope = Math.atan2(ahead - behind, 4.4);
    this.pitch += (THREE.MathUtils.clamp(slope + (car.braking ? -0.028 : 0), -0.5, 0.5) - this.pitch) * Math.min(1, dt * 10);
    // Body roll into turns, and wheels that actually turn with the road speed.
    let turnRate = (car.heading - this.lastHeading) / Math.max(dt, 1e-3);
    turnRate = Math.atan2(Math.sin(turnRate * dt), Math.cos(turnRate * dt)) / Math.max(dt, 1e-3);
    this.lastHeading = car.heading;
    this.roll += (THREE.MathUtils.clamp(-turnRate * Math.abs(car.speed) * 0.004, -0.08, 0.08) - this.roll) * Math.min(1, dt * 6);
    this.car.rotation.z = this.roll + (floating ? Math.sin(this.time * 2.3) * 0.04 : 0);
    this.car.rotation.x = this.pitch + (floating ? Math.sin(this.time * 1.7) * 0.035 : 0);
    for (const wheel of this.wheels) wheel.rotation.x -= (car.speed * dt) / this.wheelRadius;
    if (car.depth > 0.03 && Math.abs(car.speed) > 1.5) this.spray.emit(this.car, car.speed, car.depth, dt);
    this.spray.update(dt);
    this.debris.update(level, this.time);
    this.props.update(level, dt);
    const fwd = this.lightForward.set(Math.cos(car.heading), 0, -Math.sin(car.heading));
    this.carLights.position.copy(this.car.position).addScaledVector(fwd, 2);
    this.carLights.position.y += 1.4;
    this.carLights.target.position.copy(this.car.position).addScaledVector(fwd, 30);

    for (const b of this.beacons) b.children[0]!.scale.y = 1 + Math.sin(this.time * 2) * 0.03;
    this.neighbourBeacon.visible = !this.markersHidden && !!rescue;
    if (rescue) {
      this.neighbourBeacon.position.copy(this.toV(rescue.x, rescue.y));
      this.neighbourBeacon.scale.setScalar(1 + Math.sin(this.time * 5) * 0.06);
    }

    // Camera: behind and above the car looking ahead; blends to a high overview when asked.
    const speedK = Math.min(1, Math.abs(car.speed) / 15);
    const chasePos = this.car.position.clone().addScaledVector(fwd, -(16 + speedK * 6)).add(new THREE.Vector3(0, 9 + speedK * 2, 0));
    const chaseLook = this.car.position.clone().addScaledVector(fwd, 14).add(new THREE.Vector3(0, 1.5, 0));
    const overPos = this.car.position.clone().add(new THREE.Vector3(-120, 220, 200));
    const desiredPos = chasePos.lerp(overPos, this.overview);
    const desiredLook = chaseLook.lerp(this.car.position, this.overview);
    const k = Math.min(1, dt * (this.overview > 0.5 ? 1.2 : 3.2));
    this.camPos.lerp(desiredPos, k);
    this.camLook.lerp(desiredLook, k);
    this.shake *= Math.exp(-dt * 4);
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * this.shake, this.camPos.y + (Math.random() - 0.5) * this.shake, this.camPos.z);
    this.camera.lookAt(this.camLook);

    // Rain around the camera, slanting with the wind.
    const pos = this.rain.geometry.attributes.position as THREE.BufferAttribute;
    const c = this.camera.position;
    const n = this.rainSeeds.length / 3;
    for (let i = 0; i < n; i++) {
      let ry = this.rainSeeds[i * 3 + 1]! - dt * 38;
      if (ry < 0) ry += 70;
      this.rainSeeds[i * 3 + 1] = ry;
      const rx = c.x + this.rainSeeds[i * 3]!;
      const rz = c.z + this.rainSeeds[i * 3 + 2]!;
      const top = c.y - 30 + ry;
      pos.setXYZ(i * 2, rx, top, rz);
      pos.setXYZ(i * 2 + 1, rx + 0.4, top - 1.6, rz + 0.2);
    }
    pos.needsUpdate = true;

    // Storm: clouds drift; lightning lights the whole scene, thunder follows a moment later.
    if (this.sky.update(dt, this.camera.position)) this.onThunder?.();
    const flash = this.sky.flash;
    this.hemi.intensity = this.baseHemi + flash * 3;
    this.waterUniforms.uFlash!.value = flash;

    this.renderer.render(this.scene, this.camera);
    if (this.weatherFailed && this.weatherFallbacks.length) {
      for (const restore of this.weatherFallbacks) restore();
      this.weatherFallbacks.length = 0;
    }
  }

  /**
   * Top-down, north-up snapshot of the whole area at a given water level (for the debrief map).
   * Returns the PNG data URL and a mapper from world metres to image pixels.
   */
  /**
   * Save the town as it is right now (terrain, roads, buildings, props, the car and the flood surface at `level`)
   * as a binary glTF, so it can be path-traced in Blender Cycles for hero images. The live water uses a custom
   * shader that glTF cannot carry, so the flood is rebuilt as a flat mesh over every flooded terrain cell.
   */
  async exportTown(level: number): Promise<Blob> {
    const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
    const root = new THREE.Group();
    root.name = 'evac-town';
    // Clones share geometry and materials (cheap) so the exporter never touches the live scene.
    for (const part of this.exportParts) {
      const c = part.clone(true);
      c.visible = true;
      root.add(c);
    }
    root.add(this.buildFloodMesh(level));
    const glb = await new GLTFExporter().parseAsync(root, { binary: true, onlyVisible: false, maxTextureSize: 1024 });
    return new Blob([glb as ArrayBuffer], { type: 'model/gltf-binary' });
  }

  /** The flood as a flat mesh: one quad over each terrain cell that is underwater at `level`. */
  private buildFloodMesh(level: number): THREE.Mesh {
    const t = this.world.terrain;
    const y = (level - this.base) * VZ + 0.02;
    const pos: number[] = [];
    const wet = (r: number, c: number) => {
      const i = r * t.cols + c;
      return this.world.arrival[i]! <= level && t.heights[i]! < level;
    };
    for (let r = 0; r < t.rows - 1; r++) {
      for (let c = 0; c < t.cols - 1; c++) {
        if (!(wet(r, c) || wet(r, c + 1) || wet(r + 1, c) || wet(r + 1, c + 1))) continue;
        const x0 = t.minX + c * t.cellX;
        const x1 = t.minX + (c + 1) * t.cellX;
        const z0 = -(t.maxY - r * t.cellY);
        const z1 = -(t.maxY - (r + 1) * t.cellY);
        pos.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    // Named so a Blender script can find it and give it a transmissive, absorbing water material.
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ name: 'flood_water', color: '#5b4a33', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.85 }));
    mesh.name = 'flood_water';
    return mesh;
  }

  snapshot(level: number, width = 1200): { image: string; width: number; height: number; toPx: (p: XY) => [number, number] } {
    const t = this.world.terrain;
    const spanX = t.maxX - t.minX;
    const spanY = t.maxY - t.minY;
    const height = Math.round((width * spanY) / spanX);
    const cx = (t.minX + t.maxX) / 2;
    const cy = (t.minY + t.maxY) / 2;
    const cam = new THREE.OrthographicCamera(-spanX / 2, spanX / 2, spanY / 2, -spanY / 2, 1, 3000);
    cam.position.set(cx, 1500, -cy);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, -cy);

    const prevSize = this.renderer.getSize(new THREE.Vector2());
    const prevRatio = this.renderer.getPixelRatio();
    const fog = this.scene.fog;
    this.scene.fog = null;
    this.rain.visible = false;
    this.sky.mesh.visible = false;
    this.spray.points.visible = false;
    this.car.visible = false;
    for (const b of this.beacons) b.visible = false;
    this.neighbourBeacon.visible = false;
    this.waterUniforms.uLevel!.value = level;

    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.renderer.render(this.scene, cam);
    const image = this.renderer.domElement.toDataURL('image/png');

    this.renderer.setPixelRatio(prevRatio);
    this.renderer.setSize(prevSize.x, prevSize.y, false);
    this.scene.fog = fog;
    this.rain.visible = true;
    this.sky.mesh.visible = true;
    this.spray.points.visible = true;
    this.car.visible = true;
    for (const b of this.beacons) b.visible = true;
    this.resize();

    const toPx = (p: XY): [number, number] => [
      Math.round(((p[0] - t.minX) / spanX) * width * 10) / 10,
      Math.round(((t.maxY - p[1]) / spanY) * height * 10) / 10,
    ];
    return { image, width, height, toPx };
  }

  dispose(): void {
    this.disposed = true;
    this.props.dispose();
    this.townModels.dispose();
    this.observer.disconnect();
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh || o instanceof THREE.LineSegments || o instanceof THREE.Sprite || o instanceof THREE.Line) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          (m as THREE.SpriteMaterial).map?.dispose();
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
  }

  // ------------------------------------------------------------------ builders

  private gridIndex(): number[] {
    const t = this.world.terrain;
    const idx: number[] = [];
    for (let r = 0; r < t.rows - 1; r++) {
      for (let c = 0; c < t.cols - 1; c++) {
        const i = r * t.cols + c;
        idx.push(i, i + t.cols, i + 1, i + 1, i + t.cols, i + t.cols + 1);
      }
    }
    return idx;
  }

  private buildTerrain(): THREE.Mesh {
    const t = this.world.terrain;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(t.cols * t.rows * 3);
    const col = new Float32Array(t.cols * t.rows * 3);
    const low = new THREE.Color('#3b4632');
    const high = new THREE.Color('#5d6a47');
    const tmp = new THREE.Color();
    let hi = -Infinity;
    for (const h of t.heights) hi = Math.max(hi, h);
    for (let r = 0; r < t.rows; r++) {
      for (let c = 0; c < t.cols; c++) {
        const i = r * t.cols + c;
        const h = t.heights[i]!;
        pos.set([t.minX + c * t.cellX, (h - this.base) * VZ, -(t.maxY - r * t.cellY)], i * 3);
        tmp.copy(low).lerp(high, hi > this.base ? (h - this.base) / (hi - this.base) : 0.5);
        col.set([tmp.r, tmp.g, tmp.b], i * 3);
      }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(this.gridIndex());
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  }

  private buildWater(): THREE.Mesh {
    const t = this.world.terrain;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(t.cols * t.rows * 3);
    for (let r = 0; r < t.rows; r++) {
      for (let c = 0; c < t.cols; c++) pos.set([t.minX + c * t.cellX, 0, -(t.maxY - r * t.cellY)], (r * t.cols + c) * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aArrival', new THREE.BufferAttribute(Float32Array.from(this.world.arrival), 1));
    geo.setAttribute('aGround', new THREE.BufferAttribute(Float32Array.from(t.heights), 1));
    geo.setIndex(this.gridIndex());
    const mesh = new THREE.Mesh(geo, makeWaterMaterial(this.world.schedule.startLevel, this.base, VZ));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  private buildRoads(): THREE.Mesh {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const asphalt = new THREE.Color('#3a3d42');
    const major = new THREE.Color('#4a4d52');
    for (const e of this.world.edges) {
      const width = ROAD_WIDTH[e.kind] ?? 6;
      const w = width / 2;
      const c = width >= 8 ? major : asphalt;
      // Densify: a long straight ribbon between two far-apart map points would cut through hills between them.
      const pts: XY[] = [];
      for (let k = 0; k < e.points.length; k++) {
        const p = e.points[k]!;
        const q = e.points[k - 1];
        if (q) {
          const n = Math.min(40, Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 4));
          for (let s = 1; s < n; s++) pts.push([q[0] + ((p[0] - q[0]) * s) / n, q[1] + ((p[1] - q[1]) * s) / n]);
        }
        pts.push(p);
      }
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[Math.max(0, i - 1)]!;
        const next = pts[Math.min(pts.length - 1, i + 1)]!;
        let dx = next[0] - prev[0];
        let dy = next[1] - prev[1];
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        const [x, y] = pts[i]!;
        const lift = e.bridge ? 3 : 0.25;
        const l = this.toV(x - dy * w, y + dx * w, lift);
        const r = this.toV(x + dy * w, y - dx * w, lift);
        pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (i > 0) {
          const a = base + (i - 1) * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      // Rain-soaked asphalt: low roughness so it picks up reflections of the sky and the headlights.
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.22, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    mesh.renderOrder = 1;
    return mesh;
  }

  /**
   * Lane markings: a dashed centre line (yellow on the big roads, white elsewhere) and solid white edge lines
   * on wide roads, as one merged mesh sitting a hair above the asphalt.
   */
  private buildRoadMarkings(): THREE.Mesh {
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const white = new THREE.Color('#d9d9d2');
    const yellow = new THREE.Color('#d9b43a');
    const lift = 0.3;
    // A point at distance s along a polyline, and its unit direction.
    const at = (pts: XY[], cum: number[], s: number) => {
      let i = 1;
      while (i < cum.length - 1 && cum[i]! < s) i++;
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const seg = cum[i]! - cum[i - 1]! || 1;
      const k = Math.min(1, Math.max(0, (s - cum[i - 1]!) / seg));
      const dx = (b[0] - a[0]) / seg;
      const dy = (b[1] - a[1]) / seg;
      return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, dx, dy };
    };
    const strip = (pts: XY[], cum: number[], from: number, to: number, offset: number, half: number, c: THREE.Color) => {
      const base = pos.length / 3;
      const steps = Math.max(1, Math.ceil((to - from) / 1.5));
      for (let k = 0; k <= steps; k++) {
        const p = at(pts, cum, from + ((to - from) * k) / steps);
        // Perpendicular (left of travel) offset, then the half-width either side of it.
        const nx = -p.dy;
        const ny = p.dx;
        const l = this.toV(p.x + nx * (offset - half), p.y + ny * (offset - half), lift);
        const r = this.toV(p.x + nx * (offset + half), p.y + ny * (offset + half), lift);
        pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
        col.push(c.r, c.g, c.b, c.r, c.g, c.b);
        if (k > 0) {
          const a = base + (k - 1) * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
    };
    for (const e of this.world.edges) {
      const width = ROAD_WIDTH[e.kind] ?? 6;
      if (e.bridge || width < 6 || e.length < 14 || e.points.length < 2) continue;
      const cum = [0];
      for (let i = 1; i < e.points.length; i++) cum.push(cum[i - 1]! + Math.hypot(e.points[i]![0] - e.points[i - 1]![0], e.points[i]![1] - e.points[i - 1]![1]));
      const total = cum[cum.length - 1]!;
      const major = width >= 8;
      // Keep clear of junctions: start and stop a few metres in.
      const margin = Math.min(5, total / 4);
      for (let s = margin; s + 3.2 < total - margin; s += 7) strip(e.points, cum, s, s + 3.2, 0, 0.09, major ? yellow : white);
      if (width >= 8) {
        strip(e.points, cum, margin, total - margin, width / 2 - 0.55, 0.07, white);
        strip(e.points, cum, margin, total - margin, -(width / 2 - 0.55), 0.07, white);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.1, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }),
    );
    mesh.renderOrder = 1;
    return mesh;
  }

  /** A wall of red-and-white road barriers just inside the edge of the mapped area (the car cannot pass). */
  private buildBarriers(): THREE.InstancedMesh {
    const t = this.world.terrain;
    const x0 = t.minX + EDGE_MARGIN;
    const x1 = t.maxX - EDGE_MARGIN;
    const y0 = t.minY + EDGE_MARGIN;
    const y1 = t.maxY - EDGE_MARGIN;
    const seg = 3.2;
    const spots: { x: number; y: number; rot: number }[] = [];
    const side = (ax: number, ay: number, bx: number, by: number) => {
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / seg);
      const rot = Math.atan2(by - ay, bx - ax);
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        spots.push({ x: ax + (bx - ax) * k, y: ay + (by - ay) * k, rot });
      }
    };
    side(x0, y0, x1, y0);
    side(x1, y0, x1, y1);
    side(x1, y1, x0, y1);
    side(x0, y1, x0, y0);
    const geo = new THREE.BoxGeometry(seg, 1.1, 0.7);
    geo.translate(0, 0.55, 0);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.65 }), spots.length);
    const dummy = new THREE.Object3D();
    const red = new THREE.Color('#d8432f');
    const white = new THREE.Color('#f1efe9');
    spots.forEach((s, i) => {
      const p = this.toV(s.x, s.y);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, s.rot, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, i % 2 ? red : white);
    });
    mesh.frustumCulled = false;
    return mesh;
  }

  private buildBuildings(): THREE.Mesh {
    const geo = buildBuildingGeometry(this.world.buildings, this.base, VZ);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide });
    addWindows(mat, this.nightU, this.waterY);
    return new THREE.Mesh(geo, mat);
  }

  private buildRivers() {
    const mat = new THREE.LineBasicMaterial({ color: '#5f8fb4' });
    for (const line of this.world.waterLines) {
      const g = new THREE.BufferGeometry().setFromPoints(line.map(([x, y]) => this.toV(x, y, 0.3)));
      this.scene.add(new THREE.Line(g, mat));
    }
  }

  private beacon(x: number, y: number, color: string, label: string, height = 70): THREE.Group {
    const g = new THREE.Group();
    g.position.copy(this.toV(x, y));
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 3.2, height, 16, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    column.position.y = height / 2;
    g.add(column);
    const ring = new THREE.Mesh(new THREE.RingGeometry(5, 6.5, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;
    g.add(ring);
    const sprite = labelSprite(label, color);
    sprite.position.y = height + 6;
    g.add(sprite);
    return g;
  }

  /** Low-poly car; its nose points −z, which matches rotation.y = heading − π/2. */
  private buildCar(): THREE.Group {
    const g = new THREE.Group();
    // Car paint with a wet clear-coat; shared by the stand-in and the detailed model so skins apply to both.
    this.bodyMat = new THREE.MeshPhysicalMaterial({ color: '#d63c3c', roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 0.9, 4.4), this.bodyMat);
    body.position.y = 0.75;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 2.2), new THREE.MeshStandardMaterial({ color: '#1d2733', roughness: 0.15, metalness: 0.6 }));
    cabin.position.set(0, 1.5, 0.2);
    g.add(body, cabin);
    const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: '#111' });
    for (const [x, z] of [
      [-1, 1.4],
      [1, 1.4],
      [-1, -1.4],
      [1, -1.4],
    ] as const) {
      // Wheel in a pivot so it can spin around its axle.
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.32, 6), new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.8, roughness: 0.3 }));
      hub.geometry.rotateZ(Math.PI / 2);
      w.add(hub);
      w.position.set(x, 0.42, z);
      g.add(w);
      this.wheels.push(w);
    }
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fff7d6' });
    for (const x of [-0.65, 0.65]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), lampMat);
      lamp.position.set(x, 0.85, -2.22);
      g.add(lamp);
    }
    this.loadCarModel(g);
    return g;
  }

  private mountWipers(model: THREE.Object3D, parts: THREE.Mesh[]): void {
    const arms = parts.filter((part) => /[ _]arm/.test(part.name));
    arms.sort((a, b) => a.matrixWorld.elements[12]! - b.matrixWorld.elements[12]!);
    for (const [i, arm] of arms.entries()) {
      arm.geometry.computeBoundingBox();
      const bounds = arm.geometry.boundingBox!;
      const a = new THREE.Vector3(0, bounds.min.y, 0).applyMatrix4(arm.matrixWorld);
      const b = new THREE.Vector3(0, bounds.max.y, 0).applyMatrix4(arm.matrixWorld);
      const hinge = a.y < b.y ? a : b;
      const pivot = new THREE.Group();
      pivot.name = 'Wiper pivot ' + i;
      pivot.position.copy(hinge);
      model.add(pivot);
      pivot.updateWorldMatrix(true, false);
      pivot.attach(arm);
      for (const blade of parts) {
        if (!/[ _]blade/.test(blade.name)) continue;
        const bladeX = blade.matrixWorld.elements[12]!;
        const otherX = arms[1 - i]?.matrixWorld.elements[12];
        if (otherX === undefined || Math.abs(bladeX - hinge.x) < Math.abs(bladeX - otherX)) pivot.attach(blade);
      }
      const plane = 0.72 * hinge.y + 0.69 * hinge.z;
      if (i < 2) {
        this.carWeather.wiperPivots.setComponent(i * 2, hinge.x);
        this.carWeather.wiperPivots.setComponent(i * 2 + 1, plane);
      }
      this.wipers.push(pivot);
    }
  }

  private addBeamCones(model: THREE.Object3D, sources: THREE.Vector3[]): void {
    if (!sources.length) return;
    const geometry = new THREE.ConeGeometry(2.65, 16, 14, 1, true);
    geometry.rotateX(Math.PI / 2);
    geometry.translate(0, 0, -8);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: this.beamOpacity },
      vertexShader: `
        varying vec3 vRay;
        varying vec3 vNormal;
        varying float vFalloff;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vRay = -p.xyz;
          vNormal = normalize(normalMatrix * normal);
          vFalloff = clamp(-position.z / 16.0, 0.0, 1.0);
          gl_Position = projectionMatrix * p;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vRay;
        varying vec3 vNormal;
        varying float vFalloff;
        void main() {
          float edge = abs(dot(normalize(vRay), normalize(vNormal)));
          float alpha = smoothstep(0.02, 0.35, edge) * pow(1.0 - vFalloff, 1.8) * uOpacity;
          gl_FragColor = vec4(vec3(1.0, 0.88, 0.68), alpha);
        }
      `,
    });
    for (const source of sources) {
      const cone = new THREE.Mesh(geometry, material);
      cone.name = 'Headlight rain beam';
      cone.position.copy(source);
      cone.rotation.x = -0.024;
      model.add(cone);
      this.registerWeather(() => { cone.visible = false; });
    }
  }

  /**
   * Swap the stand-in for the detailed hatchback (public/models/car.glb: Y up, metres, nose −Z,
   * wheels named wheel_FL/FR/RL/RR, paint mesh `paint`). If it fails to load, the stand-in stays.
   */
  private loadCarModel(g: THREE.Group): void {
    new GLTFLoader().load(
      `${import.meta.env.BASE_URL}models/car.glb`,
      (gltf) => {
        if (this.disposed) return;
        const model = gltf.scene;
        const wheels: THREE.Object3D[] = [];
        const lamps = new Map<THREE.MeshStandardMaterial, { night: number; day: number; brake: boolean }>();
        const glassGroups = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
        const wiperParts: THREE.Mesh[] = [];
        const wetTyres = new Set<THREE.MeshStandardMaterial>();
        const beamSources: THREE.Vector3[] = [];
        model.updateMatrixWorld(true);
        model.traverse((o) => {
          if (/^wheel_(FL|FR|RL|RR)$/.test(o.name)) wheels.push(o);
          if (!(o instanceof THREE.Mesh)) return;
          if (o.name === 'paint') {
            o.material = this.bodyMat;
            this.registerWeather(addRainOnGlassAndPaint(this.bodyMat, this.carWeather, 'paint', o.matrixWorld.clone()));
          }
          const mat = o.material as THREE.MeshStandardMaterial;
          if (!mat?.isMeshStandardMaterial) return;
          if (mat.name === 'Smoked glass') {
            const windscreen = o.name === 'glass_0_front';
            let patched = windscreen ? undefined : glassGroups.get(mat);
            if (!patched) {
              patched = mat.clone();
              if (!windscreen) glassGroups.set(mat, patched);
              this.registerWeather(addRainOnGlassAndPaint(patched, this.carWeather, windscreen ? 'windscreen' : 'glass', o.matrixWorld.clone()));
            }
            o.material = patched;
          }
          if (mat.name === 'Tire rubber' && !wetTyres.has(mat)) {
            wetTyres.add(mat);
            // Tire geometry is pivoted around the axle, about 0.32 m above ground.
            this.registerWeather(addRainOnGlassAndPaint(mat, this.carWeather, 'rubber', new THREE.Matrix4().makeTranslation(0, 0.32, 0)));
          }
          if (/^Windshield[ _]wiper[ _](arm|blade)/.test(o.name)) wiperParts.push(o);
          if (/^headlight_/.test(o.name)) {
            lamps.set(mat, { night: 4, day: 0.6, brake: false });
            beamSources.push(new THREE.Vector3().setFromMatrixPosition(o.matrixWorld));
          } else if (/^taillight_|^High_stop/.test(o.name)) {
            lamps.set(mat, { night: 2.5, day: 0.3, brake: true });
          }
        });
        if (wheels.length !== 4) return;
        for (const old of [...g.children]) {
          g.remove(old);
          old.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.geometry.dispose();
              if (o.material !== this.bodyMat) (o.material as THREE.Material).dispose();
            }
          });
        }
        this.mountWipers(model, wiperParts);
        this.addBeamCones(model, beamSources);
        g.add(model);
        this.wheels = wheels;
        this.wheelRadius = 0.32;
        this.lampMats = [...lamps].map(([mat, k]) => ({ mat, color: mat.color.clone(), ...k }));
        const day = this.nightU.value === 0;
        for (const l of this.lampMats) {
          l.mat.emissive.copy(l.color);
          l.mat.emissiveIntensity = day ? l.day : l.night;
        }
      },
      undefined,
      () => {
        /* keep the stand-in car */
      },
    );
  }
}
