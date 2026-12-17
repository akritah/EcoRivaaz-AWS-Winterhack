"use client";
import { useState } from "react";
import { matchNgos, planFood, portionsFromKg, SAFETY_CHECKS, validateListing, SurplusListing } from "@shared";
import { useWedding } from "@/lib/store";
import { Field, Heading } from "@/components/ui";
import { Annapurna } from "@/components/Characters";

export default function Food() {
  const { s, set, addListing, ngos, move } = useWedding(); const f = s.food; const plan = planFood(f);
  const upF = (k: string, v: any) => set(p => ({ ...p, food: { ...p.food, [k]: v } }));
  const [form, setForm] = useState({ eventId: s.events.find(e => e.catering)?.id ?? "", food: "Dal makhani", quantityKg: 20, preparedAt: new Date(Date.now() - 3600e3).toISOString().slice(0, 16), storage: "hot_held", packaging: "Food-grade tubs", diet: "veg", pickupLocation: "Venue service gate", pickupDeadline: new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 16), contact: "Banquet manager (demo)", checklist: Object.fromEntries(SAFETY_CHECKS.map(c => [c.key, true])) as Record<string, boolean> });
  const [errs, setErrs] = useState<string[]>([]);
  const draft = { ...form, id: "x", weddingId: s.wedding.id, city: s.wedding.city, preparedAt: new Date(form.preparedAt).toISOString(), pickupDeadline: new Date(form.pickupDeadline).toISOString() } as SurplusListing;
  const preview = matchNgos(draft, ngos);
  const submit = async () => { const r = await addListing({ ...draft } as any); setErrs(r.ok ? [] : r.reasons ?? []); };
  const mine = s.donations.map(d => ({ d, l: s.listings.find(l => l.id === d.listingId)! }));

  return (<div className="space-y-8">
    <Heading title="Food planning and rescue" sub="Predicted surplus and actual surplus are kept apart. Nothing counts as donated until an NGO records the handover." />
    <section className="grid gap-5 md:grid-cols-2">
      <div className="card grid grid-cols-2 gap-3"><div className="col-span-2 flex items-center gap-3"><Annapurna size={56} /><h2 className="font-display text-2xl text-sindoor">Catering planner</h2></div>
        <Field label="Guests"><input type="number" className="input" value={f.guests} onChange={e => upF("guests", +e.target.value)} /></Field>
        <Field label="Expected attendance (RSVP %)"><input type="number" min={10} max={100} className="input" value={Math.round(f.rsvpRate * 100)} onChange={e => upF("rsvpRate", +e.target.value / 100)} /></Field>
        <Field label="Meal"><select className="input" value={f.mealType} onChange={e => upF("mealType", e.target.value)}><option value="lunch">Lunch</option><option value="dinner">Dinner</option><option value="snacks">Snacks</option></select></Field>
        <Field label="Style"><select className="input" value={f.style} onChange={e => upF("style", e.target.value)}><option value="buffet">Buffet</option><option value="plated">Plated</option><option value="live_counters">Live counters</option></select></Field>
        <Field label="Portions per guest"><input type="number" step="0.1" className="input" value={f.portionsPerGuest} onChange={e => upF("portionsPerGuest", +e.target.value)} /></Field>
        <Field label="Buffer %"><input type="number" className="input" value={f.bufferPct} onChange={e => upF("bufferPct", +e.target.value)} /></Field>
        <Field label="Planned servings"><input type="number" className="input" value={f.plannedServings} onChange={e => upF("plannedServings", +e.target.value)} /></Field></div>
      <div className="card"><h2 className="font-display text-2xl text-sindoor">Prediction <span className="tag-est">estimate</span></h2>
        <p>About <b>{plan.attending}</b> guests attending · <b>{plan.required}</b> servings needed · <b>{plan.planned}</b> planned</p>
        <p className={plan.predictedSurplus > 0 ? "text-vermillion font-semibold" : ""}>Predicted surplus: {plan.predictedSurplus} servings (~{plan.predictedSurplusKg.toFixed(0)} kg)</p><p className="mt-1">{plan.advice}</p>
        <h3 className="mt-3 font-semibold">Batch-wise buffet refills</h3><ol className="ml-5 list-decimal">{plan.batches.map(b => <li key={b.batch}>{b.pct}% ({Math.round(plan.required * b.pct / 100)} servings): {b.note}</li>)}</ol>
        <button className="btn-primary mt-3" onClick={() => upF("plannedServings", plan.required)}>Set planned to {plan.required}</button></div></section>

    <section className="grid gap-5 md:grid-cols-2">
      <div className="card"><h2 className="font-display text-2xl text-sindoor">Record actual surplus</h2><p className="text-sm">Fill this in after the event.</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Field label="Food"><input className="input" value={form.food} onChange={e => setForm({ ...form, food: e.target.value })} /></Field>
          <Field label="Quantity (kg)"><input type="number" className="input" value={form.quantityKg} onChange={e => setForm({ ...form, quantityKg: +e.target.value })} /></Field>
          <Field label="Prepared at"><input type="datetime-local" className="input" value={form.preparedAt} onChange={e => setForm({ ...form, preparedAt: e.target.value })} /></Field>
          <Field label="Pickup deadline"><input type="datetime-local" className="input" value={form.pickupDeadline} onChange={e => setForm({ ...form, pickupDeadline: e.target.value })} /></Field>
          <Field label="Storage"><select className="input" value={form.storage} onChange={e => setForm({ ...form, storage: e.target.value })}><option value="hot_held">Hot held</option><option value="chilled">Chilled</option><option value="room_temp">Room temperature</option></select></Field>
          <Field label="Diet"><select className="input" value={form.diet} onChange={e => setForm({ ...form, diet: e.target.value })}><option value="veg">Veg</option><option value="nonveg">Non-veg</option></select></Field>
          <Field label="Packaging"><input className="input" value={form.packaging} onChange={e => setForm({ ...form, packaging: e.target.value })} /></Field>
          <Field label="Contact person"><input className="input" value={form.contact} onChange={e => setForm({ ...form, contact: e.target.value })} /></Field></div>
        <fieldset className="mt-3"><legend className="font-semibold">Food safety checklist</legend>{SAFETY_CHECKS.map(c => <label key={c.key} className="block text-sm"><input type="checkbox" checked={!!form.checklist[c.key]} onChange={e => setForm({ ...form, checklist: { ...form.checklist, [c.key]: e.target.checked } })} /> {c.label}{c.mandatory && " (required)"}</label>)}</fieldset>
        {errs.length > 0 && <ul className="mt-2 rounded-xl bg-vermillion/10 p-2 text-sm text-sindoor" role="alert">{errs.map(e => <li key={e}>{e}. Fix this before listing.</li>)}</ul>}
        <button className="btn-primary mt-3" onClick={submit}>List surplus for NGOs</button></div>
      <div className="card"><h2 className="font-display text-2xl text-sindoor">Matching NGOs</h2><p className="text-sm">By city, diet, capacity and pickup window. Demo NGOs are fictional.</p>
        {preview.length === 0 && <p className="mt-2">No match yet. Try a different quantity, diet or pickup time.</p>}
        {preview.map(m => <div key={m.ngo.id} className="card-inner mt-2"><p className="font-semibold">{m.ngo.name} <span className="tag-est">{m.ngo.verification === "demo" ? "demo, not real" : m.ngo.verification}</span></p><p className="text-sm">{m.ngo.city} · up to {m.ngo.capacityKg} kg · available {m.ngo.availableFrom} to {m.ngo.availableTo} · match {m.score}%{m.reasons.length ? ` · ${m.reasons.join(", ")}` : ""}</p></div>)}</div></section>

    <section className="card"><h2 className="font-display text-2xl text-sindoor">Your donations</h2>
      {mine.length === 0 && <p>No listings yet. Record your surplus above and a matching NGO can accept it.</p>}
      {mine.map(({ d, l }) => <div key={d.id} className="card-inner mt-2"><p className="font-semibold">{l?.food}: {l?.quantityKg} kg listed · <span className="tag-ver">{d.status.replace("_", " ")}</span>{d.collectedKg ? ` · ${d.collectedKg} kg collected (~${portionsFromKg(d.collectedKg)} portions)` : ""}</p>
        <ol className="ml-5 list-decimal text-xs">{d.history.map((h, i) => <li key={i}>{h.status} at {new Date(h.at).toLocaleString()} by {h.by}</li>)}</ol></div>)}
      <p className="mt-2 text-sm">Open <b>NGO mode</b> to accept, schedule and complete a pickup.</p></section>
  </div>);
}
