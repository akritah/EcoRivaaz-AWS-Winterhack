import { CalcRecord, FoodPlan, SurplusListing, Ngo } from "../types";
import { FOOD } from "../data/factors";

export const PORTIONS_BY_MEAL = { lunch: 1.1, dinner: 1.2, snacks: 0.6 } as const;

export function planFood(f: FoodPlan, now = new Date()) {
  const attending = f.actualRsvpCount ?? Math.round((f.expectedAttendance ?? f.guests) * f.rsvpRate);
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
  { key: "covered", label: "Food was covered and never served or exposed to guests", mandatory: true },
  { key: "noLeftOnPlates", label: "Untouched surplus strictly segregated from served/plate leftovers", mandatory: true },
  { key: "temperature", label: "Storage conditions & temperature history appropriate for dish type (hot/chilled)", mandatory: true },
  { key: "packaged", label: "Packed in clean, food-grade hygienic containers with safe transport", mandatory: true },
  { key: "safeSuitable", label: "Confirmed safe, unspoiled, and suitable for human distribution", mandatory: true },
  { key: "labelled", label: "Labelled with dish name, allergen info, prep time, and safe consumption window", mandatory: false },
];

export const FSSAI_REGULATION_NOTE =
  "Aligned with the FSSAI Food Safety and Standards (Recovery and Distribution of Surplus Food) Regulations, 2019 (Schedule I & II): donor FBO/caterer must source safe food, segregate untouched surplus from food for disposal, label preparation & use-by times, maintain dish-appropriate storage/transport hygiene, and keep handover records. Safe shelf-life and temperature thresholds depend on dish composition and caterer SOPs — this tool does not invent universal temperature or shelf-life cutoffs.";

export const FSSAI_SAFETY_WORKFLOW = [
  { step: 1, title: "Dish, Quantity & Classification", fields: ["food", "quantityKg", "diet", "foodSource", "catererName"] },
  { step: 2, title: "Preparation & Safe Consumption Window", fields: ["preparedAt", "useByDeadline", "pickupDeadline"] },
  { step: 3, title: "Segregation, Storage & Temperature History", fields: ["storage", "tempHistory", "covered", "noLeftOnPlates", "temperature"] },
  { step: 4, title: "Hygienic Packaging, Transport & Allergens", fields: ["packaging", "transportArrangement", "allergens", "packaged"] },
  { step: 5, title: "Mandatory Safety Confirmation & Declaration", fields: ["safeSuitable", "declarationAccepted", "declarationBy"] },
];

export function validateListing(l: SurplusListing, now = new Date()): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  // Keep basic checklist compatibility with existing callers/tests while requiring FSSAI workflow when specified
  const requiredKeys = l.workflowVersion === "fssai"
    ? SAFETY_CHECKS.filter(c => c.mandatory)
    : SAFETY_CHECKS.filter(c => c.mandatory && c.key !== "safeSuitable");

  for (const c of requiredKeys) {
    if (!l.checklist?.[c.key]) reasons.push(`Failed mandatory check: ${c.label}`);
  }
  const prepMs = new Date(l.preparedAt).getTime();
  const hrs = (now.getTime() - prepMs) / 36e5;
  if (Number.isNaN(prepMs)) reasons.push("Preparation date and time must be valid");
  if (hrs > 4 && l.storage === "room_temp") reasons.push("Room-temperature surplus prepared over 4 hours ago cannot be listed without controlled storage");
  if (hrs > 12) reasons.push("Prepared more than 12 hours ago");
  if (!(l.quantityKg > 0)) reasons.push("Quantity must be above zero");

  if (l.workflowVersion === "fssai") {
    if (!l.food?.trim()) reasons.push("Food name is required");
    if (!l.catererName?.trim()) reasons.push("Responsible caterer name is required");
    if (!l.foodSource?.trim()) reasons.push("Food source / kitchen details are required");
    if (!l.useByDeadline || Number.isNaN(new Date(l.useByDeadline).getTime())) {
      reasons.push("Last date/time for safe consumption (use-by deadline) is required");
    } else if (new Date(l.useByDeadline).getTime() <= prepMs) {
      reasons.push("Safe consumption deadline must be after preparation time");
    }
    if (!l.tempHistory?.trim()) reasons.push("Storage conditions and temperature history must be recorded");
    if (!l.packaging?.trim()) reasons.push("Hygienic packaging details are required");
    if (!l.transportArrangement?.trim()) reasons.push("Transport arrangement details are required");
    if (!l.declarationAccepted) reasons.push("Mandatory FSSAI donor safety declaration must be signed/accepted");
    if (!l.declarationBy?.trim()) reasons.push("Name of person making the safety declaration is required");
  }

  return { ok: reasons.length === 0, reasons };
}

export function matchNgos(l: SurplusListing, ngos: Ngo[]) {
  return ngos.map(n => {
    const reasons: string[] = []; let score = 0;
    const cityMatch = n.city.toLowerCase() === l.city.toLowerCase() ||
      (n.serviceAreas ?? []).some(a => a.toLowerCase() === l.city.toLowerCase());
    if (cityMatch) score += 40; else reasons.push("Different city / outside service area");
    if (n.accepts.includes(l.diet)) score += 25; else reasons.push(`Does not accept ${l.diet}`);
    if (n.capacityKg >= l.quantityKg) score += 20; else reasons.push("Capacity below quantity");
    const t = new Date(l.pickupDeadline).toISOString().slice(11, 16);
    if (t >= n.availableFrom && t <= n.availableTo) score += 10; else reasons.push("Outside availability window");
    if (n.verification === "verified") score += 5;
    if (n.availableNow) score += 5;
    const hardFail = reasons.some(r => r.startsWith("Different city") || r.startsWith("Does not") || r === "Capacity below quantity");
    return { ngo: n, score: Math.min(100, score), eligible: !hardFail, reasons };
  }).filter(m => m.eligible).sort((a, b) => b.score - a.score);
}

const NEXT: Record<string, string[]> = {
  LISTED: ["ACCEPTED", "DECLINED", "TIME_SUGGESTED"],
  TIME_SUGGESTED: ["ACCEPTED", "PICKUP_SCHEDULED", "DECLINED"],
  ACCEPTED: ["PICKUP_SCHEDULED", "TIME_SUGGESTED"],
  PICKUP_SCHEDULED: ["COLLECTED"],
  COLLECTED: ["COMPLETED"],
  DECLINED: [],
  COMPLETED: [],
};
export const canTransition = (from: string, to: string) => (NEXT[from] ?? []).includes(to);
export const portionsFromKg = (kg: number) => Math.round((kg * 1000) / FOOD.gramsPerPortion);
