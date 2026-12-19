"use client";
import { ALTERNATIVES, calcFireworks, FIREWORK_FACTORS, FireworkCategory, FireworkDecision, UTSAV_OF_LIGHTS } from "@shared";
import { Ban, Sparkles, Sprout, Flame } from "lucide-react";
import { useWedding } from "@/lib/store";
import { Counter, Field, Heading, inr } from "@/components/ui";
import { Dharti } from "@/components/Characters";
import { CollapsibleDetails, SelectionCard } from "@/components/quick/QuickControls";
import { ceremonyImageFor } from "@/lib/ceremonyImages";

export default function Fireworks() {
  const { s, set, apply, say } = useWedding();
  const results = s.fireworks.map(f => ({ f, r: calcFireworks(f) }));
  const totalPm = results.reduce((a, x) => a + x.r.pm25Grams, 0), totalCo2 = results.reduce((a, x) => a + x.r.co2eKg, 0);
  const up = (id: string, patch: any) => set(p => ({ ...p, fireworks: p.fireworks.map(f => f.id === id ? { ...f, ...patch } : f) }));
  const sapling = s.activities.some(a => a.kind === "dharti_sankalp");

  const getDecision = (eventId: string): FireworkDecision => {
    if (s.fireworkDecisions?.[eventId]) return s.fireworkDecisions[eventId];
    if (s.applied.includes("utsav_of_lights") && s.events.find(e => e.id === eventId)?.notes?.includes("Utsav")) return "replaced";
    return s.fireworks.some(f => f.eventId === eventId) ? "planned" : "avoided";
  };

  const setDecision = (eventId: string, dec: FireworkDecision) => {
    set(p => {
      let fireworks = p.fireworks;
      if (dec === "avoided" || dec === "replaced") {
        fireworks = p.fireworks.filter(f => f.eventId !== eventId);
      } else if (!p.fireworks.some(f => f.eventId === eventId)) {
        fireworks = [...p.fireworks, { id: `fw-${eventId}-${Date.now()}`, eventId, category: "ground_fountains", sessions: 1, minutesPerSession: 5, quantity: 20, outdoor: true }];
      }
      return {
        ...p,
        fireworks,
        fireworkDecisions: { ...(p.fireworkDecisions ?? {}), [eventId]: dec },
        events: p.events.map(ev => ev.id === eventId ? {
          ...ev,
          fireworks: dec === "planned",
          notes: dec === "replaced" ? "Replaced with LED light show, dhol & floral welcome" : ev.notes,
        } : ev),
      };
    });
    say("Dharti", dec === "planned" ? "Added to plan — expand details if you want to customize." : dec === "replaced" ? "Marked replaced with celebration alternatives!" : "Marked fireworks avoided.");
  };

  return (<div className="space-y-8">
    <Heading title="Celebrations" sub="Just tap whether fireworks are planned, avoided, or replaced for each function — no emissions math required." />

    {/* Simple function-level selector */}
    <section className="space-y-3">
      {s.events.map(ev => {
        const dec = getDecision(ev.id);
        const evPlans = results.filter(x => x.f.eventId === ev.id);
        return (
          <article key={ev.id} className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <img
                  src={ceremonyImageFor(`${ev.id} ${ev.name}`)}
                  alt={ev.name}
                  className="h-11 w-11 shrink-0 rounded-xl border border-gold/40 object-cover bg-ivory shadow-sm"
                />
                <h2 className="font-display text-2xl text-sindoor">{ev.name}</h2>
              </div>
              <span className={dec === "planned" ? "tag-est" : "tag-ver"}>
                {dec === "planned" ? "Fireworks planned" : dec === "replaced" ? "Replaced" : "Avoided"}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              <SelectionCard selected={dec === "avoided"} onClick={() => setDecision(ev.id, "avoided")} title="Avoided" description="No fireworks for this function" icon={<Ban size={18} />} />
              <SelectionCard selected={dec === "replaced"} onClick={() => setDecision(ev.id, "replaced")} title="Replaced" description="LED show, dhol or floral shower" icon={<Sparkles size={18} />} />
              <SelectionCard selected={dec === "planned"} onClick={() => setDecision(ev.id, "planned")} title="Planned" description="We plan to use fireworks" icon={<Flame size={18} />} />
            </div>

            {dec === "planned" && evPlans.length > 0 && (
              <CollapsibleDetails title="Edit details (optional type, quantity & duration)">
                <div className="space-y-3">
                  {evPlans.map(({ f, r }) => (
                    <div key={f.id} className="grid gap-4 md:grid-cols-[2fr_1fr]">
                      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                        <Field label="Category"><select className="input" value={f.category} onChange={e => up(f.id, { category: e.target.value as FireworkCategory })}>{Object.entries(FIREWORK_FACTORS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
                        <Field label="Quantity"><input type="number" className="input" value={f.quantity} onChange={e => up(f.id, { quantity: +e.target.value })} /></Field>
                        <Field label="Sessions"><input type="number" min={1} className="input" value={f.sessions} onChange={e => up(f.id, { sessions: +e.target.value })} /></Field>
                        <Field label="Minutes per session"><input type="number" className="input" value={f.minutesPerSession} onChange={e => up(f.id, { minutesPerSession: +e.target.value })} /></Field>
                        <Field label="Where"><select className="input" value={f.outdoor ? "o" : "i"} onChange={e => up(f.id, { outdoor: e.target.value === "o" })}><option value="o">Outdoor</option><option value="i">Indoor</option></select></Field>
                      </div>
                      <div className="card-inner text-xs">
                        <p><b>{r.pm25Grams.toFixed(0)} g</b> PM2.5 · <b>{r.co2eKg.toFixed(1)} kg</b> CO₂e</p>
                        <p>{r.durationMin} min · ~{r.noiseDb} dB peak</p>
                        <p className="mt-1">{r.safety}</p>
                        {!f.outdoor && <p className="font-semibold text-vermillion">Indoor fireworks are a serious fire and smoke risk.</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </CollapsibleDetails>
            )}
          </article>
        );
      })}
    </section>

    {results.length === 0 && <div className="card flex items-center gap-4"><Dharti size={64} happy /><p>Your celebration plan is 100% fireworks-free — calmer skies, happier neighbours, and less noise for pets and elders!</p></div>}

    {results.length > 0 && <section className="card border-marigold/60 bg-ivory/60">
      <p className="text-sm font-semibold">Quick idea: switching to lights &amp; dhol can cut planned smoke by <b>100%</b> (<span className="tag-est">estimate</span> ~<Counter value={totalPm} suffix=" g PM2.5" /> · ~<Counter value={totalCo2} decimals={1} suffix=" kg CO₂e" /> avoided).</p>
      <p className="mt-2">Here&apos;s a radiant, guest-loved way to keep the celebration magical:</p>
      <h2 className="mt-2 h-invite">{UTSAV_OF_LIGHTS.title}</h2>
      <ul className="ml-5 list-disc">{UTSAV_OF_LIGHTS.steps.map(x => <li key={x}>{x}</li>)}</ul>
      <p className="mt-2 text-sm">Estimated cost {inr(UTSAV_OF_LIGHTS.costInr)} · keeps the wow-factor high without smoke or loud bangs.</p>
      <button className="btn-primary mt-3" disabled={s.applied.includes("utsav_of_lights")} onClick={() => apply("utsav_of_lights")}>{s.applied.includes("utsav_of_lights") ? "Applied to timeline" : "Replace all with Utsav of Lights"}</button></section>}

    <section><h2 className="h-invite !text-2xl mb-3">Side by side</h2>
      <div className="overflow-x-auto"><table className="w-full card !p-0 text-left text-sm"><thead><tr className="bg-peach"><th className="p-3">Option</th><th>PM2.5</th><th>Noise</th><th>Est. cost</th></tr></thead><tbody>
        <tr className="border-t border-gold/30"><td className="p-3">Planned fireworks</td><td>{totalPm.toFixed(0)} g</td><td>{results.length ? Math.max(...results.map(x => x.r.noiseDb)) + " dB" : "None"}</td><td>Varies</td></tr>
        {ALTERNATIVES.map(a => <tr key={a.id} className="border-t border-gold/30"><td className="p-3">{a.name}</td><td>0 g</td><td>{a.noise}</td><td>{inr(a.costInr)}</td></tr>)}</tbody></table></div></section>

    <section className="card"><div className="flex items-center gap-3"><Dharti size={56} /><div><h2 className="h-invite !text-2xl">Dharti Sankalp: a sapling ceremony</h2><p>The couple plants a native sapling with guests, a care partner is named, and check-ins are scheduled. Planting is tracked on its own; it is not a carbon offset.</p></div></div>
      <button className="btn-primary mt-3" disabled={sapling} onClick={() => apply("dharti_sankalp")}><Sprout size={16} />{sapling ? "Added to timeline" : "Add to timeline"}</button>
      {s.activities.map(a => <p key={a.id} className="mt-2 text-sm">{a.kind.replace(/_/g, " ")}: {a.saplings} saplings · {a.planted ? "planted" : "planned"} (record evidence on the Impact page)</p>)}</section>
  </div>);
}
