import Link from "next/link";
import { Mandap } from "@/components/Mandap";
import { Annapurna, Bijli, Dharti, Malli } from "@/components/Characters";

const PILLARS = [
  { C: Dharti, t: "Simplify your plastic audit in 1–2 minutes", d: "Pick guest count, catering, water and decor style to estimate plastic, swap to reusables and invite suppliers.", href: "/plastic" },
  { C: Dharti, t: "Celebrate without unnecessary pollution", d: "Mark fireworks as planned, avoided or replaced with an LED light show, dhol and floral welcome.", href: "/fireworks" },
  { C: Bijli, t: "Light up the moments that matter", d: "Quick zone setup plus a floor plan that knows the timeline while keeping safety lighting locked ON.", href: "/lighting" },
  { C: Annapurna, t: "Turn surplus food into meaningful meals", d: "Plan quantities, keep donation surplus separate from plate waste, and hand safe food to an NGO.", href: "/food" },
  { C: Malli, t: "Explore sustainable alternatives", d: "Accept, reject or mark actions implemented with live projected vs verified impact tracking.", href: "/interventions" },
  { C: Malli, t: "Green Mandap Keepsake", d: "Celebrate every thoughtful step with a cute printable keepsake card showing your estimated savings and QR link.", href: "/certification" },
];
export default function Home() {
  return (<div className="space-y-16">
    <section className="grid items-center gap-8 md:grid-cols-2">
      <div>
        <h1 className="font-display text-4xl leading-tight text-sindoor md:text-6xl">Your wedding deserves a beautiful beginning.</h1>
        <p className="mt-4 max-w-lg text-lg">Plan a celebration filled with traditions, unforgettable moments and thoughtful choices for the world around you.</p>
        <div className="mt-6 flex flex-wrap gap-3"><Link href="/wedding" className="btn-primary">Plan my wedding</Link><Link href="#pillars" className="btn-ghost">Explore EcoRiwaaz</Link></div>
        <p className="mt-6 font-display text-xl text-wine">Celebrate your traditions. Create a better legacy.</p>
      </div>
      <Mandap />
    </section>
    <section id="pillars" className="grid gap-5 md:grid-cols-2">
      {PILLARS.map(({ C, t, d, href }) => <Link key={t} href={href} className="card flex gap-4 hover:-translate-y-0.5 transition"><C size={72} /><div><h2 className="font-display text-2xl text-sindoor">{t}</h2><p className="mt-1">{d}</p></div></Link>)}
    </section>
    <section className="card text-center">
      <h2 className="h-invite">A wedding that gives back.</h2>
      <p className="mx-auto mt-3 max-w-2xl">Fewer fireworks mean softer skies and quieter nights for neighbours. Smarter lighting saves electricity. Right-sized menus and food rescue turn surplus into warm meals. Every small step counts — and EcoRiwaaz celebrates your progress warmly.</p>
      <p className="mt-3 text-sm text-wine/70">Sample wedding numbers are editable starting points — customize them anytime for your celebration.</p>
    </section>
  </div>);
}
