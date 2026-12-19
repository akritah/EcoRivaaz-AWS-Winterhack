// Versioned emission-factor dataset. EVERY value must carry source + geography.
// IMPORTANT: values marked "placeholder" are illustrative and MUST be replaced with figures
// from a documented source (peer-reviewed study, CPCB/NEERI, CEA) before public claims are made.
export const FACTORS_VERSION = "2026.12";

export const GRID = {
  kgCo2PerKwh: 0.71,
  source: "Approximation of India grid average (CEA CO2 Baseline Database). Verify against latest published version.",
  geography: "India (national average)",
  tariffInrPerKwh: 9, // placeholder commercial tariff; make configurable per state
};

export const FIREWORK_FACTORS = {
  sparklers:         { label: "Sparklers",            kgCompPerUnit: 0.02,  pm25GPerKg: 90,  co2eKgPerKg: 0.6, noiseDb: 70,  safety: "Keep away from decor and fabric." },
  ground_fountains:  { label: "Ground fountains",     kgCompPerUnit: 0.1,   pm25GPerKg: 110, co2eKgPerKg: 0.6, noiseDb: 85,  safety: "Needs 5 m clear radius." },
  aerial_shells:     { label: "Aerial shells",        kgCompPerUnit: 0.25,  pm25GPerKg: 140, co2eKgPerKg: 0.7, noiseDb: 120, safety: "Licensed operator, open sky, fire clearance." },
  crackers_sound:    { label: "Sound crackers",       kgCompPerUnit: 0.05,  pm25GPerKg: 150, co2eKgPerKg: 0.7, noiseDb: 125, safety: "Exceeds common noise limits; avoid." },
  sky_lanterns_free: { label: "Sky lanterns (loose)", kgCompPerUnit: 0.05,  pm25GPerKg: 30,  co2eKgPerKg: 0.3, noiseDb: 0,   safety: "Fire and litter risk; avoid." },
} as const;
export const FIREWORK_SOURCE = "placeholder: illustrative per-kg composition factors, NOT a measured dataset";
export const FIREWORK_GEO = "India (illustrative)";

export const FOOD = { gramsPerPortion: 350, source: "Documented assumption: 1 portion = 350 g cooked food", kgCo2ePerKgFood: 2.5 };

// ---------- Central Versioned Environmental Factor Registry ----------
export type FactorConfidence = "high" | "medium" | "low" | "placeholder";
export interface EnvironmentalFactor {
  id: string;
  category: "electricity" | "food" | "plastic" | "fireworks" | "reference";
  label: string;
  value: number;
  unit: string;
  source: string;
  geography: string;
  year: number;
  methodology: string;
  confidence: FactorConfidence;
  status: "documented" | "illustrative" | "placeholder";
  version: string;
}

/**
 * Single versioned registry used by all impact calculations across frontend & backend.
 * Plastic factors reflect cradle-to-gate polymer resin averages (kg CO2e per kg plastic).
 * Verify and update before making public or third-party claims.
 */
export const ENVIRONMENTAL_FACTORS: Record<string, EnvironmentalFactor> = {
  grid_india: {
    id: "grid_india",
    category: "electricity",
    label: "India Grid Electricity Emission Factor",
    value: GRID.kgCo2PerKwh,
    unit: "kg CO2e / kWh",
    source: GRID.source,
    geography: GRID.geography,
    year: 2024,
    methodology: "Weighted national grid average (CEA CO2 Baseline Database)",
    confidence: "medium",
    status: "documented",
    version: FACTORS_VERSION,
  },
  food_waste_mixed: {
    id: "food_waste_mixed",
    category: "food",
    label: "Mixed Cooked Wedding Food Waste",
    value: FOOD.kgCo2ePerKgFood,
    unit: "kg CO2e / kg food",
    source: "Indicative lifecycle average (FAO / WRAP food waste benchmarks); verify for specific menu mix",
    geography: "India (illustrative)",
    year: 2024,
    methodology: "Production + landfill methane proxy per kg avoidable cooked food waste",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  plastic_pet: {
    id: "plastic_pet",
    category: "plastic",
    label: "PET (bottles, laminated sleeves)",
    value: 2.7,
    unit: "kg CO2e / kg plastic",
    source: "Illustrative virgin PET resin lifecycle factor (verify against local recycling rate)",
    geography: "Global / India proxy",
    year: 2024,
    methodology: "Cradle-to-gate resin + molding average minus baseline recovery",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  plastic_pp_ps: {
    id: "plastic_pp_ps",
    category: "plastic",
    label: "PP / PS (plates, cups, cutlery, straws)",
    value: 3.1,
    unit: "kg CO2e / kg plastic",
    source: "Illustrative virgin PP/PS single-use item factor",
    geography: "Global / India proxy",
    year: 2024,
    methodology: "Cradle-to-gate polymer production average",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  plastic_ldpe_pvc: {
    id: "plastic_ldpe_pvc",
    category: "plastic",
    label: "LDPE / PVC (cling film, flex banners, bags, wrap)",
    value: 2.9,
    unit: "kg CO2e / kg plastic",
    source: "Illustrative virgin film/vinyl factor",
    geography: "Global / India proxy",
    year: 2024,
    methodology: "Cradle-to-gate film/sheet extrusion average",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  plastic_eps: {
    id: "plastic_eps",
    category: "plastic",
    label: "EPS Thermocol",
    value: 3.3,
    unit: "kg CO2e / kg plastic",
    source: "Illustrative expanded polystyrene factor",
    geography: "Global / India proxy",
    year: 2024,
    methodology: "Cradle-to-gate EPS foam molding average",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  plastic_mixed_default: {
    id: "plastic_mixed_default",
    category: "plastic",
    label: "Mixed Single-Use Plastic (fallback)",
    value: 2.9,
    unit: "kg CO2e / kg plastic",
    source: "Composite illustrative wedding plastic mix factor",
    geography: "India (illustrative)",
    year: 2024,
    methodology: "Weighted proxy when polymer type is unspecified",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
  fireworks_pm25: {
    id: "fireworks_pm25",
    category: "fireworks",
    label: "Fireworks Composition PM2.5 Factor",
    value: 110,
    unit: "g PM2.5 / kg composition (range 30–150)",
    source: FIREWORK_SOURCE,
    geography: FIREWORK_GEO,
    year: 2026,
    methodology: "Category-specific pyrotechnic mass × placeholder emission factor",
    confidence: "placeholder",
    status: "placeholder",
    version: FACTORS_VERSION,
  },
  tree_year_equiv: {
    id: "tree_year_equiv",
    category: "reference",
    label: "Tree-Year CO2 Absorption Reference (illustrative only)",
    value: 21,
    unit: "kg CO2e / mature tree / year",
    source: "Illustrative EPA/urban forestry order-of-magnitude benchmark (~21 kg CO2/yr per mature tree). NOT a carbon offset.",
    geography: "Global reference",
    year: 2024,
    methodology: "treeYears = kgCo2e / 21. Expressed purely to help intuition; never counted as offsets.",
    confidence: "low",
    status: "illustrative",
    version: FACTORS_VERSION,
  },
};

export const TREE_YEAR_KG_CO2 = ENVIRONMENTAL_FACTORS.tree_year_equiv.value;

/** Resolve the CO2e emission factor (kg CO2e / kg plastic) from a materialType description. */
export function plasticCo2eFactor(materialType: string): EnvironmentalFactor {
  const m = materialType.toLowerCase();
  if (m.includes("eps") || m.includes("thermocol")) return ENVIRONMENTAL_FACTORS.plastic_eps;
  if (m.includes("pet")) return ENVIRONMENTAL_FACTORS.plastic_pet;
  if (m.includes("pvc") || m.includes("ldpe") || m.includes("bopp") || m.includes("vinyl")) return ENVIRONMENTAL_FACTORS.plastic_ldpe_pvc;
  if (m.includes("pp") || m.includes("ps") || m.includes("pe-coated")) return ENVIRONMENTAL_FACTORS.plastic_pp_ps;
  return ENVIRONMENTAL_FACTORS.plastic_mixed_default;
}

export function toTreeYearEquivalents(kgCo2e: number): number {
  if (!Number.isFinite(kgCo2e) || kgCo2e <= 0) return 0;
  return +(kgCo2e / TREE_YEAR_KG_CO2).toFixed(1);
}
