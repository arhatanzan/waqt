"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Download, LoaderCircle } from "lucide-react";
import { formatPrayerTime, prayerSchedule, timetableRange, type Place, type PrayerAdjustments, type TimetableMode } from "@/lib/prayer";

export default function PrayerTimetable({ place, adjustments, use24Hour, today }: {
  place: Place; adjustments: PrayerAdjustments; use24Hour: boolean; today: string;
}) {
  const [mode, setMode] = useState<TimetableMode>("week");
  const [anchor, setAnchor] = useState(today);
  const [custom, setCustom] = useState(() => timetableRange(today, "week"));
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const range = mode === "custom" ? custom : timetableRange(anchor, mode);
  const { rows, error } = useMemo(() => {
    try { return { rows: prayerSchedule(range.start, range.end, place, adjustments), error: "" }; }
    catch (error) { return { rows: [], error: error instanceof Error ? error.message : "Unable to calculate this timetable." }; }
  }, [range.start, range.end, place, adjustments]);
  const dateFormat = new Intl.DateTimeFormat("en", { timeZone: place.timezone, weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const hijriFormat = new Intl.DateTimeFormat("en-u-ca-islamic", { timeZone: place.timezone, day: "numeric", month: "short", year: "numeric" });
  function move(direction: number) {
    const date = new Date(`${anchor}T12:00:00Z`);
    if (mode === "week") date.setUTCDate(date.getUTCDate() + direction * 7);
    else { date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + direction); }
    setAnchor(date.toISOString().slice(0, 10));
  }
  async function download() {
    setDownloading(true);
    setDownloadError("");
    try {
      const { createPrayerTimetablePdf } = await import("@/lib/prayer-pdf");
      const pdf = createPrayerTimetablePdf(rows, place, adjustments, use24Hour);
      const location = place.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "location";
      pdf.save(`waqt-${location}-${range.start}-to-${range.end}.pdf`);
    } catch { setDownloadError("The PDF could not be downloaded. Please try again."); }
    finally { setDownloading(false); }
  }
  return <section id="prayer-timetable" className="prayer-timetable" aria-labelledby="timetable-heading">
    <div className="section-heading timetable-heading"><h2 id="timetable-heading"><CalendarDays size={20} /> Prayer timetable</h2>
      <button className="text-button" onClick={download} disabled={!rows.length || downloading}>
        {downloading ? <LoaderCircle size={16} className="timetable-spinner" /> : <Download size={16} />}{downloading ? "Preparing PDF..." : "Download PDF"}
      </button>
    </div>
    <div className="timetable-controls">
      <div className="timetable-modes" role="group" aria-label="Timetable period">
        {([['week', 'Weekly'], ['month', 'Monthly'], ['custom', 'Date range']] as const).map(([value, label]) =>
          <button key={value} aria-pressed={mode === value} onClick={() => { if (value === "custom") setCustom(range); setMode(value); }}>{label}</button>)}
      </div>
      {mode === "custom" ? <div className="timetable-dates">
        <label>From<input type="date" value={custom.start} onChange={(event) => setCustom({ ...custom, start: event.target.value })} /></label>
        <label>To<input type="date" value={custom.end} onChange={(event) => setCustom({ ...custom, end: event.target.value })} /></label>
      </div> : <div className="timetable-dates">
        <button className="icon-button" onClick={() => move(-1)} aria-label={`Previous ${mode}`} title={`Previous ${mode}`}><ChevronLeft size={18} /></button>
        <label>{mode === "week" ? "Week containing" : "Month"}<input type={mode === "week" ? "date" : "month"} value={mode === "week" ? anchor : anchor.slice(0, 7)} onChange={(event) => { if (event.target.value) setAnchor(mode === "week" ? event.target.value : `${event.target.value}-01`); }} /></label>
        <button className="icon-button" onClick={() => move(1)} aria-label={`Next ${mode}`} title={`Next ${mode}`}><ChevronRight size={18} /></button>
        <button className="text-button" onClick={() => setAnchor(today)}>Today</button>
      </div>}
    </div>
    {error ? <p className="notice" role="alert">{error}</p> : <>
      <p className="timetable-summary" aria-live="polite">{dateFormat.format(rows[0].day)} &ndash; {dateFormat.format(rows.at(-1)!.day)} <span>{rows.length} days &middot; {place.name} &middot; {place.timezone}</span></p>
      <div className="timetable-scroll" role="region" aria-label="Prayer timetable" tabIndex={0}>
        <table className="timetable-table"><caption className="sr-only">Prayer times for {place.name}, {range.start} to {range.end}</caption>
          <thead><tr><th scope="col">Date</th><th scope="col">Hijri date</th>{rows[0].prayers.map((prayer) => <th scope="col" key={prayer.name}>{prayer.name}</th>)}</tr></thead>
          <tbody>{rows.map((row) => <tr key={row.date} className={row.date === today ? "timetable-today" : undefined}>
            <th scope="row"><time dateTime={row.date}>{dateFormat.format(row.day)}</time>{row.date === today && <span className="timetable-today-label">Today</span>}</th>
            <td>{hijriFormat.format(row.day)}</td>{row.prayers.map((prayer) => <td key={prayer.name}>{formatPrayerTime(prayer.time, place.timezone, use24Hour)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
      {rows.some((row) => row.prayers.some((prayer) => Number.isNaN(prayer.time.getTime()))) && <p className="notice" role="status">Some solar events do not occur at this latitude during this period. Unavailable times are not estimated; consult your local authority.</p>}
    </>}
    {downloadError && <p className="notice" role="alert">{downloadError}</p>}
    <p className="timetable-footnote">Hijri dates are calculated and may differ from local moon sightings. All times include your custom timing adjustments.</p>
  </section>;
}