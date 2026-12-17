import { WeddingState } from "../types";
import { ALTERNATIVES } from "./fireworks";
import { planFood } from "./food";
import { recommend } from "./interventions";
import { scorecard } from "./score";

export function answer(q: string, s: WeddingState): string {
  const t = q.toLowerCase();
  if (t.includes("food") || t.includes("prepare")) { const f = planFood({ ...s.food }); return `For ${f.attending} expected guests, about ${f.required} servings are needed. You planned ${f.planned}. ${f.advice}`; }
  if (t.includes("firework") || t.includes("alternative")) return "Three alternatives: " + ALTERNATIVES.slice(0, 3).map(a => a.name).join("; ") + ".";
  if (t.includes("ngo") || t.includes("collect")) return "Record your surplus after the event in Food Rescue. Matching NGOs in your city are shown with their pickup windows. Demo NGOs are fictional.";
  if (t.includes("electric") || t.includes("light") || t.includes("energy")) return "Apply the timeline-aware lighting schedule: it keeps the mandap bright during pheras and dims unoccupied zones. Safety and emergency lights are never reduced.";
  const top = recommend(s)[0]; return top ? `Best next step: ${top.solution}` : `Your projected score is ${scorecard(s).projected}/100. Nothing urgent to fix.`;
}

