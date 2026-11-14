import type { Bundle, LatLon, OsmElement } from '../contracts';
import { makeProjection } from './geo';

/**
 * A procedurally generated river-valley town in the exact `Bundle` format.
 * Used by the tests (no network, no data files) and as the offline "Practice valley"
 * when no real neighbourhood can be loaded.
 *
 * Layout: a river runs north–south 380 m west of centre; ground rises eastward with a ridge,
 * a dip behind the ridge (the trap: it floods late but suddenly), and high ground in the east
 * with a school. Streets form a slightly irregular grid.
 */
export function syntheticBundle(center: LatLon = { lat: 39.2673, lon: -76.7983 }): Bundle {
  const proj = makeProjection(center);
  const half = 650;
  const sw = proj.toLatLon(-half, -half);
  const ne = proj.toLatLon(half, half);
  const bbox = { south: sw.lat, west: sw.lon, north: ne.lat, east: ne.lon };

  const ground = (x: number, y: number) => {
    const fromRiver = x + 380 + Math.sin(y / 140) * 25;
    // Gentle valley: home (≈380 m from the river) sits ~6 m above it; the eastern hill is ~11 m up.
    const rise = Math.max(0, fromRiver) * 0.012;
    const ridge = 2.2 * Math.exp(-(((fromRiver - 330) / 70) ** 2));
    const dip = -1.8 * Math.exp(-(((fromRiver - 470) / 60) ** 2));
    return 40 + rise + ridge + dip + Math.sin(x / 90) * Math.cos(y / 110) * 0.5;
  };

  const cols = 128;
  const rows = 128;
  const data: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = -half + (c / (cols - 1)) * 2 * half;
      const y = half - (r / (rows - 1)) * 2 * half;
      data.push(Math.round(ground(x, y) * 10) / 10);
    }
  }

  const osm: OsmElement[] = [];
  let id = 1;
  const nodeId = new Map<string, number>();
  const nid = (x: number, y: number) => {
    const k = `${Math.round(x)},${Math.round(y)}`;
    let v = nodeId.get(k);
    if (v === undefined) {
      v = id++;
      nodeId.set(k, v);
    }
    return v;
  };
  const way = (pts: [number, number][], tags: Record<string, string>, shareNodes: boolean) => {
    const geometry = pts.map(([x, y]) => proj.toLatLon(x, y));
    const nodes = shareNodes ? pts.map(([x, y]) => nid(x, y)) : pts.map(() => id++);
    osm.push({ type: 'way', id: id++, tags, nodes, geometry });
  };

  // River (water source).
  const river: [number, number][] = [];
  for (let y = -720; y <= 720; y += 40) river.push([-380 - Math.sin(y / 140) * 25, y]);
  way(river, { waterway: 'river', name: 'Patapsco River' }, false);

  // Street grid: avenues north–south, streets east–west (a little wobbly, like a real old town).
  const avenues = [-330, -220, -110, 0, 110, 220, 330, 440, 560];
  const streets = [-600, -480, -360, -240, -120, 0, 120, 240, 360, 480, 600];
  const avenueNames = ['Oella', 'River', 'Mill', 'Main', 'Church', 'Court', 'Ridge', 'Hill', 'Summit'];
  const wob = (v: number, k: number) => v + Math.sin(k * 1.7) * 6;
  avenues.forEach((x, i) => {
    const pts = streets.map((y, j) => [wob(x, i + j), y] as [number, number]);
    way([[pts[0]![0], -700], ...pts, [pts[pts.length - 1]![0], 700]], { highway: i === 3 ? 'secondary' : 'residential', name: `${avenueNames[i]} Ave` }, true);
  });
  streets.forEach((y, j) => {
    const pts = avenues.map((x, i) => [wob(x, i + j), y] as [number, number]);
    way([[-700, y], ...pts, [700, y]], { highway: j === 5 ? 'primary' : 'residential', name: `${j + 1}${['st', 'nd', 'rd'][j] ?? 'th'} St` }, true);
  });

  // Buildings: small houses in each block.
  for (let i = 0; i < avenues.length - 1; i++) {
    for (let j = 0; j < streets.length - 1; j++) {
      const x0 = avenues[i]!;
      const y0 = streets[j]!;
      for (let k = 0; k < 4; k++) {
        const cx = x0 + 25 + (k % 2) * 55;
        const cy = y0 + 28 + Math.floor(k / 2) * 60;
        const w = 12 + ((i * 7 + j * 3 + k) % 5) * 2;
        const h = 10 + ((i * 3 + j * 5 + k) % 4) * 2;
        const ring: [number, number][] = [
          [cx, cy],
          [cx + w, cy],
          [cx + w, cy + h],
          [cx, cy + h],
          [cx, cy],
        ];
        way(ring, { building: 'house', 'building:levels': String(1 + ((i + j + k) % 3)) }, false);
      }
    }
  }

  // Public buildings: a school and a community centre on high ground; a church by the river (it floods, so not a shelter).
  const place = (x: number, y: number, amenity: string, name: string) => {
    const p = proj.toLatLon(x, y);
    osm.push({ type: 'node', id: id++, lat: p.lat, lon: p.lon, tags: { amenity, name } });
  };
  place(560, 240, 'school', 'Centennial High School');
  place(440, -480, 'community_centre', 'Hilltop Community Center');
  place(-220, 0, 'place_of_worship', 'St. Paul Church');

  return {
    version: 1,
    name: 'Practice valley',
    address: 'Main Ave & 6th St, Practice valley',
    center,
    bbox,
    osm,
    elevation: { ...bbox, cols, rows, data },
    source: { attribution: 'Procedurally generated practice map', elevation: 'terrarium', fetchedAt: new Date(0).toISOString() },
  };
}
