import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { formatPrayerTime, type Place, type PrayerAdjustments, type PrayerDay } from "./prayer";

export function createPrayerTimetablePdf(rows: PrayerDay[], place: Place, adjustments: PrayerAdjustments, use24Hour: boolean) {
  if (!rows.length) throw new Error("Choose a valid date range before downloading.");
  const doc = new jsPDF({ orientation: "landscape", format: "a4" });
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: place.timezone, day: "2-digit", month: "short", year: "numeric" });
  const hijri = new Intl.DateTimeFormat("en-u-ca-islamic", { timeZone: place.timezone, day: "numeric", month: "short", year: "numeric" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  doc.setProperties({ title: `Waqt prayer timetable - ${place.name}`, author: "Waqt", subject: `${rows[0].date} to ${rows.at(-1)!.date}` });
  doc.setFont("helvetica", "bold").setFontSize(23).setTextColor(36, 61, 53);
  doc.text("waqt. / Prayer timetable", 14, 19);
  doc.setFontSize(12).text(place.name, 14, 28);
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text(`${date.format(rows[0].day)} - ${date.format(rows.at(-1)!.day)}  |  ${place.timezone}  |  ${use24Hour ? "24-hour" : "12-hour"}`, 14, 35);
  const notes = [
    "Shia calculation: Fajr -18 deg; Saher -19 deg; Dhuhr solar noon; Maghrib sunset. Asr/Isha may be combined; consult your marja.",
    `Offsets (minutes): ${Object.entries(adjustments).map(([name, value]) => `${name} ${value >= 0 ? "+" : ""}${value}`).join("; ")}.`,
    "Hijri dates are calculated; local moon sightings may differ. Unavailable solar events are not estimated; seek local guidance.",
  ];
  doc.setFontSize(8).setTextColor(80, 90, 84);
  doc.text(notes, 14, 42);
  autoTable(doc, {
    startY: 57,
    margin: { top: 20, right: 14, bottom: 17, left: 14 },
    head: [["Date", "Day", "Hijri date", ...rows[0].prayers.map((prayer) => prayer.name)]],
    body: rows.map((row) => [date.format(row.day), new Intl.DateTimeFormat("en", { weekday: "short", timeZone: place.timezone }).format(row.day), hijri.format(row.day), ...row.prayers.map((prayer) => formatPrayerTime(prayer.time, place.timezone, use24Hour))]),
    theme: "striped",
    styles: { font: "helvetica", fontSize: 9, cellPadding: 3, textColor: [36, 61, 53], overflow: "linebreak" },
    headStyles: { fillColor: [52, 118, 87], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [244, 246, 241] },
    showHead: "everyPage",
    rowPageBreak: "avoid",
    didDrawPage: ({ pageNumber }) => {
      if (pageNumber > 1) {
        doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(80, 90, 84);
        doc.text(`Waqt / ${place.name} / ${place.timezone}`, 14, 12);
      }
    },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(80, 90, 84);
    doc.text("WAQT / Prayer times in the selected location's time zone", 14, height - 8);
    doc.text(`Page ${page} of ${pages}`, width - 14, height - 8, { align: "right" });
  }
  return doc;
}