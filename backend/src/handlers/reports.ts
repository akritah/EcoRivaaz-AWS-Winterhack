import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { scorecard } from "../../../shared";
import { handler, HttpError, json } from "../lib/http";
import { presignGet, put, putObject } from "../lib/aws";
import { loadWedding } from "./weddings";

export const main = handler(async (e) => {
  const wid = e.pathParameters!.id!;
  const s = await loadWedding(wid); const sc = scorecard(s);
  const pdf = await PDFDocument.create(); const page = pdf.addPage([595, 842]);
  const bold = await pdf.embedFont(StandardFonts.TimesRomanBold), reg = await pdf.embedFont(StandardFonts.TimesRoman);
  const wine = rgb(0.39, 0.18, 0.21), gold = rgb(0.77, 0.6, 0.27);
  page.drawRectangle({ x: 20, y: 20, width: 555, height: 802, borderColor: gold, borderWidth: 2 });
  page.drawText("EcoRiwaaz Wedding Impact Report", { x: 60, y: 770, size: 24, font: bold, color: wine });
  page.drawText(`${s.wedding.name}  |  ${s.wedding.city}  |  ${s.wedding.date}`, { x: 60, y: 745, size: 12, font: reg, color: wine });
  let y = 700;
  page.drawText(`Projected score (from plan): ${sc.projected}/100`, { x: 60, y, size: 14, font: bold, color: wine }); y -= 22;
  page.drawText(`Verified score (recorded outcomes): ${sc.verified}/100`, { x: 60, y, size: 14, font: bold, color: wine }); y -= 36;
  for (const c of sc.categories) { page.drawText(`${c.label}: projected ${c.projected}, verified ${c.verified}`, { x: 60, y, size: 12, font: reg, color: wine }); y -= 18; page.drawText(c.note, { x: 72, y, size: 10, font: reg, color: gold }); y -= 24; }
  y -= 10; page.drawText("Recorded outcomes", { x: 60, y, size: 13, font: bold, color: wine }); y -= 20;
  for (const line of [`Food collected by NGOs: ${sc.stats.collectedKg} kg (about ${sc.stats.collectedPortions} portions at 350 g each)`, `Completed donations: ${sc.stats.completedDonations}`, `Saplings planted with evidence: ${sc.stats.saplingsPlantedWithEvidence} of ${sc.stats.saplingsPlanned} planned`])
    { page.drawText(line, { x: 72, y, size: 11, font: reg, color: wine }); y -= 16; }
  y -= 12; page.drawText("Estimates (not verified)", { x: 60, y, size: 13, font: bold, color: wine }); y -= 20;
  for (const line of [`Fireworks PM2.5 (illustrative factors): ${sc.stats.fireworksPm25G.toFixed(0)} g`, `Lighting energy saved if schedule is followed: ${sc.stats.lightingKwhSavedEst.toFixed(0)} kWh`, `Emissions avoided if schedule is followed: ${sc.stats.co2AvoidedKgEst.toFixed(0)} kg CO2`])
    { page.drawText(line, { x: 72, y, size: 11, font: reg, color: wine }); y -= 16; }
  page.drawText(sc.statusNote, { x: 60, y: 50, size: 9, font: reg, color: wine, maxWidth: 480 });
  const bytes = await pdf.save(); const key = `reports/${wid}/${Date.now()}.pdf`;
  await putObject(key, bytes, "application/pdf");
  await put({ pk: `WEDDING#${wid}`, sk: `REPORT#${Date.now()}`, key, projected: sc.projected, verified: sc.verified });
  return json(200, { url: await presignGet(key), key });
});
