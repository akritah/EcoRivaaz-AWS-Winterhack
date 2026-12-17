import { CalcRecord, FoodPlan, SurplusListing, Ngo } from "../types";
import { FOOD } from "../data/factors";

export const PORTIONS_BY_MEAL = { lunch: 1.1, dinner: 1.2, snacks: 0.6 } as const;

export function planFood(f: FoodPlan, now = new Date()) {
  const attending = Math.round(f.guests * f.rsvpRate);
  const required = Math.ceil(attending * f.portionsPerGuest * (1 + f.bufferPct / 100));
  const surplus = Math.max(0, f.plannedServings - required);
  const shortfall = Math.max(0, required - f.plannedServings);
  const batches = f.style === "buffet"
    ? [{ batch: 1, pct: 50, note: "Start with half. Place smaller trays." }, { batch: 2, pct: 25, note: "Refill after 40 min based on what is left." }, { batch: 3, pct: 25, note: "Hold until observed consumption confirms need." }]
    : [{ batch: 1, pct: 70, note: "Cook to order or in two rounds." }, { batch: 2, pct: 30, note: "Hold until count is confirmed." }];
  const recommendedPlanned = required;
  return {
    attending, required, planned: f.plannedServings, predictedSurplus: surplus, shortfall,
    predictedSurplusKg: (surplus * FOOD.gramsPerPortion) / 1000, batches, recommendedPlanned,
    advice: surplus > required * 0.15 ? `Reduce preparation by about ${surplus} servings and serve in batches.` : "Planned quantity is close to estimated need.",
    record: { formula: "required = ceil(guests × rsvpRate × portionsPerGuest × (1 + buffer)); surplus = max(0, planned − required)",
      inputs: { ...f }, units: "servings", source: "Configurable organiser assumptions", geography: "India",
      assumptions: ["RSVP rate and portions per guest are editable", FOOD.source], limitations: ["PREDICTED surplus only. Actual surplus is recorded separately after the event"],
      calculatedAt: now.toISOString(), status: "estimate" } as CalcRecord,
  };
}

export const SAFETY_CHECKS = [
  { key: "covered", label: "Food was covered and not served to guests", mandatory: true },
  { key: "noLeftOnPlates", label: "Not from guest plates or shared serving spoons", mandatory: true },
  { key: "temperature", label: "Held hot (≥60°C) or chilled (≤5°C)", mandatory: true },
  { key: "packaged", label: "Packed in clean, food-grade containers", mandatory: true },
  { key: "labelled", label: "Labelled with dish name and cooking time", mandatory: false },
];

export function validateListing(l: SurplusListing, now = new Date()): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  for (const c of SAFETY_CHECKS) if (c.mandatory && !l.checklist[c.key]) reasons.push(`Failed mandatory check: ${c.label}`);
  const hrs = (now.getTime() - new Date(l.preparedAt).getTime()) / 36e5;
  if (hrs > 4 && l.storage === "room_temp") reasons.push("Prepared more than 4 hours ago at room temperature");
  if (hrs > 12) reasons.push("Prepared more than 12 hours ago");
  if (l.quantityKg <= 0) reasons.push("Quantity must be above zero");
  return { ok: reasons.length === 0, reasons };
}

export function matchNgos(l: SurplusListing, ngos: Ngo[]) {
  return ngos.map(n => {
    const reasons: string[] = []; let score = 0;
    if (n.city.toLowerCase() === l.city.toLowerCase()) score += 40; else reasons.push("Different city");
    if (n.accepts.includes(l.diet)) score += 25; else reasons.push(`Does not accept ${l.diet}`);
    if (n.capacityKg >= l.quantityKg) score += 20; else reasons.push("Capacity below quantity");
    const t = new Date(l.pickupDeadline).toISOString().slice(11, 16);
    if (t >= n.availableFrom && t <= n.availableTo) score += 10; else reasons.push("Outside availability window");
    if (n.verification === "verified") score += 5;
    const hardFail = reasons.some(r => r === "Different city" || r.startsWith("Does not") || r === "Capacity below quantity");
    return { ngo: n, score, eligible: !hardFail, reasons };
  }).filter(m => m.eligible).sort((a, b) => b.score - a.score);
}

const NEXT: Record<string, string[]> = { LISTED: ["ACCEPTED", "DECLINED"], ACCEPTED: ["PICKUP_SCHEDULED"], PICKUP_SCHEDULED: ["COLLECTED"], COLLECTED: ["COMPLETED"], DECLINED: [], COMPLETED: [] };
export const canTransition = (from: string, to: string) => (NEXT[from] ?? []).includes(to);
export const portionsFromKg = (kg: number) => Math.round((kg * 1000) / FOOD.gramsPerPortion);
