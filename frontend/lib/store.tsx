"use client";
import { createContext, useContext, useEffect, useMemo, useReducer, useState, ReactNode } from "react";
import { applyIntervention, canTransition, DEMO_NGOS, DEMO_STATE, Donation, DonationStatus, matchNgos, scorecard, SurplusListing, validateListing, WeddingState, Activity } from "@shared";
import { call, hasApi } from "./api";

type Toast = { id: number; who: "Malli" | "Bijli" | "Annapurna" | "Dharti"; text: string };
interface Ctx {
  s: WeddingState; set: (fn: (s: WeddingState) => WeddingState) => void; reset: () => void;
  toasts: Toast[]; say: (who: Toast["who"], text: string) => void;
  apply: (id: string) => Promise<void>;
  addListing: (l: Omit<SurplusListing, "id" | "weddingId">) => Promise<{ ok: boolean; reasons?: string[] }>;
  move: (donationId: string, to: DonationStatus, extra?: { ngoId?: string; pickupTime?: string; collectedKg?: number }) => Promise<string | null>;
  ngos: typeof DEMO_NGOS; ready: boolean;
}
const C = createContext<Ctx>(null as any);
export const useWedding = () => useContext(C);
const KEY = "ecoriwaaz.state.v1";

export function WeddingProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<WeddingState>(DEMO_STATE);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  useEffect(() => { try { const r = localStorage.getItem(KEY); if (r) setS(JSON.parse(r)); } catch {} setReady(true); }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }, [s, ready]);
  const say: Ctx["say"] = (who, text) => { const id = Date.now() + Math.random(); setToasts(t => [...t, { id, who, text }]); setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4500); };

  // Best-effort sync of plan data to DynamoDB when the API is configured.
  const sync = (n: WeddingState) => { if (hasApi()) call("PUT", `/weddings/${n.wedding.id}`, n).catch(() => {}); };
  const set: Ctx["set"] = fn => setS(p => { const n = fn(p); sync(n); return n; });
  const reset = () => { setS(DEMO_STATE); if (hasApi()) call("POST", "/weddings", DEMO_STATE).catch(() => {}); };

  const apply: Ctx["apply"] = async id => {
    const before = scorecard(s).projected;
    let next = applyIntervention(s, id);
    if (hasApi()) { try { const r = await call("POST", `/weddings/${s.wedding.id}/interventions/apply`, { interventionId: id }); next = { ...r.state, listings: s.listings, donations: s.donations }; } catch {} }
    setS(next);
    const after = scorecard(next).projected;
    say(id === "smart_lighting" ? "Bijli" : id === "dharti_sankalp" ? "Dharti" : id.includes("food") || id === "pre_ngo" ? "Annapurna" : "Malli", `Projected score ${before} → ${after}. This is a plan; outcomes still need to be verified.`);
  };

  const addListing: Ctx["addListing"] = async l => {
    const listing: SurplusListing = { ...l, id: "l-" + Date.now(), weddingId: s.wedding.id };
    const v = validateListing(listing);
    if (!v.ok) return { ok: false, reasons: v.reasons };
    let donation: Donation = { id: "d-" + Date.now(), listingId: listing.id, weddingId: s.wedding.id, status: "LISTED", history: [{ status: "LISTED", at: new Date().toISOString(), by: "organiser" }] };
    if (hasApi()) { try { const r = await call("POST", `/weddings/${s.wedding.id}/listings`, l); donation = r.donation; Object.assign(listing, r.listing); } catch (e: any) { if (e.status === 422) return { ok: false, reasons: e.data.reasons }; } }
    setS(p => ({ ...p, listings: [...p.listings, listing], donations: [...p.donations, donation] }));
    const m = matchNgos(listing, DEMO_NGOS); say("Annapurna", `Listed. ${m.length} matching NGO${m.length === 1 ? "" : "s"} can see it. Nothing counts as donated until handover.`);
    return { ok: true };
  };

  const move: Ctx["move"] = async (id, to, extra = {}) => {
    const d = s.donations.find(x => x.id === id); if (!d) return "Donation not found";
    if (!canTransition(d.status, to)) return `Cannot move from ${d.status} to ${to}`;
    if (to === "COLLECTED" && !((extra.collectedKg ?? 0) > 0)) return "Enter the actual collected quantity";
    if (to === "PICKUP_SCHEDULED" && !extra.pickupTime) return "Choose a pickup time";
    if (hasApi()) { try { await call("POST", `/weddings/${s.wedding.id}/donations/${id}/transition`, { to, ...extra, by: extra.ngoId ?? "ngo" }); } catch (e: any) { return e.message; } }
    setS(p => ({ ...p, donations: p.donations.map(x => x.id !== id ? x : { ...x, ...extra, status: to, history: [...x.history, { status: to, at: new Date().toISOString(), by: extra.ngoId ?? x.ngoId ?? "organiser" }] }) }));
    if (to === "COMPLETED") say("Annapurna", "Donation completed and recorded. Thank you!");
    return null;
  };

  const v = useMemo(() => ({ s, set, reset, toasts, say, apply, addListing, move, ngos: DEMO_NGOS, ready }), [s, toasts, ready]);
  return <C.Provider value={v}>{children}</C.Provider>;
}
