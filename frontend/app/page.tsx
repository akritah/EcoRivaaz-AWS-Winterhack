import Link from "next/link";
import { Mandap } from "@/components/Mandap";
import { Annapurna, Bijli, Dharti, Malli } from "@/components/Characters";

const PILLARS = [
  { C: Dharti, t: "Celebrate without unnecessary pollution", d: "Swap a fireworks session for an LED light show, dhol and a floral welcome, then see the difference.", href: "/fireworks" },
  { C: Bijli, t: "Light up the moments that matter", d: "A floor plan that knows the timeline: mandap bright for the pheras, garden dim after the haldi.", href: "/lighting" },
  { C: Annapurna, t: "Turn surplus food into meaningful meals", d: "Plan quantities, serve in batches, and hand safe leftovers to an NGO with every step recorded.", href: "/food" },
  { C: Malli, t: "Create new traditions worth passing forward", d: "Add a Dharti Sankalp sapling ceremony and apply the changes you choose, nothing automatically.", href: "/interventions" },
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
      <p className="mx-auto mt-3 max-w-2xl">Fewer fireworks mean less smoke and noise for neighbours. Smarter lighting means less electricity. Right-sized menus and a food rescue partner mean surplus reaches people. EcoRiwaaz shows every number as an estimate until you record what actually happened.</p>
      <p className="mt-3 text-sm text-wine/70">The sample wedding, its figures and the NGOs are illustrative demo data.</p>
    </section>
  </div>);
}
