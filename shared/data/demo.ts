import { WeddingState, Ngo, Zone, WeddingEvent, LightingMatrix } from "../types";

export const DEMO_NGOS: Ngo[] = [
  { id: "ngo-sample-1", name: "Anna Seva Trust", city: "Noida", serviceAreaKm: 25, accepts: ["veg"], capacityKg: 120, availableFrom: "20:00", availableTo: "23:59", contact: "contact@annasevatrust.example.org", verification: "demo" },
  { id: "ngo-sample-2", name: "Bhojan Setu Foundation", city: "Noida", serviceAreaKm: 40, accepts: ["veg", "nonveg"], capacityKg: 200, availableFrom: "18:00", availableTo: "23:30", contact: "contact@bhojansetu.example.org", verification: "demo" },
  { id: "ngo-sample-3", name: "Pet Bharo Collective", city: "Delhi", serviceAreaKm: 20, accepts: ["veg"], capacityKg: 60, availableFrom: "21:00", availableTo: "23:59", contact: "contact@petbharo.example.org", verification: "demo" },
];

const fx = (id: string, type: any, count: number, watts: number, dimmable: boolean, essential: boolean) => ({ id, type, count, watts, dimmable, essential });
export const DEMO_ZONES: Zone[] = [
  { id: "mandap", name: "Main mandap", x: 40, y: 30, w: 200, h: 130, occupancy: "occupied", safetyCritical: false, fixtures: [fx("m1", "decorative", 120, 12, true, false), fx("m2", "spotlight", 12, 150, true, false), fx("m3", "led", 20, 20, true, true)] },
  { id: "stage", name: "Sangeet stage", x: 260, y: 30, w: 160, h: 130, occupancy: "occupied", safetyCritical: false, fixtures: [fx("s1", "stage", 24, 300, true, false), fx("s2", "decorative", 80, 10, false, false)] },
  { id: "dining", name: "Dining area", x: 40, y: 180, w: 230, h: 110, occupancy: "occupied", safetyCritical: false, fixtures: [fx("d1", "ambient", 60, 15, true, false), fx("d2", "led", 30, 20, true, true)] },
  { id: "entrance", name: "Entrance", x: 290, y: 180, w: 130, h: 60, occupancy: "occupied", safetyCritical: true, fixtures: [fx("e1", "decorative", 150, 8, true, false), fx("e2", "safety", 10, 30, false, true), fx("e3", "emergency", 4, 10, false, true)] },
  { id: "garden", name: "Garden", x: 440, y: 30, w: 150, h: 130, occupancy: "unoccupied", safetyCritical: false, fixtures: [fx("g1", "outdoor", 40, 40, true, false), fx("g2", "decorative", 200, 6, false, false)] },
  { id: "corridor", name: "Corridors", x: 290, y: 250, w: 130, h: 40, occupancy: "occupied", safetyCritical: true, fixtures: [fx("c1", "safety", 14, 20, false, true), fx("c2", "emergency", 6, 10, false, true), fx("c3", "decorative", 40, 8, true, false)] },
  { id: "parking", name: "Parking", x: 440, y: 180, w: 150, h: 110, occupancy: "occupied", safetyCritical: true, fixtures: [fx("p1", "outdoor", 16, 60, true, true), fx("p2", "emergency", 2, 10, false, true)] },
];

export const DEMO_EVENTS: WeddingEvent[] = [
  { id: "haldi", name: "Haldi", day: 1, start: "11:00", end: "14:00", guests: 150, zone: "garden", importance: "medium", fireworks: false, catering: true },
  { id: "mehendi", name: "Mehendi", day: 1, start: "16:00", end: "20:00", guests: 200, zone: "dining", importance: "medium", fireworks: false, catering: true },
  { id: "sangeet", name: "Sangeet", day: 1, start: "20:00", end: "23:59", guests: 400, zone: "stage", importance: "high", fireworks: true, catering: true },
  { id: "pheras", name: "Wedding pheras", day: 2, start: "19:00", end: "22:00", guests: 500, zone: "mandap", importance: "high", fireworks: false, catering: false },
  { id: "reception", name: "Reception", day: 2, start: "20:30", end: "23:59", guests: 500, zone: "dining", importance: "high", fireworks: true, catering: true },
];

// zone order: mandap, stage, dining, entrance, garden, corridor, parking (illustrative, editable)
const row = (...l: string[]) => Object.fromEntries(DEMO_ZONES.map((z, i) => [z.id, l[i]])) as Record<string, any>;
export const DEMO_MATRIX: LightingMatrix = {
  haldi: row("low", "off", "low", "low", "medium", "low", "low"),
  mehendi: row("low", "off", "medium", "medium", "low", "low", "low"),
  sangeet: row("medium", "high", "low", "medium", "off", "low", "low"),
  pheras: row("high", "off", "low", "medium", "low", "low", "low"),
  reception: row("low", "low", "high", "medium", "low", "low", "low"),
};

export const DEMO_STATE: WeddingState = {
  wedding: { id: "aanya-kabir-wedding", coupleNames: "Aanya & Kabir", name: "Aanya & Kabir's Wedding", city: "Noida", venue: "Heritage Banquet Lawns", date: "2027-02-14", guests: 500, days: 2, setting: "mixed", areaSqm: 6000, zonesCount: 7 },
  events: DEMO_EVENTS, zones: DEMO_ZONES, matrix: DEMO_MATRIX, lightingMode: "original",
  fireworks: [
    { id: "fw1", eventId: "sangeet", category: "aerial_shells", sessions: 1, minutesPerSession: 10, quantity: 60, outdoor: true },
    { id: "fw2", eventId: "reception", category: "ground_fountains", sessions: 2, minutesPerSession: 5, quantity: 40, outdoor: true },
  ],
  food: { guests: 500, rsvpRate: 0.85, mealType: "dinner", dishes: 14, style: "buffet", portionsPerGuest: 1.2, plannedServings: 750, bufferPct: 5 },
  listings: [], donations: [], activities: [], applied: [],
};
