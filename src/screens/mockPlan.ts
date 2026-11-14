import type { PlanData } from '../contracts';
import { BAG_ITEMS } from '../game/bagItems';

const WIDTH = 1000;
const HEIGHT = 700;
const STREETS_X = [115, 265, 415, 565, 715, 865];
const STREETS_Y = [95, 245, 395, 545, 645];

function drawMap(): string {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('A 2D canvas is needed to generate the sample map.');

  ctx.fillStyle = '#182824';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  for (const x of STREETS_X.slice(0, -1)) {
    for (const y of STREETS_Y.slice(0, -2)) {
      ctx.fillStyle = '#203630';
      ctx.fillRect(x + 20, y + 20, 110, 110);
      for (let lot = 0; lot < 4; lot += 1) {
        const left = x + 28 + (lot % 2) * 53;
        const top = y + 28 + Math.floor(lot / 2) * 49;
        ctx.fillStyle = '#13201e';
        ctx.fillRect(left + 5, top + 5, 40, 31);
        ctx.fillStyle = (x + y + lot) % 3 === 0 ? '#56665d' : '#455c53';
        ctx.fillRect(left, top, 40, 31);
        ctx.fillStyle = '#7b898366';
        ctx.fillRect(left + 3, top + 3, 34, 2);
      }
    }
  }

  for (const [colour, thickness] of [['#242d35', 25], ['#46515c', 18]] as const) {
    ctx.beginPath();
    for (const x of STREETS_X) {
      ctx.moveTo(x, 30);
      ctx.lineTo(x, HEIGHT);
    }
    for (const y of STREETS_Y) {
      ctx.moveTo(35, y);
      ctx.lineTo(WIDTH, y);
    }
    ctx.strokeStyle = colour;
    ctx.lineWidth = thickness;
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.moveTo(895, 0);
  ctx.bezierCurveTo(858, 178, 945, 242, 881, 373);
  ctx.bezierCurveTo(849, 452, 789, 520, 837, 700);
  ctx.lineTo(WIDTH, HEIGHT);
  ctx.lineTo(WIDTH, 0);
  ctx.closePath();
  ctx.fillStyle = '#174969db';
  ctx.fill();
  ctx.strokeStyle = '#397ca8';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.font = 'bold 18px system-ui';
  ctx.fillStyle = '#b8d9ec';
  ctx.fillText('↑ N', 30, 44);
  ctx.fillText('River', 924, 65);

  ctx.fillStyle = '#cadbd5';
  ctx.font = '14px system-ui';
  ctx.fillText('Willow Ln', 585, 535);
  ctx.fillText('Ridge Rd', 287, 85);
  ctx.fillText('Cedar Ave', 129, 383);

  // Label the two destinations beside their points without covering the streets.
  ctx.fillStyle = '#203630';
  ctx.fillRect(285, 105, 136, 27);
  ctx.fillRect(38, 105, 117, 27);
  ctx.fillStyle = '#e1e9e5';
  ctx.fillText('Community Centre', 292, 123);
  ctx.fillText('Hillcrest Library', 44, 123);
  return canvas.toDataURL('image/png');
}

export async function makeMockPlan(): Promise<PlanData> {
  const missedIds = new Set(['clothes', 'pets']);
  const packed = BAG_ITEMS.filter(item => item.essential && !missedIds.has(item.id));
  return {
    address: '42 Willow Lane, Cedar Bend (sample address)',
    placeName: 'Cedar Bend',
    disaster: 'flood',
    outcome: 'escaped',
    stats: {
      departureDelaySec: packed.reduce((total, item) => total + item.seconds, 0),
      escapeTimeSec: 127,
      distanceM: 1480,
      neighbourHelped: false,
      maxWaterDepthM: 0.18,
    },
    map: {
      image: drawMap(),
      width: WIDTH,
      height: HEIGHT,
      yourRoute: [[565, 545], [715, 545], [715, 245], [415, 245], [415, 95], [265, 95]],
      safestRoute: [[565, 545], [565, 395], [265, 395], [265, 95]],
      alternateRoute: [[565, 545], [115, 545], [115, 95]],
      home: [565, 545],
      shelter: [265, 95],
    },
    shelter: { name: 'Cedar Bend Community Centre', kind: 'Community centre', distanceM: 1020 },
    alternateShelter: { name: 'Hillcrest Library', kind: 'Library', distanceM: 1240 },
    meetingPoint: { name: 'Community centre’s north entrance' },
    bag: { packed, missedEssentials: BAG_ITEMS.filter(item => missedIds.has(item.id)) },
    attribution: 'Illustrated sample map · fictional neighbourhood',
  };
}

export async function makeSweptMockPlan(): Promise<PlanData> {
  const plan = await makeMockPlan();
  return {
    ...plan,
    outcome: 'swept',
    stats: { ...plan.stats, escapeTimeSec: null, distanceM: 440, maxWaterDepthM: 0.42 },
    map: { ...plan.map, yourRoute: [[565, 545], [855, 545]] },
  };
}
