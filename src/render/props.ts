import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { World } from '../world/build';
import { planProps } from '../world/propsPlan';

/**
 * Friend A's hand-built models (public/models/*.glb, CC0) placed around the neighbourhood:
 * shelters with sandbags at the safe spots, trees in the parks, streetlights along the roads,
 * "road closed" barricades that appear as floodwater reaches a street, and the waving neighbour.
 * Everything is optional: a model that fails to load is simply skipped.
 */

/** Models every town needs; the rest (trees, vehicles, animals, ...) load only if this town's plan uses them. */
const BASE_NAMES = ['shelter', 'sandbags', 'streetlight', 'barricade'];
type Name = string;

export class Props {
  readonly group = new THREE.Group();
  private readonly lamps: THREE.MeshStandardMaterial[] = [];
  private readonly barricades: { obj: THREE.Object3D; level: number }[] = [];
  private readonly mixers: THREE.AnimationMixer[] = [];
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
    for (const m of this.mixers) m.update(dt);
    for (const b of this.barricades) b.obj.visible = level >= b.level - 0.1;
  }

  dispose(): void {
    this.disposed = true;
  }

  private async load(): Promise<void> {
    const loader = new GLTFLoader();
    const base = `${import.meta.env.BASE_URL}models/`;
    const got = new Map<Name, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
    const wanted = planProps(this.world);
    const names = new Set<string>([...BASE_NAMES, wanted.personVariant]);
    for (const t of wanted.trees) names.add(t.kind);
    for (const v of wanted.vehicles) names.add(v.kind);
    for (const a of wanted.animals) names.add(a.kind);
    if (wanted.signals.length) names.add('traffic_light');
    if (wanted.bushes.length) names.add('bush');
    if (wanted.reeds.length) names.add('reeds');
    await Promise.all(
      [...names].map(async (n) => {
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
    const plan = planProps(w);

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

    // Shelters, sandbags, trees and streetlights from the shared plan (the same plan makes them solid).
    for (const s of plan.shelters) place('shelter', s.x, s.y, s.yaw);
    for (const s of plan.sandbags) place('sandbags', s.x, s.y, s.yaw, 0.8);
    for (const t of plan.trees) place(t.kind, t.x, t.y, t.yaw, t.scale);
    for (const l of plan.lights) place('streetlight', l.x, l.y, l.yaw);
    // Street life: bushes, reeds, traffic lights, parked vehicles, cows and dogs (all solid where they stand in the road).
    for (const b of plan.bushes) place('bush', b.x, b.y, b.yaw, b.scale);
    for (const r of plan.reeds) place('reeds', r.x, r.y, r.yaw);
    for (const s of plan.signals) place('traffic_light', s.x, s.y, s.yaw);
    for (const v of plan.vehicles) place(v.kind, v.x, v.y, v.yaw);
    for (const a of plan.animals) {
      const o = place(a.kind, a.x, a.y, a.yaw);
      const clip = a.kind === 'dog' ? got.get('dog')?.animations.find((c) => c.name === 'wag') : undefined;
      if (o && clip && o.children[0]) {
        const m = new THREE.AnimationMixer(o.children[0]);
        m.clipAction(clip).play();
        m.setTime(Math.random() * 3);
        this.mixers.push(m);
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

    // "Road closed" barricades that appear where water closes a street (and are solid from then on).
    for (const b of plan.barricades) {
      const o = place('barricade', b.x, b.y, b.yaw, 1.1);
      if (!o) break;
      o.visible = false;
      this.barricades.push({ obj: o, level: b.level });
    }

    // The neighbour: a waving figure on the orange beacon.
    const person = got.get(plan.personVariant) ?? got.get('person');
    if (person) {
      const o = person.scene.clone(true);
      const box = new THREE.Box3().setFromObject(o);
      o.position.y = -box.min.y + 0.2;
      o.scale.setScalar(1.6);
      this.personAnchor.add(o);
      const wave = person.animations.find((a) => a.name === 'wave') ?? person.animations[0];
      if (wave) {
        const m = new THREE.AnimationMixer(o);
        m.clipAction(wave).play();
        this.mixers.push(m);
      }
    }
  }
}
