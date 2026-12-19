"use client";
import { useMemo, useState } from "react";
import {
  ArrowRight, CheckCircle2, Droplets, FileUp, History, Leaf, Package,
  Plus, Search, Settings2, Sparkles, Trash2, Truck, Utensils, Wand2,
} from "lucide-react";
import {
  AuditDataStatus,
  calculatePlasticItemWeight,
  CateringStyle,
  createPlasticItemFromCatalogue,
  DecorStyle,
  generatePlasticRecommendations,
  ParsedInvoiceCandidate,
  parseInvoiceLines,
  PLASTIC_CATEGORIES,
  PlasticAuditItem,
  PlasticCategory,
  PlasticEntryMode,
  PlasticUnit,
  searchCatalogue,
  summarizePlasticAudit,
  SupplierDraftSubmission,
  WaterArrangement,
} from "@shared";
import { useWedding } from "@/lib/store";
import { call, hasApi } from "@/lib/api";
import { Counter, Field, Heading } from "@/components/ui";
import {
  AutoSavePill,
  CollapsibleDetails,
  CopyEventBar,
  ModeSwitch,
  QuantityStepper,
  SelectionCard,
  StatusBadge,
} from "@/components/quick/QuickControls";
import { Dharti } from "@/components/Characters";

type SubTab = "audit" | "catalogue" | "supplier" | "admin";

export default function PlasticAuditPage() {
  const {
    s,
    plasticAudit,
    plasticCatalogue,
    updatePlasticAudit,
    runPlasticQuickSetup,
    upsertPlasticItem,
    bulkAddPlasticItems,
    removePlasticItem,
    copyPlasticFromEvent,
    decidePlasticRecommendation,
    updateCatalogueWeightOverride,
    saveSupplierSubmission,
    say,
  } = useWedding();

  const [tab, setTab] = useState<SubTab>("audit");
  const [showSetup, setShowSetup] = useState(!plasticAudit.hasCompletedSetup && plasticAudit.items.length === 0);
  const [activeEventId, setActiveEventId] = useState<string>(s.events[0]?.id ?? "all");

  // Quick 5-question setup state
  const [setupGuests, setSetupGuests] = useState(plasticAudit.setup?.expectedGuests ?? s.wedding.guests);
  const [setupFns, setSetupFns] = useState(plasticAudit.setup?.functionsCount ?? Math.max(1, s.events.length));
  const [setupCatering, setSetupCatering] = useState<CateringStyle | undefined>(plasticAudit.setup?.cateringStyle ?? "buffet");
  const [setupWater, setSetupWater] = useState<WaterArrangement | undefined>(plasticAudit.setup?.waterArrangement ?? "bottled");
  const [setupDecor, setSetupDecor] = useState<DecorStyle | undefined>(plasticAudit.setup?.decorStyle ?? "mixed");
  const [setupStep, setSetupStep] = useState(0);

  // Catalogue search & bulk add
  const [catQuery, setCatQuery] = useState("");
  const [catFilter, setCatFilter] = useState<PlasticCategory | "all">("all");
  const [bulkSel, setBulkSel] = useState<Record<string, boolean>>({});
  const [bulkEventId, setBulkEventId] = useState<string>(s.events[0]?.id ?? "");

  // Supplier entry & invoice review
  const [supName, setSupName] = useState("");
  const [supRole, setSupRole] = useState<SupplierDraftSubmission["role"]>("caterer");
  const [supContact, setSupContact] = useState("");
  const [supItems, setSupItems] = useState<PlasticAuditItem[]>([]);
  const [rawInvoice, setRawInvoice] = useState("");
  const [invoiceNote, setInvoiceNote] = useState("");
  const [candidates, setCandidates] = useState<ParsedInvoiceCandidate[]>([]);

  // Admin edits
  const [adminEdits, setAdminEdits] = useState<Record<string, { weightG: string; sharePct: string; containsPlastic: boolean }>>({});
  // Selected alteration option inside each recommendation card
  const [selectedSwapOpt, setSelectedSwapOpt] = useState<Record<string, string>>({});

  const summary = useMemo(() => summarizePlasticAudit(plasticAudit, plasticCatalogue), [plasticAudit, plasticCatalogue]);
  const recommendations = useMemo(() => generatePlasticRecommendations(plasticAudit, plasticCatalogue), [plasticAudit, plasticCatalogue]);
  const filteredCatalogue = useMemo(() => searchCatalogue(catQuery, catFilter, plasticCatalogue), [catQuery, catFilter, plasticCatalogue]);

  const visibleItems = useMemo(() => {
    if (activeEventId === "all") return plasticAudit.items;
    return plasticAudit.items.filter(i => !i.eventId || i.eventId === activeEventId);
  }, [plasticAudit.items, activeEventId]);

  const recentItems = useMemo(() => {
    const ids = s.weddingMemory?.recentCatalogueIds ?? [];
    return ids.map(id => plasticCatalogue.find(c => c.id === id)).filter(Boolean).slice(0, 5);
  }, [s.weddingMemory?.recentCatalogueIds, plasticCatalogue]);

  const mode: PlasticEntryMode = plasticAudit.mode ?? "quick";
  const setMode = (m: PlasticEntryMode) => updatePlasticAudit(p => ({ ...p, mode: m }));

  const finishSetup = async () => {
    const skipped: string[] = [];
    if (!setupCatering) skipped.push("cateringStyle");
    if (!setupWater) skipped.push("waterArrangement");
    if (!setupDecor) skipped.push("decorStyle");
    await runPlasticQuickSetup({
      expectedGuests: Math.max(10, setupGuests),
      functionsCount: Math.max(1, setupFns),
      cateringStyle: setupCatering,
      waterArrangement: setupWater,
      decorStyle: setupDecor,
      skippedFields: skipped,
    });
    setShowSetup(false);
    setTab("audit");
  };

  const quickAddCatalogueItem = (catalogueId: string) => {
    const ref = plasticCatalogue.find(c => c.id === catalogueId);
    if (!ref) return;
    const remembered = s.weddingMemory?.lastQuantitiesByItem?.[catalogueId];
    const defaultQty = remembered?.quantity ?? Math.max(ref.suggestedStep, Math.round((s.wedding.guests * (ref.perGuestDefault ?? 0.5)) / 10) * 10 || 10);
    const evId = activeEventId === "all" ? s.events[0]?.id : activeEventId;
    const item = createPlasticItemFromCatalogue(ref, {
      quantity: defaultQty,
      unit: remembered?.unit ?? "unit",
      itemsPerContainer: remembered?.itemsPerContainer,
      eventId: evId,
      status: mode === "detailed" ? "recorded" : "estimated",
    });
    upsertPlasticItem(item);
    say("Malli", `Added ${ref.name} (estimated).`);
  };

  const addSelectedBulk = () => {
    const ids = Object.keys(bulkSel).filter(k => bulkSel[k]);
    if (ids.length === 0) return;
    const items = ids.map(id => {
      const ref = plasticCatalogue.find(c => c.id === id)!;
      const remembered = s.weddingMemory?.lastQuantitiesByItem?.[id];
      return createPlasticItemFromCatalogue(ref, {
        quantity: remembered?.quantity ?? Math.max(ref.suggestedStep, Math.round((s.wedding.guests * (ref.perGuestDefault ?? 0.4)) / 10) * 10 || 10),
        unit: remembered?.unit ?? "unit",
        eventId: bulkEventId || s.events[0]?.id,
        status: "estimated",
      });
    });
    bulkAddPlasticItems(items);
    setBulkSel({});
    setTab("audit");
  };

  const uploadEvidence = async (file: File | undefined, itemId?: string, kind: "photo" | "invoice" | "quotation" = "photo") => {
    if (!file) return;
    let key: string | undefined;
    if (hasApi()) {
      try {
        const res = await call("POST", "/uploads/plastic-evidence", {
          weddingId: s.wedding.id,
          contentType: file.type || "image/jpeg",
          kind,
        });
        await fetch(res.uploadUrl, { method: "PUT", headers: { "content-type": file.type || "image/jpeg" }, body: file });
        key = res.key;
      } catch {
        say("Malli", "Saved locally; S3 upload failed.");
      }
    }
    const ev = {
      id: `evd-${Date.now()}`,
      kind,
      fileName: file.name,
      contentType: file.type,
      key,
      url: hasApi() && key ? undefined : URL.createObjectURL(file),
      uploadedAt: new Date().toISOString(),
    };
    if (itemId) {
      const target = plasticAudit.items.find(i => i.id === itemId);
      if (target) upsertPlasticItem({ ...target, evidence: [...(target.evidence ?? []), ev] });
    } else {
      updatePlasticAudit(p => ({ ...p, evidence: [...(p.evidence ?? []), ev] }));
    }
    say("Malli", `${kind} attached (${hasApi() && key ? "private S3" : "local preview"}).`);
  };

  const parseInvoice = async () => {
    if (!rawInvoice.trim()) return;
    if (hasApi()) {
      try {
        const r = await call("POST", `/weddings/${s.wedding.id}/plastic/parse-invoice`, { rawText: rawInvoice });
        setCandidates(r.candidates ?? []);
        setInvoiceNote(r.note ?? "");
        return;
      } catch {}
    }
    setCandidates(parseInvoiceLines(rawInvoice, plasticCatalogue));
    setInvoiceNote("Draft lines parsed locally. Confirm material composition (plastic vs plastic-free) and unit weight before importing — nothing is auto-verified.");
  };

  const handleInvoiceFile = async (file?: File) => {
    if (!file) return;
    await uploadEvidence(file, undefined, "invoice");
    if (file.type.startsWith("text/") || file.name.endsWith(".csv") || file.name.endsWith(".txt")) {
      const text = await file.text();
      setRawInvoice(text);
      setCandidates(parseInvoiceLines(text, plasticCatalogue));
      setInvoiceNote(`Loaded "${file.name}". Review and confirm plastic composition & weights below.`);
    } else {
      setInvoiceNote(`Uploaded "${file.name}". Binary image/PDF OCR requires an external OCR service (e.g. Amazon Textract); paste line items below to extract draft rows for confirmation.`);
    }
  };

  const importConfirmedCandidates = () => {
    const confirmed = candidates.filter(c => c.confirmed);
    if (confirmed.length === 0) return;
    const imported: PlasticAuditItem[] = confirmed.map(c => ({
      id: `pl-inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      catalogueId: c.matchedCatalogueId ?? "disposable-bags",
      name: c.description,
      category: plasticCatalogue.find(p => p.id === c.matchedCatalogueId)?.category ?? "packaging",
      eventId: s.events[0]?.id,
      quantity: c.quantity,
      unit: c.unit,
      itemsPerContainer: c.itemsPerContainer,
      customWeightG: c.suggestedWeightG,
      containsPlastic: c.suggestedContainsPlastic,
      plasticSharePct: c.suggestedContainsPlastic ? c.suggestedPlasticSharePct : 0,
      materialType: c.materialType,
      status: "recorded",
      supplierName: supName || "Invoice import",
      notes: `Imported from invoice review (${c.rawLine})`,
      updatedAt: new Date().toISOString(),
    }));
    bulkAddPlasticItems(imported);
    setCandidates([]);
    setRawInvoice("");
    setTab("audit");
  };

  const submitSupplier = async (submitFinal: boolean) => {
    if (!supName.trim() || supItems.length === 0) return;
    await saveSupplierSubmission({
      id: `sup-${Date.now()}`,
      supplierName: supName.trim(),
      role: supRole,
      contact: supContact,
      eventId: s.events[0]?.id,
      items: supItems,
      status: submitFinal ? "submitted_for_review" : "draft",
      updatedAt: new Date().toISOString(),
    }, submitFinal);
    if (submitFinal) {
      bulkAddPlasticItems(supItems.map(i => ({ ...i, supplierName: supName.trim(), status: "recorded" })));
      setSupItems([]);
    }
  };

  const suggestionsFor = (item: PlasticAuditItem) => {
    const g = s.wedding.guests || 200;
    if (item.unit === "kg") return [1, 2, 5, 10];
    if (item.unit === "box") return [1, 2, 5, 10];
    if (item.unit === "packet") return [2, 5, 10, 20];
    return [0, Math.round(g * 0.5), g, Math.round(g * 1.5), g * 2].filter((v, i, arr) => arr.indexOf(v) === i);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Heading
          title="Plastic Waste Audit"
          sub="Plan your celebration materials in 1–2 minutes. Every weight is auto-calculated, and estimates stay clearly separate from verified audits."
        />
        <div className="flex flex-wrap items-center gap-2">
          <AutoSavePill savedAt={plasticAudit.draftSavedAt} />
          <button className="btn-ghost !py-1.5 text-xs" onClick={() => { setSetupStep(0); setShowSetup(true); }}>
            <Wand2 size={14} /> Quick Setup
          </button>
        </div>
      </div>

      {/* Summary KPI bar */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card !p-4">
          <p className="text-xs font-semibold text-wine/70">Estimated plastic footprint</p>
          <p className="font-display text-3xl text-sindoor"><Counter value={summary.totalPlasticWeightKg} decimals={1} suffix=" kg" /></p>
          <p className="mt-1 text-xs text-wine/75">~{summary.plasticCo2eKg} kg CO₂e (illustrative factor)</p>
        </div>
        <div className="card !p-4">
          <p className="text-xs font-semibold text-wine/70">By data confidence</p>
          <div className="mt-1.5 space-y-1 text-xs">
            <p><StatusBadge status="estimated" /> <b className="ml-1">{summary.estimatedPlasticKg} kg</b></p>
            <p><StatusBadge status="recorded" /> <b className="ml-1">{summary.recordedPlasticKg} kg</b></p>
            <p><StatusBadge status="verified" /> <b className="ml-1">{summary.verifiedPlasticKg} kg</b></p>
          </div>
        </div>
        <div className="card !p-4">
          <p className="text-xs font-semibold text-wine/70">Saved by adopted swaps</p>
          <p className="font-display text-3xl text-marigold"><Counter value={summary.adoptedSavingsKg} decimals={1} suffix=" kg" /></p>
          <p className="mt-1 text-xs text-wine/75">Updates live as you accept alternatives</p>
        </div>
        <div className="card !p-4">
          <p className="text-xs font-semibold text-wine/70">Items tracked</p>
          <p className="font-display text-3xl text-wine">{summary.totalItems}</p>
          <p className="mt-1 text-xs text-wine/75">{summary.totalUnits.toLocaleString("en-IN")} total units · {summary.totalMaterialWeightKg} kg material</p>
        </div>
      </section>

      {/* Mode Switch */}
      <ModeSwitch mode={mode} onChange={setMode} />

      {/* Sub-navigation */}
      <div role="tablist" className="flex flex-wrap gap-2">
        {[
          ["audit", "1. My Plastic Plan", Sparkles],
          ["catalogue", "2. Item Catalogue", Package],
          ["supplier", "3. Supplier & Invoice Import", Truck],
          ["admin", "Reference Weights (Admin)", Settings2],
        ].map(([k, label, Icon]: any) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition ${
              tab === k ? "bg-sindoor text-ivory" : "bg-peach text-wine hover:bg-turmeric/50"
            }`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* ---------- 5-QUESTION QUICK WEDDING SETUP ---------- */}
      {showSetup && (
        <section className="card border-2 border-marigold space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Dharti size={52} happy />
              <div>
                <h2 className="font-display text-2xl text-sindoor">Quick Wedding Setup</h2>
                <p className="text-xs text-wine/75">Question {setupStep + 1} of 5 · Takes under a minute · Optional steps can be skipped</p>
              </div>
            </div>
            <button className="text-xs underline text-wine/70" onClick={() => setShowSetup(false)}>Close</button>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-peach">
            <div className="h-full bg-vermillion transition-all" style={{ width: `${((setupStep + 1) / 5) * 100}%` }} />
          </div>

          {setupStep === 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-wine">1. Expected guest count</h3>
              <QuantityStepper
                value={setupGuests}
                onChange={setSetupGuests}
                step={25}
                min={10}
                suggestions={[100, 200, 350, 500, 800, 1200]}
                hint="Pre-filled from your wedding profile. Used only to suggest starting quantities."
              />
            </div>
          )}

          {setupStep === 1 && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-wine">2. Number of wedding functions</h3>
              <QuantityStepper
                value={setupFns}
                onChange={setSetupFns}
                step={1}
                min={1}
                suggestions={[1, 2, 3, 4, 5]}
                hint={`Your timeline currently has ${s.events.length} function(s).`}
              />
            </div>
          )}

          {setupStep === 2 && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-wine">3. Catering style (optional)</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectionCard selected={setupCatering === "buffet"} onClick={() => setSetupCatering("buffet")} title="Buffet" description="Self-serve counters & disposables" icon={<Utensils size={20} />} />
                <SelectionCard selected={setupCatering === "plated"} onClick={() => setSetupCatering("plated")} title="Plated" description="Mostly reusable seated service" icon={<Utensils size={20} />} />
                <SelectionCard selected={setupCatering === "mixed"} onClick={() => setSetupCatering("mixed")} title="Mixed" description="Plated meals + buffet snacks/chaat" icon={<Utensils size={20} />} />
              </div>
            </div>
          )}

          {setupStep === 3 && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-wine">4. Water arrangement (optional)</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectionCard selected={setupWater === "bottled"} onClick={() => setSetupWater("bottled")} title="Bottled water" description="250 ml / 500 ml single-use bottles" icon={<Droplets size={20} />} />
                <SelectionCard selected={setupWater === "dispensers"} onClick={() => setSetupWater("dispensers")} title="Dispensers" description="20L jars & refill stations" icon={<Droplets size={20} />} />
                <SelectionCard selected={setupWater === "both"} onClick={() => setSetupWater("both")} title="Both" description="Dispensers + limited bottles" icon={<Droplets size={20} />} />
              </div>
            </div>
          )}

          {setupStep === 4 && (
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-wine">5. Decoration style (optional)</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <SelectionCard selected={setupDecor === "mostly_reusable"} onClick={() => setSetupDecor("mostly_reusable")} title="Mostly reusable" description="Fresh flowers, drapes & wood props" icon={<Leaf size={20} />} />
                <SelectionCard selected={setupDecor === "mixed"} onClick={() => setSetupDecor("mixed")} title="Mixed" description="Some artificial flowers or props" icon={<Leaf size={20} />} />
                <SelectionCard selected={setupDecor === "mostly_disposable"} onClick={() => setSetupDecor("mostly_disposable")} title="Mostly disposable" description="Thermocol, balloons & artificial decor" icon={<Leaf size={20} />} />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button className="btn-ghost" disabled={setupStep === 0} onClick={() => setSetupStep(x => x - 1)}>Back</button>
            <div className="flex flex-wrap gap-2">
              {setupStep >= 2 && setupStep < 4 && (
                <button className="btn-ghost" onClick={() => {
                  if (setupStep === 2) setSetupCatering(undefined);
                  if (setupStep === 3) setSetupWater(undefined);
                  setSetupStep(x => x + 1);
                }}>Skip</button>
              )}
              {setupStep < 4 ? (
                <button className="btn-primary" onClick={() => setSetupStep(x => x + 1)}>
                  Next <ArrowRight size={16} />
                </button>
              ) : (
                <button className="btn-primary" onClick={finishSetup}>
                  <Sparkles size={16} /> Build my suggested list
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ---------- TAB 1: AUDIT INVENTORY + RECOMMENDATIONS ---------- */}
      {tab === "audit" && (
        <div className="space-y-6">
          {/* Smart recommendation cards (grouped so no duplicate/contradicting suggestions) */}
          {recommendations.length > 0 && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-sindoor">Thoughtful Swap Ideas</h2>
                <span className="tag-est">pick one option per card</span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {recommendations.map(rec => {
                  const activeOptId = selectedSwapOpt[rec.id] ?? rec.selectedOptionId ?? rec.options[0]?.id;
                  const activeOpt = rec.options.find(o => o.id === activeOptId) ?? rec.options[0];
                  const savedKg = +(rec.currentPlasticKg * ((activeOpt?.reductionPct ?? rec.reductionPct) / 100)).toFixed(2);
                  return (
                    <article key={rec.id} className={`card space-y-2.5 border-l-4 ${rec.decision === "adopted" ? "border-gold bg-ivory" : rec.decision === "kept" ? "border-peach opacity-85" : "border-marigold"}`}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold uppercase tracking-wide text-sindoor">{rec.groupTitle}</p>
                          <p className="font-bold text-wine">{rec.headline}</p>
                        </div>
                        {rec.decision === "adopted" && <span className="tag-ver shrink-0">Adopted</span>}
                        {rec.decision === "kept" && <span className="tag-est shrink-0">Kept</span>}
                      </div>

                      {rec.options.length > 0 && (
                        <div className="space-y-1.5" role="radiogroup" aria-label={`Swap options for ${rec.groupTitle}`}>
                          <p className="text-[11px] font-semibold text-wine/70">Choose what works best for your wedding:</p>
                          {rec.options.map(opt => {
                            const selected = opt.id === activeOpt?.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => setSelectedSwapOpt(p => ({ ...p, [rec.id]: opt.id }))}
                                className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                                  selected ? "border-vermillion bg-peach/50 font-semibold text-wine" : "border-gold/30 bg-white/80 text-wine/85 hover:bg-ivory"
                                }`}
                              >
                                <span className="flex items-center justify-between gap-2">
                                  <span>{opt.label}</span>
                                  <span className="shrink-0 rounded-full bg-turmeric/40 px-2 py-0.5 text-[10px] font-bold">−{opt.reductionPct}%</span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <ul className="ml-4 list-disc text-xs text-wine/80 space-y-0.5">
                        {(activeOpt?.benefits ?? rec.benefits).map(b => <li key={b}>{b}</li>)}
                      </ul>
                      <p className="text-xs font-semibold text-marigold">
                        You could avoid ~{savedKg} kg plastic ({activeOpt?.reductionPct ?? rec.reductionPct}% less) — estimate
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          className="btn-primary !py-1.5 !px-3.5 text-xs"
                          disabled={rec.decision === "adopted" && rec.selectedOptionId === activeOpt?.id}
                          onClick={() => decidePlasticRecommendation(rec, "adopted", activeOpt?.id)}
                        >
                          {rec.decision === "adopted" && rec.selectedOptionId === activeOpt?.id ? "Option adopted" : "Try this option"}
                        </button>
                        <button
                          className="btn-ghost !py-1.5 !px-3.5 text-xs"
                          onClick={() => decidePlasticRecommendation(rec, "kept", activeOpt?.id)}
                        >
                          Keep my plan
                        </button>
                        <button
                          className="btn-ghost !py-1.5 !px-3.5 text-xs"
                          onClick={() => {
                            const target = plasticAudit.items.find(i => rec.itemIds.includes(i.id));
                            if (target?.eventId) setActiveEventId(target.eventId);
                            document.getElementById(`item-${rec.itemIds[0]}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                          }}
                        >
                          Edit quantity
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Filter by wedding function + copy setup */}
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setActiveEventId("all")}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${activeEventId === "all" ? "bg-vermillion text-ivory" : "bg-peach text-wine"}`}
              >
                All functions ({plasticAudit.items.length})
              </button>
              {s.events.map(ev => (
                <button
                  key={ev.id}
                  onClick={() => setActiveEventId(ev.id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold ${activeEventId === ev.id ? "bg-vermillion text-ivory" : "bg-peach text-wine"}`}
                >
                  {ev.name}
                </button>
              ))}
            </div>
            {activeEventId !== "all" && (
              <CopyEventBar
                events={s.events}
                targetEventId={activeEventId}
                label="Use setup from"
                onCopy={fromId => copyPlasticFromEvent(fromId, activeEventId)}
              />
            )}
          </section>

          {/* Recently used strip */}
          {recentItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-wine/70">Recently used:</span>
              {recentItems.map(rc => rc && (
                <button key={rc.id} onClick={() => quickAddCatalogueItem(rc.id)} className="rounded-full border border-gold/50 bg-white px-3 py-1 font-semibold hover:bg-peach">
                  + {rc.name}
                </button>
              ))}
            </div>
          )}

          {/* Inventory cards */}
          <section className="space-y-3">
            {visibleItems.length === 0 && (
              <div className="card text-center space-y-3 py-10">
                <p className="font-display text-2xl text-sindoor">No items added yet</p>
                <p className="text-sm text-wine/80">Run the 5-question Quick Setup or pick items in bulk from the catalogue.</p>
                <div className="flex justify-center gap-2">
                  <button className="btn-primary" onClick={() => setShowSetup(true)}>Start Quick Setup</button>
                  <button className="btn-ghost" onClick={() => setTab("catalogue")}>Browse Catalogue</button>
                </div>
              </div>
            )}

            {visibleItems.map(item => {
              const ref = plasticCatalogue.find(c => c.id === item.catalogueId);
              const w = calculatePlasticItemWeight(item, plasticCatalogue);
              const evName = s.events.find(e => e.id === item.eventId)?.name;

              return (
                <article id={`item-${item.id}`} key={item.id} className="card space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl text-sindoor">{item.name}</h3>
                        <StatusBadge status={item.status} />
                        {!item.containsPlastic ? (
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-900">Plastic-free (0%)</span>
                        ) : item.plasticSharePct < 100 ? (
                          <span className="rounded-full bg-peach px-2 py-0.5 text-[11px] font-semibold text-wine">{item.plasticSharePct}% plastic liner</span>
                        ) : null}
                        {item.copiedFromEventId && <span className="text-[11px] text-wine/65">(copied draft)</span>}
                      </div>
                      <p className="text-xs text-wine/70">
                        {item.materialType} · {evName ?? "All functions"} · {w.weightPerUnitG} g/unit ({w.weightBasis})
                        {ref?.disposalRoute ? ` · ${ref.disposalRoute.replace(/_/g, " ")}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="font-display text-xl text-vermillion">{w.plasticWeightKg.toFixed(2)} kg</p>
                        <p className="text-[11px] text-wine/70">plastic ({w.totalWeightKg.toFixed(2)} kg total)</p>
                      </div>
                      <button aria-label={`Remove ${item.name}`} onClick={() => removePlasticItem(item.id)} className="rounded-full p-2 text-wine/60 hover:bg-peach hover:text-sindoor">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {/* One-tap quantity entry */}
                  <QuantityStepper
                    value={item.quantity}
                    onChange={q => upsertPlasticItem({ ...item, quantity: q })}
                    step={ref?.suggestedStep ?? 10}
                    unit={item.unit}
                    supportedUnits={ref?.supportedUnits ?? ["unit", "packet", "box", "kg"]}
                    onUnitChange={(u: PlasticUnit) => upsertPlasticItem({
                      ...item,
                      unit: u,
                      itemsPerContainer: u === "box" ? (ref?.defaultPerBox ?? 100) : u === "packet" ? (ref?.defaultPerPacket ?? 25) : undefined,
                    })}
                    itemsPerContainer={item.itemsPerContainer}
                    onItemsPerContainerChange={n => upsertPlasticItem({ ...item, itemsPerContainer: n })}
                    suggestions={suggestionsFor(item)}
                  />

                  <p className="text-[11px] text-wine/65">
                    Formula: Plastic kg = ({w.unitCount?.toLocaleString("en-IN") ?? "—"} units × {w.weightPerUnitG} g ÷ 1000) × {w.effectivePlasticSharePct}% = <b>{w.plasticWeightKg.toFixed(3)} kg</b>
                  </p>

                  {/* Detailed Audit / Expandable settings */}
                  <CollapsibleDetails title={mode === "detailed" ? "Detailed audit fields (supplier, actuals & evidence)" : "Edit details (weight, supplier, actuals)"} defaultOpen={mode === "detailed"}>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <Field label="Status">
                        <select className="input" value={item.status} onChange={e => upsertPlasticItem({ ...item, status: e.target.value as AuditDataStatus })}>
                          <option value="estimated">Estimated</option>
                          <option value="recorded">Recorded (actual entry)</option>
                          <option value="verified">Verified (evidence backed)</option>
                        </select>
                      </Field>
                      <Field label="Function">
                        <select className="input" value={item.eventId ?? ""} onChange={e => upsertPlasticItem({ ...item, eventId: e.target.value || undefined })}>
                          <option value="">All functions</option>
                          {s.events.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Unit weight override (g)">
                        <input type="number" step="0.5" min={0} className="input" placeholder={String(ref?.defaultWeightG ?? 10)} value={item.customWeightG ?? ""} onChange={e => upsertPlasticItem({ ...item, customWeightG: e.target.value === "" ? undefined : Number(e.target.value) })} />
                      </Field>
                      <Field label="Plastic share (%)">
                        <input type="number" min={0} max={100} className="input" value={item.containsPlastic ? item.plasticSharePct : 0} onChange={e => {
                          const v = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                          upsertPlasticItem({ ...item, plasticSharePct: v, containsPlastic: v > 0 });
                        }} />
                      </Field>
                      <Field label="Supplier name">
                        <input className="input" list="wedding-suppliers" placeholder="e.g. Sharma Caterers" value={item.supplierName ?? ""} onChange={e => upsertPlasticItem({ ...item, supplierName: e.target.value })} />
                      </Field>
                      <Field label="Actual purchased qty">
                        <input type="number" min={0} className="input" value={item.actualPurchasedQty ?? ""} onChange={e => upsertPlasticItem({ ...item, actualPurchasedQty: e.target.value === "" ? undefined : Number(e.target.value), status: e.target.value ? "recorded" : item.status })} />
                      </Field>
                      <Field label="Actual post-event waste (kg)">
                        <input type="number" step="0.1" min={0} className="input" value={item.actualWasteKg ?? ""} onChange={e => upsertPlasticItem({ ...item, actualWasteKg: e.target.value === "" ? undefined : Number(e.target.value) })} />
                      </Field>
                      <Field label="Attach photo / invoice">
                        <label className="btn-ghost w-full justify-center cursor-pointer !py-2 text-xs">
                          <FileUp size={14} /> Upload evidence
                          <input type="file" accept="image/*,.pdf" hidden onChange={e => uploadEvidence(e.target.files?.[0], item.id, "photo")} />
                        </label>
                      </Field>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-semibold">
                        <input type="checkbox" checked={item.containsPlastic} onChange={e => upsertPlasticItem({ ...item, containsPlastic: e.target.checked, plasticSharePct: e.target.checked ? (item.plasticSharePct || 100) : 0 })} />
                        Contains plastic
                      </label>
                      {(item.evidence ?? []).length > 0 && (
                        <span className="text-gold font-semibold">✓ {(item.evidence ?? []).length} evidence file(s) attached</span>
                      )}
                    </div>
                  </CollapsibleDetails>
                </article>
              );
            })}
          </section>

          <datalist id="wedding-suppliers">
            {(s.weddingMemory?.suppliers ?? []).map(sup => <option key={sup} value={sup} />)}
          </datalist>

          {/* Audit History */}
          {(plasticAudit.auditHistory ?? []).length > 0 && (
            <CollapsibleDetails title={`Audit history (${plasticAudit.auditHistory!.length} record${plasticAudit.auditHistory!.length === 1 ? "" : "s"})`}>
              <ul className="space-y-1.5 text-xs">
                {plasticAudit.auditHistory!.slice(0, 15).map(h => (
                  <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-2 border border-gold/25">
                    <span className="inline-flex items-center gap-1.5"><History size={12} className="text-gold" /> {h.summary}</span>
                    <span className="text-wine/60">{new Date(h.at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </CollapsibleDetails>
          )}
        </div>
      )}

      {/* ---------- TAB 2: SEARCHABLE CATALOGUE & BULK ADD ---------- */}
      {tab === "catalogue" && (
        <section className="space-y-4">
          <div className="card space-y-3">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search size={16} className="absolute left-3 top-3 text-wine/50" />
                <input
                  className="input pl-9"
                  placeholder="Search plates, 500 ml bottles, thermocol, areca, flex..."
                  value={catQuery}
                  onChange={e => setCatQuery(e.target.value)}
                />
              </div>
              <select className="input !w-auto" value={bulkEventId} onChange={e => setBulkEventId(e.target.value)}>
                {s.events.map(ev => <option key={ev.id} value={ev.id}>Add to: {ev.name}</option>)}
              </select>
              <button
                className="btn-primary"
                disabled={Object.values(bulkSel).filter(Boolean).length === 0}
                onClick={addSelectedBulk}
              >
                <Plus size={16} /> Add selected ({Object.values(bulkSel).filter(Boolean).length})
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setCatFilter("all")} className={`rounded-full px-3 py-1 text-xs font-semibold ${catFilter === "all" ? "bg-marigold text-white" : "bg-peach"}`}>All</button>
              {PLASTIC_CATEGORIES.map(c => (
                <button key={c.id} onClick={() => setCatFilter(c.id)} className={`rounded-full px-3 py-1 text-xs font-semibold ${catFilter === c.id ? "bg-marigold text-white" : "bg-peach"}`}>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {filteredCatalogue.map(item => (
              <label key={item.id} className={`card cursor-pointer space-y-2 transition ${bulkSel[item.id] ? "border-2 border-vermillion bg-peach/30" : ""}`}>
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-vermillion"
                    checked={!!bulkSel[item.id]}
                    onChange={e => setBulkSel(p => ({ ...p, [item.id]: e.target.checked }))}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-wine leading-snug">{item.name}</p>
                    <p className="text-[11px] uppercase tracking-wide text-sindoor">{item.category}</p>
                  </div>
                </div>
                <p className="text-xs text-wine/80">{item.materialType}</p>
                <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                  <span className="rounded-full bg-ivory border border-gold/40 px-2 py-0.5">{item.defaultWeightG} g / unit</span>
                  <span className={`rounded-full px-2 py-0.5 ${item.containsPlastic ? "bg-turmeric/40 text-wine" : "bg-green-100 text-green-900"}`}>
                    {item.containsPlastic ? `${item.plasticSharePct}% plastic` : "0% plastic (plastic-free)"}
                  </span>
                </div>
                {item.notes && <p className="text-[11px] text-wine/65">{item.notes}</p>}
                <button type="button" onClick={e => { e.preventDefault(); quickAddCatalogueItem(item.id); }} className="btn-ghost !py-1 !px-3 text-xs">
                  <Plus size={12} /> Quick add
                </button>
              </label>
            ))}
          </div>
        </section>
      )}

      {/* ---------- TAB 3: SUPPLIER ENTRY & INVOICE REVIEW ---------- */}
      {tab === "supplier" && (
        <div className="space-y-6">
          <section className="card space-y-4">
            <h2 className="font-display text-2xl text-sindoor">Simplified Supplier Material Entry</h2>
            <p className="text-sm text-wine/80">Share this screen with your caterer or decorator to enter materials in bulk, attach quotations/invoices, and save drafts anytime.</p>
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Supplier / vendor name"><input className="input" placeholder="e.g. Royal Banquet Caterers" value={supName} onChange={e => setSupName(e.target.value)} /></Field>
              <Field label="Role">
                <select className="input" value={supRole} onChange={e => setSupRole(e.target.value as any)}>
                  <option value="caterer">Caterer</option>
                  <option value="decorator">Decorator</option>
                  <option value="beverage">Beverage / water vendor</option>
                  <option value="other">Other supplier</option>
                </select>
              </Field>
              <Field label="Contact (optional)"><input className="input" placeholder="Phone or email" value={supContact} onChange={e => setSupContact(e.target.value)} /></Field>
            </div>

            <div className="flex flex-wrap gap-2">
              {plasticCatalogue.slice(0, 8).map(c => (
                <button
                  key={c.id}
                  className="btn-ghost !py-1 !px-3 text-xs"
                  onClick={() => setSupItems(prev => [...prev, createPlasticItemFromCatalogue(c, { quantity: 100, unit: "unit", status: "recorded", supplierName: supName })])}
                >
                  + {c.name.split(" (")[0]}
                </button>
              ))}
            </div>

            {supItems.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead><tr className="bg-peach"><th className="p-2">Item</th><th>Qty</th><th>Unit</th><th>Est. plastic</th><th></th></tr></thead>
                  <tbody>
                    {supItems.map(it => {
                      const w = calculatePlasticItemWeight(it, plasticCatalogue);
                      return (
                        <tr key={it.id} className="border-t border-gold/30">
                          <td className="p-2 font-semibold">{it.name}</td>
                          <td><input type="number" min={0} className="input !py-1 w-24" value={it.quantity} onChange={e => setSupItems(prev => prev.map(x => x.id === it.id ? { ...x, quantity: Number(e.target.value) || 0 } : x))} /></td>
                          <td>
                            <select className="input !py-1 w-24" value={it.unit} onChange={e => setSupItems(prev => prev.map(x => x.id === it.id ? { ...x, unit: e.target.value as PlasticUnit } : x))}>
                              <option value="unit">units</option><option value="packet">packets</option><option value="box">boxes</option><option value="kg">kg</option>
                            </select>
                          </td>
                          <td>{w.plasticWeightKg.toFixed(2)} kg</td>
                          <td><button onClick={() => setSupItems(prev => prev.filter(x => x.id !== it.id))}><Trash2 size={14} /></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost" disabled={!supName.trim() || supItems.length === 0} onClick={() => submitSupplier(false)}>Save draft &amp; continue later</button>
              <button className="btn-primary" disabled={!supName.trim() || supItems.length === 0} onClick={() => submitSupplier(true)}>Submit &amp; add to audit</button>
            </div>
          </section>

          {/* Invoice / Quotation Import + Review */}
          <section className="card space-y-3">
            <h2 className="font-display text-2xl text-sindoor">Import Invoice or Quotation (Review Required)</h2>
            <p className="text-xs text-wine/80">Extracted quantities are <b>never</b> automatically treated as verified plastic weights. Confirm material composition and item weights before importing.</p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-ghost cursor-pointer text-xs">
                <FileUp size={14} /> Upload invoice (CSV / TXT / PDF / Image)
                <input type="file" accept=".csv,.txt,.pdf,image/*" hidden onChange={e => handleInvoiceFile(e.target.files?.[0])} />
              </label>
            </div>
            <Field label="Or paste invoice / quotation lines (one per line: description, qty, unit)">
              <textarea
                rows={4}
                className="input font-mono text-xs"
                placeholder={"500 ml water bottles, 1200, units\nPaper cups PE lined, 2, boxes\nAreca leaf plates, 500, units\nFlex welcome banners, 3, pcs"}
                value={rawInvoice}
                onChange={e => setRawInvoice(e.target.value)}
              />
            </Field>
            <button className="btn-primary" onClick={parseInvoice}>Extract draft items for review</button>
            {invoiceNote && <p className="rounded-xl bg-turmeric/25 p-2.5 text-xs font-semibold text-wine">{invoiceNote}</p>}

            {candidates.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="font-bold text-sindoor">Review &amp; Confirm Extracted Items</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead><tr className="bg-peach"><th className="p-2">Confirm</th><th>Description</th><th>Qty</th><th>Unit</th><th>Weight (g)</th><th>Plastic?</th><th>% Plastic</th></tr></thead>
                    <tbody>
                      {candidates.map(c => (
                        <tr key={c.id} className="border-t border-gold/30">
                          <td className="p-2"><input type="checkbox" checked={c.confirmed} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, confirmed: e.target.checked } : x))} /></td>
                          <td><input className="input !py-1 text-xs" value={c.description} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, description: e.target.value } : x))} /></td>
                          <td><input type="number" className="input !py-1 text-xs w-20" value={c.quantity} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, quantity: Number(e.target.value) || 0 } : x))} /></td>
                          <td><select className="input !py-1 text-xs w-20" value={c.unit} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, unit: e.target.value as PlasticUnit } : x))}><option value="unit">unit</option><option value="packet">pkt</option><option value="box">box</option><option value="kg">kg</option></select></td>
                          <td><input type="number" step="0.5" className="input !py-1 text-xs w-16" value={c.suggestedWeightG} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, suggestedWeightG: Number(e.target.value) || 0 } : x))} /></td>
                          <td className="text-center"><input type="checkbox" checked={c.suggestedContainsPlastic} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, suggestedContainsPlastic: e.target.checked, suggestedPlasticSharePct: e.target.checked ? (x.suggestedPlasticSharePct || 100) : 0 } : x))} /></td>
                          <td><input type="number" min={0} max={100} className="input !py-1 text-xs w-16" value={c.suggestedContainsPlastic ? c.suggestedPlasticSharePct : 0} onChange={e => setCandidates(prev => prev.map(x => x.id === c.id ? { ...x, suggestedPlasticSharePct: Number(e.target.value) || 0 } : x))} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button className="btn-primary" disabled={!candidates.some(c => c.confirmed)} onClick={importConfirmedCandidates}>
                  <CheckCircle2 size={16} /> Import {candidates.filter(c => c.confirmed).length} confirmed item(s)
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ---------- TAB 4: ADMIN REFERENCE WEIGHTS ---------- */}
      {tab === "admin" && (
        <section className="card space-y-3">
          <h2 className="font-display text-2xl text-sindoor">Central Reference Weight Table (Admin)</h2>
          <p className="text-xs text-wine/80">Updates persist to DynamoDB (`CATALOGUE#PLASTIC`) when AWS is connected, or in local storage offline. All calculations pull from this single source of truth.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead><tr className="bg-peach"><th className="p-2">Item</th><th>Category</th><th>Weight (g)</th><th>Contains plastic</th><th>Plastic share (%)</th><th></th></tr></thead>
              <tbody>
                {plasticCatalogue.map(item => {
                  const ed = adminEdits[item.id] ?? {
                    weightG: String(item.defaultWeightG),
                    sharePct: String(item.plasticSharePct),
                    containsPlastic: item.containsPlastic,
                  };
                  return (
                    <tr key={item.id} className="border-t border-gold/30">
                      <td className="p-2 font-semibold">{item.name}</td>
                      <td>{item.category}</td>
                      <td><input type="number" step="0.5" className="input !py-1 text-xs w-20" value={ed.weightG} onChange={e => setAdminEdits(p => ({ ...p, [item.id]: { ...ed, weightG: e.target.value } }))} /></td>
                      <td><input type="checkbox" checked={ed.containsPlastic} onChange={e => setAdminEdits(p => ({ ...p, [item.id]: { ...ed, containsPlastic: e.target.checked, sharePct: e.target.checked ? (ed.sharePct === "0" ? "100" : ed.sharePct) : "0" } }))} /></td>
                      <td><input type="number" min={0} max={100} className="input !py-1 text-xs w-20" value={ed.containsPlastic ? ed.sharePct : "0"} onChange={e => setAdminEdits(p => ({ ...p, [item.id]: { ...ed, sharePct: e.target.value } }))} /></td>
                      <td>
                        <button
                          className="btn-ghost !py-1 !px-2.5 text-xs"
                          onClick={() => updateCatalogueWeightOverride(item.id, {
                            defaultWeightG: Number(ed.weightG) || item.defaultWeightG,
                            containsPlastic: ed.containsPlastic,
                            plasticSharePct: ed.containsPlastic ? Math.max(0, Math.min(100, Number(ed.sharePct) || 0)) : 0,
                          })}
                        >
                          Save
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
