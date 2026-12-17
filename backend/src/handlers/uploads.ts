import { body, handler, HttpError, json } from "../lib/http";
import { presignPut } from "../lib/aws";

const OK = ["image/png", "image/jpeg", "image/webp"];
export const main = handler(async (e) => {
  const { weddingId, contentType } = body(e);
  if (!weddingId || !OK.includes(contentType)) throw new HttpError(400, `weddingId and contentType (${OK.join(", ")}) required`);
  const key = `floorplans/${weddingId}/${Date.now()}.${contentType.split("/")[1]}`;
  return json(200, { key, uploadUrl: await presignPut(key, contentType) });   // browser PUTs directly to private bucket
});
