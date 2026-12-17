"use client";
import { useState } from "react";
import { matchNgos, portionsFromKg } from "@shared";
import { useWedding } from "@/lib/store";
import { Field, Heading } from "@/components/ui";
import { Annapurna } from "@/components/Characters";

export default function NgoDashboard() {
  const { s, ngos, move } = useWedding(); const [ngoId, setNgoId] = useState(ngos[0].id); const ngo = ngos.find(n => n.id === ngoId)!;
  const [err, setErr] = useState<string | null>(null); const [pick, setPick] = useState<Record<string, string>>({}); const [kg, setKg] = useState<Record<string, string>>({});
  const rows = s.donations.map(d => ({ d, l: s.listings.find(l => l.id === d.listingId)! })).filter(x => x.l);
  const open = rows.filter(({ d, l }) => d.status === "LISTED" && matchNgos(l, [ngo]).length > 0);
  const mine = rows.filter(({ d }) => d.ngoId === ngo.id);
  const act = async (id: string, to: any, extra?: any) => setErr(await move(id, to, extra));
  return (<div className="space-y-6">
    <Heading title="NGO dashboard" sub="Demo mode: choose a fictional demo NGO to act as. Real partners need verification before they appear here." />
    <div className="flex items-center gap-3"><Annapurna size={48} /><select className="input !w-auto" aria-label="Acting as" value={ngoId} onChange={e => setNgoId(e.target.value)}>{ngos.map(n => <option key={n.id} value={n.id}>{n.name}</option>)}</select><span className="tag-est">{ngo.city} · {ngo.capacityKg} kg capacity</span></div>
    {err && <p role="alert" className="rounded-xl bg-vermillion/10 p-2 text-sindoor">{err}</p>}
    <section className="card"><h2 className="font-display text-2xl text-sindoor">Nearby listings</h2>
      {open.length === 0 && <p>No open listings match this NGO. Ask the organiser to list surplus from the Food page.</p>}
      {open.map(({ d, l }) => <div key={d.id} className="card-inner mt-2"><p className="font-semibold">{l.food}: {l.quantityKg} kg ({l.diet})</p><p className="text-sm">Pickup: {l.pickupLocation} before {new Date(l.pickupDeadline).toLocaleString()} · Contact {l.contact}</p>
        <div className="mt-2 flex gap-2"><button className="btn-primary" onClick={() => act(d.id, "ACCEPTED", { ngoId: ngo.id })}>Accept</button><button className="btn-ghost" onClick={() => act(d.id, "DECLINED", { ngoId: ngo.id })}>Decline</button></div></div>)}</section>
    <section className="card"><h2 className="font-display text-2xl text-sindoor">My pickups</h2>
      {mine.length === 0 && <p>Accepted listings appear here.</p>}
      {mine.map(({ d, l }) => <div key={d.id} className="card-inner mt-2"><p className="font-semibold">{l.food} · <span className="tag-ver">{d.status.replace("_", " ")}</span></p>
        {d.status === "ACCEPTED" && <div className="mt-2 flex items-end gap-2"><Field label="Pickup time"><input type="datetime-local" className="input" value={pick[d.id] ?? ""} onChange={e => setPick({ ...pick, [d.id]: e.target.value })} /></Field><button className="btn-primary" onClick={() => act(d.id, "PICKUP_SCHEDULED", { pickupTime: pick[d.id] ? new Date(pick[d.id]).toISOString() : undefined })}>Schedule pickup</button></div>}
        {d.status === "PICKUP_SCHEDULED" && <div className="mt-2 flex items-end gap-2"><Field label="Actual quantity collected (kg)"><input type="number" className="input" value={kg[d.id] ?? ""} onChange={e => setKg({ ...kg, [d.id]: e.target.value })} /></Field><button className="btn-primary" onClick={() => act(d.id, "COLLECTED", { collectedKg: +kg[d.id] })}>Confirm collection</button></div>}
        {d.status === "COLLECTED" && <button className="btn-primary mt-2" onClick={() => act(d.id, "COMPLETED")}>Mark donation completed</button>}
        {d.collectedKg ? <p className="text-sm">Collected {d.collectedKg} kg (~{portionsFromKg(d.collectedKg)} portions)</p> : null}</div>)}</section>
  </div>);
}
