import { body, handler, HttpError, json } from "../lib/http";
import { presignPut } from "../lib/aws";

const FLOORPLAN_OK = ["image/png", "image/jpeg", "image/webp"];
const EVIDENCE_OK = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/csv", "text/plain"];
export const main = handler(async (e) => {
  const { weddingId, contentType, kind } = body(e);
  if (e.routeKey === "POST /uploads/plastic-evidence") {
    if (!weddingId || !EVIDENCE_OK.includes(contentType)) {
      throw new HttpError(400, `weddingId and contentType (${EVIDENCE_OK.join(", ")}) required`);
    }
    const ext = contentType === "application/pdf" ? "pdf" : contentType === "text/csv" ? "csv" : contentType === "text/plain" ? "txt" : contentType.split("/")[1];
    const folder = kind === "invoice" || kind === "quotation" ? "invoices" : "evidence";
    const key = `plastic/${weddingId}/${folder}/${Date.now()}.${ext}`;
    return json(200, { key, uploadUrl: await presignPut(key, contentType) });
  }
  if (!weddingId || !FLOORPLAN_OK.includes(contentType)) throw new HttpError(400, `weddingId and contentType (${FLOORPLAN_OK.join(", ")}) required`);
  const key = `floorplans/${weddingId}/${Date.now()}.${contentType.split("/")[1]}`;
  return json(200, { key, uploadUrl: await presignPut(key, contentType) });   // browser PUTs directly to private bucket
});
