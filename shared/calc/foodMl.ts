import { CalcRecord, CuisineType, EventCategory, FoodEventOutcome, FoodPlan } from "../types";
import { FOOD } from "../data/factors";

export interface DishEstimate {
  dish: string;
  category: string;
  recommendedKg: number;
  plannedKg: number;
  predictedSurplusKg: number;
  uncertaintyKg: number;
  source: "historical_dish" | "cuisine_split";
}

export interface FoodMlPrediction {
  modelType: "RandomForestRegressor";
  modelMode: "baseline_synthetic" | "rf_hybrid" | "rf_calibrated";
  insufficientRealData: boolean;
  realTrainingSamples: number;
  syntheticTrainingSamples: number;
  expectedAttendance: number;
  actualRsvpCount: number;
  recommendedPrepKg: number;
  plannedPrepKg: number;
  predictedSurplusKg: number;
  confidenceRangeKg: [number, number];
  uncertaintyNote: string;
  topDrivers: { factor: string; impact: string }[];
  dishEstimates: DishEstimate[];
  record: CalcRecord;
}

interface TrainRow {
  x: number[]; // [attendanceGapRatio, mealCode, cuisineCode, dishCount, styleCode, eventCode, histRatio, plannedKg]
  ySurplusRatio: number; // surplusKg / max(1, plannedKg)
}

const MEAL_CODE: Record<FoodPlan["mealType"], number> = { snacks: 0, lunch: 1, dinner: 2 };
const CUISINE_CODE: Record<CuisineType, number> = { north_indian: 0, south_indian: 1, multi_cuisine: 2, chaat_street: 3, jain_satvik: 4 };
const STYLE_CODE: Record<FoodPlan["style"], number> = { plated: 0, live_counters: 1, buffet: 2 };
const EVENT_CODE: Record<EventCategory, number> = { general: 0, haldi: 1, mehendi: 2, pheras: 3, sangeet: 4, reception: 5 };

const CUISINE_MENUS: Record<CuisineType, { dish: string; category: string; share: number }[]> = {
  north_indian: [
    { dish: "Dal makhani / lentils", category: "Main", share: 0.20 },
    { dish: "Paneer / curry gravy", category: "Main", share: 0.20 },
    { dish: "Breads & rice / pulao", category: "Staple", share: 0.24 },
    { dish: "Starters & chaat", category: "Starter", share: 0.22 },
    { dish: "Desserts (gulab jamun / halwa)", category: "Dessert", share: 0.14 },
  ],
  south_indian: [
    { dish: "Sambar & rasam", category: "Main", share: 0.22 },
    { dish: "Rice varieties (bisi bele / pulao)", category: "Staple", share: 0.28 },
    { dish: "Idli / dosa / appam", category: "Live", share: 0.24 },
    { dish: "Poriyal & kootu", category: "Side", share: 0.14 },
    { dish: "Payasam / kesari", category: "Dessert", share: 0.12 },
  ],
  multi_cuisine: [
    { dish: "Indian curries & dal", category: "Main", share: 0.26 },
    { dish: "Breads & rice", category: "Staple", share: 0.22 },
    { dish: "Global / pasta / Asian counter", category: "Live", share: 0.22 },
    { dish: "Appetizers & salads", category: "Starter", share: 0.18 },
    { dish: "Desserts", category: "Dessert", share: 0.12 },
  ],
  chaat_street: [
    { dish: "Live chaat counters", category: "Live", share: 0.34 },
    { dish: "Savory snacks & farsan", category: "Starter", share: 0.26 },
    { dish: "Main mini-meals", category: "Main", share: 0.24 },
    { dish: "Sweets & beverages", category: "Dessert", share: 0.16 },
  ],
  jain_satvik: [
    { dish: "Satvik curries & kadhi", category: "Main", share: 0.24 },
    { dish: "Dal & pulses", category: "Main", share: 0.18 },
    { dish: "Roti, puri & jeera rice", category: "Staple", share: 0.26 },
    { dish: "Farsan & starters", category: "Starter", share: 0.18 },
    { dish: "Traditional sweets", category: "Dessert", share: 0.14 },
  ],
};

// Clearly labelled synthetic demonstration priors (illustrative only, NOT real-world accuracy).
// Real post-event FoodEventOutcome entries dynamically take precedence as they are recorded.
const SYNTHETIC_DEMO_PRIORS: TrainRow[] = [
  { x: [0.85, 2, 0, 14, 2, 5, 1.0, 260], ySurplusRatio: 0.21 },
  { x: [0.95, 2, 0, 10, 0, 5, 0.95, 180], ySurplusRatio: 0.08 },
  { x: [0.75, 1, 1, 12, 2, 1, 0.92, 120], ySurplusRatio: 0.26 },
  { x: [0.90, 2, 2, 18, 2, 4, 1.0, 240], ySurplusRatio: 0.24 },
  { x: [0.92, 0, 3, 8,  1, 2, 0.90, 90],  ySurplusRatio: 0.11 },
  { x: [0.80, 2, 4, 12, 2, 3, 0.95, 200], ySurplusRatio: 0.19 },
  { x: [0.98, 1, 0, 9,  0, 3, 0.96, 150], ySurplusRatio: 0.06 },
  { x: [0.70, 2, 2, 20, 2, 5, 1.05, 320], ySurplusRatio: 0.31 },
  { x: [0.88, 1, 1, 10, 1, 1, 0.94, 110], ySurplusRatio: 0.12 },
  { x: [0.82, 2, 0, 16, 2, 4, 1.02, 220], ySurplusRatio: 0.23 },
  { x: [0.96, 0, 3, 7,  1, 1, 0.90, 75],  ySurplusRatio: 0.07 },
  { x: [0.78, 2, 4, 15, 2, 5, 1.0, 250],  ySurplusRatio: 0.25 },
  { x: [0.91, 1, 2, 11, 0, 2, 0.93, 140], ySurplusRatio: 0.09 },
  { x: [0.84, 2, 1, 13, 2, 4, 0.98, 195], ySurplusRatio: 0.18 },
  { x: [0.74, 1, 0, 17, 2, 2, 1.04, 210], ySurplusRatio: 0.28 },
  { x: [0.94, 2, 3, 9,  1, 4, 0.91, 160], ySurplusRatio: 0.10 },
];

interface TreeNode {
  feature?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
  value: number;
}

function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (1664525 * s + 1013904223) >>> 0; return s / 4294967296; };
}

function variance(vals: number[]): number {
  if (vals.length <= 1) return 0;
  const m = vals.reduce((a, b) => a + b, 0) / vals.length;
  return vals.reduce((a, v) => a + (v - m) ** 2, 0) / vals.length;
}

function buildTree(rows: TrainRow[], rand: () => number, depth: number, maxDepth: number, minLeaf: number): TreeNode {
  const ys = rows.map(r => r.ySurplusRatio);
  const mean = ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length);
  if (depth >= maxDepth || rows.length <= minLeaf * 2 || variance(ys) < 1e-6) return { value: mean };

  const numFeatures = rows[0].x.length;
  const mtry = Math.max(2, Math.floor(Math.sqrt(numFeatures)));
  const featIdx: number[] = [];
  while (featIdx.length < mtry) {
    const f = Math.floor(rand() * numFeatures);
    if (!featIdx.includes(f)) featIdx.push(f);
  }

  let bestScore = Infinity;
  let bestSplit: { f: number; t: number; l: TrainRow[]; r: TrainRow[] } | null = null;
  for (const f of featIdx) {
    const vals = [...new Set(rows.map(r => r.x[f]))].sort((a, b) => a - b);
    for (let i = 0; i < vals.length - 1; i++) {
      const t = (vals[i] + vals[i + 1]) / 2;
      const l = rows.filter(r => r.x[f] <= t);
      const r = rows.filter(r => r.x[f] > t);
      if (l.length < minLeaf || r.length < minLeaf) continue;
      const score = l.length * variance(l.map(z => z.ySurplusRatio)) + r.length * variance(r.map(z => z.ySurplusRatio));
      if (score < bestScore) { bestScore = score; bestSplit = { f, t, l, r }; }
    }
  }
  if (!bestSplit) return { value: mean };
  return {
    feature: bestSplit.f,
    threshold: bestSplit.t,
    left: buildTree(bestSplit.l, rand, depth + 1, maxDepth, minLeaf),
    right: buildTree(bestSplit.r, rand, depth + 1, maxDepth, minLeaf),
    value: mean,
  };
}

function predictTree(node: TreeNode, x: number[]): number {
  if (node.feature == null || node.threshold == null || !node.left || !node.right) return node.value;
  return x[node.feature] <= node.threshold ? predictTree(node.left, x) : predictTree(node.right, x);
}

function outcomeToRow(o: FoodEventOutcome): TrainRow {
  const gap = o.expectedAttendance > 0 ? o.actualRsvpCount / o.expectedAttendance : 0.85;
  return {
    x: [gap, MEAL_CODE[o.mealType], CUISINE_CODE[o.cuisine], o.dishes, STYLE_CODE[o.style], EVENT_CODE[o.eventType], 1.0, o.preparedKg],
    ySurplusRatio: o.preparedKg > 0 ? Math.max(0, Math.min(0.8, o.actualSurplusKg / o.preparedKg)) : 0,
  };
}

export function predictFoodSurplusMl(
  f: FoodPlan,
  outcomes: FoodEventOutcome[] = [],
  now = new Date()
): FoodMlPrediction {
  const expectedAttendance = Math.max(1, f.expectedAttendance ?? f.guests);
  const actualRsvpCount = Math.max(1, f.actualRsvpCount ?? Math.round(expectedAttendance * f.rsvpRate));
  const cuisine: CuisineType = f.cuisine ?? "north_indian";
  const eventType: EventCategory = f.eventType ?? "general";

  // Historical consumption adjustment from real recorded outcomes (if any)
  const avgHistConsumption = outcomes.length > 0
    ? outcomes.reduce((a, o) => a + (o.preparedKg > 0 ? (o.preparedKg - o.actualSurplusKg) / o.preparedKg : 0.85), 0) / outcomes.length
    : (f.historicalConsumptionRatio ?? 0.92);

  const plannedPrepKg = (f.plannedServings * FOOD.gramsPerPortion) / 1000;
  const attendanceRatio = actualRsvpCount / expectedAttendance;

  // Transparent deterministic baseline calculation
  const cuisineFactor = cuisine === "multi_cuisine" ? 1.08 : cuisine === "chaat_street" ? 0.92 : 1.0;
  const dishSpreadFactor = 1 + Math.max(0, f.dishes - 10) * 0.012;
  const styleFactor = f.style === "buffet" ? 1.05 : f.style === "live_counters" ? 0.97 : 0.92;
  const baseRequiredServings = Math.ceil(
    actualRsvpCount * f.portionsPerGuest * (1 + f.bufferPct / 100) * styleFactor * cuisineFactor * Math.min(1.18, dishSpreadFactor) * Math.max(0.75, Math.min(1.15, avgHistConsumption / 0.92))
  );
  const baselinePrepKg = (baseRequiredServings * FOOD.gramsPerPortion) / 1000;
  const baselineSurplusKg = Math.max(0, plannedPrepKg - baselinePrepKg);

  // Train Random Forest Regressor (16 trees). Real outcomes receive 3x sample weight vs synthetic demo priors.
  const realRows = outcomes.map(outcomeToRow);
  const insufficientRealData = realRows.length < 5;
  const modelMode: FoodMlPrediction["modelMode"] =
    realRows.length === 0 ? "baseline_synthetic" : insufficientRealData ? "rf_hybrid" : "rf_calibrated";

  const weightedReal = realRows.flatMap(r => [r, r, r]);
  const trainSet = realRows.length >= 12 ? weightedReal : [...weightedReal, ...SYNTHETIC_DEMO_PRIORS];

  const rand = lcg(42 + realRows.length * 13);
  const trees: TreeNode[] = [];
  for (let t = 0; t < 16; t++) {
    const boot: TrainRow[] = [];
    for (let i = 0; i < trainSet.length; i++) boot.push(trainSet[Math.floor(rand() * trainSet.length)]);
    trees.push(buildTree(boot, rand, 0, 4, 2));
  }

  const featureVec = [
    attendanceRatio,
    MEAL_CODE[f.mealType],
    CUISINE_CODE[cuisine],
    f.dishes,
    STYLE_CODE[f.style],
    EVENT_CODE[eventType],
    avgHistConsumption,
    plannedPrepKg,
  ];
  const treeRatios = trees.map(tr => predictTree(tr, featureVec));
  const rfMeanRatio = treeRatios.reduce((a, b) => a + b, 0) / treeRatios.length;
  const rfStdRatio = Math.sqrt(variance(treeRatios));
  const rfSurplusKg = Math.max(0, plannedPrepKg * rfMeanRatio);

  // When real data is insufficient (< 5 real events), blend 65% transparent baseline + 35% RF ensemble and widen uncertainty.
  const predictedSurplusKg = insufficientRealData
    ? Math.max(0, 0.65 * baselineSurplusKg + 0.35 * rfSurplusKg)
    : rfSurplusKg;
  const recommendedPrepKg = Math.max(1, plannedPrepKg - predictedSurplusKg);

  const spread = Math.max(
    plannedPrepKg * (insufficientRealData ? 0.08 : 0.04),
    plannedPrepKg * rfStdRatio * 1.5
  );
  const confidenceRangeKg: [number, number] = [
    Math.max(0, +(predictedSurplusKg - spread).toFixed(1)),
    +(predictedSurplusKg + spread).toFixed(1),
  ];

  // Dish-wise estimates using cuisine split or recorded historical dish leftovers
  const histDishMap = new Map<string, { prep: number; surp: number; n: number }>();
  for (const o of outcomes) {
    for (const d of o.dishBreakdown ?? []) {
      const prev = histDishMap.get(d.dish.toLowerCase()) ?? { prep: 0, surp: 0, n: 0 };
      histDishMap.set(d.dish.toLowerCase(), { prep: prev.prep + d.preparedKg, surp: prev.surp + d.surplusKg, n: prev.n + 1 });
    }
  }
  const menu = CUISINE_MENUS[cuisine];
  const dishEstimates: DishEstimate[] = menu.map(item => {
    const plannedKg = +(plannedPrepKg * item.share).toFixed(1);
    const hist = histDishMap.get(item.dish.toLowerCase());
    const dishRatio = hist && hist.prep > 0 ? hist.surp / hist.prep : (predictedSurplusKg / Math.max(1, plannedPrepKg));
    const surp = +(plannedKg * dishRatio).toFixed(1);
    const rec = Math.max(0, +(plannedKg - surp).toFixed(1));
    return {
      dish: item.dish,
      category: item.category,
      recommendedKg: rec,
      plannedKg,
      predictedSurplusKg: surp,
      uncertaintyKg: +(spread * item.share).toFixed(1),
      source: hist ? "historical_dish" : "cuisine_split",
    };
  });

  const topDrivers: { factor: string; impact: string }[] = [
    {
      factor: "Attendance vs planned",
      impact: `${actualRsvpCount} expected of ${expectedAttendance} invited (${Math.round(attendanceRatio * 100)}%)`,
    },
    {
      factor: "Service & dish spread",
      impact: `${f.style.replace("_", " ")} with ${f.dishes} dishes (${cuisine.replace("_", " ")})`,
    },
    {
      factor: "Training data basis",
      impact: realRows.length === 0
        ? "0 real events recorded — using transparent baseline + labelled synthetic demo priors"
        : `${realRows.length} recorded event(s) calibrating the 16-tree Random Forest`,
    },
  ];

  const uncertaintyNote = insufficientRealData
    ? "Insufficient real event data (<5 recorded events). Showing a transparent baseline blended with synthetic demo priors — record actual leftovers after each meal to calibrate."
    : `Random Forest Regressor calibrated with ${realRows.length} recorded post-event outcome(s). Interval reflects 16-tree ensemble variance.`;

  return {
    modelType: "RandomForestRegressor",
    modelMode,
    insufficientRealData,
    realTrainingSamples: realRows.length,
    syntheticTrainingSamples: realRows.length >= 12 ? 0 : SYNTHETIC_DEMO_PRIORS.length,
    expectedAttendance,
    actualRsvpCount,
    recommendedPrepKg: +recommendedPrepKg.toFixed(1),
    plannedPrepKg: +plannedPrepKg.toFixed(1),
    predictedSurplusKg: +predictedSurplusKg.toFixed(1),
    confidenceRangeKg,
    uncertaintyNote,
    topDrivers,
    dishEstimates,
    record: {
      formula: "RandomForestRegressor (16 trees, variance-reduction splits) blended with deterministic attendance/portion baseline when real samples < 5",
      inputs: {
        expectedAttendance,
        actualRsvpCount,
        mealType: f.mealType,
        cuisine,
        dishes: f.dishes,
        style: f.style,
        eventType,
        plannedPrepKg: +plannedPrepKg.toFixed(1),
        realTrainingSamples: realRows.length,
      },
      units: "kg cooked food",
      source: insufficientRealData ? "Transparent baseline + synthetic demo priors (NOT real-world accuracy)" : "Recorded wedding food outcomes + Random Forest Regressor",
      geography: "India",
      assumptions: [FOOD.source, "Synthetic demo priors are illustrative only and never represent measured venue accuracy"],
      limitations: [uncertaintyNote, "Predicted surplus is never counted as rescued food until an NGO records handover"],
      calculatedAt: now.toISOString(),
      status: "estimate",
    },
  };
}
