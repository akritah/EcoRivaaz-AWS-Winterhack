"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { CHAR, Malli } from "./Characters";
import { useWedding } from "@/lib/store";
import { answer } from "@shared";
import { call, hasApi } from "@/lib/api";

const NAV = [
  ["/", "Home"],
  ["/wedding", "My Wedding"],
  ["/plastic", "Plastic Audit"],
  ["/fireworks", "Celebrations"],
  ["/lighting", "Lighting"],
  ["/food", "Food"],
  ["/interventions", "Swaps"],
  ["/scorecard", "Impact"],
  ["/certification", "Keepsake"],
  ["/ngo", "NGO mode"],
  ["/reminders", "Staff App"],
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  const isStaffApp = path.startsWith("/reminders");
  const { toasts, s, reset } = useWedding();
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [log, setLog] = useState<{ q: string; a: string }[]>([]);

  const ask = async () => {
    if (!q.trim()) return; const question = q; setQ("");
    let a = answer(question, s);
    if (hasApi()) { try { a = (await call("POST", "/assistant", { weddingId: s.wedding.id, question })).answer; } catch {} }
    setLog(l => [...l, { q: question, a }]);
  };

  if (isStaffApp) {
    return (
      <>
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <div className="fixed bottom-4 left-4 z-40 flex flex-col gap-2" aria-live="polite">
          <AnimatePresence>{toasts.map(t => { const C = CHAR[t.who]; return (
            <motion.div key={t.id} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }} className="card flex max-w-xs items-center gap-2 !p-2"><C size={44} happy /><p className="text-sm"><b>{t.who}:</b> {t.text}</p></motion.div>); })}</AnimatePresence>
        </div>
      </>
    );
  }

  return (<>
    <nav className="sticky top-0 z-30 border-b border-gold/40 bg-ivory/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-4 overflow-x-auto px-4 py-2">
        <Link href="/" className="flex items-center gap-2 shrink-0 group">
          <img
            src="/images/logo.png"
            alt="EcoRiwaaz logo"
            className="h-8 w-8 rounded-full border border-gold/50 object-cover shadow-sm"
          />
          <span className="font-display text-xl text-sindoor leading-none">EcoRiwaaz</span>
        </Link>
        {NAV.map(([h, l]) => <Link key={h} href={h} className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${(path === "/" ? "/" : path.replace(/\/$/, "")) === h ? "bg-turmeric/60" : "hover:bg-peach"}`}>{l}</Link>)}
        <span className="ml-auto shrink-0 text-xs rounded-full bg-peach px-2 py-1">{hasApi() ? "AWS connected" : "Local mode"}</span>
      </div>
    </nav>
    <motion.main key={path} initial={{ opacity: 0.92, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .15 }} className="mx-auto max-w-6xl px-4 py-8">{children}</motion.main>
    <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-wine/70">Sample wedding details and partner entries are illustrative. Figures are estimates unless marked verified. <button className="underline" onClick={reset}>Reset sample data</button></footer>

    <div className="fixed bottom-4 left-4 z-40 flex flex-col gap-2" aria-live="polite">
      <AnimatePresence>{toasts.map(t => { const C = CHAR[t.who]; return (
        <motion.div key={t.id} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ opacity: 0 }} className="card flex max-w-xs items-center gap-2 !p-2"><C size={44} happy /><p className="text-sm"><b>{t.who}:</b> {t.text}</p></motion.div>); })}</AnimatePresence>
    </div>

    <button aria-label="Ask Malli" onClick={() => setOpen(o => !o)} className="fixed bottom-4 right-4 z-40 rounded-full bg-white shadow-invite border border-gold p-1"><Malli size={52} /></button>
    {open && <div className="fixed bottom-24 right-4 z-40 w-80 card !p-3">
      <p className="font-display text-lg text-sindoor">Ask Malli</p>
      <div className="my-2 max-h-56 space-y-2 overflow-y-auto text-sm">{log.length === 0 && <p className="text-wine/70">Try: “How much food for 600 guests?” or “Suggest alternatives to fireworks.”</p>}
        {log.map((m, i) => <div key={i}><p className="font-semibold">{m.q}</p><p className="card-inner">{m.a}</p></div>)}</div>
      <form onSubmit={e => { e.preventDefault(); ask(); }} className="flex gap-2"><input className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Ask about your wedding" /><button className="btn-primary">Ask</button></form></div>}
  </>);
}
