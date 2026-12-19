import {
  computeEnvironmentalImpact,
  ENVIRONMENTAL_FACTORS,
  FACTORS_VERSION,
} from "../../../shared";
import { handler, HttpError, json } from "../lib/http";
import { loadWedding } from "./weddings";

export const main = handler(async (e) => {
  if (e.routeKey === "GET /factors") {
    return json(200, { version: FACTORS_VERSION, factors: ENVIRONMENTAL_FACTORS });
  }

  const wid = e.pathParameters?.id;
  if (e.routeKey === "GET /weddings/{id}/impact" && wid) {
    const s = await loadWedding(wid);
    return json(200, {
      impact: computeEnvironmentalImpact(s),
    });
  }

  throw new HttpError(404, "Route not found");
});
