import { patchBuildingMaterial, type BuildingWeather, type WeatherFallback } from './realism';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { World, XY } from '../world/build';
import { isRectangle } from './buildings';

/**
 * Swaps Friend A's real building models (public/models) in for matching rectangular footprints of the
 * mapped town: houses, shop rows, apartment blocks, schools, hospitals, worship halls, fire stations.
 * The nearest ones to home are chosen first, up to a cap that keeps venue laptops smooth; every other
 * footprint stays as the procedural building. Each model is merged by material and drawn as instances,
 * so the whole set costs a few dozen draw calls.
 */

type Kind = 'house_b' | 'house_c' | 'apartment_5' | 'shop_row' | 'school' | 'hospital' | 'place_of_worship' | 'fire_station';
const KINDS: Kind[] = ['house_b', 'house_c', 'apartment_5', 'shop_row', 'school', 'hospital', 'place_of_worship', 'fire_station'];
const MAX_INSTANCES = 260;

interface Prepared {
  parts: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  long: number;
  short: number;
  height: number;
  longAlongX: boolean;
}

function hash(n: number): number {
  const s = Math.sin(n * 91.7 + 17.3) * 43758.5453;
  return s - Math.floor(s);
}

/** Find individual glass panes after the source mesh has been split into triangles. */
function setPaneCentres(geometry: THREE.BufferGeometry): void {
  const pos = geometry.getAttribute('position');
  const parents = Array.from({ length: pos.count }, (_, vertex) => vertex);
  const root = (vertex: number): number => {
    while (parents[vertex] !== vertex) {
      parents[vertex] = parents[parents[vertex]!]!;
      vertex = parents[vertex]!;
    }
    return vertex;
  };
  const first = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const key = `${pos.getX(i).toFixed(4)}/${pos.getY(i).toFixed(4)}/${pos.getZ(i).toFixed(4)}`;
    const previous = first.get(key);
    if (previous === undefined) first.set(key, i);
    else parents[root(i)] = root(previous);
    parents[root(i)] = root(i - i % 3);
  }
  const bounds = new Map<number, THREE.Box3>();
  const point = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const id = root(i);
    const box = bounds.get(id) ?? new THREE.Box3();
    box.expandByPoint(point.fromBufferAttribute(pos, i));
    bounds.set(id, box);
  }
  for (const box of bounds.values()) box.getCenter(box.min);
  const centres = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) bounds.get(root(i))!.min.toArray(centres, i * 3);
  geometry.setAttribute('evacPaneCenter', new THREE.BufferAttribute(centres, 3));
}

/** Merge a model's meshes by material so it draws in a handful of calls. */
function prepare(scene: THREE.Object3D): Prepared | null {
  scene.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    let g = o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (g.index) g = g.toNonIndexed();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    const mat = Array.isArray(o.material) ? o.material[0]! : o.material;
    const list = byMat.get(mat) ?? [];
    list.push(g);
    byMat.set(mat, list);
  });
  const parts: Prepared['parts'] = [];
  for (const [material, geoms] of byMat) {
    const merged = geoms.length === 1 ? geoms[0]! : mergeGeometries(geoms);
    if (merged) {
      if (material.name === 'Blue reflected glass') setPaneCentres(merged);
      parts.push({ geometry: merged, material });
    }
  }
  if (!parts.length) return null;
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const longAlongX = size.x >= size.z;
  return { parts, long: Math.max(size.x, size.z), short: Math.min(size.x, size.z), height: size.y, longAlongX };
}

/** Which model (if any) suits a rectangular footprint of this size and height. */
function chooseKind(long: number, short: number, height: number, r: number): Kind | null {
  if (short >= 9 && long >= 24 && long <= 48 && short <= 24 && r < 0.55) return height >= 11 ? 'hospital' : 'school';
  if (short >= 9 && short <= 22 && long >= 12 && long <= 30 && height >= 11) return 'apartment_5';
  if (long >= 12 && long <= 26 && short >= 5.5 && short <= 10.5 && height <= 8.5 && r < 0.7) return 'shop_row';
  if (long <= 16 && short >= 8 && long / short < 1.25 && height >= 6 && r < 0.14) return 'place_of_worship';
  if (long >= 12 && long <= 18 && short >= 9 && short <= 14 && r > 0.96) return 'fire_station';
  if (short >= 5.5 && long <= 16 && height <= 10) return r < 0.5 ? 'house_b' : 'house_c';
  return null;
}

export class TownModels {
  readonly group = new THREE.Group();
  private disposed = false;

  constructor(
    private readonly world: World,
    private readonly base: number,
    private readonly vz: number,
    private readonly weather: BuildingWeather,
    private readonly registerWeather: (restore: WeatherFallback) => void,
    /** Called once the models are placed, with the footprints they replace (to drop from the box buildings). */
    private readonly onReplaced: (skip: Set<number>) => void,
  ) {
    this.group.name = 'town-models';
    void this.load();
  }

  dispose(): void {
    this.disposed = true;
  }

  private async load(): Promise<void> {
    const loader = new GLTFLoader();
    const prepared = new Map<Kind, Prepared>();
    await Promise.all(
      KINDS.map(async (k) => {
        try {
          const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${k}.glb`);
          const p = prepare(g.scene);
          if (p) prepared.set(k, p);
        } catch {
          /* optional */
        }
      }),
    );
    if (this.disposed || !prepared.size) return;

    const w = this.world;
    const home = w.nodes[w.home]!;
    type Pick = { bi: number; kind: Kind; cx: number; cy: number; dirX: number; dirY: number; long: number; short: number; dist: number };
    const picks: Pick[] = [];
    w.buildings.forEach((b, bi) => {
      let pts = b.pts as XY[];
      const first = pts[0]!;
      const last = pts[pts.length - 1]!;
      if (first[0] === last[0] && first[1] === last[1]) pts = pts.slice(0, -1);
      if (!isRectangle(pts)) return;
      const e0x = pts[1]![0] - pts[0]![0], e0y = pts[1]![1] - pts[0]![1];
      const e1x = pts[2]![0] - pts[1]![0], e1y = pts[2]![1] - pts[1]![1];
      const l0 = Math.hypot(e0x, e0y), l1 = Math.hypot(e1x, e1y);
      const long = Math.max(l0, l1), short = Math.min(l0, l1);
      const kind = chooseKind(long, short, b.height, hash(bi + 3));
      if (!kind || !prepared.has(kind)) return;
      const cx = (pts[0]![0] + pts[1]![0] + pts[2]![0] + pts[3]![0]) / 4;
      const cy = (pts[0]![1] + pts[1]![1] + pts[2]![1] + pts[3]![1]) / 4;
      const [dirX, dirY] = l0 >= l1 ? [e0x / l0, e0y / l0] : [e1x / l1, e1y / l1];
      picks.push({ bi, kind, cx, cy, dirX: dirX!, dirY: dirY!, long, short, dist: Math.hypot(cx - home.x, cy - home.y) });
    });
    picks.sort((a, b) => a.dist - b.dist);
    const chosen = picks.slice(0, MAX_INSTANCES);
    if (!chosen.length) return;

    const matrix = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    for (const kind of KINDS) {
      const p = prepared.get(kind);
      const mine = chosen.filter((c) => c.kind === kind);
      if (!p || !mine.length) continue;
      const matrices = mine.map((c) => {
        const b = w.buildings[c.bi]!;
        // Long axis of the model → long axis of the footprint (scene x = east, z = -north).
        const yaw = (p.longAlongX ? Math.atan2(c.dirY, c.dirX) : Math.atan2(c.dirX, -c.dirY)) + (hash(c.bi + 11) < 0.5 ? 0 : Math.PI);
        q.setFromAxisAngle(up, yaw);
        const sl = THREE.MathUtils.clamp(c.long / p.long, 0.7, 1.7);
        const ss = THREE.MathUtils.clamp(c.short / p.short, 0.7, 1.7);
        const sy = THREE.MathUtils.clamp((sl + ss) / 2, 0.85, 1.25);
        // Model local x/z hold its long/short axes in whichever order it was built.
        if (p.longAlongX) scl.set(sl, sy, ss);
        else scl.set(ss, sy, sl);
        pos.set(c.cx, (b.base - this.base) * this.vz - 0.3, -c.cy);
        return matrix.compose(pos, q, scl).clone();
      });
      for (const part of p.parts) {
        if (part.material instanceof THREE.MeshStandardMaterial) {
          this.registerWeather(patchBuildingMaterial(part.material, this.weather));
        }
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, matrices.length);
        matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.frustumCulled = false;
        this.group.add(mesh);
      }
    }
    this.onReplaced(new Set(chosen.map((c) => c.bi)));
  }
}
