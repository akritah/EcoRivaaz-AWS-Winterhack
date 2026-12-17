// Versioned emission-factor dataset. EVERY value must carry source + geography.
// IMPORTANT: values marked "placeholder" are illustrative and MUST be replaced with figures
// from a documented source (peer-reviewed study, CPCB/NEERI, CEA) before public claims are made.
export const FACTORS_VERSION = "2026.12-demo";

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
