import { CalcRecord, FireworkPlan } from "../types";
import { FIREWORK_FACTORS, FIREWORK_GEO, FIREWORK_SOURCE } from "../data/factors";

export interface FireworkResult {
  plan: FireworkPlan; compositionKg: number; pm25Grams: number; co2eKg: number;
  noiseDb: number; durationMin: number; safety: string; score: number; confidence: "low";
  record: CalcRecord;
}

export function calcFireworks(p: FireworkPlan, now = new Date()): FireworkResult {
  const f = FIREWORK_FACTORS[p.category];
  const compositionKg = p.quantity * f.kgCompPerUnit * p.sessions;
  const pm25Grams = compositionKg * f.pm25GPerKg;
  const co2eKg = compositionKg * f.co2eKgPerKg;
  // Score 100 = no fireworks. Bands on PM2.5 grams; indoor use is penalised for safety.
  let score = Math.max(0, 100 - Math.min(100, pm25Grams / 20));
  if (!p.outdoor && p.quantity > 0) score = Math.min(score, 30);
  return {
    plan: p, compositionKg, pm25Grams, co2eKg, noiseDb: f.noiseDb,
    durationMin: p.sessions * p.minutesPerSession, safety: f.safety, score: Math.round(score), confidence: "low",
    record: {
      formula: "compositionKg = quantity × kgCompPerUnit × sessions; pm25 = compositionKg × pm25GPerKg; co2e = compositionKg × co2eKgPerKg",
      inputs: { ...p }, units: "kg composition, g PM2.5, kg CO2e", source: FIREWORK_SOURCE, geography: FIREWORK_GEO,
      assumptions: ["Per-unit composition mass is category-average", "All composition burns completely"],
      limitations: ["Not an AQI prediction: no dispersion model is used", "Factors are placeholders until a documented source is loaded", "Noise is a typical peak, not a site measurement"],
      calculatedAt: now.toISOString(), status: "estimate",
    },
  };
}

export const ALTERNATIVES = [
  { id: "led_show", name: "Coordinated LED light show", costInr: 60000, pm25Cut: 1, noise: "Low", wow: 5 },
  { id: "laser", name: "Laser light show", costInr: 90000, pm25Cut: 1, noise: "Low", wow: 5 },
  { id: "projection", name: "Projection mapping on venue facade", costInr: 120000, pm25Cut: 1, noise: "Low", wow: 5 },
  { id: "dhol", name: "Traditional dhol and percussion ensemble", costInr: 30000, pm25Cut: 1, noise: "Medium", wow: 4 },
  { id: "flower_shower", name: "Flower shower ceremony", costInr: 15000, pm25Cut: 1, noise: "None", wow: 4 },
  { id: "dance", name: "Coordinated dance performance", costInr: 40000, pm25Cut: 1, noise: "Medium", wow: 4 },
];

export const UTSAV_OF_LIGHTS = {
  id: "utsav_of_lights", title: "The Utsav of Lights",
  steps: ["Replace fireworks with a coordinated LED light show", "Add a traditional dhol performance", "Add a floral welcome ceremony", "Hold a collective blessing for the couple"],
  costInr: 105000,
};
