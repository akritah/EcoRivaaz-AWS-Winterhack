"use client";
import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import {
  applyIntervention, assertNotPlateWasteForDonation, canTransition, DEMO_NGOS, DEMO_STATE,
  Donation, DonationStatus, FoodEventOutcome, generateWeddingReminders, matchNgos, Ngo,
  parseIfsaDirectoryInput, PlateWasteRecord, ReminderStatus, scorecard, StaffReminder,
  SurplusListing, validateListing, WeddingState,
} from "@shared";
import { call, hasApi } from "./api";

type Toast = { id: number; who: "Malli" | "Bijli" | "Annapurna" | "Dharti"; text: string };
interface Ctx {
  s: WeddingState; set: (fn: (s: WeddingState) => WeddingState) => void; reset: () => void;
  toasts: Toast[]; say: (who: Toast["who"], text: string) => void;
  apply: (id: string) => Promise<void>;
  addListing: (l: Omit<SurplusListing, "id" | "weddingId">) => Promise<{ ok: boolean; reasons?: string[] }>;
  move: (donationId: string, to: DonationStatus, extra?: { ngoId?: string; pickupTime?: string; suggestedPickupTime?: string; collectedKg?: number; note?: string }) => Promise<string | null>;
  recordFoodOutcome: (o: Omit<FoodEventOutcome, "id" | "recordedAt">) => Promise<void>;
  addPlateWaste: (w: Omit<PlateWasteRecord, "id" | "recordedAt">) => Promise<void>;
  ngos: Ngo[];
  loadNgos: (city?: string) => Promise<void>;
  importIfsaNgos: (raw: string) => Promise<{ ok: boolean; count: number; error?: string }>;
  upsertNgo: (ngo: Ngo) => Promise<void>;
  reminders: StaffReminder[];
  ackReminder: (id: string, status: ReminderStatus, note?: string) => Promise<void>;
  syncReminders: () => Promise<number>;
  ready: boolean;
}
const C = createContext<Ctx>(null as any);
export const useWedding = () => useContext(C);
const KEY = "ecoriwaaz.state.v1";
const NGO_KEY = "ecoriwaaz.ngos.v1";

export function WeddingProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<WeddingState>(DEMO_STATE);
  const [ngos, setNgos] = useState<Ngo[]>(DEMO_NGOS.map(n => ({ ...n, source: "demo" })));
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    try {
      const r = localStorage.getItem(KEY);
      if (r) setS(JSON.parse(r));
      const nr = localStorage.getItem(NGO_KEY);
      if (nr) setNgos(JSON.parse(nr));
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, [s, ready]);
  useEffect(() => { if (ready) try { localStorage.setItem(NGO_KEY, JSON.stringify(ngos)); } catch {} }, [ngos, ready]);

  useEffect(() => {
    if (!ready || !hasApi()) return;
    call<Ngo[]>("GET", `/ngos?city=${encodeURIComponent(s.wedding.city)}&includeDemo=true`)
      .then(list => { if (Array.isArray(list) && list.length > 0) setNgos(prev => mergeNgoLists(prev, list)); })
      .catch(() => {});
  }, [ready, s.wedding.city]);

  const say: Ctx["say"] = (who, text) => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, who, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500);
  };

  const sync = (n: WeddingState) => { if (hasApi()) call("PUT", `/weddings/${n.wedding.id}`, n).catch(() => {}); };
  const set: Ctx["set"] = fn => setS(p => { const n = fn(p); sync(n); return n; });
  const reset = () => { setS(DEMO_STATE); if (hasApi()) call("POST", "/weddings", DEMO_STATE).catch(() => {}); };

  const apply: Ctx["apply"] = async id => {
    const before = scorecard(s).projected;
    let next = applyIntervention(s, id);
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/interventions/apply`, { interventionId: id });
        next = { ...r.state, listings: s.listings, donations: s.donations };
      } catch {}
    }
    setS(next);
    const after = scorecard(next).projected;
    say(id === "smart_lighting" ? "Bijli" : id === "dharti_sankalp" ? "Dharti" : id.includes("food") || id === "pre_ngo" ? "Annapurna" : "Malli", `Projected score ${before} → ${after}. This is a plan; outcomes still need to be verified.`);
  };

  const addListing: Ctx["addListing"] = async l => {
    const seg = assertNotPlateWasteForDonation(l as any);
    if (!seg.ok) return { ok: false, reasons: [seg.reason!] };
    const listing: SurplusListing = { ...l, id: "l-" + Date.now(), weddingId: s.wedding.id };
    const v = validateListing(listing);
    if (!v.ok) return { ok: false, reasons: v.reasons };
    let donation: Donation = { id: "d-" + Date.now(), listingId: listing.id, weddingId: s.wedding.id, status: "LISTED", history: [{ status: "LISTED", at: new Date().toISOString(), by: l.declarationBy ?? "organiser" }] };
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/listings`, l);
        donation = r.donation; Object.assign(listing, r.listing);
      } catch (e: any) { if (e.status === 422) return { ok: false, reasons: e.data.reasons }; }
    }
    setS(p => ({ ...p, listings: [...p.listings, listing], donations: [...p.donations, donation] }));
    const m = matchNgos(listing, ngos);
    say("Annapurna", `Listed. ${m.length} matching partner${m.length === 1 ? "" : "s"} can see it. Nothing counts as donated until handover.`);
    return { ok: true };
  };

  const move: Ctx["move"] = async (id, to, extra = {}) => {
    const d = s.donations.find(x => x.id === id); if (!d) return "Donation not found";
    if (!canTransition(d.status, to)) return `Cannot move from ${d.status} to ${to}`;
    if (to === "COLLECTED" && !((extra.collectedKg ?? 0) > 0)) return "Enter the actual collected quantity";
    if (to === "PICKUP_SCHEDULED" && !extra.pickupTime) return "Choose a pickup time";
    if (to === "TIME_SUGGESTED" && !extra.suggestedPickupTime) return "Choose a suggested pickup time";
    if (hasApi()) {
      try { await call("POST", `/weddings/${s.wedding.id}/donations/${id}/transition`, { to, ...extra, by: extra.ngoId ?? "ngo" }); }
      catch (e: any) { return e.message; }
    }
    setS(p => ({
      ...p,
      donations: p.donations.map(x => x.id !== id ? x : {
        ...x, ...extra, status: to,
        history: [...x.history, { status: to, at: new Date().toISOString(), by: extra.ngoId ?? x.ngoId ?? "organiser", note: extra.note }],
      }),
    }));
    if (to === "COMPLETED") say("Annapurna", "Donation completed and recorded. Thank you!");
    if (to === "TIME_SUGGESTED") say("Annapurna", "Alternative pickup time suggested to the organiser.");
    return null;
  };

  const recordFoodOutcome: Ctx["recordFoodOutcome"] = async o => {
    const entry: FoodEventOutcome = { ...o, id: "fo-" + Date.now(), recordedAt: new Date().toISOString() };
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/food-outcomes`, o);
        if (Array.isArray(r.outcomes)) { setS(p => ({ ...p, foodOutcomes: r.outcomes })); say("Annapurna", "Actual leftovers recorded; Random Forest prediction updated."); return; }
      } catch {}
    }
    set(p => ({ ...p, foodOutcomes: [...(p.foodOutcomes ?? []), entry] }));
    say("Annapurna", "Actual leftovers recorded; Random Forest prediction updated.");
  };

  const addPlateWaste: Ctx["addPlateWaste"] = async w => {
    const entry: PlateWasteRecord = { ...w, id: "pw-" + Date.now(), recordedAt: new Date().toISOString() };
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/plate-waste`, w);
        if (Array.isArray(r.plateWaste)) { setS(p => ({ ...p, plateWaste: r.plateWaste })); say("Annapurna", "Plate waste recorded separately (excluded from NGO rescue)."); return; }
      } catch {}
    }
    set(p => ({ ...p, plateWaste: [...(p.plateWaste ?? []), entry] }));
    say("Annapurna", "Plate waste recorded separately (excluded from NGO rescue).");
  };

  const loadNgos: Ctx["loadNgos"] = async (city = s.wedding.city) => {
    if (!hasApi() || !city.trim()) return;
    try {
      const list = await call<Ngo[]>("GET", `/ngos?city=${encodeURIComponent(city.trim())}&includeDemo=true`);
      if (Array.isArray(list)) setNgos(prev => mergeNgoLists(prev, list));
    } catch {}
  };

  const importIfsaNgos: Ctx["importIfsaNgos"] = async raw => {
    const parsed = parseIfsaDirectoryInput(raw);
    if (parsed.length === 0) return { ok: false, count: 0, error: "No valid rows found (need at least organisation name and city)." };
    if (hasApi()) {
      try { await call("POST", "/ngos/import", { ngos: parsed }); } catch {}
    }
    setNgos(prev => mergeNgoLists(prev, parsed));
    say("Annapurna", `Imported ${parsed.length} IFSA directory listing(s). Check availability before requesting pickup.`);
    return { ok: true, count: parsed.length };
  };

  const upsertNgo: Ctx["upsertNgo"] = async ngo => {
    if (hasApi()) {
      try { await call("PUT", `/ngos/${ngo.id}`, ngo); } catch {}
    }
    setNgos(prev => mergeNgoLists(prev, [ngo]));
    say("Annapurna", `${ngo.name} saved.`);
  };

  const reminders = useMemo(() => generateWeddingReminders(s), [s]);

  const ackReminder: Ctx["ackReminder"] = async (id, status, note) => {
    const updated = reminders.map(r => r.id !== id ? r : {
      ...r, status, acknowledgedAt: new Date().toISOString(), acknowledgedBy: r.role, helpNote: note,
    });
    if (hasApi()) {
      try { await call("POST", `/weddings/${s.wedding.id}/reminders/${id}/ack`, { status, note }); } catch {}
    }
    set(p => ({ ...p, reminders: updated }));
    if (status === "need_help") say("Malli", "Help alert flagged for the coordinator.");
  };

  const syncReminders: Ctx["syncReminders"] = async () => {
    const next = generateWeddingReminders(s);
    if (hasApi()) {
      try { await call("POST", `/weddings/${s.wedding.id}/reminders/sync`); } catch {}
    }
    set(p => ({ ...p, reminders: next }));
    return next.length;
  };

  const v = useMemo(() => ({
    s, set, reset, toasts, say, apply, addListing, move,
    recordFoodOutcome, addPlateWaste, ngos, loadNgos, importIfsaNgos, upsertNgo,
    reminders, ackReminder, syncReminders, ready,
  }), [s, toasts, ready, ngos, reminders]);

  return <C.Provider value={v}>{children}</C.Provider>;
}

function mergeNgoLists(prev: Ngo[], incoming: Ngo[]): Ngo[] {
  const map = new Map(prev.map(n => [n.id, n]));
  for (const n of incoming) map.set(n.id, n);
  return [...map.values()];
}
