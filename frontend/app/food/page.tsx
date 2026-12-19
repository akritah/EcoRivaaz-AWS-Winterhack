"use client";
import { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { AlertTriangle, CheckCircle2, Lock, ShieldAlert } from "lucide-react";
import {
  analyzePlateWaste, CuisineType, EventCategory, FSSAI_REGULATION_NOTE, FSSAI_SAFETY_WORKFLOW,
  IFSA_DISCLAIMER, matchNgos, planFood, portionsFromKg, predictFoodSurplusMl, SAFETY_CHECKS,
  SurplusListing, validateListing,
} from "@shared";
import { useWedding } from "@/lib/store";
import { Field, Heading } from "@/components/ui";
import { Annapurna } from "@/components/Characters";
import { CollapsibleDetails, QuantityStepper, SelectionCard } from "@/components/quick/QuickControls";

type Tab = "ml" | "rescue" | "plate";

export default function Food() {
  const { s, set, addListing, ngos, move, recordFoodOutcome, addPlateWaste } = useWedding();
  const [tab, setTab] = useState<Tab>("ml");
  const f = s.food;
  const plan = planFood(f);
  const ml = useMemo(() => predictFoodSurplusMl(f, s.foodOutcomes ?? []), [f, s.foodOutcomes]);
  const upF = (k: string, v: any) => set(p => ({ ...p, food: { ...p.food, [k]: v } }));

  // Post-event actual leftover recording state
  const [outForm, setOutForm] = useState({
    eventId: s.events.find(e => e.catering)?.id ?? s.events[0]?.id ?? "",
    preparedKg: String(ml.plannedPrepKg || 100),
    actualSurplusKg: "18",
    notes: "",
  });

  // FSSAI-aligned 5-step surplus workflow state
  const [wfStep, setWfStep] = useState(1);
  const [form, setForm] = useState({
    eventId: s.events.find(e => e.catering)?.id ?? "",
    food: "Dal makhani",
    quantityKg: 20,
    diet: "veg" as "veg" | "nonveg",
    foodSource: `${s.wedding.venue} main kitchen`,
    catererName: "Venue catering partner",
    preparedAt: new Date(Date.now() - 3600e3).toISOString().slice(0, 16),
    useByDeadline: new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 16),
    pickupDeadline: new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 16),
    storage: "hot_held" as "hot_held" | "chilled" | "room_temp",
    tempCelsius: "65",
    tempHistory: "Hot-held in covered bain-marie above 60°C since service close",
    packaging: "Clean food-grade lidded SS / polycarbonate tubs",
    transportArrangement: "Covered dedicated food transport van (NGO / organiser)",
    allergens: "Dairy (ghee, cream); no nuts",
    pickupLocation: "Venue service gate",
    contact: "Banquet manager",
    checklist: Object.fromEntries(SAFETY_CHECKS.map(c => [c.key, false])) as Record<string, boolean>,
    declarationAccepted: false,
    declarationBy: "",
  });
  const [errs, setErrs] = useState<string[]>([]);

  const draft = {
    ...form,
    id: "x",
    weddingId: s.wedding.id,
    city: s.wedding.city,
    workflowVersion: "fssai" as const,
    tempCelsius: form.tempCelsius ? Number(form.tempCelsius) : undefined,
    preparedAt: new Date(form.preparedAt).toISOString(),
    useByDeadline: new Date(form.useByDeadline).toISOString(),
    pickupDeadline: new Date(form.pickupDeadline).toISOString(),
  } as SurplusListing;

  const safetyCheck = validateListing(draft);
  const preview = matchNgos(draft, ngos);

  const submit = async () => {
    const r = await addListing({ ...draft } as any);
    setErrs(r.ok ? [] : r.reasons ?? []);
  };

  // Guest plate waste form state (strictly isolated from donation)
  const [pwForm, setPwForm] = useState({
    eventId: s.events.find(e => e.catering)?.id ?? s.events[0]?.id ?? "",
    mealType: f.mealType,
    dishName: "Paneer / curry gravy",
    wasteKg: "6.5",
    measurementMethod: "weighed" as "weighed" | "estimated",
    notes: "",
  });
  const pwInsights = useMemo(() => analyzePlateWaste(s.plateWaste ?? [], s.events), [s.plateWaste, s.events]);
  const mine = s.donations.map(d => ({ d, l: s.listings.find(l => l.id === d.listingId)! }));

  return (
    <div className="space-y-6">
      <Heading
        title="Food planning, safety & waste prevention"
        sub="Random Forest surplus forecasting, FSSAI-aligned rescue workflow, and segregated guest plate-waste tracking."
      />

      <div role="tablist" className="flex flex-wrap gap-2">
        {[
          ["ml", "1. ML Surplus Predictor"],
          ["rescue", "2. FSSAI Surplus Rescue"],
          ["plate", "3. Guest Plate Waste"],
        ].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k as Tab)}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${tab === k ? "bg-vermillion text-ivory" : "bg-peach text-wine hover:bg-turmeric/40"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "ml" && (
        <div className="space-y-6">
          {/* Quick Food Setup Card */}
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <Annapurna size={52} />
                <div>
                  <h2 className="font-display text-2xl text-sindoor">Quick meal setup</h2>
                  <p className="text-xs text-wine/75">Pick guest count and meal type — quantities auto-suggest from your wedding menu.</p>
                </div>
              </div>
              <span className="tag-est">Donation &amp; plate waste kept separate</span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <QuantityStepper
                label="Expected guests for this meal"
                value={f.expectedAttendance ?? f.guests}
                step={25}
                min={10}
                suggestions={[100, 200, 350, 500, 800]}
                onChange={n => upF("expectedAttendance", n)}
              />
              <div className="space-y-2">
                <p className="text-xs font-semibold text-wine/80">Meal type</p>
                <div className="grid grid-cols-3 gap-2">
                  {(["lunch", "dinner", "snacks"] as const).map(m => (
                    <SelectionCard key={m} selected={f.mealType === m} onClick={() => upF("mealType", m)} title={m[0].toUpperCase() + m.slice(1)} />
                  ))}
                </div>
              </div>
            </div>

            <CollapsibleDetails title="Edit detailed model settings (RSVP, cuisine, dishes & service style)">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Field label="Actual RSVP count"><input type="number" className="input" value={f.actualRsvpCount ?? Math.round((f.expectedAttendance ?? f.guests) * f.rsvpRate)} onChange={e => upF("actualRsvpCount", +e.target.value)} /></Field>
                <Field label="Cuisine">
                  <select className="input" value={f.cuisine ?? "north_indian"} onChange={e => upF("cuisine", e.target.value as CuisineType)}>
                    <option value="north_indian">North Indian</option>
                    <option value="south_indian">South Indian</option>
                    <option value="multi_cuisine">Multi-cuisine</option>
                    <option value="chaat_street">Chaat &amp; street</option>
                    <option value="jain_satvik">Jain / Satvik</option>
                  </select>
                </Field>
                <Field label="Number of dishes"><input type="number" min={1} className="input" value={f.dishes} onChange={e => upF("dishes", +e.target.value)} /></Field>
                <Field label="Service style"><select className="input" value={f.style} onChange={e => upF("style", e.target.value)}><option value="buffet">Buffet</option><option value="plated">Plated</option><option value="live_counters">Live counters</option></select></Field>
                <Field label="Event type">
                  <select className="input" value={f.eventType ?? "general"} onChange={e => upF("eventType", e.target.value as EventCategory)}>
                    <option value="general">General wedding meal</option>
                    <option value="haldi">Haldi</option>
                    <option value="mehendi">Mehendi</option>
                    <option value="sangeet">Sangeet</option>
                    <option value="pheras">Pheras</option>
                    <option value="reception">Reception</option>
                  </select>
                </Field>
                <Field label="Planned servings"><input type="number" className="input" value={f.plannedServings} onChange={e => upF("plannedServings", +e.target.value)} /></Field>
              </div>
            </CollapsibleDetails>
          </section>

          <div className={`card border-l-4 ${ml.insufficientRealData ? "border-marigold" : "border-gold"}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={ml.insufficientRealData ? "tag-est" : "tag-ver"}>
                {ml.modelType} · {ml.insufficientRealData ? "Baseline + Sample Priors" : "Calibrated"}
              </span>
              <span className="text-xs text-wine/80">
                Real recorded events: <b>{ml.realTrainingSamples}</b> · Sample reference priors: <b>{ml.syntheticTrainingSamples}</b>
              </span>
            </div>
            <p className="mt-2 text-sm">{ml.uncertaintyNote}</p>
          </div>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="card space-y-3">
              <h2 className="font-display text-2xl text-sindoor">Quick surplus recording (kg)</h2>
              <p className="text-xs text-wine/75">Untouched kitchen surplus for NGO rescue. Plate leftovers are tracked separately in tab 3.</p>
              <Field label="Event">
                <select className="input" value={outForm.eventId} onChange={e => setOutForm({ ...outForm, eventId: e.target.value })}>
                  {s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </Field>
              <QuantityStepper
                label="Untouched surplus (kg)"
                value={Number(outForm.actualSurplusKg) || 0}
                step={2}
                suggestions={[0, 5, 10, 20, 35]}
                onChange={n => setOutForm({ ...outForm, actualSurplusKg: String(n) })}
              />
              <button
                className="btn-primary"
                onClick={() => recordFoodOutcome({
                  eventId: outForm.eventId,
                  mealType: f.mealType,
                  cuisine: f.cuisine ?? "north_indian",
                  eventType: f.eventType ?? "general",
                  expectedAttendance: f.expectedAttendance ?? f.guests,
                  actualRsvpCount: f.actualRsvpCount ?? Math.round(f.guests * f.rsvpRate),
                  dishes: f.dishes,
                  style: f.style,
                  preparedKg: Number(outForm.preparedKg) || ml.plannedPrepKg || 100,
                  actualSurplusKg: Math.max(0, Number(outForm.actualSurplusKg) || 0),
                  notes: outForm.notes,
                })}
              >
                Save untouched surplus
              </button>
            </div>

            <div className="card space-y-3">
              <h2 className="font-display text-2xl text-sindoor">Prediction <span className="tag-est">estimate</span></h2>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="card-inner">
                  <p className="text-xs text-wine/70">Recommended prep</p>
                  <p className="font-display text-2xl text-sindoor">{ml.recommendedPrepKg} kg</p>
                </div>
                <div className="card-inner">
                  <p className="text-xs text-wine/70">Predicted surplus</p>
                  <p className="font-display text-2xl text-vermillion">{ml.predictedSurplusKg} kg</p>
                </div>
                <div className="card-inner">
                  <p className="text-xs text-wine/70">Uncertainty range</p>
                  <p className="font-semibold text-sm">{ml.confidenceRangeKg[0]}–{ml.confidenceRangeKg[1]} kg</p>
                </div>
              </div>
              <p className="text-sm">Planned preparation: <b>{ml.plannedPrepKg} kg</b> ({f.plannedServings} servings) vs baseline heuristic <b>{plan.required} servings</b>.</p>
              <ul className="space-y-1 text-xs">
                {ml.topDrivers.map(d => <li key={d.factor} className="card-inner !p-2"><b>{d.factor}:</b> {d.impact}</li>)}
              </ul>
              <div className="text-xs">
                <p className="font-semibold">Batch-wise buffet refills</p>
                <ol className="ml-5 list-decimal">{plan.batches.map(b => <li key={b.batch}>{b.pct}% ({Math.round(plan.required * b.pct / 100)} servings): {b.note}</li>)}</ol>
              </div>
              <button className="btn-primary" onClick={() => upF("plannedServings", Math.ceil((ml.recommendedPrepKg * 1000) / 350))}>
                Apply recommended prep ({ml.recommendedPrepKg} kg)
              </button>
            </div>
          </section>

          <section className="card">
            <h2 className="font-display text-2xl text-sindoor">Dish-wise preparation &amp; surplus estimate</h2>
            <p className="text-xs text-wine/70 mb-3">Estimated split by cuisine share or historical recorded dish leftovers (clearly marked as estimates).</p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead><tr className="bg-peach"><th className="p-2">Dish group</th><th>Category</th><th>Planned (kg)</th><th>Recommended (kg)</th><th>Est. surplus (kg)</th><th>Basis</th></tr></thead>
                <tbody>
                  {ml.dishEstimates.map(d => (
                    <tr key={d.dish} className="border-t border-gold/30">
                      <td className="p-2 font-semibold">{d.dish}</td>
                      <td>{d.category}</td>
                      <td>{d.plannedKg}</td>
                      <td>{d.recommendedKg}</td>
                      <td>{d.predictedSurplusKg} ± {d.uncertaintyKg}</td>
                      <td><span className="tag-est">{d.source === "historical_dish" ? "recorded history" : "cuisine split"}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card">
            <h2 className="font-display text-2xl text-sindoor">Record actual leftovers after event</h2>
            <p className="text-sm text-wine/80 mb-3">Log actual untouched surplus after each meal to calibrate the Random Forest Regressor for future events.</p>
            <div className="grid gap-3 md:grid-cols-4">
              <Field label="Event">
                <select className="input" value={outForm.eventId} onChange={e => setOutForm({ ...outForm, eventId: e.target.value })}>
                  {s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
                </select>
              </Field>
              <Field label="Actual prepared (kg)"><input type="number" step="0.5" className="input" value={outForm.preparedKg} onChange={e => setOutForm({ ...outForm, preparedKg: e.target.value })} /></Field>
              <Field label="Actual untouched surplus (kg)"><input type="number" step="0.5" className="input" value={outForm.actualSurplusKg} onChange={e => setOutForm({ ...outForm, actualSurplusKg: e.target.value })} /></Field>
              <Field label="Notes"><input className="input" placeholder="e.g. Heavy rain reduced turnout" value={outForm.notes} onChange={e => setOutForm({ ...outForm, notes: e.target.value })} /></Field>
            </div>
            <button
              className="btn-primary mt-3"
              onClick={() => recordFoodOutcome({
                eventId: outForm.eventId,
                mealType: f.mealType,
                cuisine: f.cuisine ?? "north_indian",
                eventType: f.eventType ?? "general",
                expectedAttendance: f.expectedAttendance ?? f.guests,
                actualRsvpCount: f.actualRsvpCount ?? Math.round(f.guests * f.rsvpRate),
                dishes: f.dishes,
                style: f.style,
                preparedKg: Number(outForm.preparedKg) || 1,
                actualSurplusKg: Math.max(0, Number(outForm.actualSurplusKg) || 0),
                notes: outForm.notes,
              })}
            >
              Save post-event leftovers
            </button>
            {(s.foodOutcomes ?? []).length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {(s.foodOutcomes ?? []).map(o => (
                  <li key={o.id} className="card-inner">
                    <span className="tag-ver">recorded</span> Event <b>{s.events.find(e => e.id === o.eventId)?.name ?? o.eventId}</b>: prepared {o.preparedKg} kg, actual surplus <b>{o.actualSurplusKg} kg</b> ({new Date(o.recordedAt).toLocaleString()})
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {tab === "rescue" && (
        <div className="space-y-6">
          <div className="card border-l-4 border-sindoor text-xs">
            <p className="font-semibold text-sindoor">FSSAI Recovery &amp; Distribution of Surplus Food Regulations, 2019</p>
            <p className="mt-1">{FSSAI_REGULATION_NOTE}</p>
          </div>

          <section className="grid gap-5 lg:grid-cols-[3fr_2fr]">
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl text-sindoor">FSSAI safety verification workflow</h2>
                <span className="text-xs font-semibold">Step {wfStep} of 5</span>
              </div>
              <ol className="flex flex-wrap gap-1.5 text-xs font-semibold">
                {FSSAI_SAFETY_WORKFLOW.map(st => (
                  <li key={st.step}>
                    <button
                      onClick={() => setWfStep(st.step)}
                      className={`rounded-full px-3 py-1 ${wfStep === st.step ? "bg-vermillion text-ivory" : "bg-peach text-wine"}`}
                    >
                      {st.step}. {st.title}
                    </button>
                  </li>
                ))}
              </ol>

              {wfStep === 1 && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Food / dish name *"><input className="input" value={form.food} onChange={e => setForm({ ...form, food: e.target.value })} /></Field>
                  <Field label="Quantity (kg) *"><input type="number" className="input" value={form.quantityKg} onChange={e => setForm({ ...form, quantityKg: +e.target.value })} /></Field>
                  <Field label="Veg / non-veg *"><select className="input" value={form.diet} onChange={e => setForm({ ...form, diet: e.target.value as any })}><option value="veg">Vegetarian</option><option value="nonveg">Non-vegetarian</option></select></Field>
                  <Field label="Food source / kitchen *"><input className="input" value={form.foodSource} onChange={e => setForm({ ...form, foodSource: e.target.value })} /></Field>
                  <Field label="Responsible caterer *"><input className="input" value={form.catererName} onChange={e => setForm({ ...form, catererName: e.target.value })} /></Field>
                  <Field label="Pickup location & contact *"><input className="input" value={form.pickupLocation} onChange={e => setForm({ ...form, pickupLocation: e.target.value })} /></Field>
                </div>
              )}

              {wfStep === 2 && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Preparation date & time *"><input type="datetime-local" className="input" value={form.preparedAt} onChange={e => setForm({ ...form, preparedAt: e.target.value })} /></Field>
                  <Field label="Last safe consumption time (Use-by) *"><input type="datetime-local" className="input" value={form.useByDeadline} onChange={e => setForm({ ...form, useByDeadline: e.target.value })} /></Field>
                  <Field label="NGO pickup deadline *"><input type="datetime-local" className="input" value={form.pickupDeadline} onChange={e => setForm({ ...form, pickupDeadline: e.target.value })} /></Field>
                  <Field label="Coordinator contact *"><input className="input" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} /></Field>
                </div>
              )}

              {wfStep === 3 && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Storage condition *"><select className="input" value={form.storage} onChange={e => setForm({ ...form, storage: e.target.value as any })}><option value="hot_held">Hot held</option><option value="chilled">Chilled</option><option value="room_temp">Room temperature</option></select></Field>
                    <Field label="Recorded temp (°C, if measured)"><input type="number" className="input" value={form.tempCelsius} onChange={e => setForm({ ...form, tempCelsius: e.target.value })} /></Field>
                  </div>
                  <Field label="Temperature & holding history *"><textarea className="input" rows={2} value={form.tempHistory} onChange={e => setForm({ ...form, tempHistory: e.target.value })} /></Field>
                  {SAFETY_CHECKS.filter(c => ["covered", "noLeftOnPlates", "temperature"].includes(c.key)).map(c => (
                    <label key={c.key} className="card-inner flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={!!form.checklist[c.key]} onChange={e => setForm({ ...form, checklist: { ...form.checklist, [c.key]: e.target.checked } })} />
                      <span>{c.label} <b>(mandatory)</b></span>
                    </label>
                  ))}
                </div>
              )}

              {wfStep === 4 && (
                <div className="space-y-3">
                  <Field label="Hygienic packaging details *"><input className="input" value={form.packaging} onChange={e => setForm({ ...form, packaging: e.target.value })} /></Field>
                  <Field label="Transport arrangement *"><input className="input" value={form.transportArrangement} onChange={e => setForm({ ...form, transportArrangement: e.target.value })} /></Field>
                  <Field label="Ingredients / allergen information"><input className="input" placeholder="e.g. Dairy, nuts, gluten, soy" value={form.allergens} onChange={e => setForm({ ...form, allergens: e.target.value })} /></Field>
                  {SAFETY_CHECKS.filter(c => ["packaged", "labelled"].includes(c.key)).map(c => (
                    <label key={c.key} className="card-inner flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={!!form.checklist[c.key]} onChange={e => setForm({ ...form, checklist: { ...form.checklist, [c.key]: e.target.checked } })} />
                      <span>{c.label}{c.mandatory && <b> (mandatory)</b>}</span>
                    </label>
                  ))}
                </div>
              )}

              {wfStep === 5 && (
                <div className="space-y-3">
                  {SAFETY_CHECKS.filter(c => c.key === "safeSuitable").map(c => (
                    <label key={c.key} className="card-inner flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1" checked={!!form.checklist[c.key]} onChange={e => setForm({ ...form, checklist: { ...form.checklist, [c.key]: e.target.checked } })} />
                      <span>{c.label} <b>(mandatory)</b></span>
                    </label>
                  ))}
                  <Field label="Declaring person (organiser / caterer lead) *">
                    <input className="input" placeholder="Full name" value={form.declarationBy} onChange={e => setForm({ ...form, declarationBy: e.target.value })} />
                  </Field>
                  <label className="card-inner flex items-start gap-2 border-sindoor/50 text-sm">
                    <input type="checkbox" className="mt-1" checked={form.declarationAccepted} onChange={e => setForm({ ...form, declarationAccepted: e.target.checked })} />
                    <span><b>Mandatory Declaration:</b> I confirm this surplus food is untouched, never served to guests, strictly segregated from plate waste, stored and packed hygienically, and suitable for distribution under FSSAI surplus-food safety rules.</span>
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex gap-2">
                  <button className="btn-ghost" disabled={wfStep <= 1} onClick={() => setWfStep(x => x - 1)}>Back</button>
                  <button className="btn-ghost" disabled={wfStep >= 5} onClick={() => setWfStep(x => x + 1)}>Next step</button>
                </div>
                <button className="btn-primary" disabled={!safetyCheck.ok} onClick={submit}>
                  {safetyCheck.ok ? <CheckCircle2 size={16} /> : <Lock size={16} />}
                  Submit collection request
                </button>
              </div>

              {!safetyCheck.ok && (
                <div role="alert" className="rounded-2xl border border-vermillion/40 bg-vermillion/10 p-3 text-xs text-sindoor">
                  <p className="font-semibold flex items-center gap-1"><ShieldAlert size={14} /> Hard stop: collection request blocked until all safety steps pass</p>
                  <ul className="mt-1 ml-4 list-disc">{safetyCheck.reasons.map(r => <li key={r}>{r}</li>)}</ul>
                </div>
              )}
              {errs.length > 0 && (
                <ul role="alert" className="rounded-xl bg-vermillion/10 p-2 text-sm text-sindoor">{errs.map(e => <li key={e}>{e}</li>)}</ul>
              )}
            </div>

            <div className="space-y-4">
              <div className="card">
                <h2 className="font-display text-2xl text-sindoor">Matching rescue partners</h2>
                <p className="text-xs text-wine/80">{IFSA_DISCLAIMER}</p>
                {preview.length === 0 && <p className="mt-2 text-sm">No matching partner yet. Import IFSA partners or check NGO mode.</p>}
                {preview.map(m => (
                  <div key={m.ngo.id} className="card-inner mt-2">
                    <p className="font-semibold">{m.ngo.name} <span className={m.ngo.verification === "verified" ? "tag-ver" : "tag-est"}>{m.ngo.verification === "demo" ? "sample listing" : m.ngo.verification}</span></p>
                    <p className="text-xs">{m.ngo.city} · up to {m.ngo.capacityKg} kg · {m.ngo.availableFrom}–{m.ngo.availableTo} · match {m.score}%</p>
                  </div>
                ))}
              </div>

              <div className="card">
                <h2 className="font-display text-2xl text-sindoor">Collection requests</h2>
                {mine.length === 0 && <p className="text-sm">No verified surplus listings submitted yet.</p>}
                {mine.map(({ d, l }) => (
                  <div key={d.id} className="card-inner mt-2 text-sm">
                    <p className="font-semibold">{l?.food}: {l?.quantityKg} kg · <span className="tag-ver">{d.status.replace("_", " ")}</span></p>
                    {d.suggestedPickupTime && d.status === "TIME_SUGGESTED" && (
                      <div className="mt-1">
                        <p className="text-xs">NGO suggested pickup: <b>{new Date(d.suggestedPickupTime).toLocaleString()}</b></p>
                        <button className="btn-primary !py-1 !px-3 text-xs mt-1" onClick={() => move(d.id, "PICKUP_SCHEDULED", { pickupTime: d.suggestedPickupTime })}>Confirm suggested time</button>
                      </div>
                    )}
                    {d.collectedKg ? <p className="text-xs mt-1">Collected {d.collectedKg} kg (~{portionsFromKg(d.collectedKg)} portions)</p> : null}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {tab === "plate" && (
        <div className="space-y-6">
          <div className="card border-l-4 border-vermillion text-sm">
            <p className="font-semibold text-sindoor flex items-center gap-2"><AlertTriangle size={16} /> Strict food-safety boundary</p>
            <p className="mt-1">{pwInsights.safetyBoundaryNote}</p>
          </div>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="card space-y-3">
              <h2 className="font-display text-2xl text-sindoor">Log guest plate waste</h2>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Event"><select className="input" value={pwForm.eventId} onChange={e => setPwForm({ ...pwForm, eventId: e.target.value })}>{s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
                <Field label="Meal"><select className="input" value={pwForm.mealType} onChange={e => setPwForm({ ...pwForm, mealType: e.target.value as any })}><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snacks">Snacks</option></select></Field>
                <Field label="Dish / counter"><input className="input" value={pwForm.dishName} onChange={e => setPwForm({ ...pwForm, dishName: e.target.value })} /></Field>
                <Field label="Plate leftovers (kg)"><input type="number" step="0.5" className="input" value={pwForm.wasteKg} onChange={e => setPwForm({ ...pwForm, wasteKg: e.target.value })} /></Field>
                <Field label="Measurement"><select className="input" value={pwForm.measurementMethod} onChange={e => setPwForm({ ...pwForm, measurementMethod: e.target.value as any })}><option value="weighed">Weighed (bin scale)</option><option value="estimated">Estimated</option></select></Field>
                <Field label="Notes"><input className="input" placeholder="e.g. Oversized buffet ladle" value={pwForm.notes} onChange={e => setPwForm({ ...pwForm, notes: e.target.value })} /></Field>
              </div>
              <button
                className="btn-primary"
                onClick={() => addPlateWaste({
                  eventId: pwForm.eventId,
                  mealType: pwForm.mealType,
                  dishName: pwForm.dishName,
                  wasteKg: Math.max(0.1, Number(pwForm.wasteKg) || 0.5),
                  measurementMethod: pwForm.measurementMethod,
                  notes: pwForm.notes,
                })}
              >
                Record plate waste (for disposal only)
              </button>
            </div>

            <div className="card space-y-3">
              <h2 className="font-display text-2xl text-sindoor">Plate waste insights</h2>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="card-inner"><p className="text-xs">Total plate waste</p><p className="font-display text-2xl text-vermillion">{pwInsights.totalWasteKg} kg</p></div>
                <div className="card-inner"><p className="text-xs">Weighed vs est.</p><p className="font-semibold">{pwInsights.weighedKg} / {pwInsights.estimatedKg} kg</p></div>
                <div className="card-inner"><p className="text-xs">Event trend</p><p className="font-semibold">{pwInsights.trendReductionPct == null ? "Need 2+ events" : `${pwInsights.trendReductionPct > 0 ? "−" : "+"}${Math.abs(pwInsights.trendReductionPct)}% / guest`}</p></div>
              </div>
              {pwInsights.byDish.length > 0 ? (
                <div className="h-44">
                  <ResponsiveContainer>
                    <BarChart data={pwInsights.byDish.slice(0, 6)}>
                      <XAxis dataKey="dishName" fontSize={11} />
                      <YAxis fontSize={11} unit=" kg" width={48} />
                      <Tooltip />
                      <Bar dataKey="wasteKg" fill="#C83E36" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-wine/80">Log weighed or estimated plate leftovers after an event to see high-waste dishes and reduction across subsequent events.</p>
              )}
            </div>
          </section>

          <section className="card">
            <h2 className="font-display text-2xl text-sindoor">Prevention recommendations</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {pwInsights.recommendations.map(rec => (
                <div key={rec.title} className="card-inner">
                  <p className="font-semibold text-sindoor">{rec.title}</p>
                  <p className="mt-1 text-sm">{rec.detail}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
