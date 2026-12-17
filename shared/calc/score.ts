import { WeddingState } from "../types";
import { calcFireworks } from "./fireworks";
import { compareLighting } from "./lighting";
import { planFood, portionsFromKg } from "./food";

export interface Category { key: string; label: string; projected: number; verified: number; note: string }
export interface Scorecard { categories: Category[]; projected: number; verified: number; statusNote: string; stats: Record<string, number>; }
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function scorecard(s: WeddingState): Scorecard {
  const fwPm = s.fireworks.reduce((a, f) => a + calcFireworks(f).pm25Grams, 0);
  const baselinePm = 1; // avoid /0
  const celebProjected = clamp(100 - fwPm / 20);
  // Verified only if the organiser recorded that the replacement actually happened.
  const celebVerified = s.applied.includes("utsav_of_lights") && s.applied.includes("verified_utsav") ? 100 : 0;

  const light = compareLighting(s.events, s.zones, s.matrix);
  const energyProjected = s.lightingMode === "optimised" ? clamp(40 + light.pctReduction) : clamp(40);
  const energyVerified = s.measuredKwh != null && s.measuredKwh < light.baselineKwh ? clamp(((light.baselineKwh - s.measuredKwh) / light.baselineKwh) * 100 + 40) : 0;

  const food = planFood(s.food);
  const wasteRatio = food.planned ? food.predictedSurplus / food.planned : 0;
  const foodProjected = clamp(100 - wasteRatio * 200);
  const listedKg = s.listings.reduce((a, l) => a + l.quantityKg, 0);
  const collectedKg = s.donations.filter(d => d.status === "COMPLETED").reduce((a, d) => a + (d.collectedKg ?? 0), 0);
  const foodVerified = listedKg ? clamp((collectedKg / listedKg) * 100) : 0;

  const saplings = s.activities.reduce((a, x) => a + x.saplings, 0);
  const planted = s.activities.filter(a => a.planted && a.evidenceUrl).reduce((a, x) => a + x.saplings, 0);
  const commProjected = clamp(Math.min(100, saplings * 10));
  const commVerified = clamp(Math.min(100, planted * 10));

  const categories: Category[] = [
    { key: "celebration", label: "Celebration impact", projected: celebProjected, verified: celebVerified, note: "Verified once you confirm the alternative was performed" },
    { key: "energy", label: "Energy intelligence", projected: energyProjected, verified: energyVerified, note: "Verified only from metered kWh" },
    { key: "food", label: "Food responsibility", projected: foodProjected, verified: foodVerified, note: "Verified from completed NGO handovers" },
    { key: "community", label: "Community contribution", projected: commProjected, verified: commVerified, note: "Verified from planting evidence" },
  ];
  const avg = (k: "projected" | "verified") => Math.round(categories.reduce((a, c) => a + c[k], 0) / categories.length);
  return {
    categories, projected: avg("projected"), verified: avg("verified"),
    statusNote: "Projected = from your plan. Verified = recorded outcomes only. This is not an official environmental certification.",
    stats: { fireworksPm25G: fwPm, lightingKwhSavedEst: light.savedKwh, co2AvoidedKgEst: light.co2AvoidedKg, predictedSurplusServings: food.predictedSurplus, collectedKg, collectedPortions: portionsFromKg(collectedKg), completedDonations: s.donations.filter(d => d.status === "COMPLETED").length, saplingsPlanned: saplings, saplingsPlantedWithEvidence: planted },
  };
}
