import { ALTERNATIVES, calcFireworks, compareLighting, operationsSheetCsv, planFood, predictFoodSurplusMl } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";

export const main = handler(async (e) => {
  const b = body(e);
  switch (e.routeKey) {
    case "POST /fireworks/calc": return json(200, { results: (b.plans ?? []).map((p: any) => calcFireworks(p)), alternatives: ALTERNATIVES });
    case "POST /lighting/calc": return json(200, compareLighting(b.events, b.zones, b.matrix));
    case "POST /lighting/ops-sheet": return { statusCode: 200, headers: { "content-type": "text/csv", "content-disposition": "attachment; filename=lighting-operations-sheet.csv", "access-control-allow-origin": "*" }, body: operationsSheetCsv(b.events, b.zones, b.matrix) };
    case "POST /food/plan": return json(200, planFood(b.food));
    case "POST /food/predict": return json(200, predictFoodSurplusMl(b.food, b.outcomes ?? []));
  }
  throw new HttpError(404, "Route not found");
});
