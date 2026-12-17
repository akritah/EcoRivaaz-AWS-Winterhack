import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from "aws-lambda";

export type Ev = APIGatewayProxyEventV2;
export const json = (status: number, body: unknown): APIGatewayProxyResultV2 => ({
  statusCode: status,
  headers: { "content-type": "application/json", "access-control-allow-origin": process.env.ALLOWED_ORIGIN ?? "*" },
  body: JSON.stringify(body),
});
export const body = <T = any>(e: Ev): T => { try { return JSON.parse(e.body ?? "{}"); } catch { throw new HttpError(400, "Invalid JSON body"); } };
export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Wrap a handler: uniform error handling + CloudWatch-friendly structured logs. */
export const handler = (fn: (e: Ev) => Promise<APIGatewayProxyResultV2>) => async (e: Ev) => {
  try { return await fn(e); }
  catch (err: any) {
    const status = err instanceof HttpError ? err.status : 500;
    console.log(JSON.stringify({ level: status >= 500 ? "ERROR" : "WARN", route: e.routeKey, message: err.message, stack: status >= 500 ? err.stack : undefined }));
    return json(status, { error: status >= 500 ? "Internal error" : err.message });
  }
};

/** Role from Cognito JWT claims when auth is on; "demo" when API runs in open demo mode. */
export const role = (e: Ev): "couple" | "ngo" | "demo" => {
  const claims = (e.requestContext as any)?.authorizer?.jwt?.claims;
  if (!claims) return "demo";
  const groups = String(claims["cognito:groups"] ?? "");
  return groups.includes("ngo") ? "ngo" : "couple";
};
