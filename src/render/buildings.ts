import * as THREE from 'three';
import type { Building } from '../world/build';

/**
 * Building geometry for the whole town as ONE mesh (vertex-coloured, flat-shaded).
 * Each footprint becomes walls plus a roof chosen from its shape and size:
 *  - small, roughly rectangular houses get a pitched (gabled) roof in terracotta, slate or tin;
 *  - everything else gets a flat roof with a parapet, and taller blocks sometimes a rooftop water tank
 *    or lift-motor room, as on many real skylines.
 * Colours vary per building (a palette of plaster, brick and concrete tones with a little tint noise).
 * The wall look (windows, floor ledges, flood waterline) is done in the shader: see addWindows().
 */

const WALLS = [
  '#d9d2c3', '#cbbfa8', '#e4ddd0', '#b9b2a6', '#c9a98a', '#d8b89a', '#a9a59c', '#e8e2d6',
  '#bfa58b', '#9ea7a9', '#d4c2a2', '#c98f78', '#b98a6d', '#e0d4bf', '#aeb8b4', '#cfc8bd',
].map((c) => new THREE.Color(c));
const ROOFS_PITCHED = ['#9c4a35', '#a85a40', '#7a3b2e', '#4d5258', '#5d6368', '#6e6a62'].map((c) => new THREE.Color(c));
const ROOFS_FLAT = ['#6b6a66', '#7b7873', '#5d5c59', '#847f76', '#4f4e4c'].map((c) => new THREE.Color(c));

/** Deterministic 0..1 hash so every town looks the same every load. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

type XY = [number, number];

export function isRectangle(pts: XY[]): boolean {
  if (pts.length !== 4) return false;
  for (let i = 0; i < 4; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % 4]!;
    const c = pts[(i + 2) % 4]!;
    const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy);
    if (lu < 2 || lv < 2) return false;
    if (Math.abs(ux * vx + uy * vy) / (lu * lv) > 0.3) return false;
  }
  return true;
}

export function buildBuildingGeometry(buildings: Building[], base: number, vz: number, skip?: Set<number>): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];

  buildings.forEach((b, bi) => {
    if (skip?.has(bi)) return;
    let pts = b.pts as XY[];
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    if (first[0] === last[0] && first[1] === last[1]) pts = pts.slice(0, -1);
    if (pts.length < 3) return;
    const r1 = hash(bi + 1), r2 = hash(bi * 3 + 7), r3 = hash(bi * 5 + 13), r4 = hash(bi * 11 + 3);

    const y0 = (b.base - base) * vz - 0.5;
    const y1 = (b.base - base) * vz + b.height;
    const wall = WALLS[Math.floor(r1 * WALLS.length)]!.clone();
    // A little per-building warmth/brightness variation so neighbours never match exactly.
    wall.offsetHSL((r2 - 0.5) * 0.03, (r3 - 0.5) * 0.08, (r4 - 0.5) * 0.07);

    const push = (p: number[], c: THREE.Color, k: number) => {
      pos.push(p[0]!, p[1]!, p[2]!);
      col.push(c.r * k, c.g * k, c.b * k);
    };
    const tri = (a: number[], bb: number[], c: number[], colour: THREE.Color, k: number) => {
      push(a, colour, k);
      push(bb, colour, k);
      push(c, colour, k);
    };
    const quad = (a: number[], bb: number[], c: number[], d: number[], colour: THREE.Color, k: number) => {
      tri(a, bb, c, colour, k);
      tri(a, c, d, colour, k);
    };
    /** Footprint point (east x, north y) at height h → scene coordinates. */
    const P = (x: number, y: number, h: number): number[] => [x, h, -y];
    const at = (p: XY, h: number): number[] => P(p[0], p[1], h);

    const pitched = isRectangle(pts) && b.height <= 11 && r2 < 0.62;

    // Walls, shaded by orientation (cheap fake ambient occlusion).
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      const shade = 0.8 + 0.2 * Math.max(0, (by - ay) / (Math.hypot(bx - ax, by - ay) || 1));
      quad(P(ax, ay, y0), P(bx, by, y0), P(bx, by, y1), P(ax, ay, y1), wall, shade);
    }

    if (pitched) {
      const roof = ROOFS_PITCHED[Math.floor(r3 * ROOFS_PITCHED.length)]!;
      const p = pts;
      const e0 = Math.hypot(p[1]![0] - p[0]![0], p[1]![1] - p[0]![1]);
      const e1 = Math.hypot(p[2]![0] - p[1]![0], p[2]![1] - p[1]![1]);
      const top = y1 + Math.min(2.6, 0.3 * Math.min(e0, e1));
      const mid = (a: XY, c: XY): number[] => P((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, top);
      if (e0 >= e1) {
        const ra = mid(p[3]!, p[0]!), rb = mid(p[1]!, p[2]!);
        quad(at(p[0]!, y1), at(p[1]!, y1), rb, ra, roof, 1.0);
        quad(at(p[2]!, y1), at(p[3]!, y1), ra, rb, roof, 0.78);
        tri(at(p[1]!, y1), at(p[2]!, y1), rb, wall, 0.9);
        tri(at(p[3]!, y1), at(p[0]!, y1), ra, wall, 0.9);
      } else {
        const ra = mid(p[0]!, p[1]!), rb = mid(p[2]!, p[3]!);
        quad(at(p[1]!, y1), at(p[2]!, y1), rb, ra, roof, 1.0);
        quad(at(p[3]!, y1), at(p[0]!, y1), ra, rb, roof, 0.78);
        tri(at(p[0]!, y1), at(p[1]!, y1), ra, wall, 0.9);
        tri(at(p[2]!, y1), at(p[3]!, y1), rb, wall, 0.9);
      }
      return;
    }

    // Flat roof with a parapet rim.
    const roofCol = ROOFS_FLAT[Math.floor(r3 * ROOFS_FLAT.length)]!;
    const contour = pts.map(([x, y]) => new THREE.Vector2(x, y));
    for (const t of THREE.ShapeUtils.triangulateShape(contour, [])) {
      tri(at(pts[t[0]!]!, y1), at(pts[t[1]!]!, y1), at(pts[t[2]!]!, y1), roofCol, 1);
    }
    const parapet = wall.clone().multiplyScalar(1.08);
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i]!;
      const [bx, by] = pts[(i + 1) % pts.length]!;
      quad(P(ax, ay, y1), P(bx, by, y1), P(bx, by, y1 + 0.7), P(ax, ay, y1 + 0.7), parapet, 0.95);
    }

    // Rooftop water tank / lift-motor room on some taller flat-roofed blocks.
    if (b.height > 7 && r4 < 0.42) {
      let cx = 0, cy = 0;
      for (const [x, y] of pts) { cx += x; cy += y; }
      cx /= pts.length; cy /= pts.length;
      const s = 0.9 + r1 * 0.5, h = 1.5 + r3 * 1.2;
      const tankCol = new THREE.Color(r2 < 0.5 ? '#2b3a4a' : '#bdb6a9');
      const x0 = cx - s, x1 = cx + s, z0 = cy - s, z1 = cy + s, yb = y1 + 0.7, yt = yb + h;
      quad(P(x0, z0, yb), P(x1, z0, yb), P(x1, z0, yt), P(x0, z0, yt), tankCol, 0.9);
      quad(P(x1, z0, yb), P(x1, z1, yb), P(x1, z1, yt), P(x1, z0, yt), tankCol, 0.8);
      quad(P(x1, z1, yb), P(x0, z1, yb), P(x0, z1, yt), P(x1, z1, yt), tankCol, 0.9);
      quad(P(x0, z1, yb), P(x0, z0, yb), P(x0, z0, yt), P(x0, z1, yt), tankCol, 0.8);
      quad(P(x0, z0, yt), P(x1, z0, yt), P(x1, z1, yt), P(x0, z1, yt), tankCol, 1.05);
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
