import {
  analyzePlateWaste, assertNotPlateWasteForDonation, matchNgos, predictFoodSurplusMl,
  validateListing, Donation, FoodEventOutcome, Ngo, PlateWasteRecord, SurplusListing,
} from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { notify, put, queryGsi1, queryPk } from "../lib/aws";
import { loadWedding } from "./weddings";

export const main = handler(async (e) => {
  const wid = e.pathParameters?.id!;
  if (e.routeKey === "POST /weddings/{id}/listings") {
    const raw = body(e);
    const segCheck = assertNotPlateWasteForDonation(raw);
    if (!segCheck.ok) return json(422, { error: segCheck.reason, reasons: [segCheck.reason] });
    const l: SurplusListing = { ...raw, id: `l-${Date.now()}`, weddingId: wid };
    const v = validateListing(l);
    if (!v.ok) return json(422, { error: "Listing failed food safety checks", reasons: v.reasons });   // rejected, not stored
    const ngos = (await queryGsi1(`NGOCITY#${l.city}`)).map(i => i.profile as Ngo);
    const matches = matchNgos(l, ngos);
    const now = new Date().toISOString();
    const d: Donation = { id: `d-${Date.now()}`, listingId: l.id, weddingId: wid, status: "LISTED", history: [{ status: "LISTED", at: now, by: l.declarationBy ?? "organiser" }] };
    await put({ pk: `WEDDING#${wid}`, sk: `LISTING#${l.id}`, ...l });
    await put({ pk: `WEDDING#${wid}`, sk: `DONATION#${d.id}`, ...d, city: l.city, listing: l, gsi1pk: `INBOX#${l.city}`, gsi1sk: `${l.pickupDeadline}#${d.id}` });
    await notify("New surplus food listing", { donationId: d.id, city: l.city, kg: l.quantityKg, diet: l.diet, pickupDeadline: l.pickupDeadline, matched: matches.map(m => m.ngo.id) }, { city: l.city, kind: "listing" });
    return json(201, { listing: l, donation: d, matches });
  }
  if (e.routeKey === "GET /weddings/{id}/listings") {
    return json(200, { listings: await queryPk(`WEDDING#${wid}`, "LISTING#"), donations: await queryPk(`WEDDING#${wid}`, "DONATION#") });
  }
  if (e.routeKey === "POST /weddings/{id}/food-outcomes") {
    const b = body(e);
    if (!(Number(b.preparedKg) > 0) || Number(b.actualSurplusKg) < 0) {
      throw new HttpError(400, "preparedKg (> 0) and actualSurplusKg (>= 0) are required");
    }
    const s = await loadWedding(wid);
    const outcome: FoodEventOutcome = {
      id: `fo-${Date.now()}`,
      eventId: String(b.eventId ?? s.events[0]?.id ?? "general"),
      mealType: b.mealType ?? s.food.mealType,
      cuisine: b.cuisine ?? s.food.cuisine ?? "north_indian",
      eventType: b.eventType ?? s.food.eventType ?? "general",
      expectedAttendance: Number(b.expectedAttendance ?? s.food.expectedAttendance ?? s.food.guests),
      actualRsvpCount: Number(b.actualRsvpCount ?? s.food.actualRsvpCount ?? Math.round(s.food.guests * s.food.rsvpRate)),
      dishes: Number(b.dishes ?? s.food.dishes),
      style: b.style ?? s.food.style,
      preparedKg: Number(b.preparedKg),
      actualSurplusKg: Number(b.actualSurplusKg),
      recordedAt: new Date().toISOString(),
      dishBreakdown: Array.isArray(b.dishBreakdown) ? b.dishBreakdown : undefined,
      notes: b.notes ? String(b.notes) : undefined,
    };
    const outcomes = [...(s.foodOutcomes ?? []), outcome];
    const { listings, donations, ...rest } = { ...s, foodOutcomes: outcomes };
    await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() });
    return json(201, { outcome, outcomes, prediction: predictFoodSurplusMl(s.food, outcomes) });
  }
  if (e.routeKey === "POST /weddings/{id}/plate-waste") {
    const b = body(e);
    if (!(Number(b.wasteKg) > 0)) throw new HttpError(400, "wasteKg (> 0) is required");
    const s = await loadWedding(wid);
    const record: PlateWasteRecord = {
      id: `pw-${Date.now()}`,
      eventId: String(b.eventId ?? s.events[0]?.id ?? "general"),
      mealType: b.mealType ?? s.food.mealType,
      dishName: String(b.dishName ?? "Mixed plate leftovers").trim(),
      wasteKg: Number(b.wasteKg),
      measurementMethod: b.measurementMethod === "weighed" ? "weighed" : "estimated",
      guestsServed: b.guestsServed ? Number(b.guestsServed) : undefined,
      recordedAt: new Date().toISOString(),
      notes: b.notes ? String(b.notes) : undefined,
    };
    const plateWaste = [...(s.plateWaste ?? []), record];
    const { listings, donations, ...rest } = { ...s, plateWaste };
    await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() });
    return json(201, { record, plateWaste, insights: analyzePlateWaste(plateWaste, s.events) });
  }
  throw new HttpError(404, "Route not found");
});
