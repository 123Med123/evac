/**
 * Shared contracts between the three parts of Evac. Each side codes against these types only.
 *  - Data pipeline (friend B): produces `Bundle` (src/data/*, scripts/bake.ts).
 *  - Game core (world, flood, driving, 3D): consumes `Bundle`, produces `PlanData`.
 *  - Screens (friend A): `GoBag` consumes `BagItem[]`, `PlanPage` consumes `PlanData`.
 * Change only by agreement: everyone's code depends on these exact shapes.
 */

// ---------------------------------------------------------------- Map data

export interface LatLon {
  lat: number;
  lon: number;
}

/** One element exactly as Overpass returns it with `out geom;` (tags trimmed to the keys the game uses). */
export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  tags?: Record<string, string>;
  /** Ways: node ids in order (needed to connect roads into a graph). */
  nodes?: number[];
  /** Ways: coordinates in the same order as `nodes`. */
  geometry?: LatLon[];
  /** Relations (water multipolygons): members with their own geometry. */
  members?: { type: 'node' | 'way' | 'relation'; ref: number; role: string; geometry?: LatLon[] }[];
}

/** Elevation grid in metres. Row 0 is the NORTH edge, column 0 is the WEST edge. */
export interface ElevationGrid {
  south: number;
  west: number;
  north: number;
  east: number;
  cols: number;
  rows: number;
  /** rows × cols values, row-major, metres above sea level rounded to 0.1. No nulls or NaN. */
  data: number[];
}

/** Everything needed to build one neighbourhood: produced live (address search) or baked (demo towns). */
export interface Bundle {
  version: 1;
  /** ISO 3166-1 alpha-2 country code (e.g. "IN"), used to show the right emergency numbers. Optional. */
  country?: string;
  /** Short display name, e.g. "Ellicott City, MD". */
  name: string;
  /** Full label from geocoding, e.g. "8390 Main St, Ellicott City, MD 21043, USA". */
  address: string;
  /** The searched point; the player's home is the road node nearest to it. */
  center: LatLon;
  bbox: { south: number; west: number; north: number; east: number };
  osm: OsmElement[];
  elevation: ElevationGrid;
  source: {
    /** Always shown on screen: required by the OpenStreetMap licence. */
    attribution: string;
    elevation: 'terrarium' | 'flat';
    fetchedAt: string;
  };
}

export interface DemoTown {
  id: string;
  name: string;
  /** One line on why this place, shown on the start screen. */
  blurb: string;
  /** Path relative to the site root, e.g. "demo/ellicott-city.json". */
  file: string;
}

// ---------------------------------------------------------------- Go-bag

export interface BagItem {
  id: string;
  label: string;
  emoji: string;
  /** Seconds it costs to find and pack (delays departure while the water rises). */
  seconds: number;
  /** On the official preparedness checklist; missing it shows up in the plan. */
  essential: boolean;
  /** One short sentence: why it matters (or why it's a trap). */
  why: string;
}

export interface BagResult {
  packedIds: string[];
  /** Sum of `seconds` of packed items, plus any time spent dithering past the timer. */
  delaySeconds: number;
}

// ---------------------------------------------------------------- Shop (senior requirement)

export type ShopCategory = 'upgrade' | 'consumable' | 'skin';

export interface ShopItem {
  id: string;
  name: string;
  emoji: string;
  category: ShopCategory;
  /** Price in coins. Selling refunds half (rounded down). */
  price: number;
  /** One short sentence shown on the card. */
  description: string;
  /** How many a player may own (upgrades and skins: 1; consumables: stack). */
  maxOwned: number;
  /** Skins only: the car paint colour. */
  color?: string;
}

/** The player's persistent wallet (localStorage). Coins come from score at the end of each run. */
export interface Wallet {
  coins: number;
  /** item id → how many owned. */
  owned: Record<string, number>;
  /** id of the equipped skin. */
  equippedSkin: string;
  bestScore: number;
}

/** What the game hands the shop screen: the game decides everything; the screen only displays and calls back. */
export interface ShopProps {
  items: ShopItem[];
  wallet: Wallet;
  /** Each returns an error message to show (e.g. "Not enough coins"), or null on success. */
  onBuy: (id: string) => string | null;
  onSell: (id: string) => string | null;
  onEquip: (id: string) => string | null;
  onClose: () => void;
}

// ---------------------------------------------------------------- Debrief / plan

/** A polyline in pixel coordinates of `PlanData.map.image`. */
export type PixelPath = [number, number][];

export interface PlanData {
  address: string;
  /** ISO 3166-1 alpha-2 country code, if known (drives the emergency numbers on the printed plan). */
  country?: string;
  placeName: string;
  disaster: 'flood';
  outcome: 'escaped' | 'trapped' | 'swept';
  stats: {
    /** Seconds after the warning that the car actually left (packing time, capped so the player is not already drowned). */
    departureDelaySec: number;
    /** Seconds the player really spent packing (can be longer than departureDelaySec when the cap applied). */
    packingSec?: number;
    /** Seconds from leaving home to reaching safety; null if they didn't make it. */
    escapeTimeSec: number | null;
    distanceM: number;
    neighbourHelped: boolean;
    /** Deepest water the car drove through, metres. */
    maxWaterDepthM: number;
  };
  map: {
    /** Top-down render of the neighbourhood at the end of the run, north up (PNG data URL). */
    image: string;
    width: number;
    height: number;
    /** Paths in image pixel coordinates. */
    yourRoute: PixelPath;
    safestRoute: PixelPath;
    alternateRoute: PixelPath | null;
    home: [number, number];
    shelter: [number, number];
  };
  shelter: { name: string; kind: string; distanceM: number };
  alternateShelter: { name: string; kind: string; distanceM: number } | null;
  /** Where the family regroups if separated. */
  meetingPoint: { name: string };
  bag: { packed: BagItem[]; missedEssentials: BagItem[] };
  attribution: string;
}
