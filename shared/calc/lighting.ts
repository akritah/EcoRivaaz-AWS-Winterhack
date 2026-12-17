import { CalcRecord, LEVEL_FACTOR, Level, LightingMatrix, WeddingEvent, Zone } from "../types";
import { GRID } from "../data/factors";

const hours = (s: string, e: string) => {
  const [sh, sm] = s.split(":").map(Number), [eh, em] = e.split(":").map(Number);
  let d = (eh * 60 + em) - (sh * 60 + sm); if (d < 0) d += 1440; return d / 60;
};
export const zoneKw = (z: Zone, kind: "all" | "nonEssential" | "essential" | "emergency") =>
  z.fixtures.filter(f => kind === "all" ? true : kind === "emergency" ? f.type === "emergency"
    : kind === "essential" ? f.essential && f.type !== "emergency" : !f.essential && f.type !== "emergency")
   .reduce((s, f) => s + f.count * f.watts, 0) / 1000;

/** Effective level a zone runs at during an event, enforcing safety floors. */
export function effectiveLevel(z: Zone, requested: Level): Level {
  if (z.safetyCritical && requested === "off") return "low";
  return requested;
}

export interface ZoneEventPower { eventId: string; zoneId: string; level: Level; kwh: number; kw: number }
export interface LightingResult {
  baselineKwh: number; optimisedKwh: number; savedKwh: number; pctReduction: number;
  co2AvoidedKg: number; costSavedInr: number; nonEssentialPctReduction: number;
  rows: ZoneEventPower[]; record: CalcRecord;
}

/** Fixture power under a level. Non-dimmable fixtures are on (100%) or off, never partial. */
function fixtureKw(z: Zone, level: Level, mode: "original" | "optimised"): number {
  const lv = LEVEL_FACTOR[level];
  let kw = 0;
  for (const f of z.fixtures) {
    const full = (f.count * f.watts) / 1000;
    if (f.type === "emergency") { kw += full; continue; }            // never reduced
    if (mode === "original") { kw += full; continue; }               // everything on at 100%
    if (z.occupancy === "unoccupied" && !f.essential && !z.safetyCritical) continue;
    if (lv === 0) { if (f.type === "safety" || (z.safetyCritical && f.essential)) kw += full * 0.3; continue; }
    kw += f.dimmable ? full * lv : full;
  }
  return kw;
}

export function calcLighting(events: WeddingEvent[], zones: Zone[], matrix: LightingMatrix, mode: "original" | "optimised", now = new Date()): { rows: ZoneEventPower[]; kwh: number } {
  const rows: ZoneEventPower[] = []; let kwh = 0;
  for (const ev of events) for (const z of zones) {
    const level = mode === "original" ? "high" : effectiveLevel(z, matrix[ev.id]?.[z.id] ?? "low");
    const kw = fixtureKw(z, level, mode);
    const h = hours(ev.start, ev.end) + (mode === "original" ? 1 : 0); // original also lights 1h buffer
    rows.push({ eventId: ev.id, zoneId: z.id, level, kw, kwh: kw * h }); kwh += kw * h;
  }
  return { rows, kwh };
}

export function compareLighting(events: WeddingEvent[], zones: Zone[], matrix: LightingMatrix, now = new Date(), tariff = GRID.tariffInrPerKwh): LightingResult {
  const a = calcLighting(events, zones, matrix, "original"), b = calcLighting(events, zones, matrix, "optimised");
  const savedKwh = a.kwh - b.kwh;
  // Non-essential reduction only (excludes essential + emergency fixtures)
  const ne = (mode: "original" | "optimised") => zones.reduce((s, z) => s + events.reduce((t, ev) => {
    const lv = mode === "original" ? "high" : effectiveLevel(z, matrix[ev.id]?.[z.id] ?? "low");
    const ratio = zoneKw(z, "all") - zoneKw(z, "emergency") > 0 ? fixtureKw(z, lv, mode) - zoneKw(z, "emergency") : 0;
    const share = zoneKw(z, "nonEssential") / Math.max(1e-9, zoneKw(z, "all") - zoneKw(z, "emergency"));
    return t + ratio * share * (hours(ev.start, ev.end) + (mode === "original" ? 1 : 0));
  }, 0), 0);
  const nA = ne("original"), nB = ne("optimised");
  return {
    baselineKwh: a.kwh, optimisedKwh: b.kwh, savedKwh, pctReduction: a.kwh ? (savedKwh / a.kwh) * 100 : 0,
    co2AvoidedKg: savedKwh * GRID.kgCo2PerKwh, costSavedInr: savedKwh * tariff,
    nonEssentialPctReduction: nA ? ((nA - nB) / nA) * 100 : 0, rows: b.rows,
    record: {
      formula: "kWh = Σ_events Σ_zones (Σ fixtures count×W/1000 × level factor) × hours; CO2 = kWh × grid factor",
      inputs: { events: events.length, zones: zones.length, tariff }, units: "kWh, kg CO2, INR", source: GRID.source,
      geography: GRID.geography,
      assumptions: ["Original plan = all fixtures at 100% for event duration + 1 h buffer", "Level factors: low 0.3, medium 0.6, high 1.0", "Non-dimmable fixtures are fully on or off", "Emergency lighting always at 100%; safety-critical zones never below low"],
      limitations: ["A recommended schedule, not measured usage", "Savings are not verified until metered kWh is recorded"],
      calculatedAt: now.toISOString(), status: "estimate",
    },
  };
}

export function operationsSheetCsv(events: WeddingEvent[], zones: Zone[], matrix: LightingMatrix): string {
  const lines = ["Day,Event,Start,End,Zone,Level,Note"];
  for (const ev of events) for (const z of zones) {
    const lv = effectiveLevel(z, matrix[ev.id]?.[z.id] ?? "low");
    const note = z.fixtures.some(f => f.type === "emergency") ? "Emergency lighting stays ON at all times" : z.safetyCritical ? "Safety-critical: minimum Low" : "";
    lines.push([ev.day, ev.name, ev.start, ev.end, z.name, lv.toUpperCase(), note].map(v => `"${v}"`).join(","));
  }
  lines.push('"","Recommended schedule only. No remote control is connected.","","","","",""');
  return lines.join("\n");
}
