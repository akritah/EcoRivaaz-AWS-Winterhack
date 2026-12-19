import { WeddingState } from "../types";
import { ENVIRONMENTAL_FACTORS, FACTORS_VERSION, GRID, plasticCo2eFactor, toTreeYearEquivalents } from "../data/factors";
import { calcFireworks } from "./fireworks";
import { calcLighting, compareLighting } from "./lighting";
import { planFood } from "./food";
import { calculatePlasticItemWeight, resolveCatalogue, summarizePlasticAudit } from "./plastic";

export interface ImpactBucket {
  key: "food" | "plastic" | "lighting" | "fireworks" | "community";
  label: string;
  unit: string;
  baselineCo2eKg: number;
  projectedCo2eKg: number;
  actualCo2eKg: number;
  verifiedCo2eKg: number;
  note: string;
}

export interface EventImpactRow {
  eventId: string;
  eventName: string;
  lightingOriginalKwh: number;
  lightingOptimisedKwh: number;
  lightingCo2eSavedKg: number;
  fireworksPm25G: number;
  fireworksCo2eKg: number;
  plasticKg: number;
  plasticCo2eKg: number;
  plateWasteKg: number;
  foodOutcomeSurplusKg: number;
}

export interface EnvironmentalImpactReport {
  factorVersion: string;
  baselineCo2eKg: number;
  projectedCo2eKg: number;
  projectedSavedCo2eKg: number;
  actualRecordedCo2eKg: number;
  verifiedSavedCo2eKg: number;
  treeYearEquivSavedProjected: number;
  treeYearEquivSavedVerified: number;
  treeYearNote: string;
  deduplicationNotes: string[];
  categories: ImpactBucket[];
  events: EventImpactRow[];
  plasticSummary: ReturnType<typeof summarizePlasticAudit>;
  factorsUsed: typeof ENVIRONMENTAL_FACTORS;
}

/**
 * Unified Environmental Impact calculation using the central versioned factor registry.
 * Prevents double counting across plate waste vs NGO rescue, and adopted swaps vs actual plastic.
 */
export function computeEnvironmentalImpact(s: WeddingState): EnvironmentalImpactReport {
  const light = compareLighting(s.events, s.zones, s.matrix);
  const foodPlan = planFood(s.food);
  const plasticSummary = summarizePlasticAudit(s.plasticAudit);
  const catalogue = resolveCatalogue(s.plasticAudit?.catalogueOverrides);

  // 1. Lighting & electricity
  const lightBaselineCo2e = +(light.baselineKwh * GRID.kgCo2PerKwh).toFixed(1);
  const lightProjectedCo2e = +(
    (s.lightingMode === "optimised" ? light.optimisedKwh : light.baselineKwh) * GRID.kgCo2PerKwh
  ).toFixed(1);
  const lightActualCo2e = s.measuredKwh != null ? +(s.measuredKwh * GRID.kgCo2PerKwh).toFixed(1) : 0;
  const lightVerifiedSaved =
    s.measuredKwh != null && s.measuredKwh < light.baselineKwh
      ? +((light.baselineKwh - s.measuredKwh) * GRID.kgCo2PerKwh).toFixed(1)
      : 0;

  // 2. Fireworks (note: baseline uses remaining planned + illustrative saved if replaced via Utsav of Lights)
  const activeFwCo2e = s.fireworks.reduce((a, f) => a + calcFireworks(f).co2eKg, 0);
  const activeFwPm25 = s.fireworks.reduce((a, f) => a + calcFireworks(f).pm25Grams, 0);
  const replacedFwBonus = s.applied.includes("utsav_of_lights") && activeFwCo2e === 0 ? 12 : 0; // illustrative baseline placeholder when replaced
  const fwBaselineCo2e = +(activeFwCo2e + replacedFwBonus).toFixed(1);
  const fwProjectedCo2e = +activeFwCo2e.toFixed(1);
  const fwVerifiedSaved = s.applied.includes("utsav_of_lights") && s.applied.includes("verified_utsav") ? replacedFwBonus : 0;

  // 3. Food waste & rescue (strict deduplication: plate waste is separate from untouched surplus outcomes)
  const foodFactor = ENVIRONMENTAL_FACTORS.food_waste_mixed.value;
  const foodBaselineCo2e = +(foodPlan.predictedSurplusKg * foodFactor).toFixed(1);
  const rescuedVerifiedKg = s.donations
    .filter(d => d.status === "COMPLETED")
    .reduce((a, d) => a + (d.collectedKg ?? 0), 0);
  const actualSurplusOutcomeKg = (s.foodOutcomes ?? []).reduce((a, o) => a + o.actualSurplusKg, 0);
  const plateWasteKg = (s.plateWaste ?? []).reduce((a, w) => a + w.wasteKg, 0);
  // Deduplicate: unrescued surplus = max(0, actualSurplus - rescued) + separate plate waste
  const netRecordedFoodWasteKg = Math.max(0, actualSurplusOutcomeKg - rescuedVerifiedKg) + plateWasteKg;
  const foodActualCo2e = +(netRecordedFoodWasteKg * foodFactor).toFixed(1);
  const foodVerifiedSaved = +(rescuedVerifiedKg * foodFactor).toFixed(1);
  const foodProjectedCo2e = +(Math.max(0, foodPlan.predictedSurplusKg - rescuedVerifiedKg) * foodFactor).toFixed(1);

  // 4. Plastic consumption (avoid double counting adopted savings: current items already reflect adopted quantity cuts!)
  const adoptedPlasticCo2eBonus = +(plasticSummary.adoptedSavingsKg * ENVIRONMENTAL_FACTORS.plastic_mixed_default.value).toFixed(1);
  const plasticProjectedCo2e = +plasticSummary.plasticCo2eKg.toFixed(1);
  const plasticBaselineCo2e = +(plasticProjectedCo2e + adoptedPlasticCo2eBonus).toFixed(1);
  const plasticActualCo2e = +(
    (s.plasticAudit?.items ?? [])
      .filter(i => i.status === "recorded" || i.status === "verified")
      .reduce((a, i) => {
        const w = calculatePlasticItemWeight(i, catalogue);
        return a + w.plasticWeightKg * plasticCo2eFactor(i.materialType).value;
      }, 0)
  ).toFixed(1);
  const plasticVerifiedSaved = s.plasticAudit?.items.some(i => i.status === "verified")
    ? Math.min(adoptedPlasticCo2eBonus, +(plasticSummary.verifiedPlasticKg > 0 ? adoptedPlasticCo2eBonus : 0).toFixed(1))
    : 0;

  // 5. Community / saplings (tracked separately — NEVER counted as CO2 offsets!)
  const saplingsPlanted = s.activities.filter(a => a.planted && a.evidenceUrl).reduce((a, x) => a + x.saplings, 0);

  const categories: ImpactBucket[] = [
    {
      key: "lighting",
      label: "Electricity & Lighting",
      unit: "kg CO2e",
      baselineCo2eKg: lightBaselineCo2e,
      projectedCo2eKg: lightProjectedCo2e,
      actualCo2eKg: lightActualCo2e,
      verifiedCo2eKg: lightVerifiedSaved,
      note: s.measuredKwh != null ? `Metered: ${s.measuredKwh} kWh` : "Awaiting meter reading for verification",
    },
    {
      key: "food",
      label: "Food Waste & Rescue",
      unit: "kg CO2e",
      baselineCo2eKg: foodBaselineCo2e,
      projectedCo2eKg: foodProjectedCo2e,
      actualCo2eKg: foodActualCo2e,
      verifiedCo2eKg: foodVerifiedSaved,
      note: `${rescuedVerifiedKg} kg rescued (NGO completed), ${plateWasteKg} kg plate waste tracked separately`,
    },
    {
      key: "plastic",
      label: "Single-Use Plastic",
      unit: "kg CO2e",
      baselineCo2eKg: plasticBaselineCo2e,
      projectedCo2eKg: plasticProjectedCo2e,
      actualCo2eKg: plasticActualCo2e,
      verifiedCo2eKg: plasticVerifiedSaved,
      note: `${plasticSummary.totalPlasticWeightKg} kg active plastic (${plasticSummary.adoptedSavingsKg} kg saved by swaps)`,
    },
    {
      key: "fireworks",
      label: "Celebrations / Fireworks",
      unit: "kg CO2e",
      baselineCo2eKg: fwBaselineCo2e,
      projectedCo2eKg: fwProjectedCo2e,
      actualCo2eKg: fwProjectedCo2e,
      verifiedCo2eKg: fwVerifiedSaved,
      note: `Planned PM2.5: ${activeFwPm25.toFixed(0)} g (placeholder factor)`,
    },
    {
      key: "community",
      label: "Community / Saplings",
      unit: "saplings",
      baselineCo2eKg: 0,
      projectedCo2eKg: 0,
      actualCo2eKg: 0,
      verifiedCo2eKg: 0,
      note: `${saplingsPlanted} sapling(s) planted with evidence. Tracked separately — NOT counted as carbon offsets.`,
    },
  ];

  // Event-wise breakdown
  const events: EventImpactRow[] = s.events.map(ev => {
    const lOrig = calcLighting([ev], s.zones, s.matrix, "original").kwh;
    const lOpt = calcLighting([ev], s.zones, s.matrix, "optimised").kwh;
    const fwRows = s.fireworks.filter(f => f.eventId === ev.id).map(f => calcFireworks(f));
    const evPlasticItems = (s.plasticAudit?.items ?? []).filter(i => i.eventId === ev.id);
    const plasticKg = evPlasticItems.reduce((a, i) => a + calculatePlasticItemWeight(i, catalogue).plasticWeightKg, 0);
    const plasticCo2eKg = evPlasticItems.reduce(
      (a, i) => a + calculatePlasticItemWeight(i, catalogue).plasticWeightKg * plasticCo2eFactor(i.materialType).value,
      0
    );
    const pwKg = (s.plateWaste ?? []).filter(w => w.eventId === ev.id).reduce((a, w) => a + w.wasteKg, 0);
    const foKg = (s.foodOutcomes ?? []).filter(o => o.eventId === ev.id).reduce((a, o) => a + o.actualSurplusKg, 0);

    return {
      eventId: ev.id,
      eventName: ev.name,
      lightingOriginalKwh: +lOrig.toFixed(1),
      lightingOptimisedKwh: +lOpt.toFixed(1),
      lightingCo2eSavedKg: +((lOrig - lOpt) * GRID.kgCo2PerKwh).toFixed(1),
      fireworksPm25G: +fwRows.reduce((a, r) => a + r.pm25Grams, 0).toFixed(0),
      fireworksCo2eKg: +fwRows.reduce((a, r) => a + r.co2eKg, 0).toFixed(1),
      plasticKg: +plasticKg.toFixed(2),
      plasticCo2eKg: +plasticCo2eKg.toFixed(2),
      plateWasteKg: +pwKg.toFixed(1),
      foodOutcomeSurplusKg: +foKg.toFixed(1),
    };
  });

  const baselineCo2eKg = +categories.reduce((a, c) => a + c.baselineCo2eKg, 0).toFixed(1);
  const projectedCo2eKg = +categories.reduce((a, c) => a + c.projectedCo2eKg, 0).toFixed(1);
  const projectedSavedCo2eKg = +Math.max(0, baselineCo2eKg - projectedCo2eKg).toFixed(1);
  const actualRecordedCo2eKg = +categories.reduce((a, c) => a + c.actualCo2eKg, 0).toFixed(1);
  const verifiedSavedCo2eKg = +categories.reduce((a, c) => a + c.verifiedCo2eKg, 0).toFixed(1);

  return {
    factorVersion: FACTORS_VERSION,
    baselineCo2eKg,
    projectedCo2eKg,
    projectedSavedCo2eKg,
    actualRecordedCo2eKg,
    verifiedSavedCo2eKg,
    treeYearEquivSavedProjected: toTreeYearEquivalents(projectedSavedCo2eKg),
    treeYearEquivSavedVerified: toTreeYearEquivalents(verifiedSavedCo2eKg),
    treeYearNote: ENVIRONMENTAL_FACTORS.tree_year_equiv.source,
    deduplicationNotes: [
      "Adopted plastic swaps already reduce active item quantities, so savings are added back only to reconstruct the baseline — never subtracted twice.",
      "Completed NGO food rescue is subtracted from actual untouched surplus before computing unrescued waste; guest plate waste is tracked separately.",
      "Saplings planted under Dharti Sankalp are tracked as community activity, never counted as CO2 offsets.",
    ],
    categories,
    events,
    plasticSummary,
    factorsUsed: ENVIRONMENTAL_FACTORS,
  };
}

/**
 * Threshold of estimated wedding footprint (kg CO2e) above which EcoRiwaaz
 * automatically adds a Dharti Sankalp sapling ceremony to the wedding plan.
 * Note: Saplings are celebrated as a living legacy keepsake, NOT counted as carbon offsets.
 */
export const SAPLING_AUTO_THRESHOLD_CO2E_KG = 400;

export function applyAutoSaplingThreshold(
  s: WeddingState,
  thresholdKg = SAPLING_AUTO_THRESHOLD_CO2E_KG
): { state: WeddingState; triggered: boolean; added: boolean; projectedCo2eKg: number; thresholdKg: number; recommendedSaplings: number } {
  const impact = computeEnvironmentalImpact(s);
  const projectedCo2eKg = impact.projectedCo2eKg;
  if (projectedCo2eKg <= thresholdKg) {
    return { state: s, triggered: false, added: false, projectedCo2eKg, thresholdKg, recommendedSaplings: 0 };
  }
  const recommendedSaplings = Math.min(25, Math.max(2, Math.ceil((projectedCo2eKg - thresholdKg) / 100)));
  const hasActivity = s.activities.some(a => a.kind === "dharti_sankalp");
  const hasEvent = s.events.some(e => e.id === "dharti-sankalp" || e.name.toLowerCase().includes("dharti sankalp"));
  if (hasActivity && hasEvent) {
    return { state: s, triggered: true, added: false, projectedCo2eKg, thresholdKg, recommendedSaplings };
  }
  const activities = hasActivity
    ? s.activities
    : [
        ...s.activities,
        {
          id: "act-auto-dharti-sankalp",
          kind: "dharti_sankalp" as const,
          saplings: recommendedSaplings,
          eventId: "dharti-sankalp",
          planted: false,
        },
      ];
  const events = hasEvent
    ? s.events
    : [
        ...s.events,
        {
          id: "dharti-sankalp",
          name: "Dharti Sankalp (Sapling Ceremony)",
          day: Math.max(1, s.wedding.days || 1),
          start: "17:00",
          end: "17:30",
          guests: Math.min(s.wedding.guests, 100),
          zone: s.zones.find(z => z.id === "garden")?.id ?? s.zones[0]?.id ?? "",
          importance: "medium" as const,
          fireworks: false,
          catering: false,
          notes: `Automatically added because estimated footprint (~${projectedCo2eKg} kg CO₂e) is above ${thresholdKg} kg CO₂e. Living legacy keepsake (not counted as a carbon offset).`,
        },
      ];
  const applied = s.applied.includes("dharti_sankalp") ? s.applied : [...s.applied, "dharti_sankalp"];
  return {
    state: { ...s, activities, events, applied },
    triggered: true,
    added: true,
    projectedCo2eKg,
    thresholdKg,
    recommendedSaplings,
  };
}
