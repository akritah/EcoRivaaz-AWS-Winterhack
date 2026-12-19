"use client";
import { useMemo, useState } from "react";
import { ExternalLink, Filter, PlusCircle, Search } from "lucide-react";
import {
  filterRescuePartners, IFSA_DIRECTORY_URL, IFSA_DISCLAIMER, matchNgos, Ngo, portionsFromKg,
} from "@shared";
import { call, hasApi } from "@/lib/api";
import { useWedding } from "@/lib/store";
import { Field, Heading } from "@/components/ui";
import { Annapurna } from "@/components/Characters";

export default function NgoDashboard() {
  const { s, ngos, move, importIfsaNgos, upsertNgo } = useWedding();
  const [ngoId, setNgoId] = useState(ngos[0]?.id ?? "");
  const ngo = ngos.find(n => n.id === ngoId) ?? ngos[0];

  // Discovery filters
  const [cityFilter, setCityFilter] = useState(s.wedding.city);
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [minCap, setMinCap] = useState(0);
  const [statusFilter, setStatusFilter] = useState<"all" | "verified" | "listed" | "availableNow" | "demo">("all");

  // IFSA directory query & importer state
  const [ifsaMsg, setIfsaMsg] = useState<string | null>(null);
  const [rawImport, setRawImport] = useState("");
  const [manual, setManual] = useState({ name: "", city: s.wedding.city, contact: "", areas: s.wedding.city, capacityKg: "60", acceptsNonVeg: false, availableNow: false });

  // Inbox state
  const [err, setErr] = useState<string | null>(null);
  const [pick, setPick] = useState<Record<string, string>>({});
  const [suggest, setSuggest] = useState<Record<string, string>>({});
  const [kg, setKg] = useState<Record<string, string>>({});

  const filteredPartners = useMemo(() =>
    filterRescuePartners(ngos, { city: cityFilter, diet: dietFilter, minCapacityKg: minCap || undefined, status: statusFilter, includeDemo: true }),
    [ngos, cityFilter, dietFilter, minCap, statusFilter]
  );

  const queryIfsa = async () => {
    if (!hasApi()) {
      setIfsaMsg(`Running in local browser mode. Open ${IFSA_DIRECTORY_URL} in a new tab to look up real registered agencies, then paste/import their details below.`);
      return;
    }
    try {
      const res = await call<any>("GET", `/ngos/ifsa?city=${encodeURIComponent(cityFilter)}`);
      if (Array.isArray(res.entries) && res.entries.length > 0) {
        await importIfsaNgos(JSON.stringify(res.entries));
        setIfsaMsg(`Loaded ${res.entries.length} IFSA directory listing(s) for ${cityFilter}.`);
      } else {
        setIfsaMsg(res.message || "No automatic listings returned. Import verified entries below.");
      }
    } catch {
      setIfsaMsg(`Could not reach IFSA directory from API. Open ${IFSA_DIRECTORY_URL} and import verified details below.`);
    }
  };

  const rows = s.donations.map(d => ({ d, l: s.listings.find(l => l.id === d.listingId)! })).filter(x => x.l);
  const open = ngo ? rows.filter(({ d, l }) => d.status === "LISTED" && matchNgos(l, [ngo]).length > 0) : [];
  const mine = ngo ? rows.filter(({ d }) => d.ngoId === ngo.id) : [];
  const act = async (id: string, to: any, extra?: any) => setErr(await move(id, to, extra));

  return (
    <div className="space-y-6">
      <Heading
        title="FSSAI food rescue partner discovery & NGO mode"
        sub="Discover food recovery organisations from FSSAI's Indian Food Sharing Alliance (IFSA), filter by venue & capacity, and manage pickups."
      />

      <div className="card border-l-4 border-gold text-xs space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-sindoor">FSSAI Indian Food Sharing Alliance (IFSA) Directory</p>
          <a href={IFSA_DIRECTORY_URL} target="_blank" rel="noreferrer" className="btn-ghost !py-1 !px-3 text-xs">
            Open official IFSA list <ExternalLink size={12} />
          </a>
        </div>
        <p>{IFSA_DISCLAIMER}</p>
      </div>

      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl text-sindoor flex items-center gap-2"><Filter size={18} /> Discover &amp; filter partners</h2>
          <button className="btn-ghost text-xs" onClick={queryIfsa}><Search size={14} /> Check IFSA directory for {cityFilter || "city"}</button>
        </div>
        {ifsaMsg && <p className="card-inner text-xs">{ifsaMsg}</p>}

        <div className="grid gap-3 md:grid-cols-4">
          <Field label="City / service area"><input className="input" value={cityFilter} onChange={e => setCityFilter(e.target.value)} placeholder="e.g. Noida, Delhi" /></Field>
          <Field label="Food type"><select className="input" value={dietFilter} onChange={e => setDietFilter(e.target.value as any)}><option value="all">All (Veg &amp; Non-veg)</option><option value="veg">Vegetarian</option><option value="nonveg">Non-vegetarian</option></select></Field>
          <Field label="Min capacity (kg)"><input type="number" className="input" value={minCap} onChange={e => setMinCap(+e.target.value)} /></Field>
          <Field label="Status tier">
            <select className="input" value={statusFilter} onChange={e => setStatusFilter(e.target.value as any)}>
              <option value="all">All (excluding hidden)</option>
              <option value="verified">Verified partners</option>
              <option value="listed">Listed (IFSA directory)</option>
              <option value="availableNow">Currently available</option>
              <option value="demo">Sample entries</option>
            </select>
          </Field>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {filteredPartners.map(p => (
            <div key={p.id} className="card-inner space-y-1 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-sindoor">{p.name}</p>
                <span className={p.verification === "verified" ? "tag-ver" : "tag-est"}>
                  {p.verification === "demo" ? "Sample entry" : p.verification === "listed" ? "Listed (IFSA)" : p.verification}
                </span>
                {p.availableNow && <span className="tag-ver">Currently available</span>}
              </div>
              <p className="text-xs">
                Source: <b>{p.source === "ifsa_directory" ? "IFSA Directory" : p.source === "manual_verified" ? "Verified Record" : "Sample Directory"}</b> ·
                Areas: <b>{(p.serviceAreas ?? [p.city]).join(", ")}</b> ({p.serviceAreaKm} km)
              </p>
              <p className="text-xs">
                Contact: {p.contact} · Capacity: {p.capacityKg} kg ({p.accepts.join(", ")}) · Last verified: {p.lastVerifiedAt ?? "Not verified"}
              </p>
            </div>
          ))}
          {filteredPartners.length === 0 && <p className="text-sm">No partners match these filters. Import real records from IFSA or add a verified partner below.</p>}
        </div>

        <details className="card-inner text-sm">
          <summary className="cursor-pointer font-semibold flex items-center gap-2"><PlusCircle size={14} /> Import IFSA rows or add verified organisation</summary>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <p className="text-xs font-semibold">Paste CSV / JSON / HTML table rows from IFSA (name, city, contact, serviceAreas, veg|both, capacityKg)</p>
              <textarea className="input text-xs" rows={4} placeholder="Robin Hood Army, Noida, contact@example.org, Noida;Greater Noida, veg, 100" value={rawImport} onChange={e => setRawImport(e.target.value)} />
              <button className="btn-primary text-xs" onClick={async () => { const r = await importIfsaNgos(rawImport); if (r.ok) setRawImport(""); else setErr(r.error ?? "Import failed"); }}>
                Import as Listed (IFSA)
              </button>
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold">Add verified partner manually (after direct verification)</p>
              <div className="grid grid-cols-2 gap-2">
                <input className="input text-xs" placeholder="Organisation name *" value={manual.name} onChange={e => setManual({ ...manual, name: e.target.value })} />
                <input className="input text-xs" placeholder="City *" value={manual.city} onChange={e => setManual({ ...manual, city: e.target.value })} />
                <input className="input text-xs" placeholder="Phone / email *" value={manual.contact} onChange={e => setManual({ ...manual, contact: e.target.value })} />
                <input className="input text-xs" placeholder="Service areas (comma-sep)" value={manual.areas} onChange={e => setManual({ ...manual, areas: e.target.value })} />
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label><input type="checkbox" checked={manual.acceptsNonVeg} onChange={e => setManual({ ...manual, acceptsNonVeg: e.target.checked })} /> Accepts non-veg</label>
                <label><input type="checkbox" checked={manual.availableNow} onChange={e => setManual({ ...manual, availableNow: e.target.checked })} /> Currently available</label>
              </div>
              <button
                className="btn-ghost text-xs"
                onClick={() => {
                  if (!manual.name.trim() || !manual.city.trim() || !manual.contact.trim()) { setErr("Name, city, and contact are required."); return; }
                  const n: Ngo = {
                    id: "ngo-" + Date.now(),
                    name: manual.name.trim(),
                    city: manual.city.trim(),
                    serviceAreaKm: 30,
                    accepts: manual.acceptsNonVeg ? ["veg", "nonveg"] : ["veg"],
                    capacityKg: Number(manual.capacityKg) || 60,
                    availableFrom: "18:00",
                    availableTo: "23:59",
                    contact: manual.contact.trim(),
                    verification: "verified",
                    source: "manual_verified",
                    serviceAreas: manual.areas.split(",").map(x => x.trim()).filter(Boolean),
                    lastVerifiedAt: new Date().toISOString().slice(0, 10),
                    availableNow: manual.availableNow,
                  };
                  upsertNgo(n);
                  setNgoId(n.id);
                  setManual({ ...manual, name: "", contact: "" });
                }}
              >
                Save verified partner
              </button>
            </div>
          </div>
        </details>
      </section>

      {ngo && (
        <div className="flex flex-wrap items-center gap-3">
          <Annapurna size={48} />
          <select className="input !w-auto" aria-label="Acting as" value={ngo.id} onChange={e => setNgoId(e.target.value)}>
            {ngos.map(n => <option key={n.id} value={n.id}>{n.name} ({n.verification})</option>)}
          </select>
          <span className="tag-est">{ngo.city} · {ngo.capacityKg} kg capacity</span>
        </div>
      )}

      {err && <p role="alert" className="rounded-xl bg-vermillion/10 p-2 text-sindoor">{err}</p>}

      <section className="card">
        <h2 className="font-display text-2xl text-sindoor">Nearby collection requests</h2>
        {open.length === 0 && <p className="text-sm">No open listings match {ngo?.name}. Submit an FSSAI-verified surplus listing on the Food page.</p>}
        {open.map(({ d, l }) => (
          <div key={d.id} className="card-inner mt-2 space-y-2 text-sm">
            <p className="font-semibold">{l.food}: {l.quantityKg} kg ({l.diet})</p>
            <p className="text-xs">Pickup: {l.pickupLocation} before {new Date(l.pickupDeadline).toLocaleString()} · Caterer: {l.catererName ?? l.contact}</p>
            <div className="flex flex-wrap items-end gap-2">
              <button className="btn-primary text-xs" onClick={() => act(d.id, "ACCEPTED", { ngoId: ngo.id })}>Accept</button>
              <button className="btn-ghost text-xs" onClick={() => act(d.id, "DECLINED", { ngoId: ngo.id })}>Decline</button>
              <input type="datetime-local" className="input !w-auto text-xs" aria-label="Suggest pickup time" value={suggest[d.id] ?? ""} onChange={e => setSuggest({ ...suggest, [d.id]: e.target.value })} />
              <button className="btn-ghost text-xs" onClick={() => act(d.id, "TIME_SUGGESTED", { ngoId: ngo.id, suggestedPickupTime: suggest[d.id] ? new Date(suggest[d.id]).toISOString() : undefined })}>Suggest pickup time</button>
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="font-display text-2xl text-sindoor">My pickups</h2>
        {mine.length === 0 && <p className="text-sm">Accepted or time-negotiated listings appear here.</p>}
        {mine.map(({ d, l }) => (
          <div key={d.id} className="card-inner mt-2 text-sm">
            <p className="font-semibold">{l.food} · <span className="tag-ver">{d.status.replace("_", " ")}</span></p>
            {(d.status === "ACCEPTED" || d.status === "TIME_SUGGESTED") && (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <Field label="Confirmed pickup time"><input type="datetime-local" className="input" value={pick[d.id] ?? ""} onChange={e => setPick({ ...pick, [d.id]: e.target.value })} /></Field>
                <button className="btn-primary" onClick={() => act(d.id, "PICKUP_SCHEDULED", { pickupTime: pick[d.id] ? new Date(pick[d.id]).toISOString() : d.suggestedPickupTime })}>Schedule pickup</button>
              </div>
            )}
            {d.status === "PICKUP_SCHEDULED" && (
              <div className="mt-2 flex flex-wrap items-end gap-2">
                <Field label="Actual quantity collected (kg)"><input type="number" className="input" value={kg[d.id] ?? ""} onChange={e => setKg({ ...kg, [d.id]: e.target.value })} /></Field>
                <button className="btn-primary" onClick={() => act(d.id, "COLLECTED", { collectedKg: +kg[d.id] })}>Confirm collection</button>
              </div>
            )}
            {d.status === "COLLECTED" && <button className="btn-primary mt-2" onClick={() => act(d.id, "COMPLETED")}>Mark donation completed</button>}
            {d.collectedKg ? <p className="text-xs mt-1">Collected {d.collectedKg} kg (~{portionsFromKg(d.collectedKg)} portions)</p> : null}
          </div>
        ))}
      </section>
    </div>
  );
}
