"use client";
import { recommend, scorecard } from "@shared";
import { useWedding } from "@/lib/store";
import { Heading, inr } from "@/components/ui";
import { Malli } from "@/components/Characters";

export default function Interventions() {
  const { s, apply } = useWedding(); const recs = recommend(s); const sc = scorecard(s);
  return (<div>
    <Heading title="Your wedding can do better. Here's how." sub="Nothing changes until you press Apply. Each change recalculates your plan and scorecard." />
    <p className="mb-4">Projected score now: <b>{sc.projected}/100</b>. Verified: <b>{sc.verified}/100</b>.</p>
    <div className="grid gap-4 md:grid-cols-2">
      {recs.map(r => <article key={r.id} className="card">
        <p className="tag-est">{r.pillar}</p>
        <h2 className="mt-1 font-display text-xl text-sindoor">{r.problem}</h2>
        <p className="mt-1">{r.solution}</p>
        <dl className="mt-2 grid grid-cols-2 gap-1 text-sm"><dt className="font-semibold">Estimated cost</dt><dd>{r.costInr ? inr(r.costInr) : "Free"}</dd><dt className="font-semibold">Expected benefit</dt><dd>{r.benefit}</dd><dt className="font-semibold">Difficulty</dt><dd>{r.difficulty}</dd><dt className="font-semibold">Time</dt><dd>{r.time}</dd><dt className="font-semibold">Adds to timeline</dt><dd>{r.timelineable ? "Yes" : "No"}</dd></dl>
        <button className="btn-primary mt-3" onClick={() => apply(r.id)}>Apply this change</button></article>)}
    </div>
    {recs.length === 0 && <div className="card flex items-center gap-4"><Malli size={64} happy /><p>Every suggestion has been applied. Record real outcomes on the Scorecard to turn plans into verified results.</p></div>}
    {s.applied.length > 0 && <p className="mt-6 text-sm">Applied: {s.applied.join(", ")}</p>}
  </div>);
}
