import { describe, expect, it } from "vitest";
import SunCalc from "suncalc";
import { calendarDate, countdown, dateAtLocation, defaultPlace, defaultAdjustments, nextPrayer, prayerSchedule, prayerTimes, timetableRange } from "./prayer";
import { createPrayerTimetablePdf } from "./prayer-pdf";

describe("prayer calculation", () => {
  it("preserves solar angles and offsets, using sunset as the Maghrib base", () => {
    const day = dateAtLocation(new Date("2026-11-02T08:00:00Z"), defaultPlace.timezone);
    const original = SunCalc.getTimes(day, defaultPlace.latitude, defaultPlace.longitude);
    const times = prayerTimes(day, defaultPlace, defaultAdjustments);
    expect(times.map((p) => p.time.getTime())).toEqual([
      original.saherExact.getTime() + defaultAdjustments.saher * 60000,
      original.nightEnd.getTime() + defaultAdjustments.fajr * 60000,
      original.sunrise.getTime() + defaultAdjustments.sunrise * 60000,
      original.solarNoon.getTime() + defaultAdjustments.dhuhr * 60000,
      original.sunset.getTime() + defaultAdjustments.maghrib * 60000,
    ]);
  });
  it("shows Maghrib at 5:36 PM for Noida on November 2, 2026", () => {
    const place = { name: "Noida, India", latitude: 28.58, longitude: 77.33, timezone: "Asia/Kolkata" };
    const day = dateAtLocation(new Date("2026-11-02T08:00:00Z"), place.timezone);
    const maghrib = prayerTimes(day, place)[4];
    expect(new Intl.DateTimeFormat("en-GB", {
      timeZone: place.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(maghrib.time)).toBe("17:36");
  });
  it("rolls the countdown over to tomorrow's Fajr, excluding sunrise and Saher", () => {
    const now = new Date("2026-11-02T18:00:00Z");
    const next = nextPrayer(now, defaultPlace, defaultAdjustments);
    expect(next.name).toBe("Fajr");
    expect(next.time.getTime()).toBeGreaterThan(now.getTime());
    const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: defaultPlace.timezone }).format(next.time);
    expect(localDate).toBe("2026-11-03");
  });
  it.each([
    ["Asia/Kolkata", 26.84, 80.94],
    ["Asia/Tokyo", 35.68, 139.69],
    ["America/New_York", 40.71, -74],
    ["Pacific/Honolulu", 21.3, -157.85],
    ["Pacific/Kiritimati", 1.87, -157.4],
  ])("calculates events on the selected local date in %s", (timezone, latitude, longitude) => {
    const now = new Date("2026-11-02T08:00:00Z");
    const place = { name: "Test", timezone, latitude, longitude };
    const format = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(date);
    const times = prayerTimes(dateAtLocation(now, timezone), place, defaultAdjustments);
    expect(format(times[3].time)).toBe(format(now));
  });
  it("does not invent polar-night solar events", () => {
    const place = { name: "Tromso", latitude: 69.65, longitude: 18.96, timezone: "Europe/Oslo" };
    const times = prayerTimes(dateAtLocation(new Date("2026-12-20T12:00:00Z"), place.timezone), place, defaultAdjustments);
    expect(Number.isNaN(times[2].time.getTime())).toBe(true);
  });
  it("formats exact countdown boundaries", () => {
    expect(countdown(3661000)).toBe("01:01:01");
    expect(countdown(-1000)).toBe("00:00:00");
    expect(countdown(1000)).toBe("00:00:01");
  });
});

describe("prayer timetable", () => {
  it("selects Monday through Sunday across a year boundary", () => {
    expect(timetableRange("2027-01-01", "week")).toEqual({ start: "2026-12-28", end: "2027-01-03" });
  });
  it("selects the complete month, including leap day", () => {
    expect(timetableRange("2028-02-15", "month")).toEqual({ start: "2028-02-01", end: "2028-02-29" });
    expect(prayerSchedule("2028-02-01", "2028-02-29", defaultPlace)).toHaveLength(29);
  });
  it.each(["America/New_York", "Pacific/Kiritimati", "Pacific/Honolulu"])("keeps inclusive calendar dates through DST in %s", (timezone) => {
    const place = { ...defaultPlace, timezone };
    const days = prayerSchedule("2026-03-07", "2026-03-10", place);
    expect(days.map((row) => row.date)).toEqual(["2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10"]);
    expect(days.map((row) => calendarDate(row.day, timezone))).toEqual(days.map((row) => row.date));
    expect(days[0].prayers).toEqual(prayerTimes(days[0].day, place));
  });
  it("uses the dashboard adjustments for every row, including a single-day range", () => {
    const adjustments = { ...defaultAdjustments, fajr: 12 };
    const rows = prayerSchedule("2026-11-12", "2026-11-12", defaultPlace, adjustments);
    expect(rows).toHaveLength(1);
    expect(rows[0].prayers[1].time.getTime() - prayerSchedule("2026-11-12", "2026-11-12", defaultPlace)[0].prayers[1].time.getTime()).toBe(12 * 60000);
  });
  it.each([
    ["2026-02-30", "2026-03-01"],
    ["", "2026-03-01"],
    ["2026-03-02", "2026-03-01"],
    ["2026-01-01", "2027-01-02"],
  ])("rejects invalid or excessive ranges: %s to %s", (start, end) => {
    expect(() => prayerSchedule(start, end, defaultPlace)).toThrow();
  });
});

describe("prayer timetable PDF", () => {
  it("includes the selected dates, place, adjustments and formatted prayer times", () => {
    const rows = prayerSchedule("2026-11-09", "2026-11-15", defaultPlace);
    const doc = createPrayerTimetablePdf(rows, defaultPlace, defaultAdjustments, false);
    const output = doc.output();
    expect(doc.getNumberOfPages()).toBe(1);
    for (const text of ["Lucknow, India", "Asia/Kolkata", "09 Nov 2026", "15 Nov 2026", "saher -10", "Saher ends", "Fajr", "Maghrib", "Page 1 of 1"]) {
      expect(output).toContain(text);
    }
    expect(output).toContain(new Intl.DateTimeFormat("en", { timeZone: defaultPlace.timezone, hour: "2-digit", minute: "2-digit", hour12: true }).format(rows[0].prayers[1].time));
  });
  it("paginates a full year with repeated headers and every requested date", () => {
    const rows = prayerSchedule("2028-01-01", "2028-12-31", defaultPlace);
    const doc = createPrayerTimetablePdf(rows, defaultPlace, defaultAdjustments, true);
    const output = doc.output();
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    expect(output.match(/\(Saher ends\)/g)).toHaveLength(doc.getNumberOfPages());
    const date = new Intl.DateTimeFormat("en-GB", { timeZone: defaultPlace.timezone, day: "2-digit", month: "short", year: "numeric" });
    for (const row of rows) expect(output).toContain(date.format(row.day));
    expect(output).toContain(`Page ${doc.getNumberOfPages()} of ${doc.getNumberOfPages()}`);
  });
  it("exports missing solar events as unavailable and rejects empty timetables", () => {
    const place = { name: "Tromso", latitude: 69.65, longitude: 18.96, timezone: "Europe/Oslo" };
    const rows = prayerSchedule("2026-12-20", "2026-12-20", place);
    expect(createPrayerTimetablePdf(rows, place, defaultAdjustments, true).output()).toContain("Unavailable");
    expect(() => createPrayerTimetablePdf([], defaultPlace, defaultAdjustments, false)).toThrow("valid date range");
  });
});
