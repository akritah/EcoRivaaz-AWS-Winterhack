import { PlateWasteRecord, WeddingEvent } from "../types";

export interface PlateWasteInsight {
  totalWasteKg: number;
  weighedKg: number;
  estimatedKg: number;
  byEvent: { eventId: string; eventName: string; day: number; wasteKg: number; kgPerGuest: number }[];
  byDish: { dishName: string; wasteKg: number; records: number }[];
  highWasteDishes: string[];
  trendReductionPct: number | null;
  recommendations: { title: string; detail: string }[];
  safetyBoundaryNote: string;
}

export const PLATE_WASTE_SAFETY_BOUNDARY =
  "Guest plate leftovers are food-for-disposal under FSSAI hygiene rules and are strictly blocked from entering the NGO donation workflow.";

export function assertNotPlateWasteForDonation(payload: Record<string, unknown>): { ok: boolean; reason?: string } {
  const source = String(payload.sourceType ?? payload.category ?? payload.food ?? "").toLowerCase();
  if (payload.isPlateWaste === true || source.includes("plate waste") || source.includes("plate leftover")) {
    return { ok: false, reason: PLATE_WASTE_SAFETY_BOUNDARY };
  }
  return { ok: true };
}

export function analyzePlateWaste(records: PlateWasteRecord[] = [], events: WeddingEvent[] = []): PlateWasteInsight {
  const totalWasteKg = +records.reduce((a, r) => a + r.wasteKg, 0).toFixed(1);
  const weighedKg = +records.filter(r => r.measurementMethod === "weighed").reduce((a, r) => a + r.wasteKg, 0).toFixed(1);
  const estimatedKg = +records.filter(r => r.measurementMethod === "estimated").reduce((a, r) => a + r.wasteKg, 0).toFixed(1);

  const eventMap = new Map<string, number>();
  const dishMap = new Map<string, { kg: number; n: number }>();
  for (const r of records) {
    eventMap.set(r.eventId, (eventMap.get(r.eventId) ?? 0) + r.wasteKg);
    const key = r.dishName.trim() || "Unspecified dish";
    const cur = dishMap.get(key) ?? { kg: 0, n: 0 };
    dishMap.set(key, { kg: cur.kg + r.wasteKg, n: cur.n + 1 });
  }

  const byEvent = events
    .filter(e => eventMap.has(e.id))
    .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
    .map(e => {
      const wasteKg = +(eventMap.get(e.id) ?? 0).toFixed(1);
      return {
        eventId: e.id,
        eventName: e.name,
        day: e.day,
        wasteKg,
        kgPerGuest: e.guests > 0 ? +(wasteKg / e.guests).toFixed(3) : 0,
      };
    });

  const byDish = [...dishMap.entries()]
    .map(([dishName, v]) => ({ dishName, wasteKg: +v.kg.toFixed(1), records: v.n }))
    .sort((a, b) => b.wasteKg - a.wasteKg);

  const highWasteDishes = byDish.filter(d => d.wasteKg >= 5 || d.records >= 2).slice(0, 3).map(d => d.dishName);

  let trendReductionPct: number | null = null;
  if (byEvent.length >= 2 && byEvent[0].kgPerGuest > 0) {
    const first = byEvent[0].kgPerGuest;
    const last = byEvent[byEvent.length - 1].kgPerGuest;
    trendReductionPct = +(((first - last) / first) * 100).toFixed(1);
  }

  const recommendations: { title: string; detail: string }[] = [
    {
      title: "Smaller serving portions & spoons",
      detail: highWasteDishes.length
        ? `Use smaller ladles and pre-portioned plating for high-waste dishes (${highWasteDishes.join(", ")}).`
        : "Use smaller serving ladles at buffet chafing dishes so guests take what they finish.",
    },
    {
      title: "Smaller buffet batches & refill stations",
      detail: "Hold 25–30% of sensitive items back and replenish via fresh refill stations rather than overflowing trays.",
    },
    {
      title: "Optional tasting portions",
      detail: "Offer bite-sized tasting portions at rich starter, chaat, and dessert counters so guests sample without discarding half-plates.",
    },
  ];

  return {
    totalWasteKg,
    weighedKg,
    estimatedKg,
    byEvent,
    byDish,
    highWasteDishes,
    trendReductionPct,
    recommendations,
    safetyBoundaryNote: PLATE_WASTE_SAFETY_BOUNDARY,
  };
}
