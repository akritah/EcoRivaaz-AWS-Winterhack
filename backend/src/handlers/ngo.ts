import {
  filterRescuePartners, IFSA_DIRECTORY_URL, IFSA_DISCLAIMER, matchNgos, Ngo, parseIfsaDirectoryInput,
} from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { get, put, queryGsi1 } from "../lib/aws";

export const main = handler(async (e) => {
  if (e.routeKey === "GET /ngos") {
    const city = e.queryStringParameters?.city;
    if (!city) throw new HttpError(400, "city query param required (no table scans)");
    const raw = (await queryGsi1(`NGOCITY#${city}`)).map(i => i.profile as Ngo);
    const diet = (e.queryStringParameters?.diet as any) ?? "all";
    const status = (e.queryStringParameters?.status as any) ?? "all";
    const minCapacityKg = Number(e.queryStringParameters?.minCapacityKg ?? 0) || undefined;
    const includeDemo = e.queryStringParameters?.includeDemo !== "false";
    return json(200, filterRescuePartners(raw, { city, diet, status, minCapacityKg, includeDemo }));
  }

  if (e.routeKey === "GET /ngos/ifsa") {
    const city = (e.queryStringParameters?.city ?? "").trim();
    let liveEntries: Ngo[] = [];
    let sourceReachable = false;
    let message = "";
    try {
      const res = await fetch(IFSA_DIRECTORY_URL, { signal: AbortSignal.timeout(5000), headers: { "user-agent": "EcoRiwaaz/1.0" } });
      if (res.ok) {
        const html = await res.text();
        liveEntries = parseIfsaDirectoryInput(html);
        sourceReachable = true;
        if (liveEntries.length === 0) {
          message = "IFSA page loaded, but directory listings load dynamically in the portal. Export or copy agency rows from sharefood.eatrightindia.gov.in and import them below.";
        }
      } else {
        message = `IFSA directory returned HTTP ${res.status}. Use official IFSA lookup or import verified records.`;
      }
    } catch (err: any) {
      message = `Could not reach IFSA directory directly (${err?.message ?? "network error"}). Open ${IFSA_DIRECTORY_URL} and import verified agency data.`;
    }
    const stored = city
      ? (await queryGsi1(`NGOCITY#${city}`)).map(i => i.profile as Ngo).filter(n => n.source === "ifsa_directory")
      : [];
    const merged = [...liveEntries, ...stored.filter(s => !liveEntries.some(l => l.id === s.id))];
    const filtered = city ? filterRescuePartners(merged, { city, includeDemo: false }) : merged;
    return json(200, { ok: sourceReachable, sourceUrl: IFSA_DIRECTORY_URL, disclaimer: IFSA_DISCLAIMER, entries: filtered, message });
  }

  if (e.routeKey === "POST /ngos/import") {
    const b = body(e);
    const parsed: Ngo[] = Array.isArray(b.ngos)
      ? parseIfsaDirectoryInput(JSON.stringify(b.ngos))
      : parseIfsaDirectoryInput(String(b.raw ?? ""));
    if (parsed.length === 0) throw new HttpError(400, "No valid NGO rows (name and city required) found to import");
    for (const n of parsed) {
      await put({ pk: `NGO#${n.id}`, sk: "PROFILE", profile: n, gsi1pk: `NGOCITY#${n.city}`, gsi1sk: n.name });
    }
    return json(201, { imported: parsed.length, ngos: parsed });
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
