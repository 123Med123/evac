import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { NEVER, type World, type XY } from '../world/build';

/**
 * Friend A's hand-built models (public/models/*.glb, CC0) placed around the neighbourhood:
 * shelters with sandbags at the safe spots, trees in the parks, streetlights along the roads,
 * "road closed" barricades that appear as floodwater reaches a street, and the waving neighbour.
 * Everything is optional: a model that fails to load is simply skipped.
 */

const NAMES = ['shelter', 'sandbags', 'tree_a', 'tree_b', 'streetlight', 'barricade', 'person'] as const;
type Name = (typeof NAMES)[number];

/** Small deterministic random so a town looks the same every time it is loaded. */
function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function inside(p: XY, poly: XY[]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

export class Props {
  readonly group = new THREE.Group();
  private readonly lamps: THREE.MeshStandardMaterial[] = [];
  private readonly barricades: { obj: THREE.Object3D; level: number }[] = [];
  private mixer: THREE.AnimationMixer | null = null;
  private night = true;
  private disposed = false;

  constructor(
    private readonly world: World,
    private readonly toV: (x: number, y: number) => THREE.Vector3,
    /** Where the "needs a ride" person stands (this group moves with each mission). */
    private readonly personAnchor: THREE.Object3D,
  ) {
    this.group.name = 'props';
    void this.load();
  }

  setNight(night: boolean): void {
    this.night = night;
    for (const m of this.lamps) m.emissiveIntensity = night ? 3 : 0;
  }

  update(level: number, dt: number): void {
    this.mixer?.update(dt);
    for (const b of this.barricades) b.obj.visible = level >= b.level - 0.1;
  }

  dispose(): void {
    this.disposed = true;
  }

  private async load(): Promise<void> {
    const loader = new GLTFLoader();
    const base = `${import.meta.env.BASE_URL}models/`;
    const got = new Map<Name, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
    await Promise.all(
      NAMES.map(async (n) => {
        try {
          const g = await loader.loadAsync(`${base}${n}.glb`);
          got.set(n, { scene: g.scene, animations: g.animations });
        } catch {
          /* optional */
        }
      }),
    );
    if (this.disposed) return;
    const w = this.world;
    const rand = rng(w.nodes.length * 7919 + w.edges.length);

    // Lowest point of each model sits at y = 0 so it stands on the terrain.
    const place = (name: Name, x: number, y: number, rotY: number, scale = 1): THREE.Object3D | null => {
      const m = got.get(name);
      if (!m) return null;
      const o = m.scene.clone(true);
      const box = new THREE.Box3().setFromObject(o);
      o.position.y = -box.min.y;
      const wrap = new THREE.Group();
      wrap.add(o);
      wrap.position.copy(this.toV(x, y));
      wrap.rotation.y = rotY;
      wrap.scale.setScalar(scale);
      this.group.add(wrap);
      return wrap;
    };

    // Shelters, with sandbags stacked beside them.
    for (const s of w.shelters) {
      place('shelter', s.x + 9, s.y + 6, 0.3);
      place('sandbags', s.x + 9, s.y + 1, 0.3, 0.8);
    }

    // Trees in the parks.
    let trees = 0;
    for (const poly of w.parks) {
      if (poly.length < 3 || trees >= 70) continue;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of poly) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      const want = Math.min(14, Math.max(2, Math.round(((maxX - minX) * (maxY - minY)) / 900)));
      for (let k = 0, tries = 0; k < want && tries < want * 12 && trees < 70; tries++) {
        const p: XY = [minX + rand() * (maxX - minX), minY + rand() * (maxY - minY)];
        if (!inside(p, poly)) continue;
        place(rand() < 0.5 ? 'tree_a' : 'tree_b', p[0], p[1], rand() * Math.PI * 2, 0.8 + rand() * 0.5);
        k++;
        trees++;
      }
    }

    // Streetlights roughly every 70 m along the longer roads, set just off the carriageway.
    let lights = 0;
    for (const e of w.edges) {
      if (lights >= 70 || e.length < 40 || e.kind === 'service') continue;
      let next = rand() * 40;
      let travelled = 0;
      for (let i = 1; i < e.points.length && lights < 70; i++) {
        const [ax, ay] = e.points[i - 1]!;
        const [bx, by] = e.points[i]!;
        const seg = Math.hypot(bx - ax, by - ay);
        if (seg < 1e-3) continue;
        const dx = (bx - ax) / seg;
        const dy = (by - ay) / seg;
        while (next - travelled < seg && lights < 70) {
          const d = next - travelled;
          const side = lights % 2 ? 1 : -1;
          if (place('streetlight', ax + dx * d - dy * 5.5 * side, ay + dy * d + dx * 5.5 * side, Math.atan2(dx, dy) + (side > 0 ? Math.PI : 0))) lights++;
          else break;
          next += 70;
        }
        travelled += seg;
      }
    }
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === 'lamp') {
        const m = (o.material as THREE.MeshStandardMaterial).clone();
        m.emissive = m.color.clone();
        o.material = m;
        this.lamps.push(m);
      }
    });
    this.setNight(this.night);

    // "Road closed" barricades that appear where water closes a street.
    let blocked = 0;
    for (const e of w.edges) {
      if (blocked >= 24 || e.blockLevel >= NEVER || e.length < 25 || e.points.length < 2) continue;
      const mid = Math.floor(e.points.length / 2);
      const [px, py] = e.points[mid]!;
      const [qx, qy] = e.points[Math.min(mid + 1, e.points.length - 1)]!;
      const [rx, ry] = e.points[Math.max(mid - 1, 0)]!;
      const o = place('barricade', px, py, Math.atan2(qx - rx, qy - ry) + Math.PI / 2, 1.1);
      if (!o) break;
      o.visible = false;
      this.barricades.push({ obj: o, level: e.blockLevel });
      blocked++;
    }

    // The neighbour: a waving figure on the orange beacon.
    const person = got.get('person');
    if (person) {
      const o = person.scene.clone(true);
      const box = new THREE.Box3().setFromObject(o);
      o.position.y = -box.min.y + 0.2;
      o.scale.setScalar(1.6);
      this.personAnchor.add(o);
      const wave = person.animations.find((a) => a.name === 'wave') ?? person.animations[0];
      if (wave) {
        this.mixer = new THREE.AnimationMixer(o);
        this.mixer.clipAction(wave).play();
      }
    }
  }
}
