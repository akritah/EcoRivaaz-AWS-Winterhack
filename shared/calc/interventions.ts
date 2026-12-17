import { WeddingState } from "../types";
import { calcFireworks, UTSAV_OF_LIGHTS } from "./fireworks";
import { compareLighting } from "./lighting";
import { planFood } from "./food";

export interface Intervention {
  id: string; pillar: "celebration" | "energy" | "food" | "community"; problem: string; solution: string;
  costInr: number; benefit: string; difficulty: "Easy" | "Medium" | "Hard"; time: string; timelineable: boolean;
}

export function recommend(s: WeddingState): Intervention[] {
  const out: Intervention[] = [];
  const fw = s.fireworks.map(f => calcFireworks(f));
  const pm = fw.reduce((a, r) => a + r.pm25Grams, 0);
  if (pm > 0 && !s.applied.includes("utsav_of_lights"))
    out.push({ id: "utsav_of_lights", pillar: "celebration", problem: `Planned fireworks release an estimated ${pm.toFixed(0)} g PM2.5 (illustrative factors)`, solution: UTSAV_OF_LIGHTS.steps.join(". ") + ".", costInr: UTSAV_OF_LIGHTS.costInr, benefit: "Removes planned fireworks emissions and noise", difficulty: "Medium", time: "2 to 3 weeks to book vendors", timelineable: true });
  if (s.lightingMode === "original")
    out.push({ id: "smart_lighting", pillar: "energy", problem: "Every zone is lit at full brightness for every event", solution: "Follow the timeline-aware schedule: highlight zone high, unoccupied zones off or low, safety lighting kept.", costInr: 0, benefit: `Estimated ${compareLighting(s.events, s.zones, s.matrix).pctReduction.toFixed(0)}% less lighting energy`, difficulty: "Easy", time: "1 briefing with venue staff", timelineable: false });
  const f = planFood(s.food);
  if (f.predictedSurplus > f.required * 0.1 && !s.applied.includes("right_size_food"))
    out.push({ id: "right_size_food", pillar: "food", problem: `Planned ${f.planned} servings vs about ${f.required} needed`, solution: "Reduce quantity to estimated need and serve buffet in three batches.", costInr: 0, benefit: `About ${f.predictedSurplus} fewer surplus servings`, difficulty: "Easy", time: "Brief caterer this week", timelineable: false });
  if (!s.applied.includes("pre_ngo"))
    out.push({ id: "pre_ngo", pillar: "food", problem: "No food rescue partner arranged before the wedding", solution: "Pick an NGO now and schedule post-event collection for each catered event.", costInr: 0, benefit: "Safe surplus reaches people, not bins", difficulty: "Easy", time: "1 call", timelineable: true });
  if (!s.activities.some(a => a.kind === "dharti_sankalp"))
    out.push({ id: "dharti_sankalp", pillar: "community", problem: "No nature-based activity planned", solution: "Add Dharti Sankalp: couple and guests plant a native sapling with a care partner and check-ins.", costInr: 3000, benefit: "Tracked planting and survival (not a carbon offset)", difficulty: "Easy", time: "1 week", timelineable: true });
  return out;
}

/** Pure: returns a new state with the intervention applied. Caller must have user approval. */
export function applyIntervention(s: WeddingState, id: string): WeddingState {
  const n: WeddingState = JSON.parse(JSON.stringify(s));
  if (n.applied.includes(id)) return n;
  switch (id) {
    case "utsav_of_lights":
      n.fireworks = [];
      n.events = n.events.map(e => e.fireworks ? { ...e, fireworks: false, notes: "Utsav of Lights: LED show, dhol, floral welcome, blessing" } : e);
      break;
    case "smart_lighting": n.lightingMode = "optimised"; break;
    case "right_size_food": n.food.plannedServings = planFood(n.food).required; break;
    case "dharti_sankalp": n.activities.push({ id: "act-" + Date.now(), kind: "dharti_sankalp", saplings: 2, planted: false }); break;
  }
  n.applied.push(id);
  return n;
}
