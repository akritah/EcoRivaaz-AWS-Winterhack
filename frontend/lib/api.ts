// Thin client for the AWS API. When NEXT_PUBLIC_API_BASE_URL is empty the app runs in local demo mode.
export const API = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "";
export const hasApi = () => API.length > 0;

export async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text();
  if (!res.ok) throw Object.assign(new Error((data as any)?.error ?? res.statusText), { status: res.status, data });
  return data as T;
}
