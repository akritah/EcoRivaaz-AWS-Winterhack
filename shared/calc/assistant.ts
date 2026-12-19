import { WeddingState } from "../types";
import { ALTERNATIVES } from "./fireworks";
import { planFood } from "./food";
import { recommend } from "./interventions";
import { scorecard } from "./score";
import { summarizePlasticAudit } from "./plastic";

export function answer(q: string, s: WeddingState): string {
  const t = q.toLowerCase();
  if (t.includes("plastic") || t.includes("bottle") || t.includes("cup") || t.includes("plate")) {
    const p = summarizePlasticAudit(s.plasticAudit);
    if (p.totalItems === 0) return "Start the 1-minute Plastic Audit Setup to estimate single-use items and get instant reusable swaps.";
    return `Current plastic inventory: ~${p.totalPlasticWeightKg} kg across ${p.totalItems} item(s) (${p.estimatedPlasticKg} kg estimated, ${p.recordedPlasticKg} kg recorded, ${p.verifiedPlasticKg} kg verified). Adopted swaps save ~${p.adoptedSavingsKg} kg (estimate).`;
  }
  if (t.includes("food") || t.includes("prepare")) { const f = planFood({ ...s.food }); return `For ${f.attending} expected guests, about ${f.required} servings are needed. You planned ${f.planned}. ${f.advice}`; }
  if (t.includes("firework") || t.includes("alternative")) return "Three alternatives: " + ALTERNATIVES.slice(0, 3).map(a => a.name).join("; ") + ".";
  if (t.includes("ngo") || t.includes("collect")) return "Record your surplus after the event in Food Rescue. Matching recovery partners in your city are shown with their pickup windows.";
  if (t.includes("electric") || t.includes("light") || t.includes("energy")) return "Apply the timeline-aware lighting schedule: it keeps the mandap bright during pheras and dims unoccupied zones. Safety and emergency lights are never reduced.";
  const top = recommend(s)[0]; return top ? `Gentle next idea: ${top.solution}` : `Every suggested swap is already explored! Visit your Green Mandap Keepsake to celebrate your choices.`;
}

