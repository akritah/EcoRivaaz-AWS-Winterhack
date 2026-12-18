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
export interface WeddingState {
  wedding: Wedding; events: WeddingEvent[]; zones: Zone[]; matrix: LightingMatrix;
  lightingMode: "original" | "optimised";
  fireworks: FireworkPlan[]; food: FoodPlan; listings: SurplusListing[]; donations: Donation[];
  activities: Activity[]; applied: string[]; measuredKwh?: number;
  foodOutcomes?: FoodEventOutcome[];
  plateWaste?: PlateWasteRecord[];
  reminders?: StaffReminder[];
}
