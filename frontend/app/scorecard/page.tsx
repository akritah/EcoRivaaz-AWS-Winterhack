"use client";
import { scorecard } from "@shared";
import { Printer, FileDown } from "lucide-react";
import { useState } from "react";
import { useWedding } from "@/lib/store";
import { Counter, Field, Heading, Ring } from "@/components/ui";
import { call, hasApi } from "@/lib/api";

export default function Scorecard() {
  const { s, set, say } = useWedding(); const sc = scorecard(s); const [kwh, setKwh] = useState("");
  const markUtsav = () => set(p => ({ ...p, applied: p.applied.includes("verified_utsav") ? p.applied : [...p.applied, "verified_utsav"] }));
  const pdf = async () => { if (!hasApi()) return window.print(); try { const r = await call("POST", `/weddings/${s.wedding.id}/report`); window.open(r.url, "_blank"); } catch { say("Malli", "Could not generate the PDF. Use Print instead."); } };

  return (
    <div className="space-y-6">
      <Heading title="Unified impact & operations dashboard" sub={sc.statusNote} />

      <section className="card">
        <div className="flex flex-wrap items-center gap-8">
          <div><p className="font-display text-5xl text-sindoor"><Counter value={sc.projected} /></p><p><span className="tag-est">projected</span> from your plan</p></div>
          <div><p className="font-display text-5xl text-sindoor"><Counter value={sc.verified} /></p><p><span className="tag-ver">verified</span> from recorded outcomes</p></div>
          <div className="no-print ml-auto flex gap-2"><button className="btn-ghost" onClick={pdf}>{hasApi() ? <FileDown size={14} /> : <Printer size={14} />}{hasApi() ? "PDF report" : "Print / save as PDF"}</button></div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-4">
        {sc.categories.map(c => (
          <div key={c.key} className="card text-center">
            <Ring value={c.projected} label={c.label} />
            <p className="mt-1 text-sm"><span className="tag-ver">verified {c.verified}</span></p>
            <p className="mt-1 text-xs">{c.note}</p>
          </div>
        ))}
      </section>

      <section className="card space-y-3">
        <h2 className="font-display text-2xl text-sindoor">Unified wedding operations overview</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="card-inner">
            <p className="text-xs text-wine/70">Predicted food surplus <span className="tag-est">estimate</span></p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.predictedSurplusKgEst} kg</p>
            <p className="text-xs">~{sc.stats.predictedSurplusServings} servings</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Actual leftovers recorded <span className="tag-ver">recorded</span></p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.actualSurplusKg} kg</p>
            <p className="text-xs">From {(s.foodOutcomes ?? []).length} meal outcome(s)</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Food rescued by NGOs <span className="tag-ver">verified</span></p>
            <p className="font-display text-2xl text-marigold">{sc.stats.collectedKg} kg</p>
            <p className="text-xs">~{sc.stats.collectedPortions} portions · {sc.stats.completedDonations} completed</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Guest plate waste <span className="tag-est">disposal only</span></p>
            <p className="font-display text-2xl text-vermillion">{sc.stats.plateWasteKg} kg</p>
            <p className="text-xs">Segregated from NGO workflow</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">FSSAI safety workflows <span className="tag-ver">recorded</span></p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.fssaiSafetyCompleted}</p>
            <p className="text-xs">Declared &amp; cleared listings</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">NGO collection status</p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.activeDonations} active</p>
            <p className="text-xs">{sc.stats.completedDonations} completed handover(s)</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Lighting staff tasks</p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.lightingTasksDone}/{sc.stats.lightingTasksTotal}</p>
            <p className="text-xs">Emergency/safety locked ON</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Pending staff reminders</p>
            <p className="font-display text-2xl text-vermillion">{sc.stats.pendingReminders}</p>
            <p className="text-xs">{sc.stats.overdueReminders} overdue alert(s)</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="font-display text-2xl text-sindoor">Outcomes</h2>
        <ul className="mt-2 space-y-1 text-sm">
          <li><span className="tag-ver">recorded</span> Food collected by NGOs: {sc.stats.collectedKg} kg (~{sc.stats.collectedPortions} portions at 350 g) across {sc.stats.completedDonations} completed donation(s)</li>
          <li><span className="tag-ver">recorded</span> Saplings planted with evidence: {sc.stats.saplingsPlantedWithEvidence} of {sc.stats.saplingsPlanned}</li>
          <li><span className="tag-est">estimate</span> Fireworks PM2.5 in plan: {sc.stats.fireworksPm25G.toFixed(0)} g (illustrative factors)</li>
          <li><span className="tag-est">estimate</span> Lighting energy saved if followed: {sc.stats.lightingKwhSavedEst.toFixed(0)} kWh · {sc.stats.co2AvoidedKgEst.toFixed(0)} kg CO₂</li>
        </ul>
      </section>

      <section className="no-print card">
        <h2 className="font-display text-2xl text-sindoor">Record what happened</h2>
        <div className="mt-2 grid gap-4 md:grid-cols-3">
          <div>
            <Field label="Metered lighting energy (kWh)"><input type="number" className="input" value={kwh} onChange={e => setKwh(e.target.value)} /></Field>
            <button className="btn-primary mt-2" disabled={!kwh} onClick={() => { set(p => ({ ...p, measuredKwh: +kwh })); say("Bijli", "Metered usage recorded. Energy now has a verified score."); }}>Save meter reading</button>
          </div>
          <div>
            <p className="label">Fireworks replacement</p>
            <button className="btn-ghost" disabled={!s.applied.includes("utsav_of_lights") || s.applied.includes("verified_utsav")} onClick={markUtsav}>Confirm the Utsav of Lights took place</button>
          </div>
          <div>
            <p className="label">Saplings</p>
            {s.activities.length === 0 && <p className="text-sm">Add Dharti Sankalp on the Celebrations page first.</p>}
            {s.activities.map(a => (
              <div key={a.id} className="card-inner text-sm">
                <p>{a.saplings} sapling(s) · {a.planted ? "planted" : "planned"}</p>
                <input className="input mt-1" placeholder="Species (e.g. neem)" defaultValue={a.species} onBlur={e => set(p => ({ ...p, activities: p.activities.map(x => x.id === a.id ? { ...x, species: e.target.value } : x) }))} />
                <input className="input mt-1" placeholder="Evidence photo link" defaultValue={a.evidenceUrl} onBlur={e => set(p => ({ ...p, activities: p.activities.map(x => x.id === a.id ? { ...x, evidenceUrl: e.target.value, planted: !!e.target.value } : x) }))} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card text-center print:block">
        <p className="font-display text-2xl text-sindoor">Certificate of intent</p>
        <p>{s.wedding.name} planned a gentler celebration. Verified score {sc.verified}/100. Projected {sc.projected}/100.</p>
        <p className="text-xs">Self-reported summary generated by EcoRiwaaz. Not an official environmental certification.</p>
      </section>
    </div>
  );
}
