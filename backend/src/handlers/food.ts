import { matchNgos, validateListing, Donation, Ngo, SurplusListing } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { notify, put, queryGsi1, queryPk } from "../lib/aws";

export const main = handler(async (e) => {
  const wid = e.pathParameters?.id!;
  if (e.routeKey === "POST /weddings/{id}/listings") {
    const l: SurplusListing = { ...body(e), id: `l-${Date.now()}`, weddingId: wid };
    const v = validateListing(l);
    if (!v.ok) return json(422, { error: "Listing failed food safety checks", reasons: v.reasons });   // rejected, not stored
    const ngos = (await queryGsi1(`NGOCITY#${l.city}`)).map(i => i.profile as Ngo);
    const matches = matchNgos(l, ngos);
    const now = new Date().toISOString();
    const d: Donation = { id: `d-${Date.now()}`, listingId: l.id, weddingId: wid, status: "LISTED", history: [{ status: "LISTED", at: now, by: "organiser" }] };
    await put({ pk: `WEDDING#${wid}`, sk: `LISTING#${l.id}`, ...l });
    await put({ pk: `WEDDING#${wid}`, sk: `DONATION#${d.id}`, ...d, city: l.city, listing: l, gsi1pk: `INBOX#${l.city}`, gsi1sk: `${l.pickupDeadline}#${d.id}` });
    await notify("New surplus food listing", { donationId: d.id, city: l.city, kg: l.quantityKg, diet: l.diet, pickupDeadline: l.pickupDeadline, matched: matches.map(m => m.ngo.id) }, { city: l.city, kind: "listing" });
    return json(201, { listing: l, donation: d, matches });
  }
  if (e.routeKey === "GET /weddings/{id}/listings") return json(200, { listings: await queryPk(`WEDDING#${wid}`, "LISTING#"), donations: await queryPk(`WEDDING#${wid}`, "DONATION#") });
  throw new HttpError(404, "Route not found");
});
