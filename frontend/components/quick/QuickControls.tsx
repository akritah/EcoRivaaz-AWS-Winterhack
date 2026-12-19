"use client";
import { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Minus, Plus, Save } from "lucide-react";
import { AuditDataStatus, PlasticEntryMode, PlasticUnit, WeddingEvent } from "@shared";

export function StatusBadge({ status }: { status: AuditDataStatus }) {
  if (status === "verified") {
    return <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-xs font-semibold text-white"><Check size={12} /> verified</span>;
  }
  if (status === "recorded") {
    return <span className="inline-flex items-center gap-1 rounded-full bg-marigold px-2.5 py-0.5 text-xs font-semibold text-white">recorded</span>;
  }
  return <span className="inline-flex items-center gap-1 rounded-full bg-turmeric/50 px-2.5 py-0.5 text-xs font-semibold text-wine">estimated</span>;
}

export function AutoSavePill({ savedAt }: { savedAt?: string }) {
  const label = savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : "Autosaves as you edit";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-ivory px-3 py-1 text-xs font-semibold text-wine/80">
      <Save size={12} className="text-gold" /> {label}
    </span>
  );
}

const MODE_META: { id: PlasticEntryMode; label: string; desc: string }[] = [
  { id: "quick", label: "Quick Estimate", desc: "5 questions, instant baseline" },
  { id: "smart", label: "Smart Mode", desc: "Prepopulated & one-tap steppers" },
  { id: "detailed", label: "Detailed Audit", desc: "Actuals, suppliers & evidence" },
];

export function ModeSwitch({
  mode,
  onChange,
  compact = false,
}: {
  mode: PlasticEntryMode;
  onChange: (m: PlasticEntryMode) => void;
  compact?: boolean;
}) {
  return (
    <div role="tablist" aria-label="Entry mode" className="grid grid-cols-3 gap-2 rounded-2xl border border-gold/40 bg-peach/60 p-1.5">
      {MODE_META.map(m => {
        const active = mode === m.id;
        return (
          <button
            key={m.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(m.id)}
            className={`min-h-[44px] rounded-xl px-2 py-2 text-center transition ${
              active ? "bg-vermillion text-ivory shadow-sm" : "text-wine hover:bg-white/60"
            }`}
          >
            <p className="text-xs sm:text-sm font-bold leading-tight">{m.label}</p>
            {!compact && <p className={`mt-0.5 hidden sm:block text-[11px] ${active ? "text-ivory/85" : "text-wine/70"}`}>{m.desc}</p>}
          </button>
        );
      })}
    </div>
  );
}

export function SelectionCard({
  selected,
  onClick,
  title,
  description,
  badge,
  icon,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  description?: string;
  badge?: string;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`min-h-[64px] w-full rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.98] ${
        selected
          ? "border-vermillion bg-peach/50 shadow-invite"
          : "border-gold/40 bg-white/80 hover:border-marigold hover:bg-ivory"
      }`}
    >
      <div className="flex items-start gap-3">
        {icon && <div className="mt-0.5 text-sindoor">{icon}</div>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-wine">{title}</span>
            {badge && <span className="tag-est">{badge}</span>}
          </div>
          {description && <p className="mt-0.5 text-xs text-wine/75">{description}</p>}
        </div>
        {selected && (
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-vermillion text-ivory">
            <Check size={14} />
          </span>
        )}
      </div>
    </button>
  );
}

export function QuantityStepper({
  value,
  onChange,
  step = 10,
  min = 0,
  unit,
  supportedUnits,
  onUnitChange,
  itemsPerContainer,
  onItemsPerContainerChange,
  suggestions,
  label,
  hint,
}: {
  value: number;
  onChange: (n: number) => void;
  step?: number;
  min?: number;
  unit?: PlasticUnit;
  supportedUnits?: PlasticUnit[];
  onUnitChange?: (u: PlasticUnit) => void;
  itemsPerContainer?: number;
  onItemsPerContainerChange?: (n: number) => void;
  suggestions?: number[];
  label?: string;
  hint?: string;
}) {
  const safeVal = Number.isFinite(value) ? value : 0;
  const dec = () => onChange(Math.max(min, +(safeVal - step).toFixed(2)));
  const inc = () => onChange(+(safeVal + step).toFixed(2));

  return (
    <div className="space-y-2">
      {label && <p className="text-xs font-semibold text-wine/80">{label}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-2xl border border-gold/60 bg-white overflow-hidden">
          <button
            type="button"
            aria-label={`Decrease by ${step}`}
            onClick={dec}
            className="flex h-11 w-11 items-center justify-center bg-peach/50 text-wine hover:bg-turmeric/50 active:scale-95 transition"
          >
            <Minus size={16} />
          </button>
          <input
            type="number"
            min={min}
            step="any"
            inputMode="decimal"
            aria-label={label ?? "Quantity"}
            value={safeVal}
            onChange={e => {
              const parsed = e.target.value === "" ? 0 : Number(e.target.value);
              if (Number.isFinite(parsed) && parsed >= min) onChange(parsed);
            }}
            className="h-11 w-24 border-x border-gold/30 bg-white px-2 text-center text-base font-bold text-wine focus:outline-none focus:ring-2 focus:ring-inset focus:ring-marigold"
          />
          <button
            type="button"
            aria-label={`Increase by ${step}`}
            onClick={inc}
            className="flex h-11 w-11 items-center justify-center bg-peach/50 text-wine hover:bg-turmeric/50 active:scale-95 transition"
          >
            <Plus size={16} />
          </button>
        </div>

        {unit && supportedUnits && onUnitChange && (
          <select
            aria-label="Unit"
            value={unit}
            onChange={e => onUnitChange(e.target.value as PlasticUnit)}
            className="h-11 rounded-xl border border-gold/60 bg-white px-2.5 text-sm font-semibold text-wine focus:outline-none focus:ring-2 focus:ring-marigold"
          >
            {supportedUnits.map(u => (
              <option key={u} value={u}>
                {u === "unit" ? "units" : u === "packet" ? "packets" : u === "box" ? "boxes" : "kg"}
              </option>
            ))}
          </select>
        )}

        {(unit === "box" || unit === "packet") && onItemsPerContainerChange && (
          <label className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-ivory px-2.5 py-1.5 text-xs">
            <span className="text-wine/80">Items/{unit}:</span>
            <input
              type="number"
              min={1}
              value={itemsPerContainer ?? (unit === "box" ? 100 : 25)}
              onChange={e => onItemsPerContainerChange(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 rounded-lg border border-gold/50 bg-white px-1.5 py-0.5 text-center font-semibold"
            />
          </label>
        )}
      </div>

      {suggestions && suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-wine/65">Quick:</span>
          {suggestions.map(n => (
            <button
              key={n}
              type="button"
              onClick={() => onChange(n)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                safeVal === n ? "bg-marigold text-white" : "border border-gold/40 bg-ivory text-wine hover:bg-peach"
              }`}
            >
              {n.toLocaleString("en-IN")}
            </button>
          ))}
        </div>
      )}
      {hint && <p className="text-xs text-wine/70">{hint}</p>}
    </div>
  );
}

export function CollapsibleDetails({
  title = "Edit details",
  defaultOpen = false,
  children,
}: {
  title?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-gold/30 bg-ivory/60">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="flex min-h-[40px] w-full items-center justify-between px-3.5 py-2 text-xs font-semibold text-sindoor"
      >
        <span>{title}</span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && <div className="border-t border-gold/25 p-3.5">{children}</div>}
    </div>
  );
}

export function CopyEventBar({
  events,
  targetEventId,
  onCopy,
  label = "Copy setup from another function",
}: {
  events: WeddingEvent[];
  targetEventId: string;
  onCopy: (fromEventId: string) => void;
  label?: string;
}) {
  const sources = events.filter(e => e.id !== targetEventId);
  const [fromId, setFromId] = useState(sources[0]?.id ?? "");
  if (sources.length === 0) return null;
  const effectiveFrom = sources.some(e => e.id === fromId) ? fromId : sources[0].id;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-gold/40 bg-ivory px-3 py-2 text-xs">
      <Copy size={14} className="text-sindoor shrink-0" />
      <span className="font-semibold text-wine">{label}:</span>
      <select
        className="rounded-lg border border-gold/50 bg-white px-2 py-1 font-semibold text-wine"
        value={effectiveFrom}
        onChange={e => setFromId(e.target.value)}
      >
        {sources.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      <button
        type="button"
        onClick={() => onCopy(effectiveFrom)}
        className="rounded-full bg-peach px-3 py-1 font-semibold text-wine hover:bg-turmeric/60"
      >
        Use as draft
      </button>
    </div>
  );
}
