"use client";
import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import {
  appendPlasticHistory, applyAutoSaplingThreshold, applyIntervention, applyPlasticRecommendationDecision,
  assertNotPlateWasteForDonation, canTransition, copyPlasticItemsForEvent,
  DEFAULT_PLASTIC_STATE, DEMO_NGOS, DEMO_STATE, Donation, DonationStatus,
  FoodEventOutcome, generateQuickSetupInventory, generateWeddingReminders,
  GreenMandapCertificate, InterventionStatus, issueGreenMandapCertificate,
  matchNgos, Ngo, parseIfsaDirectoryInput, PlasticAuditItem, PlasticAuditState,
  PlasticCatalogueItem, PlasticQuickSetup, PlasticRecommendation, PlateWasteRecord,
  ReminderStatus, resolveCatalogue, scorecard, setInterventionStatus, StaffReminder,
  SupplierDraftSubmission, SurplusListing, updateWeddingMemory, validateListing,
  WeddingState,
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
  // Plastic Audit & Smart Memory helpers
  plasticAudit: PlasticAuditState;
  plasticCatalogue: PlasticCatalogueItem[];
  updatePlasticAudit: (fn: (p: PlasticAuditState) => PlasticAuditState) => void;
  runPlasticQuickSetup: (setup: Omit<PlasticQuickSetup, "completedAt">, merge?: boolean) => Promise<void>;
  upsertPlasticItem: (item: PlasticAuditItem) => void;
  bulkAddPlasticItems: (items: PlasticAuditItem[]) => void;
  removePlasticItem: (id: string) => void;
  copyPlasticFromEvent: (fromEventId: string, toEventId: string) => Promise<number>;
  decidePlasticRecommendation: (rec: PlasticRecommendation, decision: "adopted" | "kept", selectedOptionId?: string) => void;
  updateCatalogueWeightOverride: (itemId: string, patch: Partial<Pick<PlasticCatalogueItem, "defaultWeightG" | "plasticSharePct" | "containsPlastic" | "materialType" | "defaultPerPacket" | "defaultPerBox" | "notes">>) => Promise<void>;
  saveSupplierSubmission: (sub: SupplierDraftSubmission, submitFinal?: boolean) => Promise<void>;
  setInterventionLifecycle: (id: string, status: InterventionStatus, meta?: { reason?: string; evidenceNote?: string; expectedPlasticSavedKg?: number; selectedOptionId?: string }) => void;
  issueCertificate: () => Promise<GreenMandapCertificate>;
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

  // Automatically add the Dharti Sankalp sapling ceremony when estimated footprint crosses the threshold
  useEffect(() => {
    if (!ready) return;
    const res = applyAutoSaplingThreshold(s);
    if (res.added) {
      setS(res.state);
      sync(res.state);
      say("Dharti", `Added a Dharti Sankalp sapling ceremony (${res.recommendedSaplings} saplings) to your timeline as a living legacy keepsake.`);
    }
  }, [ready, s.fireworks, s.lightingMode, s.food, s.plasticAudit, s.events]);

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

  const plasticAudit = useMemo<PlasticAuditState>(() => ({ ...DEFAULT_PLASTIC_STATE, ...(s.plasticAudit ?? {}) }), [s.plasticAudit]);
  const plasticCatalogue = useMemo(() => resolveCatalogue(plasticAudit.catalogueOverrides), [plasticAudit.catalogueOverrides]);

  const updatePlasticAudit: Ctx["updatePlasticAudit"] = fn => {
    set(p => {
      const current: PlasticAuditState = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const next = { ...fn(current), draftSavedAt: new Date().toISOString() };
      return { ...p, plasticAudit: next };
    });
  };

  const runPlasticQuickSetup: Ctx["runPlasticQuickSetup"] = async (setup, merge = false) => {
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/plastic/setup`, { ...setup, merge });
        if (r.plasticAudit) {
          setS(p => ({ ...p, plasticAudit: r.plasticAudit }));
          say("Malli", "Quick estimate ready! Figures are estimates — refine anytime.");
          return;
        }
      } catch {}
    }
    const generated = generateQuickSetupInventory(setup, plasticCatalogue, s.events[0]?.id);
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const next = appendPlasticHistory(
        {
          ...cur,
          mode: "quick",
          setup: generated.setup,
          items: merge ? [...cur.items, ...generated.items] : generated.items,
          hasCompletedSetup: true,
        },
        { action: "setup", summary: `Quick setup for ${generated.setup.expectedGuests} guests (${generated.items.length} suggested items)`, status: "estimated" }
      );
      return { ...p, plasticAudit: next };
    });
    say("Malli", `Suggested ${generated.items.length} common items as estimates. Swap or adjust anytime!`);
  };

  const upsertPlasticItem: Ctx["upsertPlasticItem"] = item => {
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const exists = cur.items.some(x => x.id === item.id);
      const nextItems = exists ? cur.items.map(x => x.id === item.id ? { ...item, updatedAt: new Date().toISOString() } : x) : [...cur.items, { ...item, updatedAt: new Date().toISOString() }];
      const next = appendPlasticHistory(
        { ...cur, items: nextItems },
        { action: exists ? "update" : "add", summary: `${exists ? "Updated" : "Added"} ${item.name} (${item.quantity} ${item.unit})`, status: item.status }
      );
      return { ...p, plasticAudit: next, weddingMemory: updateWeddingMemory(p.weddingMemory, item) };
    });
  };

  const bulkAddPlasticItems: Ctx["bulkAddPlasticItems"] = items => {
    if (items.length === 0) return;
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      let mem = p.weddingMemory;
      for (const it of items) mem = updateWeddingMemory(mem, it);
      const next = appendPlasticHistory(
        { ...cur, items: [...cur.items, ...items] },
        { action: "add", summary: `Added ${items.length} item(s) in bulk`, status: items[0].status }
      );
      return { ...p, plasticAudit: next, weddingMemory: mem };
    });
    say("Malli", `Added ${items.length} item(s) to your plastic audit.`);
  };

  const removePlasticItem: Ctx["removePlasticItem"] = id => {
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const target = cur.items.find(x => x.id === id);
      const next = appendPlasticHistory(
        { ...cur, items: cur.items.filter(x => x.id !== id) },
        { action: "remove", summary: `Removed ${target?.name ?? id}` }
      );
      return { ...p, plasticAudit: next };
    });
  };

  const copyPlasticFromEvent: Ctx["copyPlasticFromEvent"] = async (fromEventId, toEventId) => {
    if (fromEventId === toEventId) return 0;
    const copied = copyPlasticItemsForEvent(plasticAudit.items, fromEventId, toEventId);
    if (copied.length === 0) return 0;
    if (hasApi()) {
      try {
        await call("POST", `/weddings/${s.wedding.id}/plastic/copy-event`, { fromEventId, toEventId });
      } catch {}
    }
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const fromName = p.events.find(e => e.id === fromEventId)?.name ?? fromEventId;
      const toName = p.events.find(e => e.id === toEventId)?.name ?? toEventId;
      const next = appendPlasticHistory(
        { ...cur, items: [...cur.items, ...copied] },
        { action: "copy_event", summary: `Copied ${copied.length} draft item(s) from ${fromName} to ${toName} (marked estimated)`, status: "estimated" }
      );
      return { ...p, plasticAudit: next };
    });
    say("Malli", `Copied ${copied.length} items as estimates — please review quantities.`);
    return copied.length;
  };

  const decidePlasticRecommendation: Ctx["decidePlasticRecommendation"] = (rec, decision, selectedOptionId) => {
    const chosen = rec.options.find(o => o.id === (selectedOptionId ?? rec.selectedOptionId)) ?? rec.options[0];
    const estSaved = +(rec.currentPlasticKg * ((chosen?.reductionPct ?? rec.reductionPct) / 100)).toFixed(2);
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const applied = applyPlasticRecommendationDecision(cur, rec, decision, chosen?.id);
      const next = appendPlasticHistory(applied, {
        action: "decision",
        summary: `${decision === "adopted" ? "Adopted" : "Kept original for"}: ${chosen?.label ?? rec.suggestedAlternative}`,
      });
      return { ...p, plasticAudit: next };
    });
    say("Malli", decision === "adopted" ? `Lovely choice! That saves an estimated ${estSaved} kg of plastic.` : "Kept your original plan — you can tweak it anytime.");
  };

  const updateCatalogueWeightOverride: Ctx["updateCatalogueWeightOverride"] = async (itemId, patch) => {
    if (hasApi()) {
      try {
        await call("PUT", `/plastic/catalogue/${itemId}`, patch);
      } catch {}
    }
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const next = appendPlasticHistory(
        {
          ...cur,
          catalogueOverrides: {
            ...(cur.catalogueOverrides ?? {}),
            [itemId]: { ...(cur.catalogueOverrides?.[itemId] ?? {}), ...patch, updatedAt: new Date().toISOString() },
          },
        },
        { action: "admin_weight", summary: `Updated reference weight/composition for ${itemId}` }
      );
      return { ...p, plasticAudit: next };
    });
    say("Malli", "Reference catalogue updated.");
  };

  const saveSupplierSubmission: Ctx["saveSupplierSubmission"] = async (sub, submitFinal = false) => {
    const normalized: SupplierDraftSubmission = {
      ...sub,
      status: submitFinal ? "submitted_for_review" : "draft",
      updatedAt: new Date().toISOString(),
    };
    if (hasApi()) {
      try {
        await call("POST", `/weddings/${s.wedding.id}/plastic/supplier-submit`, { ...normalized, submitFinal });
      } catch {}
    }
    set(p => {
      const cur = { ...DEFAULT_PLASTIC_STATE, ...(p.plasticAudit ?? {}) };
      const prevSubs = (cur.supplierSubmissions ?? []).filter(x => x.id !== normalized.id);
      const next = appendPlasticHistory(
        { ...cur, supplierSubmissions: [...prevSubs, normalized] },
        { action: "supplier_import", summary: `${submitFinal ? "Submitted" : "Saved draft"} supplier sheet from ${normalized.supplierName} (${normalized.items.length} items)`, status: "recorded" }
      );
      return { ...p, plasticAudit: next };
    });
    say("Malli", submitFinal ? "Supplier sheet saved for review." : "Supplier draft saved locally.");
  };

  const setInterventionLifecycle: Ctx["setInterventionLifecycle"] = (id, status, meta) => {
    set(p => setInterventionStatus(p, id, status, meta));
    const msg = status === "accepted" ? "Accepted — projected impact updated." : status === "implemented" ? "Marked implemented — recorded/verified impact updated!" : "Marked declined (reversible anytime).";
    say("Malli", msg);
  };

  const issueCertificate: Ctx["issueCertificate"] = async () => {
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/certification/issue`);
        if (r.certificate) {
          setS(p => ({ ...p, certificates: r.certificates ?? [r.certificate, ...(p.certificates ?? [])] }));
          say("Dharti", `Your Green Mandap Keepsake (${r.certificate.certificateId}) is ready!`);
          return r.certificate as GreenMandapCertificate;
        }
      } catch {}
    }
    const cert = issueGreenMandapCertificate(s);
    set(p => ({ ...p, certificates: [cert, ...(p.certificates ?? []).filter(c => c.certificateId !== cert.certificateId)] }));
    say("Dharti", `Your Green Mandap Keepsake (${cert.certificateId}) is ready!`);
    return cert;
  };

  const v = useMemo(() => ({
    s, set, reset, toasts, say, apply, addListing, move,
    recordFoodOutcome, addPlateWaste, ngos, loadNgos, importIfsaNgos, upsertNgo,
    reminders, ackReminder, syncReminders,
    plasticAudit, plasticCatalogue, updatePlasticAudit, runPlasticQuickSetup,
    upsertPlasticItem, bulkAddPlasticItems, removePlasticItem, copyPlasticFromEvent,
    decidePlasticRecommendation, updateCatalogueWeightOverride, saveSupplierSubmission,
    setInterventionLifecycle, issueCertificate, ready,
  }), [s, toasts, ready, ngos, reminders, plasticAudit, plasticCatalogue]);

  return <C.Provider value={v}>{children}</C.Provider>;
}

function mergeNgoLists(prev: Ngo[], incoming: Ngo[]): Ngo[] {
  const map = new Map(prev.map(n => [n.id, n]));
  for (const n of incoming) map.set(n.id, n);
  return [...map.values()];
}
