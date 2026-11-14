import { useEffect, useId, useState } from 'react';
import type { CSSProperties } from 'react';
import type { BagItem, PixelPath, PlanData } from '../contracts';
import { BAG_ITEMS } from '../game/bagItems';
import './plan.css';

interface PlanPageProps {
  plan: PlanData;
  onPlayAgain: () => void;
  onNewAddress: () => void;
}

const HEADLINES: Record<PlanData['outcome'], string> = {
  escaped: 'You made it out',
  trapped: 'You ended the run before reaching a shelter',
  swept: 'Swept away',
};

const FLOOD_RULES = [
  // https://www.weather.gov/safety/flood-during
  'Follow local emergency alerts and leave immediately if officials order an evacuation.',
  // https://www.weather.gov/safety/flood-during
  'Move to higher ground immediately if you are in a low-lying area and water is rising.',
  // https://www.ready.gov/sites/default/files/2024-07/ready.gov_flood_info-sheet.pdf
  'Turn around at flooded roads. Never walk, swim, or drive through floodwater.',
  // https://www.ready.gov/sites/default/files/2024-07/ready.gov_flood_info-sheet.pdf
  'Stay off bridges over fast-moving water.',
  // https://www.weather.gov/safety/flood-turn-around-dont-drown
  'Keep clear of barricades on flooded roads.',
];

function distance(metres: number): string {
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(2)} km`;
}

function duration(seconds: number): string {
  const whole = Math.round(seconds);
  const minutes = Math.floor(whole / 60);
  return minutes > 0 ? `${minutes} min ${whole % 60} s` : `${whole} s`;
}

function pathPoints(path: PixelPath): string {
  return path.map(([x, y]) => `${x},${y}`).join(' ');
}

function PlanMap({ map, attribution, paper = false }: { map: PlanData['map']; attribution: string; paper?: boolean }): JSX.Element {
  const mapTitleId = useId();
  const alternate = map.alternateRoute && map.alternateRoute.length > 1 ? map.alternateRoute : null;
  const hasSafest = map.safestRoute.length > 1;
  const hasPlayedRoute = !paper && map.yourRoute.length > 1;
  const markerRadius = Math.min(map.width, map.height) / 40;
  const mapStyle = {
    aspectRatio: `${map.width} / ${map.height}`,
    '--plan-map-ratio': map.width / map.height,
  } as CSSProperties;

  return (
    <figure className={paper ? 'plan-map plan-map-paper' : 'plan-map'}>
      <div className="plan-map-stage" style={mapStyle}>
        <img className="plan-map-image" src={map.image} width={map.width} height={map.height} alt="" />
        <svg className="plan-map-overlay" viewBox={`0 0 ${map.width} ${map.height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-labelledby={mapTitleId}>
          <title id={mapTitleId}>{paper ? 'Planning map with numbered home and primary shelter markers' : 'Neighbourhood map with numbered home and primary shelter markers and simulation routes'}</title>
          <g className="plan-route-group">
            {alternate && <polyline className="plan-route-alternate" points={pathPoints(alternate)} vectorEffect="non-scaling-stroke" />}
            {hasSafest && <polyline className="plan-route-safest" points={pathPoints(map.safestRoute)} vectorEffect="non-scaling-stroke" />}
            {hasPlayedRoute && <polyline className="plan-route-yours" points={pathPoints(map.yourRoute)} vectorEffect="non-scaling-stroke" />}
          </g>
          <g className="plan-marker" transform={`translate(${map.home.join(' ')})`}>
            <circle r={markerRadius} vectorEffect="non-scaling-stroke" /><text fontSize={markerRadius * 1.25} textAnchor="middle" dy=".35em">1</text>
          </g>
          <g className="plan-marker" transform={`translate(${map.shelter.join(' ')})`}>
            <circle r={markerRadius} vectorEffect="non-scaling-stroke" /><text fontSize={markerRadius * 1.25} textAnchor="middle" dy=".35em">2</text>
          </g>
        </svg>
        <small className="plan-attribution">{attribution}</small>
      </div>
      <figcaption className="plan-legend">
        {hasSafest && <span><i className="plan-key plan-key-safest" aria-hidden="true" />{paper ? 'Primary route' : 'Safest simulated route'}</span>}
        {alternate && <span><i className="plan-key plan-key-alternate" aria-hidden="true" />Alternate route</span>}
        {hasPlayedRoute && <span><i className="plan-key plan-key-yours" aria-hidden="true" />Your route</span>}
        <span><b className="plan-key-pin" aria-hidden="true">1</b> Home</span>
        <span><b className="plan-key-pin" aria-hidden="true">2</b> Primary shelter</span>
      </figcaption>
    </figure>
  );
}

/** How long the player really spent packing (the car may have left earlier: the start is capped). */
const packingOf = (plan: PlanData): number => plan.stats.packingSec ?? plan.stats.departureDelaySec;

function changeInsights(plan: PlanData): [string, string][] {
  const missed = plan.bag.missedEssentials;
  const shown = missed.slice(0, 3).map(item => item.label.toLowerCase()).join(', ');
  const extra = missed.length > 3 ? ` and ${missed.length - 3} more` : '';
  const insights: [string, string][] = [
    ['Departure', packingOf(plan) >= 30
      ? `Packing took ${duration(packingOf(plan))}. Store your supplies together so you can leave as soon as officials tell you to evacuate.${
          packingOf(plan) > plan.stats.departureDelaySec + 1
            ? ` The water would already have cut off the roads by then, so the simulation started your drive ${duration(plan.stats.departureDelaySec)} after the warning.`
            : ''
        }`
      : `Packing took ${duration(packingOf(plan))}. Keep your bag near an exit so it’s ready when you need it.`],
    ['Supplies', missed.length
      ? `Add ${shown}${extra} to your checklist for next time.`
      : 'You covered the essentials. Check expiration dates and recharge your power bank before the next run.'],
  ];
  if (!plan.stats.neighbourHelped) {
    insights.push(['Neighbour check-in', 'Arrange a phone check-in from a safe place so you can help without delaying your evacuation.']);
  }
  return insights;
}

/** One country's emergency contacts and flood advice (public/data/emergency.json, each field sourced). */
interface Emergency {
  country: string;
  emergency: string;
  fire?: string;
  police?: string;
  ambulance?: string;
  flood?: string;
  advice?: string[];
}

/** The right numbers for where the plan is for; falls back to the generic record for places we don't list. */
function useEmergency(code?: string): Emergency | null {
  const [data, setData] = useState<Emergency | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`${import.meta.env.BASE_URL}data/emergency.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((all: Record<string, Emergency> | null) => {
        if (!live || !all) return;
        const key = code && all[code.toUpperCase()] ? code.toUpperCase() : 'default';
        setData(all[key] ?? null);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [code]);
  return data;
}

function checklist(bag: PlanData['bag']): BagItem[] {
  const items = new Map<string, BagItem>();
  for (const item of [...BAG_ITEMS, ...bag.packed, ...bag.missedEssentials]) {
    if (item.essential) items.set(item.id, item);
  }
  return [...items.values()];
}

export function PlanPage({ plan, onPlayAgain, onNewAddress }: PlanPageProps): JSX.Element {
  const titleId = useId();
  const paperTitleId = useId();
  const em = useEmergency(plan.country);
  const [generated] = useState(() => new Date());
  const date = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' }).format(generated);
  const localDate = [
    generated.getFullYear(),
    String(generated.getMonth() + 1).padStart(2, '0'),
    String(generated.getDate()).padStart(2, '0'),
  ].join('-');
  const { stats, bag, shelter, alternateShelter, meetingPoint } = plan;
  const statsList: [string, string][] = [
    ['Packing time', duration(packingOf(plan))],
    ...(packingOf(plan) > stats.departureDelaySec + 1 ? ([['Left home at', duration(stats.departureDelaySec)]] as [string, string][]) : []),
    ['Escape time', stats.escapeTimeSec === null ? '—' : duration(stats.escapeTimeSec)],
    ['Distance', distance(stats.distanceM)],
    ['Neighbour helped', stats.neighbourHelped ? 'Yes' : 'No'],
    ['Deepest water', `${stats.maxWaterDepthM.toFixed(2)} m`],
  ];
  const packedIds = new Set(bag.packed.map(item => item.id));

  return (
    <main className="plan-screen" aria-labelledby={titleId}>
      <section className="plan-debrief">
        <header className="plan-header">
          <p className="plan-location"><span aria-hidden="true">📍</span> {plan.placeName}</p>
          <h1 id={titleId} className={plan.outcome === 'escaped' ? 'plan-outcome plan-outcome-safe' : 'plan-outcome plan-outcome-danger'}>
            {plan.outcome === 'swept' && plan.stats.maxWaterDepthM < 0.1 ? 'Crashed out' : HEADLINES[plan.outcome]}
          </h1>
          {plan.outcome === 'swept' && plan.stats.maxWaterDepthM < 0.1 && (
            <p className="plan-fact">Collisions wrecked the car, not the water. In a real evacuation, drive slowly and never drive into flooded roads.</p>
          )}
          {plan.outcome === 'swept' && plan.stats.maxWaterDepthM >= 0.1 && (
            // National Weather Service: https://www.weather.gov/safety/flood-turn-around-dont-drown
            <p className="plan-fact"><strong>12 inches (30 cm)</strong> of fast-moving water can sweep away most cars.</p>
          )}
        </header>
        <dl className="plan-stats">
          {statsList.map(([label, value]) => (
            <div className="plan-stat" key={label}><dt>{label}</dt><dd>{value}</dd></div>
          ))}
        </dl>
        <div className="plan-debrief-grid">
          <PlanMap map={plan.map} attribution={plan.attribution} />
          <div className="plan-insights">
            <h2>What to change</h2>
            <ul className="plan-insight-list">
              {changeInsights(plan).map(([label, advice]) => <li key={label}><strong>{label}</strong><p>{advice}</p></li>)}
            </ul>
            <div className="plan-actions">
              <button type="button" className="plan-button plan-button-primary" onClick={() => window.print()}>Print my plan</button>
              <button type="button" className="plan-button" onClick={onPlayAgain}>Play again</button>
              <button type="button" className="plan-button" onClick={onNewAddress}>Try another address</button>
            </div>
          </div>
        </div>
      </section>

      <article className="plan-paper" aria-labelledby={paperTitleId}>
        <header className="plan-paper-header">
          <h2 id={paperTitleId}>Flood evacuation plan</h2>
          <p className="plan-address">{plan.address}</p>
          <p className="plan-print-meta"><span>Generated <time dateTime={localDate}>{date}</time></span><strong>Emergency: {em ? em.emergency : 'check your local emergency number'}{em && em.country !== 'Other locations' ? ` (${em.country})` : ''}</strong></p>
        </header>
        <section className="plan-paper-section">
          <h3>Routes and shelters</h3>
          <p className="plan-route-note">Confirm the mapped routes and shelter locations with local officials. Follow current evacuation orders and road closures.</p>
          <PlanMap map={plan.map} attribution={plan.attribution} paper />
          <dl className="plan-places">
            <div><dt>Primary shelter</dt><dd>{shelter.name} · {shelter.kind} · {distance(shelter.distanceM)}</dd></div>
            <div><dt>Alternate shelter</dt><dd>{alternateShelter ? `${alternateShelter.name} · ${alternateShelter.kind} · ${distance(alternateShelter.distanceM)}` : 'Choose with local officials: __________________'}</dd></div>
            <div><dt>Meeting point</dt><dd>{meetingPoint.name}</dd></div>
          </dl>
        </section>
        <div className="plan-paper-columns">
          <section className="plan-paper-section">
            <h3>Go-bag checklist</h3>
            <ul className="plan-checklist">
              {checklist(bag).map(item => {
                const isPacked = packedIds.has(item.id);
                return (
                  <li className={isPacked ? 'plan-check-item' : 'plan-check-item plan-check-missed'} key={item.id}>
                    <span className="plan-check-symbol" aria-hidden="true">{isPacked ? '✓' : '□'}</span>
                    <span><span className="plan-sr">{isPacked ? 'Packed: ' : 'To pack: '}</span>{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="plan-paper-section">
            <h3>Family details</h3>
            <dl className="plan-write-lines">
              {['Family contacts', 'Out-of-area contact', 'Pet plan', 'Medications'].map(label => (
                <div key={label}><dt>{label}</dt><dd className="plan-write-line" /></div>
              ))}
            </dl>
          </section>
        </div>
        <section className="plan-paper-section">
          <h3>Flood safety</h3>
          <ul className="plan-flood-rules">{(em?.advice?.length ? em.advice : FLOOD_RULES).map(rule => <li key={rule}>{rule}</li>)}</ul>
        </section>
        {em && (
          <section className="plan-paper-section">
            <h3>Emergency numbers{em.country !== 'Other locations' ? ` · ${em.country}` : ''}</h3>
            <dl className="plan-places">
              {([['Emergency', em.emergency], ['Fire', em.fire], ['Police', em.police], ['Ambulance', em.ambulance], ['Flood help', em.flood]] as [string, string | undefined][])
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
            <p className="plan-route-note">Numbers come from official sources listed with the data. Check them against your local authority.</p>
          </section>
        )}
      </article>
    </main>
  );
}
