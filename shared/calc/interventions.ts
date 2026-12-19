import { InterventionDecision, InterventionStatus, WeddingState } from "../types";
import { ALTERNATIVES, calcFireworks, UTSAV_OF_LIGHTS } from "./fireworks";
import { compareLighting } from "./lighting";
import { planFood } from "./food";
import { generatePlasticRecommendations } from "./plastic";

export interface InterventionOption {
  id: string;
  label: string;
  costInr?: number;
  benefit: string;
}

export interface Intervention {
  id: string; pillar: "celebration" | "energy" | "food" | "plastic" | "community"; problem: string; solution: string;
  costInr: number; benefit: string; difficulty: "Easy" | "Medium" | "Hard"; time: string; timelineable: boolean;
  status?: InterventionStatus;
  expectedPlasticSavedKg?: number;
  options?: InterventionOption[];
}

export function recommend(s: WeddingState): Intervention[] {
  const out: Intervention[] = [];
  const decisions = s.interventionDecisions ?? {};
  const fw = s.fireworks.map(f => calcFireworks(f));
  const pm = fw.reduce((a, r) => a + r.pm25Grams, 0);
  if (pm > 0 && !s.applied.includes("utsav_of_lights"))
    out.push({
      id: "utsav_of_lights",
      pillar: "celebration",
      problem: `Fireworks-free moment ideas (could avoid ~${pm.toFixed(0)} g planned smoke)`,
      solution: "Swap fireworks for a radiant, guest-loved celebration alternative — choose the style that fits your vibe below.",
      costInr: UTSAV_OF_LIGHTS.costInr,
      benefit: "100% less planned fireworks smoke and noise",
      difficulty: "Medium",
      time: "2 to 3 weeks to book vendors",
      timelineable: true,
      status: decisions.utsav_of_lights?.status ?? "pending",
      options: [
        { id: "bundle", label: "Full Utsav of Lights bundle (LED show + dhol + floral welcome)", costInr: UTSAV_OF_LIGHTS.costInr, benefit: "100% less planned smoke & noise" },
        ...ALTERNATIVES.slice(0, 4).map(a => ({ id: a.id, label: a.name, costInr: a.costInr, benefit: "100% less planned smoke · " + a.noise + " noise" })),
      ],
    });
  if (s.lightingMode === "original") {
    const l = compareLighting(s.events, s.zones, s.matrix);
    out.push({
      id: "smart_lighting",
      pillar: "energy",
      problem: `Save ~${l.pctReduction.toFixed(0)}% on venue lighting electricity`,
      solution: "Keep the main function glowing brightly while gently dimming unoccupied zones. Safety and emergency lighting always stay ON.",
      costInr: 0,
      benefit: `~${l.savedKwh.toFixed(0)} kWh & ~${l.co2AvoidedKg.toFixed(0)} kg CO₂e saved`,
      difficulty: "Easy",
      time: "1 quick briefing with venue staff",
      timelineable: false,
      status: decisions.smart_lighting?.status ?? "pending",
      options: [
        { id: "timeline", label: "Full timeline-aware schedule (recommended)", costInr: 0, benefit: `~${l.pctReduction.toFixed(0)}% less lighting electricity` },
        { id: "unoccupied_only", label: "Just dim empty gardens & lounges during main events", costInr: 0, benefit: "Gentle energy saving with zero change to main stage" },
      ],
    });
  }
  const f = planFood(s.food);
  if (f.predictedSurplus > f.required * 0.1 && !s.applied.includes("right_size_food"))
    out.push({
      id: "right_size_food",
      pillar: "food",
      problem: `Right-size your menu (${f.planned} planned vs ~${f.required} expected servings)`,
      solution: "Match prep closer to RSVP turnout and refill buffet trays in fresh batches so food stays warm and nothing goes unused.",
      costInr: 0,
      benefit: `~${f.predictedSurplus} fewer leftover servings`,
      difficulty: "Easy",
      time: "Brief caterer this week",
      timelineable: false,
      status: decisions.right_size_food?.status ?? "pending",
      options: [
        { id: "three_batch", label: "Right-size quantity & serve buffet in 3 fresh batches", costInr: 0, benefit: `~${f.predictedSurplus} fewer leftover servings` },
        { id: "batch_only", label: "Keep current quantity & just switch to smaller refill trays", costInr: 0, benefit: "Helps food stay fresher and easier to rescue cleanly" },
      ],
    });
  if (!s.applied.includes("pre_ngo"))
    out.push({
      id: "pre_ngo",
      pillar: "food",
      problem: "Share safe, untouched surplus with local food partners",
      solution: "Pick a nearby recovery organisation ahead of time so extra untouched dishes can become warm meals after the event.",
      costInr: 0,
      benefit: "Turns extra abundance into meaningful meals",
      difficulty: "Easy",
      time: "1 quick call",
      timelineable: true,
      status: decisions.pre_ngo?.status ?? "pending",
    });
  // Surface deduplicated plastic swaps (grouped by swapGroup — never duplicate cards!)
  const plasticRecs = generatePlasticRecommendations(s.plasticAudit)
    .filter(r => r.decision !== "adopted" && r.estimatedPlasticSavedKg > 0)
    .slice(0, 4);
  for (const pr of plasticRecs) {
    out.push({
      id: `plastic_${pr.swapGroup}`,
      pillar: "plastic",
      problem: `${pr.groupTitle}: ${pr.headline}`,
      solution: `Choose a simple swap below to cut up to ~${pr.estimatedPlasticSavedKg} kg of plastic.`,
      costInr: 0,
      benefit: `Up to ~${pr.estimatedPlasticSavedKg} kg plastic avoided`,
      difficulty: "Easy",
      time: "Before confirming vendor order",
      timelineable: false,
      status: decisions[`plastic_${pr.swapGroup}`]?.status ?? "pending",
      expectedPlasticSavedKg: pr.estimatedPlasticSavedKg,
      options: pr.options.map(o => ({
        id: o.id,
        label: o.label,
        benefit: `~${(pr.currentPlasticKg * (o.reductionPct / 100)).toFixed(1)} kg plastic avoided (${o.reductionPct}%)`,
      })),
    });
  }
  if (!s.activities.some(a => a.kind === "dharti_sankalp"))
    out.push({
      id: "dharti_sankalp",
      pillar: "community",
      problem: "Plant a living keepsake with Dharti Sankalp",
      solution: "Plant a native sapling together with family and a care partner as a sweet blessing for your new chapter.",
      costInr: 3000,
      benefit: "A living memory celebrated alongside your wedding (not a carbon offset)",
      difficulty: "Easy",
      time: "1 week",
      timelineable: true,
      status: decisions.dharti_sankalp?.status ?? "pending",
    });
  return out;
}

/** Record explicit accept / reject / implement lifecycle state without losing history. */
export function setInterventionStatus(
  s: WeddingState,
  id: string,
  status: InterventionStatus,
  meta?: { reason?: string; evidenceNote?: string; expectedPlasticSavedKg?: number; selectedOptionId?: string }
): WeddingState {
  const now = new Date().toISOString();
  let next: WeddingState = status === "accepted" ? applyIntervention(s, id) : JSON.parse(JSON.stringify(s));
  const prev = next.interventionDecisions?.[id];
  const entry: InterventionDecision = {
    interventionId: id,
    status,
    selectedOptionId: meta?.selectedOptionId ?? prev?.selectedOptionId,
    decidedAt: prev?.decidedAt ?? now,
    implementedAt: status === "implemented" ? now : prev?.implementedAt,
    reason: meta?.reason ?? prev?.reason,
    evidenceNote: meta?.evidenceNote ?? prev?.evidenceNote,
    expectedPlasticSavedKg: meta?.expectedPlasticSavedKg ?? prev?.expectedPlasticSavedKg,
  };
  next.interventionDecisions = { ...(next.interventionDecisions ?? {}), [id]: entry };
  if (status === "implemented" && id === "utsav_of_lights" && !next.applied.includes("verified_utsav")) {
    next.applied.push("verified_utsav");
  }
  return next;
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
