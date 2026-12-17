import { applyIntervention, recommend, scorecard, WeddingState, DEMO_STATE } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { get, put, queryPk } from "../lib/aws";

const load = async (id: string): Promise<WeddingState> => {
  const item = await get(`WEDDING#${id}`, "STATE"); if (!item) throw new HttpError(404, "Wedding not found");
  const [listings, donations] = await Promise.all([queryPk(`WEDDING#${id}`, "LISTING#"), queryPk(`WEDDING#${id}`, "DONATION#")]);
  return { ...(item.state as WeddingState), listings: listings as any, donations: donations as any };
};
export const loadWedding = load;
const save = (s: WeddingState) => { const { listings, donations, ...rest } = s; return put({ pk: `WEDDING#${s.wedding.id}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() }); };

export const main = handler(async (e) => {
  const id = e.pathParameters?.id;
  switch (e.routeKey) {
    case "POST /weddings": {
      const b = body(e); const wid = b.wedding?.id ?? `w-${Date.now()}`;
      const s: WeddingState = { ...DEMO_STATE, ...b, wedding: { ...DEMO_STATE.wedding, ...b.wedding, id: wid }, listings: [], donations: [] };
      await save(s); return json(201, s);
    }
    case "GET /weddings/{id}": return json(200, await load(id!));
    case "PUT /weddings/{id}": { const s = { ...(await load(id!)), ...body(e) }; s.wedding.id = id!; await save(s); return json(200, s); }
    case "GET /weddings/{id}/interventions": return json(200, recommend(await load(id!)));
    case "POST /weddings/{id}/interventions/apply": {   // explicit user approval: one call per accepted intervention
      const { interventionId } = body(e); if (!interventionId) throw new HttpError(400, "interventionId required");
      const before = scorecard(await load(id!)); const next = applyIntervention(await load(id!), interventionId);
      await save(next); return json(200, { state: next, before: before.projected, after: scorecard(next).projected });
    }
    case "GET /weddings/{id}/scorecard": return json(200, scorecard(await load(id!)));
    case "POST /weddings/{id}/measured-kwh": { const s = await load(id!); s.measuredKwh = Number(body(e).kwh); await save(s); return json(200, scorecard(s)); }
  }
  throw new HttpError(404, "Route not found");
});
