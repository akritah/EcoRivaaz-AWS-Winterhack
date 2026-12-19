"use client";
import { useEffect, useRef, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Download, Play, Upload } from "lucide-react";
import { calcLighting, compareLighting, Level, LEVEL_FACTOR, operationsSheetCsv, zoneKw, effectiveLevel, Zone, Fixture } from "@shared";
import { useWedding } from "@/lib/store";
import { Counter, Field, Heading, inr } from "@/components/ui";
import { Bijli } from "@/components/Characters";
import { call, hasApi } from "@/lib/api";
import { CollapsibleDetails, CopyEventBar, QuantityStepper } from "@/components/quick/QuickControls";

const LEVELS: Level[] = ["off", "low", "medium", "high"];
export default function Lighting() {
  const { s, set, say } = useWedding();
  const [view, setView] = useState<"original" | "optimised">(s.lightingMode);
  const [evId, setEvId] = useState(s.events[0]?.id ?? ""); const [playing, setPlaying] = useState(false);
  const [bg, setBg] = useState<string | null>(null); const [sel, setSel] = useState<string | null>(null);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null); const svg = useRef<SVGSVGElement>(null);
  useEffect(() => setView(s.lightingMode), [s.lightingMode]);
  useEffect(() => { if (!playing) return; const i = setInterval(() => setEvId(cur => { const k = s.events.findIndex(e => e.id === cur); return s.events[(k + 1) % s.events.length].id; }), 1600); return () => clearInterval(i); }, [playing, s.events]);

  const cmp = compareLighting(s.events, s.zones, s.matrix);
  const ev = s.events.find(e => e.id === evId) ?? s.events[0];
  const lvl = (z: Zone): Level => view === "original" ? "high" : effectiveLevel(z, s.matrix[ev?.id]?.[z.id] ?? "low");
  const chart = s.events.map(e => ({ name: e.name, Original: +calcLighting([e], s.zones, s.matrix, "original").kwh.toFixed(1), Optimised: +calcLighting([e], s.zones, s.matrix, "optimised").kwh.toFixed(1) }));

  const pt = (e: React.PointerEvent) => { const r = svg.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 620, y: ((e.clientY - r.top) / r.height) * 320 }; };
  const onMove = (e: React.PointerEvent) => { if (!drag.current) return; const p = pt(e); set(st => ({ ...st, zones: st.zones.map(z => z.id === drag.current!.id ? { ...z, x: Math.max(0, Math.min(620 - z.w, p.x - drag.current!.dx)), y: Math.max(0, Math.min(320 - z.h, p.y - drag.current!.dy)) } : z) })); };
  const setLevel = (zid: string, l: Level) => set(p => ({ ...p, matrix: { ...p.matrix, [ev.id]: { ...(p.matrix[ev.id] ?? {}), [zid]: l } } }));
  const upZone = (id: string, patch: Partial<Zone>) => set(p => ({ ...p, zones: p.zones.map(z => z.id === id ? { ...z, ...patch } : z) }));
  const addFixture = (zid: string, f: Fixture) => set(p => ({ ...p, zones: p.zones.map(z => z.id === zid ? { ...z, fixtures: [...z.fixtures, f] } : z) }));
  const addZone = () => set(p => ({ ...p, zones: [...p.zones, { id: "z-" + Date.now(), name: "New zone", x: 20, y: 20, w: 120, h: 80, occupancy: "occupied", safetyCritical: false, fixtures: [] }] }));
  const csv = async () => {
    let text = operationsSheetCsv(s.events, s.zones, s.matrix);
    if (hasApi()) { try { text = await call<string>("POST", "/lighting/ops-sheet", { events: s.events, zones: s.zones, matrix: s.matrix }); } catch {} }
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = "lighting-operations-sheet.csv"; a.click();
  };
  const upload = async (file?: File) => {
    if (!file) return; setBg(URL.createObjectURL(file));
    if (hasApi()) try { const { uploadUrl } = await call("POST", "/uploads/floorplan", { weddingId: s.wedding.id, contentType: file.type }); await fetch(uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file }); say("Bijli", "Floor plan saved to private S3 storage."); } catch { say("Bijli", "Shown here, but the upload to S3 failed."); }
  };
  const colour = (l: Level) => `rgba(239,141,50,${0.12 + LEVEL_FACTOR[l] * 0.75})`;
  const selZone = s.zones.find(z => z.id === sel);

  const eventHours = (e?: typeof ev) => {
    if (!e) return 4;
    const [sh, sm] = e.start.split(":").map(Number), [eh, em] = e.end.split(":").map(Number);
    let d = (eh * 60 + em) - (sh * 60 + sm); if (d < 0) d += 1440;
    return Math.max(1, Math.round(d / 60));
  };
  const setQuickHours = (hrs: number) => {
    if (!ev) return;
    const [sh, sm] = ev.start.split(":").map(Number);
    const totalMin = (sh * 60 + sm + hrs * 60) % 1440;
    const end = `${String(Math.floor(totalMin / 60)).padStart(2, "0")}:${String(totalMin % 60).padStart(2, "0")}`;
    set(p => ({ ...p, events: p.events.map(x => x.id === ev.id ? { ...x, end } : x) }));
  };
  const copyLightingFrom = (fromId: string) => {
    if (!ev || fromId === ev.id) return;
    set(p => ({ ...p, matrix: { ...p.matrix, [ev.id]: { ...(p.matrix[fromId] ?? {}) } } }));
    say("Bijli", `Copied zone brightness levels from ${s.events.find(e => e.id === fromId)?.name ?? fromId}.`);
  };
  const quickSetFixture = (zid: string, fType: Fixture["type"], count: number) => {
    const defaultWatts: Record<Fixture["type"], number> = { led: 20, decorative: 10, spotlight: 150, stage: 300, ambient: 15, outdoor: 40, safety: 20, emergency: 10 };
    set(p => ({
      ...p,
      zones: p.zones.map(z => {
        if (z.id !== zid) return z;
        const idx = z.fixtures.findIndex(f => f.type === fType);
        if (idx >= 0) return { ...z, fixtures: z.fixtures.map((f, i) => i === idx ? { ...f, count: Math.max(0, count) } : f) };
        return { ...z, fixtures: [...z.fixtures, { id: `qf-${Date.now()}`, type: fType, count: Math.max(0, count), watts: defaultWatts[fType], dimmable: fType !== "emergency" && fType !== "safety", essential: fType === "safety" || fType === "emergency" }] };
      }),
    }));
  };

  return (<div className="space-y-6">
    <Heading title="Smart venue lighting" sub="Quick zone setup with automatic kWh calculation. Safety and emergency lights are always locked ON." />

    {/* Quick Setup Bar */}
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-sindoor">Quick lighting setup</h2>
          <p className="text-xs text-wine/75">Pick function, operating hours, and adjust fixture counts — kWh updates automatically.</p>
        </div>
        <select aria-label="Event" className="input !w-auto" value={ev?.id} onChange={e => setEvId(e.target.value)}>{s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-wine/80">Operating hours ({ev?.name}):</span>
          {[2, 3, 4, 5, 6].map(h => (
            <button key={h} onClick={() => setQuickHours(h)} className={`rounded-full px-3 py-1.5 font-semibold ${eventHours(ev) === h ? "bg-vermillion text-ivory" : "bg-peach text-wine hover:bg-turmeric/50"}`}>{h}h</button>
          ))}
        </div>
        {ev && <CopyEventBar events={s.events} targetEventId={ev.id} label="Copy levels from" onCopy={copyLightingFrom} />}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {s.zones.map(z => {
          const primary = z.fixtures[0];
          const curLevel = s.matrix[ev?.id]?.[z.id] ?? "low";
          return (
            <div key={z.id} className="card-inner space-y-2">
              <div className="flex items-center justify-between">
                <p className="font-bold text-wine">{z.name}</p>
                <span className="text-[11px] font-semibold text-sindoor">{zoneKw(z, "all").toFixed(1)} kW</span>
              </div>
              <div className="flex gap-1" role="radiogroup" aria-label={`${z.name} level`}>
                {LEVELS.map(l => (
                  <button key={l} role="radio" aria-checked={curLevel === l} onClick={() => setLevel(z.id, l)} className={`flex-1 rounded-lg border px-1 py-1.5 text-[11px] font-semibold ${curLevel === l ? "bg-marigold text-white border-marigold" : "bg-white border-gold/30"}`}>{l}</button>
                ))}
              </div>
              {primary && (
                <CollapsibleDetails title={`Fixtures (${primary.type}: ${primary.count})`}>
                  <QuantityStepper
                    label={`${primary.type} fixture count`}
                    value={primary.count}
                    step={5}
                    onChange={n => quickSetFixture(z.id, primary.type, n)}
                    suggestions={[0, 10, 20, 40, 60]}
                  />
                </CollapsibleDetails>
              )}
            </div>
          );
        })}
      </div>
    </section>

    <div className="flex flex-wrap items-center gap-3">
      <div role="tablist" className="flex rounded-full bg-peach p-1">{(["original", "optimised"] as const).map(m => <button key={m} role="tab" aria-selected={view === m} onClick={() => setView(m)} className={`rounded-full px-4 py-1 font-semibold ${view === m ? "bg-vermillion text-ivory" : ""}`}>{m === "original" ? "Original wedding plan" : "EcoRiwaaz optimised plan"}</button>)}</div>
      <select aria-label="Event" className="input !w-auto" value={ev?.id} onChange={e => setEvId(e.target.value)}>{s.events.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
      <button className="btn-ghost" onClick={() => { setView("optimised"); setPlaying(p => !p); }}><Play size={14} />{playing ? "Pause" : "Play timeline"}</button>
      <label className="btn-ghost cursor-pointer"><Upload size={14} />Upload floor plan<input type="file" accept="image/*" hidden onChange={e => upload(e.target.files?.[0])} /></label>
      <button className="btn-ghost" onClick={addZone}>Add zone</button>
    </div>

    <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
      <div className="card !p-2"><svg ref={svg} viewBox="0 0 620 320" className="w-full touch-none select-none" onPointerMove={onMove} onPointerUp={() => (drag.current = null)} role="img" aria-label="Venue floor plan">
        {bg && <image href={bg} width="620" height="320" opacity=".35" preserveAspectRatio="xMidYMid slice" />}
        {s.zones.map(z => { const l = lvl(z); return (<g key={z.id} onPointerDown={e => { const p = pt(e); drag.current = { id: z.id, dx: p.x - z.x, dy: p.y - z.y }; setSel(z.id); (e.target as Element).setPointerCapture?.(e.pointerId); }} className="cursor-move">
          <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="10" fill={colour(l)} stroke={sel === z.id ? "#C83E36" : z.safetyCritical ? "#642E35" : "#C49A45"} strokeWidth={sel === z.id ? 3 : 1.5} strokeDasharray={z.occupancy === "unoccupied" ? "5 4" : undefined} style={{ transition: "fill .6s" }} />
          <text x={z.x + 8} y={z.y + 18} fontSize="12" fontWeight="700" fill="#642E35">{z.name}</text>
          <text x={z.x + 8} y={z.y + 34} fontSize="11" fill="#642E35">{l.toUpperCase()}{z.safetyCritical ? " · safety" : ""}</text></g>); })}</svg>
        <p className="px-2 pb-1 text-xs">Drag zones to match your venue. Dashed outline = unoccupied. Dark outline = safety-critical.</p></div>

      <div className="space-y-4">
        <div className="card"><div className="flex items-center gap-3"><Bijli size={56} happy={view === "optimised"} /><div>
          <p className="text-sm">Estimated <span className="tag-est">estimate</span> if the schedule is followed</p>
          <p className="font-display text-3xl text-sindoor"><Counter value={cmp.savedKwh} suffix=" kWh saved" /></p></div></div>
          <p className="mt-2 text-sm">{cmp.baselineKwh.toFixed(0)} → {cmp.optimisedKwh.toFixed(0)} kWh (<b>{cmp.pctReduction.toFixed(0)}%</b> lower overall, <b>{cmp.nonEssentialPctReduction.toFixed(0)}%</b> lower for non-essential lighting) · {cmp.co2AvoidedKg.toFixed(0)} kg CO₂ · {inr(cmp.costSavedInr)} at ₹9/kWh</p>
          <div className="mt-3 flex gap-2"><button className="btn-primary" disabled={s.lightingMode === "optimised"} onClick={() => { set(p => ({ ...p, lightingMode: "optimised" })); say("Bijli", "Optimised schedule applied. Savings stay estimates until you enter metered kWh."); }}>{s.lightingMode === "optimised" ? "Optimised plan applied" : "Apply optimised plan"}</button>
            <button className="btn-ghost" onClick={csv}><Download size={14} />Operations sheet</button></div>
          <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold">Assumptions</summary><ul className="ml-4 list-disc">{cmp.record.assumptions.map(a => <li key={a}>{a}</li>)}<li>{cmp.record.limitations.join(" ")}</li></ul></details></div>
        <div className="card h-56"><ResponsiveContainer><BarChart data={chart}><XAxis dataKey="name" fontSize={11} /><YAxis fontSize={11} unit=" kWh" width={60} /><Tooltip /><Bar dataKey="Original" fill="#C83E36" /><Bar dataKey="Optimised" fill="#F5C44E" /></BarChart></ResponsiveContainer></div>
      </div>
    </div>

    <section className="card"><h2 className="font-display text-2xl text-sindoor">Levels for {ev?.name}</h2><p className="text-sm">Choose how bright each zone should be. Safety-critical zones stay at Low or above.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{s.zones.map(z => <div key={z.id} className="card-inner"><p className="font-semibold">{z.name}</p><p className="text-xs">{zoneKw(z, "all").toFixed(1)} kW connected</p>
        <div className="mt-1 flex gap-1" role="radiogroup" aria-label={`${z.name} level`}>{LEVELS.map(l => <button key={l} role="radio" aria-checked={(s.matrix[ev.id]?.[z.id] ?? "low") === l} onClick={() => setLevel(z.id, l)} className={`flex-1 rounded-lg border px-1 py-1 text-xs ${(s.matrix[ev.id]?.[z.id] ?? "low") === l ? "bg-marigold text-white" : "bg-white"}`}>{l}</button>)}</div></div>)}</div></section>

    {selZone && <section className="card"><h2 className="font-display text-2xl text-sindoor">{selZone.name}</h2>
      <div className="grid gap-3 md:grid-cols-4"><Field label="Name"><input className="input" value={selZone.name} onChange={e => upZone(selZone.id, { name: e.target.value })} /></Field>
        <Field label="Occupancy"><select className="input" value={selZone.occupancy} onChange={e => upZone(selZone.id, { occupancy: e.target.value as any })}><option>occupied</option><option>unoccupied</option><option>reserved</option></select></Field>
        <Field label="Safety-critical"><select className="input" value={String(selZone.safetyCritical)} onChange={e => upZone(selZone.id, { safetyCritical: e.target.value === "true" })}><option value="false">No</option><option value="true">Yes</option></select></Field></div>
      <table className="mt-3 w-full text-sm"><thead><tr className="text-left"><th>Fixture</th><th>Count</th><th>Watts</th><th>Dimmable</th><th>Role</th></tr></thead><tbody>{selZone.fixtures.map(f => <tr key={f.id} className="border-t border-gold/30"><td>{f.type}</td><td>{f.count}</td><td>{f.watts}</td><td>{f.dimmable ? "Yes" : "No"}</td><td>{f.type === "emergency" ? "Emergency (always on)" : f.essential ? "Essential" : "Decorative"}</td></tr>)}</tbody></table>
      <button className="btn-ghost mt-2" onClick={() => addFixture(selZone.id, { id: "f-" + Date.now(), type: "led", count: 10, watts: 10, dimmable: true, essential: false })}>Add 10 LED fixtures (10 W)</button></section>}
  </div>);
}
