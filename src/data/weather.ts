import { checkAbort } from "./errors";

export interface CurrentWeather {
  rainMmPerHour: number;
  windKmh: number;
  cloudPercent: number;
  isDay: boolean;
  temperatureC: number;
  observedAt: string;
}

const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const FIELDS = "precipitation,wind_speed_10m,cloud_cover,is_day,temperature_2m";
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Open-Meteo current precipitation is a total over the returned interval. */
export async function fetchWeather(lat: number, lon: number, signal?: AbortSignal): Promise<CurrentWeather | undefined> {
  if (!finite(lat) || !finite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return undefined;
  try {
    checkAbort(signal);
    const url = new URL(ENDPOINT);
    url.search = new URLSearchParams({
      latitude: lat.toFixed(2), longitude: lon.toFixed(2), current: FIELDS,
      wind_speed_unit: "kmh", temperature_unit: "celsius", precipitation_unit: "mm", timezone: "GMT",
    }).toString();
    const timeout = AbortSignal.timeout(8000);
    const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout, referrerPolicy: "no-referrer" });
    if (!response.ok) return undefined;
    const data = await response.json() as { current?: Record<string, unknown> };
    checkAbort(signal);
    const current = data?.current;
    if (!current) return undefined;
    const { precipitation, interval, wind_speed_10m, cloud_cover, is_day, temperature_2m, time } = current;
    if (!finite(precipitation) || precipitation < 0 || !finite(interval) || interval <= 0 ||
        !finite(wind_speed_10m) || wind_speed_10m < 0 || !finite(cloud_cover) || cloud_cover < 0 || cloud_cover > 100 ||
        (is_day !== 0 && is_day !== 1) || !finite(temperature_2m) ||
        typeof time !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z?$/.test(time)) return undefined;
    const date = new Date(time.endsWith("Z") ? time : time + "Z");
    if (!Number.isFinite(date.getTime())) return undefined;
    return {
      rainMmPerHour: precipitation * 3600 / interval,
      windKmh: wind_speed_10m,
      cloudPercent: cloud_cover,
      isDay: is_day === 1,
      temperatureC: temperature_2m,
      observedAt: date.toISOString(),
    };
  } catch {
    return undefined;
  }
}
