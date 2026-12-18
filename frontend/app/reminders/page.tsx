"use client";
import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Bell, CheckCircle2, Download, HelpCircle, Printer, ShieldCheck } from "lucide-react";
import { isReminderOverdue, StaffRole } from "@shared";
import { call, hasApi } from "@/lib/api";
import { useWedding } from "@/lib/store";
import { Heading } from "@/components/ui";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export default function RemindersPage() {
  const { s, reminders, ackReminder, syncReminders, say } = useWedding();
  const [role, setRole] = useState<"all" | StaffRole>("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [pushStatus, setPushStatus] = useState<string>("Not enabled");
  const now = new Date();

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") setPushStatus("Browser notifications enabled");
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const enablePush = async () => {
    if (typeof Notification === "undefined") { setPushStatus("Notifications unsupported in this browser"); return; }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") { setPushStatus("Permission denied"); return; }

    await syncReminders();
    if (hasApi() && "serviceWorker" in navigator) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const vapid = await call<{ publicKey: string; configured: boolean }>("GET", "/push/vapid-public-key");
        if (vapid.configured && vapid.publicKey) {
          const sub = await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapid.publicKey),
          });
          await call("POST", "/push/subscribe", { weddingId: s.wedding.id, role, subscription: sub });
          setPushStatus("Server-side Web Push active (works when browser is closed)");
          say("Malli", "Subscribed for server-side staff push notifications.");
          return;
        }
      } catch {}
    }
    setPushStatus("Synced with backend schedule (SNS + browser alerts active)");
    say("Malli", "Reminders synced to server schedule.");
  };

  const installPwa = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const visible = useMemo(
    () => reminders.filter(r => role === "all" || r.role === role),
    [reminders, role]
  );
  const overdueCount = reminders.filter(r => isReminderOverdue(r, now)).length;
  const pendingCount = reminders.filter(r => r.status === "pending").length;
  const doneCount = reminders.filter(r => r.status === "done").length;

  const whatsappSummary = encodeURIComponent(
    `EcoRiwaaz Staff Checklist (${s.wedding.name}): ${pendingCount} pending, ${overdueCount} overdue.\n` +
    visible.slice(0, 6).map(r => `- [${r.role.toUpperCase()}] ${r.title} (${r.status})`).join("\n")
  );

  return (
    <div className="space-y-6">
      <Heading
        title="Wedding staff reminders & mobile checklist"
        sub="Role-specific tasks generated automatically from your wedding timeline, with server-side EventBridge scheduling, PWA offline support, and safety locks."
      />

      <section className="no-print card flex flex-wrap items-center gap-3">
        <button className="btn-primary text-sm" onClick={enablePush}><Bell size={15} /> Enable push &amp; sync schedule</button>
        {installPrompt && <button className="btn-ghost text-sm" onClick={installPwa}><Download size={15} /> Install Staff PWA</button>}
        <button className="btn-ghost text-sm" onClick={() => window.print()}><Printer size={15} /> Print checklist</button>
        <a className="btn-ghost text-sm" href={`https://wa.me/?text=${whatsappSummary}`} target="_blank" rel="noreferrer">
          Share via WhatsApp (optional)
        </a>
        <span className="ml-auto text-xs text-wine/80">{pushStatus}</span>
      </section>

      <section className="grid gap-3 grid-cols-3 text-center">
        <div className="card"><p className="text-xs">Pending</p><p className="font-display text-3xl text-sindoor">{pendingCount}</p></div>
        <div className="card"><p className="text-xs">Overdue alerts</p><p className="font-display text-3xl text-vermillion">{overdueCount}</p></div>
        <div className="card"><p className="text-xs">Done</p><p className="font-display text-3xl text-marigold">{doneCount}</p></div>
      </section>

      <div className="no-print flex flex-wrap gap-2">
        {[
          ["all", "All teams"],
          ["lighting", "Lighting team"],
          ["food", "Food team"],
          ["rescue", "Food rescue"],
          ["organiser", "Organiser"],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setRole(k as any)}
            className={`rounded-full px-4 py-1 text-sm font-semibold ${role === k ? "bg-vermillion text-ivory" : "bg-peach text-wine"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <section className="space-y-3">
        {visible.map(r => {
          const overdue = isReminderOverdue(r, now);
          return (
            <article key={r.id} className={`card ${r.safetyLock ? "border-2 border-sindoor" : overdue ? "border-2 border-vermillion" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="tag-est uppercase">{r.role}</span>
                    {r.safetyLock && <span className="tag-ver flex items-center gap-1"><ShieldCheck size={12} /> SAFETY LOCK</span>}
                    {overdue && <span className="inline-flex items-center gap-1 rounded-full bg-vermillion px-2 py-0.5 font-semibold text-white"><AlertCircle size={12} /> OVERDUE</span>}
                    <span className={r.status === "done" ? "tag-ver" : "tag-est"}>{r.status.replace("_", " ")}</span>
                    <span className="text-wine/70">Due {new Date(r.dueAt).toLocaleString()}</span>
                  </div>
                  <h2 className="mt-1 font-display text-xl text-sindoor">{r.title}</h2>
                  <p className="text-sm mt-1">{r.description}</p>
                  {r.helpNote && <p className="mt-1 text-xs text-vermillion font-semibold">Help note: {r.helpNote}</p>}
                </div>
                {!r.safetyLock && (
                  <div className="no-print flex flex-col gap-2 min-w-[190px]">
                    <div className="flex gap-2">
                      <button className="btn-primary !py-1 !px-3 text-xs" onClick={() => ackReminder(r.id, "done")}><CheckCircle2 size={13} /> Done</button>
                      <button className="btn-ghost !py-1 !px-3 text-xs" onClick={() => ackReminder(r.id, "need_help", notes[r.id])}><HelpCircle size={13} /> Need help</button>
                    </div>
                    <input className="input !py-1 text-xs" placeholder="Optional note if need help" value={notes[r.id] ?? ""} onChange={e => setNotes({ ...notes, [r.id]: e.target.value })} />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
