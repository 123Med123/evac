import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWeather } from "./weather";

afterEach(() => vi.unstubAllGlobals());

describe("fetchWeather", () => {
  it("rounds coordinates, converts the rain interval and returns a UTC timestamp", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ current: {
      time: "2026-11-14T12:30", interval: 900, precipitation: 0.5,
      wind_speed_10m: 12, cloud_cover: 68, is_day: 1, temperature_2m: 24,
    }}));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fetchWeather(17.4249, 78.4824)).resolves.toEqual({
      rainMmPerHour: 2, windKmh: 12, cloudPercent: 68,
      isDay: true, temperatureC: 24, observedAt: "2026-11-14T12:30:00.000Z",
    });
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url.searchParams.get("latitude")).toBe("17.42");
    expect(url.searchParams.get("longitude")).toBe("78.48");
    expect(options.referrerPolicy).toBe("no-referrer");
  });
  it("returns undefined for errors, aborts and incomplete records", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(Response.json({ current: {} }))
      .mockResolvedValueOnce(new Response("", { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    for (let i = 0; i < 3; i++) await expect(fetchWeather(17, 78)).resolves.toBeUndefined();
    await expect(fetchWeather(17, 78, AbortSignal.abort())).resolves.toBeUndefined();
    await expect(fetchWeather(999, 78)).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
