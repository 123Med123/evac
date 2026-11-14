import type { Bundle, ElevationGrid, LatLon } from "../contracts";

type Bounds = Bundle["bbox"];

export type DecodePng = (
  bytes: ArrayBuffer,
) => Promise<{ width: number; height: number; data: Uint8Array | Uint8ClampedArray }>;

const ZOOM = 15;
const TILE_SIZE = 256;
const GRID_SIZE = 128;
const MAX_LATITUDE = 85.0511287798066;
const MIN_HEIGHT = -100;
const MAX_HEIGHT = 9000;
const TILE_ROOT = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function project(lon: number, lat: number, z: number): { x: number; y: number } {
  const scale = 2 ** z;
  const radians = clamp(lat, -MAX_LATITUDE, MAX_LATITUDE) * Math.PI / 180;
  return {
    x: (lon + 180) / 360 * scale,
    y: clamp((1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * scale, 0, scale),
  };
}

/** Returns the integer slippy-map tile containing this coordinate. */
export function lonLatToTile(lon: number, lat: number, z: number): { x: number; y: number } {
  const { x, y } = project(lon, lat, z);
  const last = 2 ** z - 1;
  return { x: clamp(Math.floor(x), 0, last), y: clamp(Math.floor(y), 0, last) };
}

/** Returns the northwest corner of a tile, or a point for fractional tile indices. */
export function tileToLonLat(x: number, y: number, z: number): LatLon {
  const scale = 2 ** z;
  return {
    lon: x / scale * 360 - 180,
    lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI,
  };
}

export function decodeTerrarium(r: number, g: number, b: number): number {
  return r * 256 + g + b / 256 - 32768;
}

export const decodePngBrowser: DecodePng = async (bytes) => {
  const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  try {
    const { width, height } = bitmap;
    let context: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;

    if (typeof OffscreenCanvas === "function") {
      context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    }
    if (!context && typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      context = canvas.getContext("2d", { willReadFrequently: true });
    }
    if (!context) throw new Error("This browser could not open a canvas to decode elevation tiles.");

    context.drawImage(bitmap, 0, 0);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  } finally {
    bitmap.close();
  }
};

export function flatElevation(bbox: Bounds): ElevationGrid {
  return { ...bbox, cols: GRID_SIZE, rows: GRID_SIZE, data: Array<number>(GRID_SIZE ** 2).fill(0) };
}

function repairHeights(data: number[]): void {
  const valid: Array<{ row: number; col: number; height: number }> = [];
  const invalid: number[] = [];

  for (const [index, height] of data.entries()) {
    if (!Number.isFinite(height) || height < MIN_HEIGHT || height > MAX_HEIGHT) {
      invalid.push(index);
      continue;
    }
    const rounded = Math.round(height * 10) / 10 || 0;
    data[index] = rounded;
    valid.push({ row: Math.floor(index / GRID_SIZE), col: index % GRID_SIZE, height: rounded });
  }

  if (!valid.length) throw new Error("This area has no valid elevation samples.");

  for (const index of invalid) {
    const row = Math.floor(index / GRID_SIZE);
    const col = index % GRID_SIZE;
    let bestDistance = Infinity;
    let height = 0;
    for (const neighbor of valid) {
      const distance = (neighbor.row - row) ** 2 + (neighbor.col - col) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        height = neighbor.height;
        if (distance === 1) break;
      }
    }
    data[index] = height;
  }
}

export async function fetchElevation(
  bbox: Bounds,
  decode: DecodePng,
  signal?: AbortSignal,
): Promise<ElevationGrid> {
  signal?.throwIfAborted();
  const { south, west, north, east } = bbox;
  const eastUnwrapped = east < west ? east + 360 : east;
  if (
    ![south, west, north, east].every(Number.isFinite) ||
    south >= north || south < -MAX_LATITUDE || north > MAX_LATITUDE ||
    eastUnwrapped <= west || eastUnwrapped - west > 360
  ) {
    throw new RangeError("Elevation needs a valid bounding box within the Web Mercator map.");
  }

  const worldTiles = 2 ** ZOOM;
  const worldPixels = worldTiles * TILE_SIZE;
  const northwest = project(west, north, ZOOM);
  const southeast = project(eastUnwrapped, south, ZOOM);

  // Pixel centres are half a pixel inside tile edges. Include both neighbours
  // used by interpolation, even when they are in adjacent tiles.
  const firstX = Math.floor((northwest.x * TILE_SIZE - 0.5) / TILE_SIZE);
  const lastX = Math.floor(Math.ceil(southeast.x * TILE_SIZE - 0.5) / TILE_SIZE);
  const firstY = Math.floor(clamp(northwest.y * TILE_SIZE - 0.5, 0, worldPixels - 1) / TILE_SIZE);
  const lastY = Math.floor(Math.ceil(clamp(southeast.y * TILE_SIZE - 0.5, 0, worldPixels - 1)) / TILE_SIZE);
  const tileCount = (lastX - firstX + 1) * (lastY - firstY + 1);
  if (tileCount > 128) throw new RangeError("Choose a smaller area for the elevation grid.");
  const width = (lastX - firstX + 1) * TILE_SIZE;
  const height = (lastY - firstY + 1) * TILE_SIZE;
  const mosaic = new Float32Array(width * height);

  async function stitch(tileX: number, tileY: number): Promise<void> {
    const wrappedX = ((tileX % worldTiles) + worldTiles) % worldTiles;
    const response = await fetch(`${TILE_ROOT}/${ZOOM}/${wrappedX}/${tileY}.png`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`Could not load an elevation tile (HTTP ${response.status}).`);

    const bytes = await response.arrayBuffer();
    signal?.throwIfAborted();
    const tile = await decode(bytes);
    signal?.throwIfAborted();
    if (tile.width !== TILE_SIZE || tile.height !== TILE_SIZE || tile.data.length !== TILE_SIZE ** 2 * 4) {
      throw new Error("An elevation tile had unexpected dimensions or pixel data.");
    }

    const left = (tileX - firstX) * TILE_SIZE;
    const top = (tileY - firstY) * TILE_SIZE;
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const rgba = (y * TILE_SIZE + x) * 4;
        mosaic[(top + y) * width + left + x] = decodeTerrarium(
          tile.data[rgba]!, tile.data[rgba + 1]!, tile.data[rgba + 2]!,
        );
      }
    }
  }

  const tiles: Promise<void>[] = [];
  for (let y = firstY; y <= lastY; y++) {
    for (let x = firstX; x <= lastX; x++) tiles.push(stitch(x, y));
  }
  await Promise.all(tiles);
  signal?.throwIfAborted();

  const data: number[] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    const lat = north + (south - north) * row / (GRID_SIZE - 1);
    const y = clamp(project(0, lat, ZOOM).y * TILE_SIZE - 0.5, 0, worldPixels - 1) - firstY * TILE_SIZE;
    const y0 = Math.floor(y);
    const y1 = Math.ceil(y);
    const fy = y - y0;
    for (let col = 0; col < GRID_SIZE; col++) {
      const lon = west + (eastUnwrapped - west) * col / (GRID_SIZE - 1);
      const x = project(lon, 0, ZOOM).x * TILE_SIZE - 0.5 - firstX * TILE_SIZE;
      const x0 = Math.floor(x);
      const x1 = Math.ceil(x);
      const fx = x - x0;
      const top = mosaic[y0 * width + x0]! * (1 - fx) + mosaic[y0 * width + x1]! * fx;
      const bottom = mosaic[y1 * width + x0]! * (1 - fx) + mosaic[y1 * width + x1]! * fx;
      data.push(top * (1 - fy) + bottom * fy);
    }
  }
  repairHeights(data);
  return { ...bbox, cols: GRID_SIZE, rows: GRID_SIZE, data };
}
