import { matchNgos, Ngo } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { get, put, queryGsi1 } from "../lib/aws";

export const main = handler(async (e) => {
  if (e.routeKey === "GET /ngos") {
    const city = e.queryStringParameters?.city; if (!city) throw new HttpError(400, "city query param required (no table scans)");
    return json(200, (await queryGsi1(`NGOCITY#${city}`)).map(i => i.profile));
  }
  if (e.routeKey === "PUT /ngos/{id}") {             // admin-entered verified partner records
    const n: Ngo = { ...body(e), id: e.pathParameters!.id! };
    await put({ pk: `NGO#${n.id}`, sk: "PROFILE", profile: n, gsi1pk: `NGOCITY#${n.city}`, gsi1sk: n.name }); return json(200, n);
  }
  if (e.routeKey === "GET /ngos/{id}/inbox") {       // open listings in the NGO's city + this NGO's active work
    const p = await get(`NGO#${e.pathParameters!.id}`, "PROFILE"); if (!p) throw new HttpError(404, "NGO not found");
    const ngo = p.profile as Ngo;
    const open = (await queryGsi1(`INBOX#${ngo.city}`)).filter(d => matchNgos(d.listing, [ngo]).length > 0);
    const mine = await queryGsi1(`NGOWORK#${ngo.id}`);
    return json(200, { open, mine });
  }
  throw new HttpError(404, "Route not found");
});
