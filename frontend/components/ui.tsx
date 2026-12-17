"use client";
import { animate } from "framer-motion";
import { useEffect, useRef } from "react";

export function Counter({ value, decimals = 0, suffix = "" }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null); const prev = useRef(0);
  useEffect(() => { const c = animate(prev.current, value, { duration: .8, onUpdate: v => { if (ref.current) ref.current.textContent = v.toFixed(decimals) + suffix; } }); prev.current = value; return () => c.stop(); }, [value]);
  return <span ref={ref}>{value.toFixed(decimals)}{suffix}</span>;
}
export function Ring({ value, label, tone = "marigold" }: { value: number; label: string; tone?: "marigold" | "vermillion" }) {
  const r = 34, c = 2 * Math.PI * r; const colour = value < 40 ? "#C83E36" : value < 70 ? "#EF8D32" : "#C49A45";
  return (<div className="text-center"><svg viewBox="0 0 80 80" width="96" height="96" role="img" aria-label={`${label}: ${value} out of 100`}>
    <circle cx="40" cy="40" r={r} fill="none" stroke="#F5D6C2" strokeWidth="8" />
    <circle cx="40" cy="40" r={r} fill="none" stroke={colour} strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 40 40)" style={{ transition: "stroke-dashoffset .8s" }} />
    <text x="40" y="45" textAnchor="middle" fontSize="18" fontWeight="700" fill="#642E35">{value}</text></svg><p className="text-sm font-semibold">{label}</p></div>);
}
export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => <label className="block"><span className="label">{label}</span>{children}</label>;
export const Heading = ({ title, sub }: { title: string; sub?: string }) => (<header className="mb-6"><h1 className="h-invite">{title}</h1>{sub && <p className="mt-1 max-w-2xl text-wine/80">{sub}</p>}<div className="mt-3 h-px w-40 bg-gradient-to-r from-gold to-transparent" /></header>);
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
