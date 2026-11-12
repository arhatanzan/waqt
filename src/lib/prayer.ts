import SunCalc from "suncalc";

declare module "suncalc" {
  interface GetTimesResult {
    saherExact: Date;
  }
}

SunCalc.addTime(-19, "saherExact", "saherEnd");

export type Place = { name: string; latitude: number; longitude: number; timezone: string };
export type Prayer = { name: string; arabic: string; time: Date; prayer: boolean };
export type PrayerAdjustments = {
  saher: number;
  fajr: number;
  sunrise: number;
  dhuhr: number;
  maghrib: number;
};
export const defaultPlace: Place = { name: "Lucknow, India", latitude: 26.8467, longitude: 80.9462, timezone: "Asia/Kolkata" };
export const defaultAdjustments: PrayerAdjustments = {
  saher: -10,
  fajr: 0,
  sunrise: 1,
  dhuhr: -1,
  maghrib: 0,
};

export function dateAtLocation(now: Date, timezone: string, offset = 0) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)!.value;
  const noon = Date.UTC(Number(part("year")), Number(part("month")) - 1, Number(part("day")) + offset, 12);
  return noonAtLocation(noon, timezone);
}
function noonAtLocation(noon: number, timezone: string) {
  let timestamp = noon;
  // Anchor SunCalc at the selected city's noon, including dates across the date line.
  for (let i = 0; i < 2; i++) {
    const zone = new Intl.DateTimeFormat("en", { timeZone: timezone, timeZoneName: "longOffset" })
      .formatToParts(new Date(timestamp)).find((p) => p.type === "timeZoneName")!.value;
    const match = zone.match(/GMT([+-])(\d{2}):(\d{2})/);
    const minutes = match ? (Number(match[2]) * 60 + Number(match[3])) * (match[1] === "+" ? 1 : -1) : 0;
    timestamp = noon - minutes * 60000;
  }
  return new Date(timestamp);
}
export type TimetableMode = "week" | "month" | "custom";
export type PrayerDay = { date: string; day: Date; prayers: Prayer[] };

export function formatPrayerTime(time: Date, timezone: string, use24Hour: boolean) {
  return Number.isNaN(time.getTime()) ? "Unavailable" : new Intl.DateTimeFormat("en", {
    timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: !use24Hour,
  }).format(time);
}
export function calendarDate(day: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(day);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)!.value).join("-");
}
function parseCalendarDate(value: string) {
  const day = new Date(`${value}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== value) {
    throw new Error("Choose a valid start and end date.");
  }
  return day;
}
export function timetableRange(date: string, mode: Exclude<TimetableMode, "custom">) {
  const start = parseCalendarDate(date);
  const end = new Date(start);
  if (mode === "week") {
    start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
    end.setTime(start.getTime());
    end.setUTCDate(end.getUTCDate() + 6);
  } else {
    start.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
  }
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}
export function prayerSchedule(start: string, end: string, place: Place, adjustments: PrayerAdjustments = defaultAdjustments): PrayerDay[] {
  const first = parseCalendarDate(start);
  const last = parseCalendarDate(end);
  const count = (last.getTime() - first.getTime()) / 86400000 + 1;
  if (count < 1) throw new Error("End date must be on or after start date.");
  if (count > 366) throw new Error("Choose a range of 366 days or fewer.");
  return Array.from({ length: count }, (_, index) => {
    const utc = first.getTime() + index * 86400000;
    const day = noonAtLocation(utc, place.timezone);
    return { date: new Date(utc).toISOString().slice(0, 10), day, prayers: prayerTimes(day, place, adjustments) };
  });
}
export function prayerTimes(day: Date, place: Place, adjustments: PrayerAdjustments = defaultAdjustments): Prayer[] {
  const times = SunCalc.getTimes(day, place.latitude, place.longitude);
  const shift = (date: Date, minutes: number) => new Date(date.getTime() + minutes * 60000);
  return [
    { name: "Saher ends", arabic: "السحر", time: shift(times.saherExact, adjustments.saher), prayer: false },
    { name: "Fajr", arabic: "الفجر", time: shift(times.nightEnd, adjustments.fajr), prayer: true },
    { name: "Sunrise", arabic: "الشروق", time: shift(times.sunrise, adjustments.sunrise), prayer: false },
    { name: "Dhuhr", arabic: "الظهر", time: shift(times.solarNoon, adjustments.dhuhr), prayer: true },
    { name: "Maghrib", arabic: "المغرب", time: shift(times.sunset, adjustments.maghrib), prayer: true },
  ];
}
export function nextPrayer(now: Date, place: Place, adjustments: PrayerAdjustments = defaultAdjustments) {
  return [0, 1].flatMap((offset) => prayerTimes(dateAtLocation(now, place.timezone, offset), place, adjustments))
    .filter((p) => p.prayer && p.time > now)
    .sort((a, b) => a.time.getTime() - b.time.getTime())[0];
}
export function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, "0")).join(":");
}
