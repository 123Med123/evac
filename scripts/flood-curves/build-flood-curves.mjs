import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USGS = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections/continuous/items?monitoring_location_id=USGS-01589025&parameter_code=00065&datetime=2018-05-27T18:00:00Z%2F2018-05-28T02:00:00Z&limit=500';
const NOAA_API = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?';
const NOAA_QUERY = '&application=EvacHackathon&begin_date=20121029&end_date=20121030&datum=MLLW&station=8518750&time_zone=gmt&units=metric';
const NOAA = NOAA_API + 'product=water_level' + NOAA_QUERY + '&format=json';
const NOAA_PREDICTIONS = NOAA_API + 'product=predictions' + NOAA_QUERY + '&interval=6&format=json';
const NPS = 'https://www.nps.gov/places/in-the-lakebed.htm';
const POINT_COUNT = 40;
const MINUTE_MS = 60_000;

async function input(url, filename, rawDir) {
  if (rawDir) {
    return JSON.parse(await readFile(resolve(rawDir, filename), 'utf8'));
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' from ' + url);
  return response.json();
}

function linearAt(points, minute) {
  const i = points.findIndex(([m]) => m >= minute);
  if (i < 0 || (i === 0 && points[0][0] !== minute)) {
    throw new Error('Missing samples bracketing minute ' + minute);
  }
  const [right, upper] = points[i];
  if (right === minute) return upper;
  const [left, lower] = points[i - 1];
  return lower + (upper - lower) * (minute - left) / (right - left);
}

function resample(anchors, preservedTimes) {
  const times = [...new Set(preservedTimes)].sort((a, b) => a - b);
  while (times.length < POINT_COUNT) {
    let gapStart = 0;
    for (let i = 1; i < times.length - 1; i++) {
      if (times[i + 1] - times[i] > times[gapStart + 1] - times[gapStart]) gapStart = i;
    }
    times.splice(gapStart + 1, 0, (times[gapStart] + times[gapStart + 1]) / 2);
  }
  return times.map(time => [
    Number(time.toFixed(6)),
    Number(linearAt(anchors, time).toFixed(6)),
  ]);
}

function measuredCurve(details, observations, baseline, keepMeasurements = false) {
  const { startISO, minutes } = details;
  const start = Date.parse(startISO);
  const samples = observations.map(([time, height]) => [(time - start) / MINUTE_MS, height]);
  samples.sort(([a], [b]) => a - b);
  if (!samples.length || samples.some(([t, v], i) =>
    !Number.isFinite(t) || !Number.isFinite(v) || (i > 0 && t <= samples[i - 1][0]))) {
    throw new Error('Invalid or duplicate observations for ' + details.town);
  }

  const inWindow = samples.filter(([time]) => time > 0 && time < minutes);
  const anchors = [[0, linearAt(samples, 0)], ...inWindow, [minutes, linearAt(samples, minutes)]];
  const [peakMinute, peak] = anchors.reduce((highest, point) =>
    point[1] > highest[1] ? point : highest);
  if (!Number.isFinite(baseline) || peak <= baseline) {
    throw new Error('Missing baseline or peak for ' + details.town);
  }
  const normalized = anchors.map(([time, height]) => [
    time, Math.max(0, (height - baseline) / (peak - baseline)),
  ]);
  const preserve = keepMeasurements && normalized.length <= POINT_COUNT
    ? normalized.map(([time]) => time)
    : [0, peakMinute, minutes];

  return { ...details, points: resample(normalized, preserve) };
}

function noaaTime(utc) {
  return Date.parse(utc.replace(' ', 'T') + ':00Z');
}

function makeEllicott(payload) {
  const startISO = '2018-05-27T14:45:00-04:00';
  const observations = (payload.features ?? [])
    .map(({ properties }) => properties)
    .filter(p => p.approval_status === 'Approved')
    .map(p => [Date.parse(p.time), p.value === '' || p.value == null ? NaN : Number(p.value)]);
  const baseline = observations.find(([time]) => time === Date.parse(startISO))?.[1];

  return measuredCurve({
    town: 'ellicott-city',
    event: '2018-05-27 flash flood',
    gauge: 'USGS 01589025 Patapsco River Near Catonsville, MD',
    source: USGS,
    startISO,
    minutes: 240,
    notes: 'Approved USGS gage heights in feet at a downstream proxy for Ellicott City. The pre-rise 14:45 EDT reading is the baseline (11.52 ft in the archive). The measured crest is 27.15 ft at 16:52:30 EDT in the archive. All observations in the window are retained, including the second crest. Intermediate samples use linear interpolation. Levels are game-scaled gage heights.',
  }, observations, baseline, true);
}

function makeHoboken(observed, predicted) {
  if (observed.metadata?.id !== '8518750') throw new Error('Unexpected NOAA station');
  const startISO = '2012-10-29T18:00:00-04:00';
  const observations = (observed.data ?? [])
    .filter(p => p.q === 'v')
    .map(p => [noaaTime(p.t), p.v === '' || p.v == null ? NaN : Number(p.v)]);
  const baseline = (predicted.predictions ?? [])
    .find(p => noaaTime(p.t) === Date.parse(startISO))?.v;

  return measuredCurve({
    town: 'hoboken',
    event: '2012-10-29/30 Hurricane Sandy',
    gauge: 'NOAA 8518750 The Battery, NY',
    source: NOAA,
    startISO,
    minutes: 252,
    notes: 'Verified six-minute NOAA observed storm tide in metres above MLLW at The Battery, a regional proxy for Hoboken. The baseline is the predicted astronomical tide at the start (0.893 m in the archive), held fixed for scaling. The storm tide was already elevated at the first sample. The observed crest was 4.284 m at 21:24 EDT on October 29 (01:24 UTC October 30). Intermediate levels use linear interpolation. Levels are game-scaled storm tide.',
  }, observations, baseline === '' || baseline == null ? NaN : Number(baseline));
}

function makeJohnstown() {
  const anchors = [[0, 0], [56, 0], [57, 0.08], [60, 1], [65, 0.72],
    [80, 0.47], [100, 0.26], [120, 0.15]];

  return {
    town: 'johnstown',
    event: '1889-05-31 Johnstown Flood',
    gauge: 'None. Historical timeline reconstruction from the National Park Service.',
    source: NPS,
    startISO: '1889-05-31T15:10:00-05:00',
    minutes: 120,
    points: resample(anchors, anchors.map(([time]) => time)),
    notes: 'ESTIMATED reconstruction. NPS records the South Fork Dam failure at 3:10 p.m. and flood arrival in Johnstown at 4:07 p.m. The offset uses local standard time as a display convention. The pre-wave baseline is 0, the crest at minute 60 is a game assumption, and the rise, peak timing and recession between anchors are modelled. No historical gauge samples are used.',
  };
}

function validate(curve) {
  const { points, minutes, town } = curve;
  if (points.length !== POINT_COUNT || points[0][0] !== 0 || points.at(-1)[0] !== minutes
    || !points.some(([, level]) => level === 1)
    || points.some(([t, level], i) => !Number.isFinite(t) || !Number.isFinite(level)
      || level < 0 || level > 1 || (i > 0 && t <= points[i - 1][0]))) {
    throw new Error('Invalid output curve for ' + town);
  }
}

async function main() {
  const { parseArgs } = await import('node:util');
  const { values } = parseArgs({
    options: { 'raw-dir': { type: 'string' }, out: { type: 'string' } },
  });
  const rawDir = values['raw-dir'];
  const out = values.out ?? fileURLToPath(new URL('../public/demo/', import.meta.url));
  const [usgs, noaa, tides] = await Promise.all([
    input(USGS, 'usgs-catonsville.json', rawDir),
    input(NOAA, 'noaa-battery-observed.json', rawDir),
    input(NOAA_PREDICTIONS, 'noaa-battery-predicted.json', rawDir),
  ]);
  const curves = [makeEllicott(usgs), makeHoboken(noaa, tides), makeJohnstown()];
  curves.forEach(validate);
  await mkdir(out, { recursive: true });
  await Promise.all(curves.map(curve =>
    writeFile(resolve(out, curve.town + '.flood.json'), JSON.stringify(curve, null, 2) + '\n')));
  for (const { town, points } of curves) console.log(town + ' ' + points.length + ' points');
}

main().catch(error => {
  console.error(error.message, error.cause?.message ?? '');
  process.exitCode = 1;
});
