import type { BagItem, PlanData } from '../contracts';
import { roadDistances, type World, type XY } from '../world/build';
import { bestRoute, routePolyline, type Route } from '../world/route';
import type { DriveState } from './drive';

/**
 * Turns a finished run into the player's real evacuation plan (`PlanData`, rendered by the plan page).
 * The routes are computed on the real road network with the real flood timing:
 *  - safest route: the best way out if you'd left when you did (or at once, if you left too late);
 *  - alternate:    the best way to a DIFFERENT shelter, in case the first is blocked on the day.
 */

export interface Snapshot {
  image: string;
  width: number;
  height: number;
  toPx: (p: XY) => [number, number];
}

/** A dry junction a short walk from home, named by its streets: easy for a family to remember. */
function meetingPoint(w: World): string {
  const d = roadDistances(w.nodes, w.edges, w.home);
  let best = -1;
  for (let i = 0; i < w.nodes.length; i++) {
    const n = w.nodes[i]!;
    if (i === w.home || d[i]! < 80 || d[i]! > 450 || n.arrival <= w.schedule.peakLevel + 0.5) continue;
    const names = new Set(n.edges.map((ei) => w.edges[ei]!.name).filter(Boolean));
    if (names.size < 2) continue;
    if (best === -1 || d[i]! < d[best]!) best = i;
  }
  if (best === -1) return w.shelters[0]?.name ?? 'The nearest shelter';
  const names = [...new Set(w.nodes[best]!.edges.map((ei) => w.edges[ei]!.name).filter(Boolean))];
  return `Corner of ${names[0]} & ${names[1]}`;
}

export function buildPlan(w: World, drive: DriveState, packed: BagItem[], allItems: BagItem[], snap: Snapshot, packingSec?: number): PlanData {
  const targets = w.shelters.map((s) => s.node);
  const safest: Route | null = bestRoute(w, w.home, drive.departAt, targets) ?? bestRoute(w, w.home, 0, targets);
  const primary = w.shelters.find((s) => s.node === safest?.target) ?? w.shelters[0];
  const altTargets = targets.filter((t) => t !== safest?.target);
  const alternate = altTargets.length ? bestRoute(w, w.home, 0, altTargets) : null;
  const alt = alternate ? w.shelters.find((s) => s.node === alternate.target) : undefined;
  const path = (r: Route | null) => (r ? routePolyline(w, r).map(snap.toPx) : []);
  const home = w.nodes[w.home]!;
  const homePx = snap.toPx([home.x, home.y]);

  return {
    address: w.address,
    country: w.country,
    placeName: w.name,
    disaster: 'flood',
    // The run only ends when the car is wrecked; "escaped" means you reached safety at least once.
    outcome: drive.reachedSafety ? 'escaped' : drive.outcome === 'swept' ? 'swept' : 'trapped',
    stats: {
      departureDelaySec: Math.round(drive.departAt),
      ...(packingSec !== undefined ? { packingSec: Math.round(packingSec) } : {}),
      escapeTimeSec: drive.firstSafeAt !== null ? Math.round(drive.firstSafeAt - drive.departAt) : null,
      distanceM: Math.round(drive.distance),
      neighbourHelped: drive.neighbourAboard,
      maxWaterDepthM: Math.round(drive.maxDepth * 100) / 100,
    },
    map: {
      image: snap.image,
      width: snap.width,
      height: snap.height,
      yourRoute: drive.trail.map(snap.toPx),
      safestRoute: path(safest),
      alternateRoute: alternate ? path(alternate) : null,
      home: homePx,
      shelter: primary ? snap.toPx([primary.x, primary.y]) : homePx,
    },
    shelter: primary
      ? { name: primary.name, kind: primary.kind, distanceM: Math.round(safest?.length ?? 0) }
      : { name: 'High ground', kind: 'High ground', distanceM: 0 },
    alternateShelter: alt && alternate ? { name: alt.name, kind: alt.kind, distanceM: Math.round(alternate.length) } : null,
    meetingPoint: { name: meetingPoint(w) },
    bag: { packed, missedEssentials: allItems.filter((i) => i.essential && !packed.some((p) => p.id === i.id)) },
    attribution: w.attribution,
  };
}
