export type Level = "off" | "low" | "medium" | "high";
export const LEVEL_FACTOR: Record<Level, number> = { off: 0, low: 0.3, medium: 0.6, high: 1 };

export interface CalcRecord {
  formula: string;
  inputs: Record<string, unknown>;
  units: string;
  source: string;
  geography: string;
  assumptions: string[];
  limitations: string[];
  calculatedAt: string;
  status: "estimate" | "planned" | "verified";
}

export interface Wedding {
  id: string; coupleNames: string; name: string; city: string; venue: string;
  date: string; guests: number; days: number; setting: "indoor" | "outdoor" | "mixed";
  areaSqm: number; zonesCount: number;
}
export interface WeddingEvent {
  id: string; name: string; day: number; start: string; end: string; guests: number;
  zone: string; importance: "low" | "medium" | "high"; fireworks: boolean; catering: boolean; notes?: string;
}
export interface Zone {
  id: string; name: string; x: number; y: number; w: number; h: number;
  occupancy: "occupied" | "unoccupied" | "reserved"; safetyCritical: boolean;
  fixtures: Fixture[];
}
export interface Fixture {
  id: string; type: "led" | "decorative" | "spotlight" | "stage" | "ambient" | "outdoor" | "safety" | "emergency";
  count: number; watts: number; dimmable: boolean; essential: boolean;
}
export type LightingMatrix = Record<string, Record<string, Level>>; // eventId -> zoneId -> level

export interface FireworkPlan {
  id: string; eventId: string; category: FireworkCategory; sessions: number;
  minutesPerSession: number; quantity: number; outdoor: boolean;
}
export type FireworkCategory = "sparklers" | "ground_fountains" | "aerial_shells" | "sky_lanterns_free" | "crackers_sound";

export type CuisineType = "north_indian" | "south_indian" | "multi_cuisine" | "chaat_street" | "jain_satvik";
export type EventCategory = "haldi" | "mehendi" | "sangeet" | "pheras" | "reception" | "general";

export interface FoodPlan {
  guests: number; rsvpRate: number; mealType: "lunch" | "dinner" | "snacks";
  dishes: number; style: "buffet" | "plated" | "live_counters";
  portionsPerGuest: number; plannedServings: number; bufferPct: number;
  expectedAttendance?: number; actualRsvpCount?: number;
  cuisine?: CuisineType; eventType?: EventCategory; historicalConsumptionRatio?: number;
}

export interface FoodEventOutcome {
  id: string; eventId: string; mealType: "lunch" | "dinner" | "snacks";
  cuisine: CuisineType; eventType: EventCategory;
  expectedAttendance: number; actualRsvpCount: number; dishes: number;
  style: "buffet" | "plated" | "live_counters";
  preparedKg: number; actualSurplusKg: number; recordedAt: string;
  dishBreakdown?: { dish: string; preparedKg: number; surplusKg: number }[];
  notes?: string;
}

export interface PlateWasteRecord {
  id: string; eventId: string; mealType: "lunch" | "dinner" | "snacks";
  dishName: string; wasteKg: number; measurementMethod: "weighed" | "estimated";
  guestsServed?: number; recordedAt: string; notes?: string;
}

export interface SurplusListing {
  id: string; weddingId: string; eventId: string; food: string; quantityKg: number;
  preparedAt: string; storage: "hot_held" | "chilled" | "room_temp"; packaging: string;
  diet: "veg" | "nonveg"; pickupLocation: string; pickupDeadline: string; contact: string;
  checklist: Record<string, boolean>; city: string;
  // Extended FSSAI-aligned workflow metadata
  workflowVersion?: "basic" | "fssai";
  useByDeadline?: string;
  tempCelsius?: number;
  tempHistory?: string;
  transportArrangement?: string;
  allergens?: string;
  catererName?: string;
  foodSource?: string;
  declarationAccepted?: boolean;
  declarationBy?: string;
  declarationAt?: string;
}

export type NgoSource = "ifsa_directory" | "manual_verified" | "demo";
export interface Ngo {
  id: string; name: string; city: string; serviceAreaKm: number; accepts: ("veg" | "nonveg")[];
  capacityKg: number; availableFrom: string; availableTo: string; contact: string;
  verification: "demo" | "listed" | "pending" | "verified";
  source?: NgoSource; sourceUrl?: string; serviceAreas?: string[];
  lastVerifiedAt?: string; availableNow?: boolean; fssaiRegNo?: string;
}

export type DonationStatus = "LISTED" | "ACCEPTED" | "DECLINED" | "TIME_SUGGESTED" | "PICKUP_SCHEDULED" | "COLLECTED" | "COMPLETED";
export interface Donation {
  id: string; listingId: string; weddingId: string; ngoId?: string; status: DonationStatus;
  pickupTime?: string; suggestedPickupTime?: string; collectedKg?: number;
  history: { status: DonationStatus; at: string; by: string; note?: string }[];
}

export type StaffRole = "lighting" | "food" | "rescue" | "organiser";
export type ReminderStatus = "pending" | "done" | "need_help";
export interface StaffReminder {
  id: string; weddingId: string; eventId?: string; role: StaffRole;
  title: string; description: string; dueAt: string;
  priority: "normal" | "high" | "safety"; status: ReminderStatus;
  acknowledgedAt?: string; acknowledgedBy?: string; helpNote?: string;
  safetyLock?: boolean; source: "auto_timeline" | "donation_event" | "manual";
}

export interface Activity { id: string; kind: "dharti_sankalp" | "aashirwad_garden" | "green_gift" | "smriti_van"; saplings: number; eventId?: string; species?: string; location?: string; evidenceUrl?: string; planted: boolean; }

// ---------- Plastic Audit & Smart Defaults ----------
export type PlasticCategory = "catering" | "hydration" | "decorations" | "invitations" | "gifts" | "packaging" | "branding" | "other";
export type PlasticUsageType = "single_use" | "reusable";
export type PlasticDisposalRoute = "recyclable" | "landfill_risk" | "compostable" | "reusable" | "mixed_non_recyclable";
export type PlasticUnit = "unit" | "packet" | "box" | "kg";
export type AuditDataStatus = "estimated" | "recorded" | "verified";
export type CateringStyle = "buffet" | "plated" | "mixed";
export type WaterArrangement = "bottled" | "dispensers" | "both";
export type DecorStyle = "mostly_reusable" | "mixed" | "mostly_disposable";
export type PlasticEntryMode = "quick" | "smart" | "detailed";

export interface PlasticAlternativeOption {
  id: string;
  label: string;
  benefits: string[];
  reductionPct: number;
  costNote?: string;
  effort?: "Easy" | "Medium" | "Hard";
}

export interface PlasticCatalogueItem {
  id: string;
  name: string;
  category: PlasticCategory;
  /** Shared swap group prevents duplicate/contradicting cards for the same kind of item. */
  swapGroup?: string;
  materialType: string;
  usageType?: PlasticUsageType;
  disposalRoute?: PlasticDisposalRoute;
  containsPlastic: boolean;
  /** Fraction of item weight that is plastic (0–100). Explicit so paper/leaf items are never misrepresented. */
  plasticSharePct: number;
  /** Default total weight of a single unit in grams. */
  defaultWeightG: number;
  confidence?: "high" | "medium" | "low";
  catalogueVersion?: string;
  supportedUnits: PlasticUnit[];
  defaultPerPacket?: number;
  defaultPerBox?: number;
  suggestedStep: number;
  /** Quantity per guest per catered/hydrated event used by Quick Setup suggestions. */
  perGuestDefault?: number;
  alternativeTitle?: string;
  alternativeBenefits?: string[];
  alternativePlasticReductionPct?: number;
  alternativeCostNote?: string;
  alternativeEffort?: "Easy" | "Medium" | "Hard";
  alternativeOptions?: PlasticAlternativeOption[];
  source: string;
  notes?: string;
  isDefault?: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PlasticAuditHistoryEntry {
  id: string;
  at: string;
  action: "setup" | "add" | "update" | "remove" | "copy_event" | "supplier_import" | "invoice_review" | "decision" | "evidence" | "admin_weight";
  summary: string;
  by?: string;
  status?: AuditDataStatus;
}

export interface PlasticQuickSetup {
  expectedGuests: number;
  functionsCount: number;
  cateringStyle?: CateringStyle;
  waterArrangement?: WaterArrangement;
  decorStyle?: DecorStyle;
  completedAt: string;
  skippedFields?: string[];
}

export interface PlasticEvidence {
  id: string;
  kind: "photo" | "invoice" | "quotation";
  fileName: string;
  contentType?: string;
  key?: string;
  url?: string;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface PlasticAuditItem {
  id: string;
  catalogueId: string;
  name: string;
  category: PlasticCategory;
  eventId?: string;
  quantity: number;
  unit: PlasticUnit;
  itemsPerContainer?: number;
  /** Explicit per-unit total weight override (g). When omitted, catalogue default is used. */
  customWeightG?: number;
  /** Explicit material composition override. */
  containsPlastic: boolean;
  plasticSharePct: number;
  materialType: string;
  status: AuditDataStatus;
  /** Optional actual purchased quantity (in same unit) recorded in Detailed Audit. */
  actualPurchasedQty?: number;
  /** Optional actual post-event waste weight (kg). */
  actualWasteKg?: number;
  supplierName?: string;
  supplierNotes?: string;
  evidence?: PlasticEvidence[];
  copiedFromEventId?: string;
  notes?: string;
  updatedAt: string;
}

export interface PlasticRecommendationDecision {
  recommendationId: string;
  decision: "adopted" | "kept";
  selectedOptionId?: string;
  decidedAt: string;
  estimatedPlasticSavedKg: number;
}

export interface SupplierDraftSubmission {
  id: string;
  supplierName: string;
  role: "caterer" | "decorator" | "beverage" | "other";
  contact?: string;
  eventId?: string;
  items: PlasticAuditItem[];
  evidence?: PlasticEvidence[];
  status: "draft" | "submitted_for_review" | "reviewed";
  updatedAt: string;
}

export interface ParsedInvoiceCandidate {
  id: string;
  rawLine: string;
  description: string;
  matchedCatalogueId?: string;
  quantity: number;
  unit: PlasticUnit;
  itemsPerContainer?: number;
  suggestedWeightG: number;
  suggestedContainsPlastic: boolean;
  suggestedPlasticSharePct: number;
  materialType: string;
  confidence: "high" | "medium" | "low";
  needsConfirmation: true;
  confirmed: boolean;
}

export interface WeddingMemory {
  recentCatalogueIds: string[];
  lastQuantitiesByItem: Record<string, { quantity: number; unit: PlasticUnit; itemsPerContainer?: number }>;
  suppliers: string[];
  materialWeightOverrides: Record<string, { weightG: number; plasticSharePct: number; containsPlastic: boolean }>;
  preferredZones: string[];
  menuConfigs: Record<string, { mealType: FoodPlan["mealType"]; cuisine?: CuisineType; dishes: number; style: FoodPlan["style"] }>;
}

export interface PlasticAuditState {
  mode: PlasticEntryMode;
  setup?: PlasticQuickSetup;
  items: PlasticAuditItem[];
  decisions: PlasticRecommendationDecision[];
  supplierSubmissions?: SupplierDraftSubmission[];
  evidence?: PlasticEvidence[];
  auditHistory?: PlasticAuditHistoryEntry[];
  catalogueOverrides?: Record<string, Partial<Pick<PlasticCatalogueItem, "defaultWeightG" | "plasticSharePct" | "containsPlastic" | "materialType" | "defaultPerPacket" | "defaultPerBox" | "notes" | "updatedAt" | "updatedBy">>>;
  draftSavedAt?: string;
  hasCompletedSetup?: boolean;
}

export type FireworkDecision = "planned" | "avoided" | "replaced";

export type InterventionStatus = "pending" | "accepted" | "rejected" | "implemented";
export interface InterventionDecision {
  interventionId: string;
  status: InterventionStatus;
  selectedOptionId?: string;
  decidedAt: string;
  implementedAt?: string;
  evidenceNote?: string;
  reason?: string;
  expectedCo2eSavedKg?: number;
  expectedPlasticSavedKg?: number;
}

export interface GreenMandapHighlight {
  key: string;
  label: string;
  headline: string;
  detail: string;
  verified: boolean;
}

export interface GreenMandapCertificate {
  certificateId: string;
  weddingId: string;
  weddingName: string;
  coupleNames: string;
  city: string;
  eventDate: string;
  title: string;
  blessingMessage: string;
  co2eSavedPct: number;
  co2eSavedKg: number;
  treeYearEquiv: number;
  plasticSavedKg: number;
  energySavedPct: number;
  energySavedKwh: number;
  smokeReducedPct: number;
  mealsRescued: number;
  saplingsPlanned: number;
  evidenceCount: number;
  issuedAt: string;
  expiresAt: string;
  integrityHash: string;
  revalidationRequired?: boolean;
  factorVersion: string;
  issuerNote: string;
  highlights: GreenMandapHighlight[];
}

export interface WeddingState {
  wedding: Wedding; events: WeddingEvent[]; zones: Zone[]; matrix: LightingMatrix;
  lightingMode: "original" | "optimised";
  fireworks: FireworkPlan[]; food: FoodPlan; listings: SurplusListing[]; donations: Donation[];
  activities: Activity[]; applied: string[]; measuredKwh?: number;
  foodOutcomes?: FoodEventOutcome[];
  plateWaste?: PlateWasteRecord[];
  reminders?: StaffReminder[];
  plasticAudit?: PlasticAuditState;
  weddingMemory?: WeddingMemory;
  fireworkDecisions?: Record<string, FireworkDecision>;
  interventionDecisions?: Record<string, InterventionDecision>;
  certificates?: GreenMandapCertificate[];
}
