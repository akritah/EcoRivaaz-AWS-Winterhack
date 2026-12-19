"use client";
import { useState } from "react";
import { Check, CheckCheck, X } from "lucide-react";
import { recommend, computeEnvironmentalImpact } from "@shared";
import { useWedding } from "@/lib/store";
import { Heading, inr } from "@/components/ui";
import { Malli } from "@/components/Characters";
import { CollapsibleDetails } from "@/components/quick/QuickControls";

export default function Interventions() {
  const { s, setInterventionLifecycle } = useWedding();
  const recs = recommend(s);
  const impact = computeEnvironmentalImpact(s);
  const savedPct = impact.baselineCo2eKg > 0 ? Math.round((impact.projectedSavedCo2eKg / impact.baselineCo2eKg) * 100) : 0;
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [selectedOpt, setSelectedOpt] = useState<Record<string, string>>({});
  const decisions = Object.values(s.interventionDecisions ?? {});

  return (
    <div className="space-y-6">
      <Heading
        title="Gentle Swap Ideas"
        sub="Every small choice helps — pick the option that feels right for your wedding, or skip anything that doesn't fit."
      />

      <div className="card flex flex-wrap items-center gap-6 bg-gradient-to-r from-ivory via-white to-peach/30">
        <div>
          <p className="text-xs font-semibold text-wine/70">Estimated footprint reduction</p>
          <p className="font-display text-3xl text-sindoor">~{savedPct}% lighter</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-wine/70">Reference tree-years saved*</p>
          <p className="font-display text-3xl text-marigold">~{impact.treeYearEquivSavedProjected}</p>
        </div>
        <div className="text-xs text-wine/80">
          <p>Picking an option updates your <b>projected</b> savings right away.</p>
          <p>Mark it done after your celebration to keep your keepsake up to date.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {recs.map(r => {
          const dec = s.interventionDecisions?.[r.id];
          const activeOptId = selectedOpt[r.id] ?? dec?.selectedOptionId ?? r.options?.[0]?.id;
          const activeOpt = r.options?.find(o => o.id === activeOptId) ?? r.options?.[0];
          const displayCost = activeOpt?.costInr ?? r.costInr;
          const displayBenefit = activeOpt?.benefit ?? r.benefit;

          return (
            <article key={r.id} className={`card space-y-2.5 border-l-4 ${dec?.status === "implemented" ? "border-gold" : dec?.status === "accepted" ? "border-marigold" : dec?.status === "rejected" ? "border-peach opacity-80" : "border-turmeric"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="tag-est capitalize">{r.pillar}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  dec?.status === "implemented" ? "bg-gold text-white" :
                  dec?.status === "accepted" ? "bg-marigold text-white" :
                  dec?.status === "rejected" ? "bg-peach text-wine" : "bg-ivory border border-gold/40 text-wine"
                }`}>
                  {dec?.status === "implemented" ? "done" : dec?.status === "accepted" ? "chosen" : dec?.status === "rejected" ? "skipped" : "idea"}
                </span>
              </div>
              <h2 className="font-display text-xl text-sindoor">{r.problem}</h2>
              <p className="text-sm text-wine/85">{r.solution}</p>

              {r.options && r.options.length > 0 && (
                <div className="space-y-1.5 pt-1" role="radiogroup" aria-label={`Options for ${r.problem}`}>
                  <p className="text-[11px] font-semibold text-wine/70">Choose an option:</p>
                  {r.options.map(opt => {
                    const selected = opt.id === activeOpt?.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setSelectedOpt(p => ({ ...p, [r.id]: opt.id }))}
                        className={`w-full rounded-xl border px-3 py-2 text-left text-xs transition ${
                          selected ? "border-vermillion bg-peach/50 font-semibold text-wine" : "border-gold/30 bg-white/80 text-wine/85 hover:bg-ivory"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span>{opt.label}</span>
                          {opt.costInr !== undefined && (
                            <span className="text-[10px] font-semibold text-sindoor">{opt.costInr ? inr(opt.costInr) : "Free"}</span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-1 text-xs pt-1">
                <dt className="font-semibold">Estimated cost</dt><dd>{displayCost ? inr(displayCost) : "Free / lower"}</dd>
                <dt className="font-semibold">Helpful impact</dt><dd>{displayBenefit}</dd>
                <dt className="font-semibold">Effort</dt><dd>{r.difficulty}</dd>
                <dt className="font-semibold">Timing</dt><dd>{r.time}</dd>
              </dl>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  className="btn-primary !py-1.5 !px-3.5 text-xs"
                  onClick={() => setInterventionLifecycle(r.id, "accepted", { expectedPlasticSavedKg: r.expectedPlasticSavedKg, selectedOptionId: activeOpt?.id })}
                >
                  <Check size={14} /> Choose this
                </button>
                <button
                  className="btn-ghost !py-1.5 !px-3.5 text-xs"
                  onClick={() => setInterventionLifecycle(r.id, "implemented", {
                    evidenceNote: notes[r.id] || "Confirmed done",
                    expectedPlasticSavedKg: r.expectedPlasticSavedKg,
                    selectedOptionId: activeOpt?.id,
                  })}
                >
                  <CheckCheck size={14} /> Mark done
                </button>
                <button
                  className="btn-ghost !py-1.5 !px-3.5 text-xs"
                  onClick={() => setInterventionLifecycle(r.id, "rejected", { reason: notes[r.id] || "Skipped for now", selectedOptionId: activeOpt?.id })}
                >
                  <X size={14} /> Skip
                </button>
              </div>

              <CollapsibleDetails title="Add a note (optional)">
                <input
                  className="input text-xs"
                  placeholder="e.g. Confirmed with decorator / preference note"
                  value={notes[r.id] ?? ""}
                  onChange={e => setNotes(p => ({ ...p, [r.id]: e.target.value }))}
                />
              </CollapsibleDetails>
            </article>
          );
        })}
      </div>

      {recs.length === 0 && (
        <div className="card flex items-center gap-4">
          <Malli size={64} happy />
          <p>You&apos;ve chosen every suggested swap for this celebration! Head to Green Mandap Keepsake to view your summary card.</p>
        </div>
      )}

      {decisions.length > 0 && (
        <section className="card space-y-2">
          <h2 className="font-display text-2xl text-sindoor">Your Saved Choices</h2>
          <ul className="space-y-1.5 text-xs">
            {decisions.map(d => (
              <li key={d.interventionId} className="card-inner flex flex-wrap items-center justify-between gap-2">
                <span><b>{d.interventionId.replace(/_/g, " ")}</b> · <span className="capitalize font-semibold text-sindoor">{d.status === "implemented" ? "done" : d.status === "accepted" ? "chosen" : "skipped"}</span>{d.evidenceNote ? ` — ${d.evidenceNote}` : d.reason ? ` — ${d.reason}` : ""}</span>
                <span className="text-wine/65">{new Date(d.decidedAt).toLocaleDateString()}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
