import { canTransition, DonationStatus } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { get, notify, setAttrs } from "../lib/aws";

export const main = handler(async (e) => {
  const { id: wid, did } = e.pathParameters as any;
  const b = body(e) as {
    to: DonationStatus; ngoId?: string; by?: string;
    pickupTime?: string; suggestedPickupTime?: string; collectedKg?: number; note?: string;
  };
  const d = await get(`WEDDING#${wid}`, `DONATION#${did}`); if (!d) throw new HttpError(404, "Donation not found");
  if (!canTransition(d.status, b.to)) throw new HttpError(409, `Cannot move from ${d.status} to ${b.to}`);
  if (b.to === "PICKUP_SCHEDULED" && !b.pickupTime) throw new HttpError(400, "pickupTime required");
  if (b.to === "TIME_SUGGESTED" && !b.suggestedPickupTime && !b.pickupTime) {
    throw new HttpError(400, "suggestedPickupTime required");
  }
  if (b.to === "COLLECTED" && !(b.collectedKg! > 0)) throw new HttpError(400, "collectedKg (actual) required");

  const history = [...d.history, { status: b.to, at: new Date().toISOString(), by: b.by ?? b.ngoId ?? "unknown", note: b.note }];
  const attrs: Record<string, any> = { status: b.to, history };
  if (b.to === "ACCEPTED" || b.to === "TIME_SUGGESTED") {
    if (!b.ngoId && !d.ngoId) throw new HttpError(400, "ngoId required");
    if (b.ngoId) { attrs.ngoId = b.ngoId; attrs.gsi1pk = `NGOWORK#${b.ngoId}`; }
  }
  if (b.pickupTime) attrs.pickupTime = b.pickupTime;
  if (b.suggestedPickupTime ?? (b.to === "TIME_SUGGESTED" ? b.pickupTime : undefined)) {
    attrs.suggestedPickupTime = b.suggestedPickupTime ?? b.pickupTime;
  }
  if (b.collectedKg != null) attrs.collectedKg = b.collectedKg;
  if (b.to === "DECLINED") attrs.gsi1pk = `DECLINED#${did}`;

  await setAttrs(`WEDDING#${wid}`, `DONATION#${did}`, attrs);
  await notify(`Donation ${b.to}`, {
    weddingId: wid, donationId: did, status: b.to,
    ngoId: attrs.ngoId ?? d.ngoId, pickupTime: attrs.pickupTime,
    suggestedPickupTime: attrs.suggestedPickupTime, collectedKg: attrs.collectedKg,
  }, { kind: "donation", status: b.to });
  return json(200, { ...d, ...attrs });
});
