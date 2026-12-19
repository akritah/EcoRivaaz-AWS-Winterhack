"use client";
import { useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { Printer, FileDown, Download, TreePine } from "lucide-react";
import { computeEnvironmentalImpact, scorecard } from "@shared";
import { useWedding } from "@/lib/store";
import { Counter, Field, Heading, Ring } from "@/components/ui";
import { call, hasApi } from "@/lib/api";
import { CollapsibleDetails } from "@/components/quick/QuickControls";

export default function Scorecard() {
  const { s, set, say } = useWedding();
  const sc = scorecard(s);
  const impact = useMemo(() => computeEnvironmentalImpact(s), [s]);
  const [kwh, setKwh] = useState("");

  const markUtsav = () => set(p => ({ ...p, applied: p.applied.includes("verified_utsav") ? p.applied : [...p.applied, "verified_utsav"] }));
  const pdf = async () => {
    if (!hasApi()) return window.print();
    try { const r = await call("POST", `/weddings/${s.wedding.id}/report`); window.open(r.url, "_blank"); }
    catch { say("Malli", "Could not generate the PDF. Use Print instead."); }
  };

  const downloadJson = () => {
    const blob = new Blob([JSON.stringify({ wedding: s.wedding, scorecard: sc, impact }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ecoriwaaz-impact-${s.wedding.id}.json`;
    a.click();
  };

  const categoryChartData = impact.categories
    .filter(c => c.key !== "community")
    .map(c => ({
      name: c.label.replace(" & ", "/"),
      Baseline: c.baselineCo2eKg,
      Projected: c.projectedCo2eKg,
      Actual: c.actualCo2eKg,
      VerifiedSaved: c.verifiedCo2eKg,
    }));

  const eventChartData = impact.events.map(ev => ({
    name: ev.eventName,
    LightingSavedCO2e: ev.lightingCo2eSavedKg,
    PlasticCO2e: ev.plasticCo2eKg,
    FireworksCO2e: ev.fireworksCo2eKg,
  }));

  return (
    <div className="space-y-6">
      <Heading title="Positive Impact Summary" sub="Every small step counts! See the pollution, energy, plastic, and food you're saving — estimates stay gently separate from confirmed outcomes." />

      <section className="card bg-gradient-to-br from-ivory via-white to-peach/30">
        <div className="flex flex-wrap items-center gap-8">
          <div>
            <p className="font-display text-5xl text-sindoor">
              ~{impact.baselineCo2eKg > 0 ? Math.round((impact.projectedSavedCo2eKg / impact.baselineCo2eKg) * 100) : 0}%
            </p>
            <p><span className="tag-est">projected</span> lighter footprint vs starting plan</p>
          </div>
          <div>
            <p className="font-display text-5xl text-marigold">~{impact.treeYearEquivSavedProjected}</p>
            <p className="text-sm inline-flex items-center gap-1"><TreePine size={14} /> tree-years equivalent* saved</p>
          </div>
          <div className="border-l border-gold/40 pl-6">
            <p className="text-xs font-semibold text-wine/70">Estimated CO₂e avoided</p>
            <p className="font-display text-3xl text-sindoor">{impact.projectedSavedCo2eKg} kg</p>
            <p className="text-xs text-wine/75">Confirmed saved so far: <b>{impact.verifiedSavedCo2eKg} kg</b></p>
          </div>
          <div className="no-print ml-auto flex flex-wrap gap-2">
            <button className="btn-ghost text-xs" onClick={downloadJson}><Download size={14} /> JSON report</button>
            <button className="btn-primary text-xs" onClick={pdf}>{hasApi() ? <FileDown size={14} /> : <Printer size={14} />}{hasApi() ? "PDF report" : "Print / Save PDF"}</button>
          </div>
        </div>
      </section>

      {/* Baseline vs Projected vs Actual vs Verified CO2e */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card !p-4"><p className="text-xs text-wine/70">Baseline CO₂e <span className="tag-est">est</span></p><p className="font-display text-3xl text-wine">{impact.baselineCo2eKg} kg</p></div>
        <div className="card !p-4"><p className="text-xs text-wine/70">Optimised projected CO₂e</p><p className="font-display text-3xl text-sindoor">{impact.projectedCo2eKg} kg</p></div>
        <div className="card !p-4"><p className="text-xs text-wine/70">Actual recorded CO₂e</p><p className="font-display text-3xl text-marigold">{impact.actualRecordedCo2eKg} kg</p></div>
        <div className="card !p-4"><p className="text-xs text-wine/70">Verified CO₂e saved <span className="tag-ver">ver</span></p><p className="font-display text-3xl text-gold">{impact.verifiedSavedCo2eKg} kg</p><p className="text-[11px] text-wine/70">~{impact.treeYearEquivSavedVerified} tree-years*</p></div>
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

      {/* Category-wise and Event-wise Charts */}
      <section className="grid gap-5 lg:grid-cols-2">
        <div className="card space-y-2">
          <h2 className="font-display text-2xl text-sindoor">Category-wise CO₂e (kg)</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={categoryChartData}>
                <XAxis dataKey="name" fontSize={10} />
                <YAxis fontSize={11} width={45} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Baseline" fill="#C83E36" />
                <Bar dataKey="Projected" fill="#EF8D32" />
                <Bar dataKey="Actual" fill="#F5C44E" />
                <Bar dataKey="VerifiedSaved" fill="#C49A45" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card space-y-2">
          <h2 className="font-display text-2xl text-sindoor">Event-wise footprint (kg CO₂e)</h2>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={eventChartData}>
                <XAxis dataKey="name" fontSize={10} />
                <YAxis fontSize={11} width={45} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="LightingSavedCO2e" name="Lighting saved" fill="#C49A45" />
                <Bar dataKey="PlasticCO2e" name="Plastic" fill="#EF8D32" />
                <Bar dataKey="FireworksCO2e" name="Fireworks" fill="#C83E36" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-display text-2xl text-sindoor">Unified wedding operations overview</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div className="card-inner">
            <p className="text-xs text-wine/70">Single-use plastic <span className="tag-est">audit</span></p>
            <p className="font-display text-2xl text-sindoor">{impact.plasticSummary.totalPlasticWeightKg} kg</p>
            <p className="text-xs">{impact.plasticSummary.adoptedSavingsKg} kg saved via swaps</p>
          </div>
          <div className="card-inner">
            <p className="text-xs text-wine/70">Predicted food surplus <span className="tag-est">estimate</span></p>
            <p className="font-display text-2xl text-sindoor">{sc.stats.predictedSurplusKgEst} kg</p>
            <p className="text-xs">~{sc.stats.predictedSurplusServings} servings</p>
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
        </div>
      </section>

      <section className="no-print card">
        <h2 className="font-display text-2xl text-sindoor">Record verified outcomes</h2>
        <div className="mt-2 grid gap-4 md:grid-cols-3">
          <div>
            <Field label="Metered lighting energy (kWh)"><input type="number" className="input" value={kwh} onChange={e => setKwh(e.target.value)} /></Field>
            <button className="btn-primary mt-2" disabled={!kwh} onClick={() => { set(p => ({ ...p, measuredKwh: +kwh })); say("Bijli", "Metered usage recorded. Energy now has a verified score."); }}>Save meter reading</button>
          </div>
          <div>
            <p className="label">Fireworks replacement</p>
            <button className="btn-ghost" disabled={!s.applied.includes("utsav_of_lights") || s.applied.includes("verified_utsav")} onClick={markUtsav}>Confirm Utsav of Lights took place</button>
          </div>
          <div>
            <p className="label">Saplings (not a carbon offset)</p>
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

      {/* Methodology, Factor Registry & Deduplication */}
      <CollapsibleDetails title={`Emission Factor Registry & Methodology (version ${impact.factorVersion})`}>
        <div className="space-y-3 text-xs">
          <p><b>*Tree-year reference:</b> {impact.treeYearNote}</p>
          <div>
            <p className="font-bold text-sindoor">Double-counting prevention rules:</p>
            <ul className="ml-4 list-disc">{impact.deduplicationNotes.map(n => <li key={n}>{n}</li>)}</ul>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead><tr className="bg-peach"><th className="p-2">Factor</th><th>Value</th><th>Unit</th><th>Geography / Year</th><th>Status</th><th>Source</th></tr></thead>
              <tbody>
                {Object.values(impact.factorsUsed).map(f => (
                  <tr key={f.id} className="border-t border-gold/30">
                    <td className="p-2 font-semibold">{f.label}</td>
                    <td>{f.value}</td>
                    <td>{f.unit}</td>
                    <td>{f.geography} ({f.year})</td>
                    <td><span className={f.status === "documented" ? "tag-ver" : "tag-est"}>{f.status}</span></td>
                    <td>{f.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </CollapsibleDetails>
    </div>
  );
}
