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

export interface FoodPlan {
  guests: number; rsvpRate: number; mealType: "lunch" | "dinner" | "snacks";
  dishes: number; style: "buffet" | "plated" | "live_counters";
  portionsPerGuest: number; plannedServings: number; bufferPct: number;
}
export interface SurplusListing {
  id: string; weddingId: string; eventId: string; food: string; quantityKg: number;
  preparedAt: string; storage: "hot_held" | "chilled" | "room_temp"; packaging: string;
  diet: "veg" | "nonveg"; pickupLocation: string; pickupDeadline: string; contact: string;
  checklist: Record<string, boolean>; city: string;
}
export interface Ngo {
  id: string; name: string; city: string; serviceAreaKm: number; accepts: ("veg" | "nonveg")[];
  capacityKg: number; availableFrom: string; availableTo: string; contact: string;
  verification: "demo" | "pending" | "verified";
}
export type DonationStatus = "LISTED" | "ACCEPTED" | "DECLINED" | "PICKUP_SCHEDULED" | "COLLECTED" | "COMPLETED";
export interface Donation {
  id: string; listingId: string; weddingId: string; ngoId?: string; status: DonationStatus;
  pickupTime?: string; collectedKg?: number;
  history: { status: DonationStatus; at: string; by: string; note?: string }[];
}
export interface Activity { id: string; kind: "dharti_sankalp" | "aashirwad_garden" | "green_gift" | "smriti_van"; saplings: number; eventId?: string; species?: string; location?: string; evidenceUrl?: string; planted: boolean; }
export interface WeddingState {
  wedding: Wedding; events: WeddingEvent[]; zones: Zone[]; matrix: LightingMatrix;
  lightingMode: "original" | "optimised";
  fireworks: FireworkPlan[]; food: FoodPlan; listings: SurplusListing[]; donations: Donation[];
  activities: Activity[]; applied: string[]; measuredKwh?: number;
}
