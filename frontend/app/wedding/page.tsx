"use client";
import { useState } from "react";
import { Reorder } from "framer-motion";
import { Plus, Trash2, Pencil } from "lucide-react";
import { WeddingEvent } from "@shared";
import { useWedding } from "@/lib/store";
import { Field, Heading } from "@/components/ui";
import { ceremonyImageFor } from "@/lib/ceremonyImages";

const PRESETS = ["Haldi", "Mehendi", "Sangeet", "Engagement", "Wedding ceremony", "Pheras", "Reception", "Baraat"];
export default function MyWedding() {
  const { s, set, say } = useWedding(); const w = s.wedding;
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState("");
  const upW = (k: string, v: any) => set(p => ({ ...p, wedding: { ...p.wedding, [k]: v } }));
  const upE = (id: string, patch: Partial<WeddingEvent>) => set(p => ({ ...p, events: p.events.map(e => e.id === id ? { ...e, ...patch } : e) }));
  const addEvent = (name: string) => { if (!name.trim()) return; set(p => ({ ...p, events: [...p.events, { id: "ev-" + Date.now(), name, day: 1, start: "18:00", end: "21:00", guests: p.wedding.guests, zone: p.zones[0]?.id ?? "", importance: "medium", fireworks: false, catering: true }] })); setCustom(""); say("Malli", `${name} added. Lighting, food and fireworks pages already use it.`); };
  const rm = (id: string) => set(p => ({ ...p, events: p.events.filter(e => e.id !== id), fireworks: p.fireworks.filter(f => f.eventId !== id) }));

  return (<div>
    <Heading title="My wedding" sub="Enter details once. The timeline feeds fireworks, lighting and food planning." />
    <ol className="mb-6 flex gap-2 text-sm font-semibold">{["Basics", "Venue", "Events and timeline"].map((t, i) => <li key={t}><button onClick={() => setStep(i)} className={`rounded-full px-4 py-1 ${step === i ? "bg-vermillion text-ivory" : "bg-peach"}`}>{i + 1}. {t}</button></li>)}</ol>

    {step === 0 && <section className="card grid gap-4 md:grid-cols-2">
      <Field label="Couple names"><input className="input" value={w.coupleNames} onChange={e => upW("coupleNames", e.target.value)} /></Field>
      <Field label="Wedding name"><input className="input" value={w.name} onChange={e => upW("name", e.target.value)} /></Field>
      <Field label="City"><input className="input" value={w.city} onChange={e => upW("city", e.target.value)} /></Field>
      <Field label="Wedding date"><input type="date" className="input" value={w.date} onChange={e => upW("date", e.target.value)} /></Field>
      <Field label="Number of guests"><input type="number" min={1} className="input" value={w.guests} onChange={e => upW("guests", +e.target.value)} /></Field>
      <Field label="Number of wedding days"><input type="number" min={1} className="input" value={w.days} onChange={e => upW("days", +e.target.value)} /></Field>
      <div className="md:col-span-2"><button className="btn-primary" onClick={() => setStep(1)}>Next: venue</button></div></section>}

    {step === 1 && <section className="card grid gap-4 md:grid-cols-2">
      <Field label="Venue name"><input className="input" value={w.venue} onChange={e => upW("venue", e.target.value)} /></Field>
      <Field label="Setting"><select className="input" value={w.setting} onChange={e => upW("setting", e.target.value)}><option value="indoor">Indoor</option><option value="outdoor">Outdoor</option><option value="mixed">Indoor and outdoor</option></select></Field>
      <Field label="Approximate area (sq m)"><input type="number" className="input" value={w.areaSqm} onChange={e => upW("areaSqm", +e.target.value)} /></Field>
      <Field label="Floors or major zones"><input type="number" className="input" value={s.zones.length} readOnly /></Field>
      <p className="md:col-span-2 text-sm">Zones come from the floor plan on the Lighting page.</p>
      <div className="md:col-span-2"><button className="btn-primary" onClick={() => setStep(2)}>Next: events</button></div></section>}

    {step === 2 && <section className="space-y-4">
      <div className="flex flex-wrap gap-2">{PRESETS.map(p => <button key={p} className="btn-ghost !py-1 text-sm" onClick={() => addEvent(p)}><Plus size={14} />{p}</button>)}
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); addEvent(custom); }}><input className="input !py-1" placeholder="Custom event" value={custom} onChange={e => setCustom(e.target.value)} /><button className="btn-primary !py-1">Add</button></form></div>
      <Reorder.Group axis="y" values={s.events} onReorder={ev => set(p => ({ ...p, events: ev }))} className="space-y-3">
        {s.events.map(ev => <Reorder.Item key={ev.id} value={ev} className="card cursor-grab active:cursor-grabbing">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ceremonyImageFor(`${ev.id} ${ev.name}`)}
                alt={ev.name}
                className="h-12 w-12 shrink-0 rounded-xl border border-gold/40 object-cover bg-ivory shadow-sm"
              />
              <h3 className="font-display text-xl text-sindoor truncate">{ev.name}</h3>
            </div>
            <button aria-label={`Remove ${ev.name}`} onClick={() => rm(ev.id)}><Trash2 size={16} /></button>
          </div>
          <div className="mt-2 grid gap-3 md:grid-cols-6">
            <Field label="Day"><input type="number" min={1} className="input" value={ev.day} onChange={e => upE(ev.id, { day: +e.target.value })} /></Field>
            <Field label="Start"><input type="time" className="input" value={ev.start} onChange={e => upE(ev.id, { start: e.target.value })} /></Field>
            <Field label="End"><input type="time" className="input" value={ev.end} onChange={e => upE(ev.id, { end: e.target.value })} /></Field>
            <Field label="Guests"><input type="number" className="input" value={ev.guests} onChange={e => upE(ev.id, { guests: +e.target.value })} /></Field>
            <Field label="Main zone"><select className="input" value={ev.zone} onChange={e => upE(ev.id, { zone: e.target.value })}>{s.zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}</select></Field>
            <Field label="Importance"><select className="input" value={ev.importance} onChange={e => upE(ev.id, { importance: e.target.value as any })}><option>low</option><option>medium</option><option>high</option></select></Field>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-sm"><label><input type="checkbox" checked={ev.catering} onChange={e => upE(ev.id, { catering: e.target.checked })} /> Catering</label>
            <label><input type="checkbox" checked={ev.fireworks} onChange={e => { upE(ev.id, { fireworks: e.target.checked }); set(p => ({ ...p, fireworks: e.target.checked ? [...p.fireworks, { id: "fw-" + Date.now(), eventId: ev.id, category: "ground_fountains", sessions: 1, minutesPerSession: 5, quantity: 20, outdoor: true }] : p.fireworks.filter(f => f.eventId !== ev.id) })); }} /> Fireworks or effects</label></div>
          <input className="input mt-2" placeholder="Special requirements or notes" value={ev.notes ?? ""} onChange={e => upE(ev.id, { notes: e.target.value })} />
        </Reorder.Item>)}
      </Reorder.Group>
      {s.events.length === 0 && <p className="card text-center">No events yet. Add a Haldi or Sangeet above to start your timeline.</p>}
      <p className="text-sm text-wine/70">Drag a card to reorder the timeline.</p></section>}
  </div>);
}
