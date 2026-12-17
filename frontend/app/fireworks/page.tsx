"use client";
import { ALTERNATIVES, calcFireworks, FIREWORK_FACTORS, FireworkCategory, UTSAV_OF_LIGHTS } from "@shared";
import { Plus, Sprout } from "lucide-react";
import { useWedding } from "@/lib/store";
import { Counter, Field, Heading, inr } from "@/components/ui";
import { Dharti } from "@/components/Characters";

export default function Fireworks() {
  const { s, set, apply } = useWedding();
  const results = s.fireworks.map(f => ({ f, r: calcFireworks(f) }));
  const totalPm = results.reduce((a, x) => a + x.r.pm25Grams, 0), totalCo2 = results.reduce((a, x) => a + x.r.co2eKg, 0);
  const up = (id: string, patch: any) => set(p => ({ ...p, fireworks: p.fireworks.map(f => f.id === id ? { ...f, ...patch } : f) }));
  const sapling = s.activities.some(a => a.kind === "dharti_sankalp");
  return (<div className="space-y-8">
    <Heading title="Celebrations" sub="Estimate what the planned fireworks release, then compare gentler alternatives." />
    <section className="space-y-3">
      {results.map(({ f, r }) => <div key={f.id} className="card grid gap-4 md:grid-cols-[2fr_1fr]">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <Field label="Event"><select className="input" value={f.eventId} onChange={e => up(f.id, { eventId: e.target.value })}>{s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>
          <Field label="Category"><select className="input" value={f.category} onChange={e => up(f.id, { category: e.target.value as FireworkCategory })}>{Object.entries(FIREWORK_FACTORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
          <Field label="Quantity"><input type="number" className="input" value={f.quantity} onChange={e => up(f.id, { quantity: +e.target.value })} /></Field>
          <Field label="Sessions"><input type="number" min={1} className="input" value={f.sessions} onChange={e => up(f.id, { sessions: +e.target.value })} /></Field>
          <Field label="Minutes per session"><input type="number" className="input" value={f.minutesPerSession} onChange={e => up(f.id, { minutesPerSession: +e.target.value })} /></Field>
          <Field label="Where"><select className="input" value={f.outdoor ? "o" : "i"} onChange={e => up(f.id, { outdoor: e.target.value === "o" })}><option value="o">Outdoor</option><option value="i">Indoor</option></select></Field>
        </div>
        <div className="card-inner text-sm"><p><b>{r.pm25Grams.toFixed(0)} g</b> PM2.5 · <b>{r.co2eKg.toFixed(1)} kg</b> CO₂e</p><p>{r.durationMin} min · about {r.noiseDb} dB peak</p><p className="mt-1">{r.safety}</p>{!f.outdoor && <p className="font-semibold text-vermillion">Indoor fireworks are a serious fire and smoke risk.</p>}
          <details className="mt-1"><summary className="cursor-pointer font-semibold">Assumptions and confidence</summary><p>Confidence: {r.confidence}. {r.record.source}.</p><p>{r.record.limitations.join(" ")}</p></details></div>
      </div>)}
      {results.length === 0 && <div className="card flex items-center gap-4"><Dharti size={64} happy /><p>No fireworks planned. Nothing to reduce here, and your Celebration score reflects that.</p></div>}
    </section>

    {results.length > 0 && <section className="card border-vermillion/60">
      <p className="text-sm font-semibold">Estimated total: <span className="tag-est">estimate</span> <Counter value={totalPm} suffix=" g PM2.5" /> · <Counter value={totalCo2} decimals={1} suffix=" kg CO₂e" /></p>
      <p className="mt-2">The planned fireworks contribute noticeably to your celebration impact. Here&apos;s a new way to make your wedding unforgettable.</p>
      <h2 className="mt-2 h-invite">{UTSAV_OF_LIGHTS.title}</h2>
      <ul className="ml-5 list-disc">{UTSAV_OF_LIGHTS.steps.map(x => <li key={x}>{x}</li>)}</ul>
      <p className="mt-2 text-sm">Estimated cost {inr(UTSAV_OF_LIGHTS.costInr)} · removes the {totalPm.toFixed(0)} g PM2.5 estimated above and the noise.</p>
      <button className="btn-primary mt-3" disabled={s.applied.includes("utsav_of_lights")} onClick={() => apply("utsav_of_lights")}>{s.applied.includes("utsav_of_lights") ? "Applied to timeline" : "Apply this change"}</button></section>}

    <section><h2 className="h-invite !text-2xl mb-3">Side by side</h2>
      <div className="overflow-x-auto"><table className="w-full card !p-0 text-left text-sm"><thead><tr className="bg-peach"><th className="p-3">Option</th><th>PM2.5</th><th>Noise</th><th>Est. cost</th></tr></thead><tbody>
        <tr className="border-t border-gold/30"><td className="p-3">Planned fireworks</td><td>{totalPm.toFixed(0)} g</td><td>{results.length ? Math.max(...results.map(x => x.r.noiseDb)) + " dB" : "None"}</td><td>Varies</td></tr>
        {ALTERNATIVES.map(a => <tr key={a.id} className="border-t border-gold/30"><td className="p-3">{a.name}</td><td>0 g</td><td>{a.noise}</td><td>{inr(a.costInr)}</td></tr>)}</tbody></table></div></section>

    <section className="card"><div className="flex items-center gap-3"><Dharti size={56} /><div><h2 className="h-invite !text-2xl">Dharti Sankalp: a sapling ceremony</h2><p>The couple plants a native sapling with guests, a care partner is named, and check-ins are scheduled. Planting is tracked on its own; it is not a carbon offset.</p></div></div>
      <button className="btn-primary mt-3" disabled={sapling} onClick={() => apply("dharti_sankalp")}><Sprout size={16} />{sapling ? "Added to timeline" : "Add to timeline"}</button>
      {s.activities.map(a => <p key={a.id} className="mt-2 text-sm">{a.kind.replace(/_/g, " ")}: {a.saplings} saplings · {a.planted ? "planted" : "planned"} (record evidence on the Scorecard page)</p>)}</section>
  </div>);
}
