// Handles both EventBridge scheduled reminders (browser-closed delivery) and HTTP API task/push endpoints.
import crypto from "crypto";
import * as webpush from "web-push";
import { generateWeddingReminders, isReminderOverdue, ReminderStatus, StaffReminder } from "../../../shared";
import { notify, put, queryPk } from "../lib/aws";
import { body, handler, HttpError, json } from "../lib/http";
import { loadWedding } from "./weddings";

const VAPID_PUBLIC = process.env.VAPID_PUBLIC_KEY ?? "";
const VAPID_PRIVATE = process.env.VAPID_PRIVATE_KEY ?? "";
const VAPID_SUBJECT = process.env.VAPID_SUBJECT ?? "mailto:alerts@ecoriwaaz.example.org";
const WHATSAPP_WEBHOOK = process.env.WHATSAPP_WEBHOOK_URL ?? "";

if (VAPID_PUBLIC && VAPID_PRIVATE) {
  (webpush as any).setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
}

async function sendWebPush(weddingId: string, payload: Record<string, unknown>, targetRole?: string) {
  if (!VAPID_PUBLIC || !VAPID_PRIVATE) return 0;
  const subs = await queryPk(`WEDDING#${weddingId}`, "PUSH#");
  let sent = 0;
  for (const s of subs) {
    if (targetRole && s.role && s.role !== targetRole && !(payload.escalateOrganiser && s.role === "organiser")) continue;
    try {
      await (webpush as any).sendNotification(s.subscription, JSON.stringify(payload));
      sent++;
    } catch (err: any) {
      console.log(JSON.stringify({ level: "WARN", pushError: err?.message, statusCode: err?.statusCode }));
    }
  }
  return sent;
}

async function sendOptionalWhatsApp(text: string, role: string) {
  if (!WHATSAPP_WEBHOOK) return false;
  try {
    await fetch(WHATSAPP_WEBHOOK, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ role, text }),
      signal: AbortSignal.timeout(4000),
    });
    return true;
  } catch {
    return false;
  }
}

async function syncScheduleItems(wid: string, reminders: StaffReminder[]) {
  for (const r of reminders) {
    const day = r.dueAt.slice(0, 10);
    await put({
      pk: `REMINDER#${day}`,
      sk: `${wid}#${r.id}`,
      weddingId: wid,
      reminderId: r.id,
      role: r.role,
      title: r.title,
      description: r.description,
      dueAt: r.dueAt,
      priority: r.priority,
      status: r.status,
      safetyLock: r.safetyLock ?? false,
    });
  }
}

const httpHandler = handler(async (e) => {
  if (e.routeKey === "GET /push/vapid-public-key") {
    return json(200, { publicKey: VAPID_PUBLIC, configured: Boolean(VAPID_PUBLIC && VAPID_PRIVATE) });
  }

  if (e.routeKey === "POST /push/subscribe") {
    const b = body(e);
    if (!b.weddingId || !b.subscription?.endpoint) throw new HttpError(400, "weddingId and subscription required");
    const hash = crypto.createHash("sha256").update(b.subscription.endpoint).digest("hex").slice(0, 24);
    await put({
      pk: `WEDDING#${b.weddingId}`,
      sk: `PUSH#${hash}`,
      role: b.role ?? "organiser",
      subscription: b.subscription,
      createdAt: new Date().toISOString(),
    });
    return json(201, { ok: true, id: hash });
  }

  const wid = e.pathParameters?.id;
  if (!wid) throw new HttpError(400, "weddingId required");

  if (e.routeKey === "GET /weddings/{id}/reminders") {
    const s = await loadWedding(wid);
    const reminders = generateWeddingReminders(s);
    return json(200, { reminders });
  }

  if (e.routeKey === "POST /weddings/{id}/reminders/sync") {
    const s = await loadWedding(wid);
    const reminders = generateWeddingReminders(s);
    const { listings, donations, ...rest } = { ...s, reminders };
    await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() });
    await syncScheduleItems(wid, reminders);
    return json(200, { reminders, synced: reminders.length });
  }

  if (e.routeKey === "POST /weddings/{id}/reminders/{rid}/ack") {
    const rid = e.pathParameters!.rid!;
    const b = body(e) as { status: ReminderStatus; by?: string; note?: string };
    if (!["pending", "done", "need_help"].includes(b.status)) throw new HttpError(400, "Invalid status");
    const s = await loadWedding(wid);
    const reminders = generateWeddingReminders(s).map(r =>
      r.id !== rid ? r : {
        ...r,
        status: b.status,
        acknowledgedAt: new Date().toISOString(),
        acknowledgedBy: b.by ?? r.role,
        helpNote: b.note,
      }
    );
    const target = reminders.find(r => r.id === rid);
    if (!target) throw new HttpError(404, "Reminder not found");
    const { listings, donations, ...rest } = { ...s, reminders };
    await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() });
    await syncScheduleItems(wid, [target]);

    if (b.status === "need_help") {
      await notify(`Staff needs help: ${target.title}`, target, { kind: "reminder_help", role: target.role });
      await sendWebPush(wid, { title: `Help needed (${target.role})`, body: target.title, url: `/reminders/?role=${target.role}`, escalateOrganiser: true }, target.role);
      await sendOptionalWhatsApp(`Help needed [${target.role}]: ${target.title} ${b.note ?? ""}`, target.role);
    }
    return json(200, { reminder: target, reminders });
  }

  if (e.routeKey === "POST /weddings/{id}/reminders/dispatch") {
    const s = await loadWedding(wid);
    const now = new Date();
    const reminders = generateWeddingReminders(s);
    const due = reminders.filter(r => r.status === "pending" && (isReminderOverdue(r, now) || new Date(r.dueAt).getTime() - now.getTime() <= 3600e3));
    let pushSent = 0;
    for (const r of due) {
      await notify(`Reminder (${r.role}): ${r.title}`, r, { kind: "reminder", role: r.role });
      pushSent += await sendWebPush(wid, {
        title: isReminderOverdue(r, now) ? `Overdue (${r.role})` : `Task due (${r.role})`,
        body: r.title,
        url: `/reminders/?role=${r.role}`,
      }, r.role);
    }
    return json(200, { dispatched: due.length, pushSent });
  }

  throw new HttpError(404, "Route not found");
});

export const main = async (event: any) => {
  if (event?.routeKey) return httpHandler(event);
  // EventBridge scheduled run (no routeKey)
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const items = await queryPk(`REMINDER#${today}`);
  let sent = 0, overdue = 0;
  for (const r of items) {
    if (r.status && r.status !== "pending") continue;
    const dueMs = new Date(r.dueAt).getTime();
    if (dueMs <= now.getTime() + 1800e3) {
      const isOver = dueMs < now.getTime();
      if (isOver) overdue++;
      await notify(`Reminder: ${r.title}`, { ...r, overdue: isOver }, { kind: "reminder", role: String(r.role ?? "staff") });
      if (r.weddingId) {
        await sendWebPush(String(r.weddingId), {
          title: isOver ? `Overdue (${r.role})` : `Upcoming task (${r.role})`,
          body: String(r.title),
          url: `/reminders/?role=${r.role}`,
        }, String(r.role ?? ""));
      }
      await sendOptionalWhatsApp(`[${r.role}] ${isOver ? "OVERDUE: " : ""}${r.title}`, String(r.role ?? "staff"));
      sent++;
    }
  }
  console.log(JSON.stringify({ level: "INFO", remindersChecked: items.length, sent, overdue, date: today }));
  return { checked: items.length, sent, overdue };
};
