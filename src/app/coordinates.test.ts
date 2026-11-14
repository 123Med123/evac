import { describe, expect, it } from 'vitest';
import { formatCoordinates, parseCoordinates } from './coordinates';

describe('parseCoordinates', () => {
  it('reads plain decimal pairs in common separators', () => {
    expect(parseCoordinates('17.385, 78.4867')).toEqual({ lat: 17.385, lon: 78.4867 });
    expect(parseCoordinates('39.2904,-76.6122')).toEqual({ lat: 39.2904, lon: -76.6122 });
    expect(parseCoordinates('  -33.8688 151.2093 ')).toEqual({ lat: -33.8688, lon: 151.2093 });
    expect(parseCoordinates('(19.076; 72.8777)')).toEqual({ lat: 19.076, lon: 72.8777 });
  });

  it('reads hemisphere letters and degrees-minutes-seconds', () => {
    expect(parseCoordinates('17.385 N, 78.4867 E')).toEqual({ lat: 17.385, lon: 78.4867 });
    expect(parseCoordinates('33.8688° S 151.2093° E')).toEqual({ lat: -33.8688, lon: 151.2093 });
    const d = parseCoordinates('40° 26\' 46" N 79° 58\' 56" W');
    expect(d?.lat).toBeCloseTo(40.4461, 3);
    expect(d?.lon).toBeCloseTo(-79.9822, 3);
  });

  it('reads map links', () => {
    expect(parseCoordinates('https://www.google.com/maps/@17.4239,78.4738,15z')).toEqual({ lat: 17.4239, lon: 78.4738 });
    expect(parseCoordinates('https://www.openstreetmap.org/#map=17/39.2672/-76.7983')).toEqual({ lat: 39.2672, lon: -76.7983 });
    expect(parseCoordinates('https://www.openstreetmap.org/?mlat=13.0827&mlon=80.2707#map=15/13.0827/80.2707')).toEqual({ lat: 13.0827, lon: 80.2707 });
  });

  it('rejects addresses, out-of-range numbers and nonsense', () => {
    expect(parseCoordinates('8390 Main St, Ellicott City, MD')).toBeNull();
    expect(parseCoordinates('12345 67890')).toBeNull();
    expect(parseCoordinates('91, 10')).toBeNull();
    expect(parseCoordinates('10, 181')).toBeNull();
    expect(parseCoordinates('')).toBeNull();
    expect(parseCoordinates('221B Baker Street')).toBeNull();
  });

  it('formats for display', () => {
    expect(formatCoordinates({ lat: 17.385, lon: 78.4867 })).toBe('17.3850, 78.4867');
  });
});
