import {
  AuditDataStatus,
  CalcRecord,
  CateringStyle,
  DecorStyle,
  ParsedInvoiceCandidate,
  PlasticAlternativeOption,
  PlasticAuditHistoryEntry,
  PlasticAuditItem,
  PlasticAuditState,
  PlasticCatalogueItem,
  PlasticQuickSetup,
  PlasticRecommendationDecision,
  PlasticUnit,
  WaterArrangement,
  WeddingMemory,
} from "../types";
import { DEFAULT_PLASTIC_CATALOGUE, PLASTIC_CATALOGUE_VERSION } from "../data/plasticCatalogue";
import { plasticCo2eFactor } from "../data/factors";

export const DEFAULT_PLASTIC_STATE: PlasticAuditState = {
  mode: "quick",
  items: [],
  decisions: [],
  supplierSubmissions: [],
  evidence: [],
  catalogueOverrides: {},
  hasCompletedSetup: false,
};

/** Merge central default catalogue with any admin overrides (from DynamoDB or local demo state). */
export function resolveCatalogue(
  overrides?: PlasticAuditState["catalogueOverrides"],
  base: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): PlasticCatalogueItem[] {
  if (!overrides) return base;
  return base.map(item => {
    const o = overrides[item.id];
    if (!o) return item;
    return {
      ...item,
      ...o,
      isDefault: false,
    };
  });
}

export function findCatalogueItem(
  catalogueId: string,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): PlasticCatalogueItem | undefined {
  return catalogue.find(c => c.id === catalogueId);
}

export function searchCatalogue(
  query: string,
  category: string | "all" = "all",
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): PlasticCatalogueItem[] {
  const q = query.trim().toLowerCase();
  return catalogue.filter(item => {
    if (category !== "all" && item.category !== category) return false;
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.materialType.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      (item.notes ?? "").toLowerCase().includes(q)
    );
  });
}

export function validatePlasticQuantity(quantity: number, unit: PlasticUnit, itemsPerContainer?: number): { ok: boolean; error?: string } {
  if (!Number.isFinite(quantity) || quantity < 0) return { ok: false, error: "Quantity must be zero or positive" };
  if (quantity > 1_000_000) return { ok: false, error: "Quantity looks unusually large; please check the number" };
  if ((unit === "box" || unit === "packet") && itemsPerContainer !== undefined && (!Number.isFinite(itemsPerContainer) || itemsPerContainer <= 0)) {
    return { ok: false, error: `Items per ${unit} must be greater than zero` };
  }
  return { ok: true };
}

export interface PlasticItemWeightResult {
  unitCount: number | null;
  weightPerUnitG: number;
  totalWeightKg: number;
  plasticWeightKg: number;
  nonPlasticWeightKg: number;
  effectivePlasticSharePct: number;
  weightBasis: "custom" | "catalogue";
  usedDefaultItemsPerContainer: boolean;
}

/**
 * Single authoritative weight calculation for any plastic audit entry.
 * All UI screens, recommendations, and backend handlers MUST call this helper.
 */
export function calculatePlasticItemWeight(
  item: Pick<PlasticAuditItem, "catalogueId" | "quantity" | "unit" | "itemsPerContainer" | "customWeightG" | "containsPlastic" | "plasticSharePct">,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): PlasticItemWeightResult {
  const ref = findCatalogueItem(item.catalogueId, catalogue);
  const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
  const weightPerUnitG = Math.max(0, item.customWeightG ?? ref?.defaultWeightG ?? 10);
  const weightBasis = item.customWeightG !== undefined && item.customWeightG > 0 ? "custom" : "catalogue";

  const sharePct = item.containsPlastic
    ? Math.max(0, Math.min(100, Number.isFinite(item.plasticSharePct) ? item.plasticSharePct : (ref?.plasticSharePct ?? 100)))
    : 0;

  let totalWeightKg = 0;
  let unitCount: number | null = null;
  let usedDefaultItemsPerContainer = false;

  if (item.unit === "kg") {
    totalWeightKg = qty;
    unitCount = weightPerUnitG > 0 ? Math.round((qty * 1000) / weightPerUnitG) : null;
  } else if (item.unit === "packet") {
    const perPkt = item.itemsPerContainer ?? ref?.defaultPerPacket ?? 25;
    if (!item.itemsPerContainer) usedDefaultItemsPerContainer = true;
    unitCount = qty * perPkt;
    totalWeightKg = (unitCount * weightPerUnitG) / 1000;
  } else if (item.unit === "box") {
    const perBox = item.itemsPerContainer ?? ref?.defaultPerBox ?? 100;
    if (!item.itemsPerContainer) usedDefaultItemsPerContainer = true;
    unitCount = qty * perBox;
    totalWeightKg = (unitCount * weightPerUnitG) / 1000;
  } else {
    unitCount = qty;
    totalWeightKg = (qty * weightPerUnitG) / 1000;
  }

  const plasticWeightKg = totalWeightKg * (sharePct / 100);
  return {
    unitCount,
    weightPerUnitG,
    totalWeightKg: +totalWeightKg.toFixed(3),
    plasticWeightKg: +plasticWeightKg.toFixed(3),
    nonPlasticWeightKg: +(totalWeightKg - plasticWeightKg).toFixed(3),
    effectivePlasticSharePct: sharePct,
    weightBasis,
    usedDefaultItemsPerContainer,
  };
}

/** Build a new PlasticAuditItem from the central catalogue. */
export function createPlasticItemFromCatalogue(
  catalogueItem: PlasticCatalogueItem,
  opts: {
    quantity: number;
    unit?: PlasticUnit;
    eventId?: string;
    itemsPerContainer?: number;
    status?: AuditDataStatus;
    supplierName?: string;
    customWeightG?: number;
    copiedFromEventId?: string;
    notes?: string;
  }
): PlasticAuditItem {
  const unit = opts.unit ?? "unit";
  const now = new Date().toISOString();
  return {
    id: `pl-${catalogueItem.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    catalogueId: catalogueItem.id,
    name: catalogueItem.name,
    category: catalogueItem.category,
    eventId: opts.eventId,
    quantity: Math.max(0, opts.quantity),
    unit,
    itemsPerContainer:
      unit === "box"
        ? (opts.itemsPerContainer ?? catalogueItem.defaultPerBox ?? 100)
        : unit === "packet"
          ? (opts.itemsPerContainer ?? catalogueItem.defaultPerPacket ?? 25)
          : undefined,
    customWeightG: opts.customWeightG,
    containsPlastic: catalogueItem.containsPlastic,
    plasticSharePct: catalogueItem.plasticSharePct,
    materialType: catalogueItem.materialType,
    status: opts.status ?? "estimated",
    supplierName: opts.supplierName,
    copiedFromEventId: opts.copiedFromEventId,
    notes: opts.notes,
    updatedAt: now,
  };
}

/** Round to clean friendly numbers for guest-based quantity suggestions. */
function roundNice(n: number): number {
  if (n <= 10) return Math.max(1, Math.round(n));
  if (n <= 100) return Math.round(n / 10) * 10;
  return Math.round(n / 25) * 25;
}

/**
 * Generates a realistic pre-populated plastic inventory from the 5 Quick Wedding Setup answers.
 * Every generated entry is explicitly marked status: "estimated".
 */
export function generateQuickSetupInventory(
  setup: Omit<PlasticQuickSetup, "completedAt">,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE,
  defaultEventId?: string
): { setup: PlasticQuickSetup; items: PlasticAuditItem[] } {
  const guests = Math.max(10, Math.round(setup.expectedGuests || 200));
  const fns = Math.max(1, Math.round(setup.functionsCount || 1));
  const catering: CateringStyle = setup.cateringStyle ?? "buffet";
  const water: WaterArrangement = setup.waterArrangement ?? "bottled";
  const decor: DecorStyle = setup.decorStyle ?? "mixed";

  const add = (id: string, qty: number, unit: PlasticUnit = "unit", notes?: string): PlasticAuditItem | null => {
    const ref = findCatalogueItem(id, catalogue);
    if (!ref || qty <= 0) return null;
    return createPlasticItemFromCatalogue(ref, {
      quantity: qty,
      unit,
      eventId: defaultEventId,
      status: "estimated",
      notes,
    });
  };

  const raw: (PlasticAuditItem | null)[] = [];

  // Catering multiplier
  const caterFactor = catering === "buffet" ? 1.0 : catering === "mixed" ? 0.65 : 0.25;
  if (caterFactor >= 0.6) {
    raw.push(add("disposable-plates-plastic", roundNice(guests * fns * 1.1 * caterFactor), "unit", `Suggested from ${catering} catering`));
    raw.push(add("plastic-cutlery", roundNice(guests * fns * 1.5 * caterFactor), "unit", `Suggested from ${catering} catering`));
  }
  if (catering === "plated") {
    raw.push(add("areca-leaf-plates", roundNice(guests * fns * 0.4), "unit", "Optional plastic-free backup plate (0% plastic)"));
  }
  raw.push(add("paper-cups-pe-lined", roundNice(guests * fns * 1.0 * Math.max(0.4, caterFactor)), "unit", "Tea/coffee/welcome drinks (PE liner only ~10% plastic)"));
  if (catering !== "plated") {
    raw.push(add("food-packaging", roundNice(guests * 0.25 * fns), "unit", "Takeaway/mithai/surplus boxes"));
  }

  // Hydration
  if (water === "bottled") {
    raw.push(add("bottle-500ml", roundNice(guests * fns * 1.2), "unit", "Bottled water setup"));
    raw.push(add("bottle-250ml", roundNice(guests * fns * 0.5), "unit", "Welcome/stage mini bottles"));
  } else if (water === "both") {
    raw.push(add("bottle-500ml", roundNice(guests * fns * 0.6), "unit", "Mixed dispenser + bottled water setup"));
    raw.push(add("disposable-water-glasses", roundNice(guests * fns * 0.8), "unit", "Dispenser cups"));
  } else {
    raw.push(add("disposable-water-glasses", roundNice(guests * fns * 0.4), "unit", "Backup cups for dispenser stations"));
  }

  // Decoration
  if (decor === "mostly_disposable") {
    raw.push(add("artificial-plastic-flowers", roundNice(fns * 15), "unit", "Mostly disposable decor estimate"));
    raw.push(add("thermocol-decorations", Math.max(2, fns * 4), "unit", "Stage/entrance props"));
    raw.push(add("disposable-decor-materials", roundNice(fns * 40), "unit", "Ribbons/balloons/streamers"));
    raw.push(add("decor-plastic-packaging", Math.max(2, fns * 2), "unit", "Transport wrap"));
  } else if (decor === "mixed") {
    raw.push(add("artificial-plastic-flowers", roundNice(fns * 8), "unit", "Mixed decor estimate"));
    raw.push(add("thermocol-decorations", Math.max(1, fns * 2), "unit", "Accent props"));
    raw.push(add("decor-plastic-packaging", Math.max(1, fns * 2), "unit", "Stretch/bubble wrap"));
  } else {
    raw.push(add("decor-plastic-packaging", Math.max(1, fns), "unit", "Minimal protective wrap for reusable decor"));
  }

  // Other common Indian wedding items
  raw.push(add("flex-banners", Math.max(1, fns), "unit", "Welcome / stage banners"));
  raw.push(add("disposable-bags", roundNice(guests * 0.3), "unit", "Carry / trash bags"));

  const items = raw.filter(Boolean) as PlasticAuditItem[];
  return {
    setup: {
      ...setup,
      expectedGuests: guests,
      functionsCount: fns,
      completedAt: new Date().toISOString(),
    },
    items,
  };
}

export interface PlasticAuditSummary {
  totalItems: number;
  totalUnits: number;
  totalMaterialWeightKg: number;
  totalPlasticWeightKg: number;
  plasticCo2eKg: number;
  estimatedPlasticKg: number;
  recordedPlasticKg: number;
  verifiedPlasticKg: number;
  actualPostEventWasteKg: number;
  adoptedSavingsKg: number;
  byCategory: Record<string, { label: string; plasticKg: number; materialKg: number; count: number }>;
  countsByStatus: Record<AuditDataStatus, number>;
  record: CalcRecord;
}

export function appendPlasticHistory(
  state: PlasticAuditState,
  entry: Omit<PlasticAuditHistoryEntry, "id" | "at">
): PlasticAuditState {
  const rec: PlasticAuditHistoryEntry = {
    ...entry,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
  };
  return {
    ...state,
    auditHistory: [rec, ...(state.auditHistory ?? [])].slice(0, 60),
    draftSavedAt: rec.at,
  };
}

export function summarizePlasticAudit(
  state?: PlasticAuditState,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE,
  now = new Date()
): PlasticAuditSummary {
  const resolved = resolveCatalogue(state?.catalogueOverrides, catalogue);
  const items = state?.items ?? [];
  const decisions = state?.decisions ?? [];

  let totalUnits = 0;
  let totalMaterialWeightKg = 0;
  let totalPlasticWeightKg = 0;
  let plasticCo2eKg = 0;
  let estimatedPlasticKg = 0;
  let recordedPlasticKg = 0;
  let verifiedPlasticKg = 0;
  let actualPostEventWasteKg = 0;

  const countsByStatus: Record<AuditDataStatus, number> = { estimated: 0, recorded: 0, verified: 0 };
  const byCategory: PlasticAuditSummary["byCategory"] = {
    catering: { label: "Catering", plasticKg: 0, materialKg: 0, count: 0 },
    hydration: { label: "Hydration", plasticKg: 0, materialKg: 0, count: 0 },
    decorations: { label: "Decorations", plasticKg: 0, materialKg: 0, count: 0 },
    invitations: { label: "Invitations", plasticKg: 0, materialKg: 0, count: 0 },
    gifts: { label: "Gifts", plasticKg: 0, materialKg: 0, count: 0 },
    packaging: { label: "Packaging", plasticKg: 0, materialKg: 0, count: 0 },
    branding: { label: "Branding", plasticKg: 0, materialKg: 0, count: 0 },
  };

  for (const item of items) {
    const w = calculatePlasticItemWeight(item, resolved);
    const ef = plasticCo2eFactor(item.materialType);
    totalUnits += w.unitCount ?? 0;
    totalMaterialWeightKg += w.totalWeightKg;
    totalPlasticWeightKg += w.plasticWeightKg;
    plasticCo2eKg += w.plasticWeightKg * ef.value;
    countsByStatus[item.status] += 1;

    if (item.status === "verified") verifiedPlasticKg += w.plasticWeightKg;
    else if (item.status === "recorded") recordedPlasticKg += w.plasticWeightKg;
    else estimatedPlasticKg += w.plasticWeightKg;

    if (typeof item.actualWasteKg === "number" && item.actualWasteKg > 0) {
      actualPostEventWasteKg += item.actualWasteKg;
    }

    const catKey = item.category === "other" ? "packaging" : item.category;
    const bucket = byCategory[catKey] ?? byCategory.packaging;
    bucket.plasticKg = +(bucket.plasticKg + w.plasticWeightKg).toFixed(3);
    bucket.materialKg = +(bucket.materialKg + w.totalWeightKg).toFixed(3);
    bucket.count += 1;
  }

  const adoptedSavingsKg = decisions
    .filter(d => d.decision === "adopted")
    .reduce((acc, d) => acc + d.estimatedPlasticSavedKg, 0);

  const status: CalcRecord["status"] =
    items.length > 0 && countsByStatus.verified === items.length
      ? "verified"
      : countsByStatus.recorded > 0 || countsByStatus.verified > 0
        ? "planned"
        : "estimate";

  return {
    totalItems: items.length,
    totalUnits: Math.round(totalUnits),
    totalMaterialWeightKg: +totalMaterialWeightKg.toFixed(2),
    totalPlasticWeightKg: +totalPlasticWeightKg.toFixed(2),
    plasticCo2eKg: +plasticCo2eKg.toFixed(2),
    estimatedPlasticKg: +estimatedPlasticKg.toFixed(2),
    recordedPlasticKg: +recordedPlasticKg.toFixed(2),
    verifiedPlasticKg: +verifiedPlasticKg.toFixed(2),
    actualPostEventWasteKg: +actualPostEventWasteKg.toFixed(2),
    adoptedSavingsKg: +adoptedSavingsKg.toFixed(2),
    byCategory,
    countsByStatus,
    record: {
      formula: "plasticWeightKg = (effectiveUnitCount × weightPerUnitG / 1000) × (plasticSharePct / 100)",
      inputs: { items: items.length, catalogueVersion: PLASTIC_CATALOGUE_VERSION },
      units: "kg plastic",
      source: "EcoRiwaaz central plastic reference catalogue (editable by admin)",
      geography: "India (illustrative wedding averages)",
      assumptions: [
        "Paper/leaf items explicitly store plasticSharePct (0% for unlined leaf/paper, ~10% for PE-lined cups)",
        "Quick Setup quantities are estimates derived from guest count and wedding style",
        "Packet/box conversions use editable container counts",
      ],
      limitations: [
        "Estimated figures are NOT actual measurements until verified by supplier invoices or post-event weighing",
        "Not an official environmental certification or plastic-credit calculation",
      ],
      calculatedAt: now.toISOString(),
      status,
    },
  };
}

export interface PlasticRecommendation {
  id: string;
  swapGroup: string;
  groupTitle: string;
  itemIds: string[];
  itemNames: string[];
  catalogueId: string;
  headline: string;
  currentUnits: number;
  currentPlasticKg: number;
  suggestedAlternative: string;
  benefits: string[];
  options: PlasticAlternativeOption[];
  selectedOptionId?: string;
  estimatedPlasticSavedKg: number;
  reductionPct: number;
  decision?: "adopted" | "kept";
}

interface SwapGroupMeta {
  group: string;
  title: string;
  noun: string;
  options: PlasticAlternativeOption[];
}

const SWAP_GROUP_MAP: Record<string, SwapGroupMeta> = {
  "bottle-250ml": {
    group: "hydration_bottles",
    title: "Water bottles",
    noun: "disposable water bottles",
    options: [
      { id: "dispensers", label: "Reusable water dispensers & steel/glass tumblers", benefits: ["Cuts single-use bottles completely", "Keeps water chilled with easy refills", "Reduces half-empty bottle waste"], reductionPct: 100, effort: "Easy" },
      { id: "carafes", label: "Refillable glass carafes from 20 L jars", benefits: ["Elevated dining-table look", "Zero single-use PET bottles"], reductionPct: 100, effort: "Easy" },
      { id: "half_bottles", label: "Keep bottles for select tables & reduce order by 50%", benefits: ["Easy transition with dispensers at main counters", "Cuts bottle plastic in half"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "bottle-500ml": {
    group: "hydration_bottles",
    title: "Water bottles",
    noun: "disposable water bottles",
    options: [
      { id: "dispensers", label: "Reusable water dispensers & steel/glass tumblers", benefits: ["Cuts single-use bottles completely", "Keeps water chilled with easy refills", "Reduces half-empty bottle waste"], reductionPct: 100, effort: "Easy" },
      { id: "carafes", label: "Refillable glass carafes from 20 L jars", benefits: ["Elevated dining-table look", "Zero single-use PET bottles"], reductionPct: 100, effort: "Easy" },
      { id: "half_bottles", label: "Keep bottles for select tables & reduce order by 50%", benefits: ["Easy transition with dispensers at main counters", "Cuts bottle plastic in half"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "bottle-1l": {
    group: "hydration_bottles",
    title: "Water bottles",
    noun: "disposable water bottles",
    options: [
      { id: "dispensers", label: "Reusable water dispensers & steel/glass tumblers", benefits: ["Cuts single-use bottles completely", "Keeps water chilled with easy refills", "Reduces half-empty bottle waste"], reductionPct: 100, effort: "Easy" },
      { id: "carafes", label: "Refillable glass carafes from 20 L jars", benefits: ["Elevated dining-table look", "Zero single-use PET bottles"], reductionPct: 100, effort: "Easy" },
      { id: "half_bottles", label: "Keep bottles for select tables & reduce order by 50%", benefits: ["Easy transition with dispensers at main counters", "Cuts bottle plastic in half"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "plastic-cups": {
    group: "cups_glasses",
    title: "Cups & water glasses",
    noun: "disposable cups/glasses",
    options: [
      { id: "steel_glass", label: "Reusable steel or glass tumblers", benefits: ["Removes disposable cups & hidden plastic liners", "Sturdier feel for chai, lassi and cold drinks"], reductionPct: 100, effort: "Easy" },
      { id: "kulhad", label: "Clay kulhads for chai & welcome drinks", benefits: ["Festive Indian touch with zero plastic", "Supports local potters"], reductionPct: 100, effort: "Easy" },
      { id: "half_cups", label: "Switch main bar to glassware & cut disposables by 50%", benefits: ["Simple first step for busy counters"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "paper-cups-pe-lined": {
    group: "cups_glasses",
    title: "Cups & water glasses",
    noun: "disposable cups/glasses",
    options: [
      { id: "steel_glass", label: "Reusable steel or glass tumblers", benefits: ["Removes disposable cups & hidden plastic liners", "Sturdier feel for chai, lassi and cold drinks"], reductionPct: 100, effort: "Easy" },
      { id: "kulhad", label: "Clay kulhads for chai & welcome drinks", benefits: ["Festive Indian touch with zero plastic", "Supports local potters"], reductionPct: 100, effort: "Easy" },
      { id: "half_cups", label: "Switch main bar to glassware & cut disposables by 50%", benefits: ["Simple first step for busy counters"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "disposable-water-glasses": {
    group: "cups_glasses",
    title: "Cups & water glasses",
    noun: "disposable cups/glasses",
    options: [
      { id: "steel_glass", label: "Reusable steel or glass tumblers", benefits: ["Removes disposable cups & hidden plastic liners", "Sturdier feel for chai, lassi and cold drinks"], reductionPct: 100, effort: "Easy" },
      { id: "kulhad", label: "Clay kulhads for chai & welcome drinks", benefits: ["Festive Indian touch with zero plastic", "Supports local potters"], reductionPct: 100, effort: "Easy" },
      { id: "half_cups", label: "Switch main bar to glassware & cut disposables by 50%", benefits: ["Simple first step for busy counters"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "disposable-plates-plastic": {
    group: "plates",
    title: "Plates",
    noun: "disposable plates",
    options: [
      { id: "steel_ceramic", label: "Reusable steel or ceramic plates", benefits: ["Zero single-use plate plastic", "Classic, sturdy dining experience"], reductionPct: 100, effort: "Easy" },
      { id: "areca_leaf", label: "Plastic-free areca / sal leaf plates", benefits: ["Compostable natural feel with 0% plastic", "Great for haldi, mehendi & chaat counters"], reductionPct: 100, effort: "Easy" },
      { id: "mix_plates", label: "Use reusable plates for mains & cut disposables by 50%", benefits: ["Balanced option for high-turnover counters"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "plastic-cutlery": {
    group: "cutlery",
    title: "Cutlery",
    noun: "plastic cutlery pieces",
    options: [
      { id: "steel_cutlery", label: "Reusable stainless steel cutlery", benefits: ["Zero plastic cutlery waste", "Stronger for curries & desserts"], reductionPct: 100, effort: "Easy" },
      { id: "wooden_cutlery", label: "Wooden or bamboo spoons for chaat/desserts", benefits: ["Plastic-free and easy for stand-up counters"], reductionPct: 100, effort: "Easy" },
      { id: "half_cutlery", label: "Halve disposable cutlery stock (50% cut)", benefits: ["Avoids over-ordering unused packs"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "artificial-plastic-flowers": {
    group: "florals",
    title: "Decorative flowers",
    noun: "artificial flower bunches",
    options: [
      { id: "fresh_local", label: "Fresh local marigold, jasmine & seasonal blooms", benefits: ["Fragrant, biodegradable & supports local growers", "Zero plastic floral waste"], reductionPct: 100, effort: "Easy" },
      { id: "rented_silk", label: "Rented reusable fabric/silk decor", benefits: ["Reused across dozens of weddings", "Great for large arches & backdrops"], reductionPct: 90, effort: "Easy" },
      { id: "mix_florals", label: "Mix fresh garlands with 50% fewer artificial bunches", benefits: ["Keeps budget flexible while halving plastic"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "thermocol-decorations": {
    group: "decor_props",
    title: "Disposable decor & props",
    noun: "thermocol/disposable decor pieces",
    options: [
      { id: "reusable_props", label: "Reusable wood, fabric drapes, cane & brass diyas", benefits: ["Warm heritage aesthetic", "No brittle foam shedding or single-use streamers"], reductionPct: 100, effort: "Medium" },
      { id: "paper_fabric", label: "Swap half to fabric drapes & paper lanterns (50% cut)", benefits: ["Easy tweak with your decorator"], reductionPct: 50, effort: "Easy" },
    ],
  },
  "disposable-decor-materials": {
    group: "decor_props",
    title: "Disposable decor & props",
    noun: "thermocol/disposable decor pieces",
    options: [
      { id: "reusable_props", label: "Reusable wood, fabric drapes, cane & brass diyas", benefits: ["Warm heritage aesthetic", "No brittle foam shedding or single-use streamers"], reductionPct: 100, effort: "Medium" },
      { id: "paper_fabric", label: "Swap half to fabric drapes & paper lanterns (50% cut)", benefits: ["Easy tweak with your decorator"], reductionPct: 50, effort: "Easy" },
    ],
  },
};

/**
 * Generate deduplicated, non-contradicting recommendation cards grouped by item type.
 * Each card offers alteration options inline instead of spawning competing cards.
 */
export function generatePlasticRecommendations(
  state?: PlasticAuditState,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): PlasticRecommendation[] {
  const resolved = resolveCatalogue(state?.catalogueOverrides, catalogue);
  const items = state?.items ?? [];
  const decisionMap = new Map((state?.decisions ?? []).map(d => [d.recommendationId, d]));

  const grouped = new Map<string, {
    group: string;
    title: string;
    noun: string;
    primaryRef: PlasticCatalogueItem;
    itemIds: string[];
    itemNames: Set<string>;
    units: number;
    plasticKg: number;
    options: PlasticAlternativeOption[];
  }>();

  for (const item of items) {
    if (!item.containsPlastic || item.quantity <= 0) continue;
    const ref = findCatalogueItem(item.catalogueId, resolved);
    if (!ref || !ref.alternativeTitle || (ref.alternativePlasticReductionPct ?? 0) <= 0) continue;
    const w = calculatePlasticItemWeight(item, resolved);
    if (w.plasticWeightKg <= 0) continue;

    const meta = SWAP_GROUP_MAP[ref.id];
    const groupKey = meta?.group ?? ref.id;
    const options: PlasticAlternativeOption[] = meta?.options ?? [
      {
        id: "primary",
        label: ref.alternativeTitle!,
        benefits: ref.alternativeBenefits ?? ["Reduces single-use plastic waste"],
        reductionPct: ref.alternativePlasticReductionPct ?? 100,
        effort: ref.alternativeEffort,
      },
      ...(ref.alternativePlasticReductionPct === 100
        ? [{
            id: "half",
            label: `Keep essentials & reduce ${ref.name.toLowerCase()} by 50%`,
            benefits: ["Gentle step that keeps vendor logistics simple"],
            reductionPct: 50,
            effort: "Easy" as const,
          }]
        : []),
    ];

    const prev = grouped.get(groupKey);
    if (prev) {
      prev.itemIds.push(item.id);
      prev.itemNames.add(ref.name);
      prev.units += w.unitCount ?? item.quantity;
      prev.plasticKg += w.plasticWeightKg;
    } else {
      grouped.set(groupKey, {
        group: groupKey,
        title: meta?.title ?? ref.name,
        noun: meta?.noun ?? ref.name.toLowerCase(),
        primaryRef: ref,
        itemIds: [item.id],
        itemNames: new Set([ref.name]),
        units: w.unitCount ?? item.quantity,
        plasticKg: w.plasticWeightKg,
        options,
      });
    }
  }

  const recs: PlasticRecommendation[] = [];
  for (const g of grouped.values()) {
    const id = `rec-${g.group}`;
    const prevDec = decisionMap.get(id);
    const chosen = g.options.find(o => o.id === prevDec?.selectedOptionId) ?? g.options[0];
    const pct = chosen?.reductionPct ?? 100;
    const saved = +(g.plasticKg * (pct / 100)).toFixed(2);
    const units = Math.round(g.units);
    const includesList = [...g.itemNames];
    const headline = includesList.length > 1
      ? `${units.toLocaleString("en-IN")} ${g.noun} planned across ${includesList.length} sizes/types.`
      : `${units.toLocaleString("en-IN")} ${g.noun} planned.`;

    recs.push({
      id,
      swapGroup: g.group,
      groupTitle: g.title,
      itemIds: g.itemIds,
      itemNames: includesList,
      catalogueId: g.primaryRef.id,
      headline,
      currentUnits: units,
      currentPlasticKg: +g.plasticKg.toFixed(2),
      suggestedAlternative: chosen.label,
      benefits: chosen.benefits,
      options: g.options,
      selectedOptionId: chosen.id,
      estimatedPlasticSavedKg: saved,
      reductionPct: pct,
      decision: prevDec?.decision,
    });
  }

  return recs.sort((a, b) => b.estimatedPlasticSavedKg - a.estimatedPlasticSavedKg);
}

/** Pure: apply user decision (adopt or keep) to plasticAudit state using the chosen alteration option. */
export function applyPlasticRecommendationDecision(
  state: PlasticAuditState,
  recommendation: PlasticRecommendation,
  decision: "adopted" | "kept",
  selectedOptionId?: string
): PlasticAuditState {
  const now = new Date().toISOString();
  const chosen = recommendation.options.find(o => o.id === (selectedOptionId ?? recommendation.selectedOptionId)) ?? recommendation.options[0];
  const pct = chosen?.reductionPct ?? recommendation.reductionPct;
  const savedKg = +(recommendation.currentPlasticKg * (pct / 100)).toFixed(2);

  const nextDecisions: PlasticRecommendationDecision[] = [
    ...(state.decisions ?? []).filter(d => d.recommendationId !== recommendation.id),
    {
      recommendationId: recommendation.id,
      decision,
      selectedOptionId: chosen?.id,
      decidedAt: now,
      estimatedPlasticSavedKg: decision === "adopted" ? savedKg : 0,
    },
  ];

  const nextItems = state.items.map(item => {
    if (!recommendation.itemIds.includes(item.id)) return item;
    if (decision === "adopted") {
      const keepRatio = Math.max(0, 1 - pct / 100);
      const nextQty = Math.round(item.quantity * keepRatio);
      return {
        ...item,
        quantity: nextQty,
        status: item.status === "verified" ? "verified" : "estimated" as AuditDataStatus,
        notes: `Switched to: ${chosen?.label ?? recommendation.suggestedAlternative}`,
        updatedAt: now,
      };
    }
    return item;
  });

  return {
    ...state,
    items: nextItems,
    decisions: nextDecisions,
    draftSavedAt: now,
  };
}

/**
 * Safely duplicate items from one wedding function into another.
 * ALWAYS resets status to "estimated" and clears actual/verified measurements
 * so old event quantities are never silently treated as actual measurements.
 */
export function copyPlasticItemsForEvent(
  items: PlasticAuditItem[],
  fromEventId: string,
  toEventId: string
): PlasticAuditItem[] {
  const now = new Date().toISOString();
  return items
    .filter(i => i.eventId === fromEventId)
    .map(i => ({
      ...i,
      id: `pl-${i.catalogueId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      eventId: toEventId,
      status: "estimated",
      actualPurchasedQty: undefined,
      actualWasteKg: undefined,
      evidence: [],
      copiedFromEventId: fromEventId,
      notes: i.notes ? `${i.notes} (copied draft — please review)` : "Copied from another function — review before finalizing",
      updatedAt: now,
    }));
}

/**
 * Parse invoice/quotation text or CSV lines into candidate items requiring explicit user review.
 * NEVER marks parsed quantities as verified plastic weights.
 */
export function parseInvoiceLines(
  rawText: string,
  catalogue: PlasticCatalogueItem[] = DEFAULT_PLASTIC_CATALOGUE
): ParsedInvoiceCandidate[] {
  const lines = rawText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && !/^(item|description|particulars|qty|quantity)\b/i.test(l));

  const unitMap: Record<string, PlasticUnit> = {
    kg: "kg", kgs: "kg", kilo: "kg", kilos: "kg",
    box: "box", boxes: "box", carton: "box", cartons: "box", ctn: "box",
    pkt: "packet", pkts: "packet", packet: "packet", packets: "packet", pack: "packet", packs: "packet",
    pcs: "unit", pc: "unit", unit: "unit", units: "unit", nos: "unit", no: "unit", roll: "unit", rolls: "unit",
  };

  const keywords: { match: RegExp; catId: string }[] = [
    { match: /250\s*ml|mini\s*bottle/i, catId: "bottle-250ml" },
    { match: /500\s*ml|half\s*lit/i, catId: "bottle-500ml" },
    { match: /1\s*l\b|1\s*lit|1000\s*ml/i, catId: "bottle-1l" },
    { match: /areca|sal\s*leaf|pattal|leaf\s*plate/i, catId: "areca-leaf-plates" },
    { match: /unlined\s*paper|napkin/i, catId: "unlined-paper-napkins" },
    { match: /paper\s*cup|chai\s*cup/i, catId: "paper-cups-pe-lined" },
    { match: /plastic\s*cup/i, catId: "plastic-cups" },
    { match: /water\s*glass|disposable\s*glass/i, catId: "disposable-water-glasses" },
    { match: /plate/i, catId: "disposable-plates-plastic" },
    { match: /cutlery|spoon|fork|knife/i, catId: "plastic-cutlery" },
    { match: /straw/i, catId: "straws" },
    { match: /cling|food\s*wrap/i, catId: "cling-film" },
    { match: /takeaway|food\s*pack|container|parcel/i, catId: "food-packaging" },
    { match: /flower|garland/i, catId: "artificial-plastic-flowers" },
    { match: /thermocol|eps|foam/i, catId: "thermocol-decorations" },
    { match: /bubble\s*wrap|stretch|packaging\s*film/i, catId: "decor-plastic-packaging" },
    { match: /balloon|ribbon|streamer|decor/i, catId: "disposable-decor-materials" },
    { match: /gift\s*wrap|cellophane/i, catId: "plastic-gift-wrapping" },
    { match: /laminat|invite|invitation/i, catId: "laminated-invite-packaging" },
    { match: /flex|banner|vinyl/i, catId: "flex-banners" },
    { match: /bag|trash|garbage|carry/i, catId: "disposable-bags" },
  ];

  return lines.map((rawLine, idx) => {
    const csvParts = rawLine.split(/[,|\t]+/).map(p => p.trim()).filter(Boolean);
    let description = rawLine;
    let qty = 1;
    let unit: PlasticUnit = "unit";

    if (csvParts.length >= 2) {
      description = csvParts[0];
      const numMatch = csvParts[1].match(/([\d,.]+)/);
      if (numMatch) qty = Math.max(0, Number(numMatch[1].replace(/,/g, "")) || 1);
      const unitToken = (csvParts[2] ?? csvParts[1].replace(/[\d,.\s]+/g, "")).toLowerCase().trim();
      unit = unitMap[unitToken] ?? "unit";
    } else {
      const m = rawLine.match(/(.+?)[\s:-]+([\d,.]+)\s*(kg|kgs|boxes?|cartons?|ctn|pkts?|packets?|packs?|pcs|pc|units?|nos|rolls?)?$/i);
      if (m) {
        description = m[1].trim();
        qty = Math.max(0, Number(m[2].replace(/,/g, "")) || 1);
        unit = unitMap[(m[3] ?? "").toLowerCase()] ?? "unit";
      }
    }

    const hit = keywords.find(k => k.match.test(description));
    const ref = hit ? findCatalogueItem(hit.catId, catalogue) : undefined;

    return {
      id: `inv-${idx}-${Date.now()}`,
      rawLine,
      description,
      matchedCatalogueId: ref?.id,
      quantity: qty,
      unit,
      itemsPerContainer: unit === "box" ? ref?.defaultPerBox : unit === "packet" ? ref?.defaultPerPacket : undefined,
      suggestedWeightG: ref?.defaultWeightG ?? 15,
      suggestedContainsPlastic: ref?.containsPlastic ?? true,
      suggestedPlasticSharePct: ref?.plasticSharePct ?? 100,
      materialType: ref?.materialType ?? "Unverified material — confirm before import",
      confidence: ref ? "medium" : "low",
      needsConfirmation: true,
      confirmed: false,
    };
  });
}

/** Update per-wedding smart memory with recently used items, suppliers, and overridden weights. */
export function updateWeddingMemory(
  memory: WeddingMemory | undefined,
  item: Pick<PlasticAuditItem, "catalogueId" | "quantity" | "unit" | "itemsPerContainer" | "supplierName" | "customWeightG" | "plasticSharePct" | "containsPlastic">
): WeddingMemory {
  const prev: WeddingMemory = memory ?? {
    recentCatalogueIds: [],
    lastQuantitiesByItem: {},
    suppliers: [],
    materialWeightOverrides: {},
    preferredZones: [],
    menuConfigs: {},
  };

  const recentCatalogueIds = [
    item.catalogueId,
    ...prev.recentCatalogueIds.filter(id => id !== item.catalogueId),
  ].slice(0, 8);

  const suppliers = item.supplierName?.trim()
    ? [item.supplierName.trim(), ...prev.suppliers.filter(s => s !== item.supplierName!.trim())].slice(0, 12)
    : prev.suppliers;

  const materialWeightOverrides = { ...prev.materialWeightOverrides };
  if (item.customWeightG && item.customWeightG > 0) {
    materialWeightOverrides[item.catalogueId] = {
      weightG: item.customWeightG,
      plasticSharePct: item.plasticSharePct,
      containsPlastic: item.containsPlastic,
    };
  }

  return {
    ...prev,
    recentCatalogueIds,
    lastQuantitiesByItem: {
      ...prev.lastQuantitiesByItem,
      [item.catalogueId]: { quantity: item.quantity, unit: item.unit, itemsPerContainer: item.itemsPerContainer },
    },
    suppliers,
    materialWeightOverrides,
  };
}
