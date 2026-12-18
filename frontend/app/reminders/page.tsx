"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle, ArrowLeft, Bell, CheckCircle2, ClipboardCopy, Download,
  HelpCircle, Lightbulb, Printer, RefreshCw, ShieldCheck, Truck, Users, Utensils,
} from "lucide-react";
import { isReminderOverdue, StaffRole } from "@shared";
import { call, hasApi } from "@/lib/api";
import { useWedding } from "@/lib/store";

const ROLE_KEY = "ecoriwaaz.staff.role.v1";

const ROLES: { id: StaffRole; label: string; team: string; desc: string; Icon: any }[] = [
  { id: "lighting", label: "Lighting team", team: "Lighting & Venue Ops", desc: "Stage/entrance switch-on, dimming schedules, occupancy checks & emergency-light safety locks.", Icon: Lightbulb },
  { id: "food", label: "Food team", team: "Kitchen & Catering", desc: "Batch preparation, buffet replenishment checks, post-meal surplus & plate waste logging.", Icon: Utensils },
  { id: "rescue", label: "Food rescue coordinator", team: "FSSAI Rescue Ops", desc: "Coordinate ready surplus containers, FSSAI checklists & NGO gate pickups.", Icon: Truck },
  { id: "organiser", label: "Organiser / lead", team: "Wedding Coordinator", desc: "Track NGO acceptance/time suggestions, handover approvals & staff help escalations.", Icon: Users },
];

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) outputArray[i] = rawData.charCodeAt(i);
  return outputArray;
}

export default function StaffPwaPage() {
  const { s, reminders, ackReminder, syncReminders, say } = useWedding();
  const [role, setRole] = useState<StaffRole | null>(null);
  const [choosingRole, setChoosingRole] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [pushStatus, setPushStatus] = useState<string>("Alerts off");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/reminders/" }).catch(() => {});
    }
    const params = new URLSearchParams(window.location.search);
    const paramRole = params.get("role") as StaffRole | null;
    if (paramRole && ROLES.some(r => r.id === paramRole)) {
      setRole(paramRole);
      try { localStorage.setItem(ROLE_KEY, paramRole); } catch {}
    } else {
      try {
        const saved = localStorage.getItem(ROLE_KEY) as StaffRole | null;
        if (saved && ROLES.some(r => r.id === saved)) setRole(saved);
        else setChoosingRole(true);
      } catch {
        setChoosingRole(true);
      }
    }

    const onPrompt = (e: Event) => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      setPushStatus("Notifications active");
    }
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const selectRole = async (nextRole: StaffRole) => {
    setRole(nextRole);
    setChoosingRole(false);
    try { localStorage.setItem(ROLE_KEY, nextRole); } catch {}
    const url = new URL(window.location.href);
    url.searchParams.set("role", nextRole);
    window.history.replaceState({}, "", url.toString());

    // Update active push subscription's role on backend if already subscribed
    if (hasApi() && "serviceWorker" in navigator && typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/reminders/");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await call("POST", "/push/subscribe", { weddingId: s.wedding.id, role: nextRole, subscription: sub });
        }
      } catch {}
    }
  };

  const enablePush = async () => {
    if (!role) return;
    if (typeof Notification === "undefined") { setPushStatus("Notifications unsupported"); return; }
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
          setPushStatus(`Push active (${ROLES.find(r => r.id === role)?.label})`);
          say("Malli", `Subscribed for ${ROLES.find(r => r.id === role)?.label} push alerts.`);
          return;
        }
      } catch {}
    }
    setPushStatus("Synced to server schedule");
    say("Malli", "Role tasks synced with server schedule.");
  };

  const installPwa = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const copyRoleLink = async () => {
    if (!role) return;
    const u = `${window.location.origin}/reminders/?role=${role}`;
    try {
      await navigator.clipboard.writeText(u);
      say("Malli", `Copied ${ROLES.find(r => r.id === role)?.label} link.`);
    } catch {}
  };

  const now = new Date();
  const activeRoleMeta = ROLES.find(r => r.id === role);
  const roleTasks = useMemo(
    () => (role ? reminders.filter(r => r.role === role) : []),
    [reminders, role]
  );
  const overdueCount = roleTasks.filter(r => isReminderOverdue(r, now)).length;
  const pendingCount = roleTasks.filter(r => r.status === "pending").length;
  const doneCount = roleTasks.filter(r => r.status === "done").length;

  const whatsappText = role ? encodeURIComponent(
    `EcoRiwaaz Staff (${activeRoleMeta?.label} · ${s.wedding.name}): ${pendingCount} pending, ${overdueCount} overdue.\n` +
    roleTasks.slice(0, 6).map(r => `- ${r.title} (${r.status})`).join("\n") +
    `\nOpen checklist: ${typeof window !== "undefined" ? window.location.origin : ""}/reminders/?role=${role}`
  ) : "";

  if (!mounted) return null;

  return (
    <div className="space-y-5">
      {/* Dedicated Staff App Top Bar */}
      <header className="card !p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-sindoor">EcoRiwaaz · Staff Tasks App</p>
          <h1 className="font-display text-2xl text-sindoor">
            {activeRoleMeta && !choosingRole ? activeRoleMeta.label : "Select your staff role"}
          </h1>
          <p className="text-xs text-wine/75">{s.wedding.name} · {s.wedding.venue}, {s.wedding.city}</p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          {role && !choosingRole && (
            <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => setChoosingRole(true)}>
              <RefreshCw size={13} /> Switch role
            </button>
          )}
          {installPrompt && (
            <button className="btn-primary !py-1.5 !px-3 text-xs" onClick={installPwa}>
              <Download size={13} /> Install Staff App
            </button>
          )}
          <Link href="/" className="hide-in-pwa btn-ghost !py-1.5 !px-3 text-xs">
            <ArrowLeft size={13} /> Planner
          </Link>
        </div>
      </header>

      {/* Role Selector View */}
      {(choosingRole || !role) && (
        <section className="card space-y-4">
          <div>
            <h2 className="font-display text-xl text-sindoor">Choose your team</h2>
            <p className="text-sm text-wine/80">
              Each crew sees only their own timeline tasks, overdue alerts, and push notifications.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map(({ id, label, team, desc, Icon }) => {
              const count = reminders.filter(r => r.role === id && r.status === "pending").length;
              return (
                <button
                  key={id}
                  onClick={() => selectRole(id)}
                  className={`card-inner text-left transition hover:border-vermillion ${role === id ? "border-2 border-vermillion" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-display text-lg text-sindoor">
                      <Icon size={18} /> {label}
                    </span>
                    <span className="tag-est">{count} pending</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-wine/70">{team}</p>
                  <p className="mt-1 text-xs">{desc}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Role-Specific Task Feed */}
      {role && !choosingRole && (
        <>
          <section className="no-print card !p-3 flex flex-wrap items-center gap-2">
            <button className="btn-primary !py-1.5 !px-3 text-xs" onClick={enablePush}>
              <Bell size={13} /> Enable {activeRoleMeta?.label} alerts
            </button>
            <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={copyRoleLink}>
              <ClipboardCopy size={13} /> Copy role link
            </button>
            <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => window.print()}>
              <Printer size={13} /> Print checklist
            </button>
            <a className="btn-ghost !py-1.5 !px-3 text-xs" href={`https://wa.me/?text=${whatsappText}`} target="_blank" rel="noreferrer">
              WhatsApp (optional)
            </a>
            <span className="ml-auto text-xs text-wine/75">{pushStatus}</span>
          </section>

          <section className="grid grid-cols-3 gap-3 text-center">
            <div className="card !p-3"><p className="text-xs">Pending</p><p className="font-display text-2xl text-sindoor">{pendingCount}</p></div>
            <div className="card !p-3"><p className="text-xs">Overdue</p><p className="font-display text-2xl text-vermillion">{overdueCount}</p></div>
            <div className="card !p-3"><p className="text-xs">Done</p><p className="font-display text-2xl text-marigold">{doneCount}</p></div>
          </section>

          <section className="space-y-3">
            {roleTasks.length === 0 && (
              <div className="card text-sm text-wine/80">
                No tasks currently queued for {activeRoleMeta?.label}. New tasks appear automatically when events or surplus donations are scheduled.
              </div>
            )}
            {roleTasks.map(r => {
              const overdue = isReminderOverdue(r, now);
              return (
                <article key={r.id} className={`card !p-4 ${r.safetyLock ? "border-2 border-sindoor" : overdue ? "border-2 border-vermillion" : ""}`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex-1 min-w-[220px]">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {r.safetyLock && <span className="tag-ver flex items-center gap-1"><ShieldCheck size={12} /> SAFETY LOCK</span>}
                        {overdue && <span className="inline-flex items-center gap-1 rounded-full bg-vermillion px-2 py-0.5 font-semibold text-white"><AlertCircle size={12} /> OVERDUE</span>}
                        <span className={r.status === "done" ? "tag-ver" : "tag-est"}>{r.status.replace("_", " ")}</span>
                        <span className="text-wine/70">Due {new Date(r.dueAt).toLocaleString()}</span>
                      </div>
                      <h2 className="mt-1 font-display text-lg text-sindoor">{r.title}</h2>
                      <p className="mt-1 text-sm">{r.description}</p>
                      {r.helpNote && <p className="mt-1 text-xs font-semibold text-vermillion">Help note: {r.helpNote}</p>}
                    </div>

                    {!r.safetyLock && (
                      <div className="no-print flex flex-col gap-2 min-w-[180px]">
                        <div className="flex gap-2">
                          <button className="btn-primary !py-1.5 !px-3 text-xs" onClick={() => ackReminder(r.id, "done")}><CheckCircle2 size={13} /> Done</button>
                          <button className="btn-ghost !py-1.5 !px-3 text-xs" onClick={() => ackReminder(r.id, "need_help", notes[r.id])}><HelpCircle size={13} /> Need help</button>
                        </div>
                        <input
                          className="input !py-1 text-xs"
                          placeholder="Optional note if need help"
                          value={notes[r.id] ?? ""}
                          onChange={e => setNotes({ ...notes, [r.id]: e.target.value })}
                        />
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </section>
        </>
      )}
    </div>
  );
}
