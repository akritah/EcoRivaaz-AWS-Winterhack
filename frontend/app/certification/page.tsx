"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { FileDown, Heart, Leaf, Printer, Sparkles, TreePine, Wind, Zap, Utensils } from "lucide-react";
import { evaluateGreenMandap } from "@shared";
import { useWedding } from "@/lib/store";
import { call, hasApi } from "@/lib/api";
import { Heading } from "@/components/ui";
import { Dharti } from "@/components/Characters";

const HIGHLIGHT_ICON: Record<string, any> = {
  celebration: Wind,
  energy: Zap,
  plastic: Leaf,
  food: Utensils,
  community: TreePine,
};

export default function CertificationPage() {
  const { s, issueCertificate, say } = useWedding();
  const evaluation = useMemo(() => evaluateGreenMandap(s), [s]);
  const latestCert = s.certificates?.[0];
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    if (!latestCert) { setQrDataUrl(""); return; }
    const origin = typeof window !== "undefined" ? window.location.origin : "https://ecoriwaaz.app";
    const verifyUrl = `${origin}/certification/verify/?id=${encodeURIComponent(latestCert.certificateId)}&hash=${encodeURIComponent(latestCert.integrityHash)}`;
    QRCode.toDataURL(verifyUrl, { width: 148, margin: 1, color: { dark: "#642E35", light: "#FFF7E8" } })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [latestCert]);

  const exportPdf = async () => {
    if (!latestCert) return;
    if (!hasApi()) { window.print(); return; }
    try {
      const r = await call("POST", `/weddings/${s.wedding.id}/certification/pdf`, { certificateId: latestCert.certificateId });
      window.open(r.url, "_blank");
    } catch {
      say("Malli", "PDF download is unavailable right now — opening print preview instead.");
      window.print();
    }
  };

  return (
    <div className="space-y-6">
      <Heading
        title="Green Mandap Keepsake"
        sub="A warm little celebration card for every thoughtful choice you make — no scores to chase, no rankings, just love for your traditions and our planet."
      />

      {/* Celebratory Hero Card */}
      <section className="card border-2 border-gold/60 bg-gradient-to-br from-ivory via-white to-peach/30 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 max-w-2xl">
          <Dharti size={68} happy />
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-marigold">
              <Sparkles size={13} /> Celebrating Your Thoughtful Steps
            </p>
            <h2 className="font-display text-2xl text-sindoor">{evaluation.headline}</h2>
            <p className="text-sm text-wine/85">{evaluation.blessingMessage}</p>
          </div>
        </div>
        <button className="btn-primary shrink-0" onClick={() => issueCertificate()}>
          <Heart size={16} /> {latestCert ? "Refresh Keepsake Card" : "Create Keepsake Card"}
        </button>
      </section>

      {/* Cute Positive Metric Pills */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card !p-4 text-center space-y-1">
          <TreePine size={22} className="mx-auto text-marigold" />
          <p className="font-display text-3xl text-sindoor">~{evaluation.treeYearEquiv}</p>
          <p className="text-xs font-semibold text-wine/80">tree-years equivalent*</p>
          <p className="text-[11px] text-wine/65">from ~{evaluation.co2eSavedKg} kg CO₂e avoided</p>
        </div>
        <div className="card !p-4 text-center space-y-1">
          <Wind size={22} className="mx-auto text-sindoor" />
          <p className="font-display text-3xl text-sindoor">{evaluation.smokeReducedPct}%</p>
          <p className="text-xs font-semibold text-wine/80">less planned smoke</p>
          <p className="text-[11px] text-wine/65">{evaluation.smokeReducedPct === 100 ? "gentler skies for everyone" : "swap options ready anytime"}</p>
        </div>
        <div className="card !p-4 text-center space-y-1">
          <Leaf size={22} className="mx-auto text-gold" />
          <p className="font-display text-3xl text-sindoor">{evaluation.plasticSavedKg.toFixed(1)} kg</p>
          <p className="text-xs font-semibold text-wine/80">plastic avoided</p>
          <p className="text-[11px] text-wine/65">through reusable swaps</p>
        </div>
        <div className="card !p-4 text-center space-y-1">
          <Zap size={22} className="mx-auto text-marigold" />
          <p className="font-display text-3xl text-sindoor">{evaluation.energySavedPct}%</p>
          <p className="text-xs font-semibold text-wine/80">less lighting energy</p>
          <p className="text-[11px] text-wine/65">~{evaluation.energySavedKwh} kWh estimated saved</p>
        </div>
      </section>

      {/* Warm Highlight Cards */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {evaluation.highlights.map(h => {
          const Icon = HIGHLIGHT_ICON[h.key] ?? Sparkles;
          return (
            <div key={h.key} className="card space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sindoor">
                  <Icon size={15} /> {h.label}
                </span>
                <span className={h.verified ? "tag-ver" : "tag-est"}>
                  {h.verified ? "confirmed" : "planned"}
                </span>
              </div>
              <p className="font-display text-xl text-wine">{h.headline}</p>
              <p className="text-xs text-wine/75">{h.detail}</p>
            </div>
          );
        })}
      </section>

      {/* Cute Printable Keepsake Certificate + QR */}
      {latestCert && (
        <section className="relative overflow-hidden rounded-[2rem] border-4 border-double border-gold bg-ivory p-6 md:p-10 text-center shadow-invite space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-marigold">✦ EcoRiwaaz Green Mandap Keepsake ✦</p>
          <h2 className="font-display text-4xl text-sindoor">With Heart &amp; Gratitude</h2>
          <p className="text-sm text-wine/75">Celebrating the joyful, thoughtful wedding of</p>
          <p className="font-display text-3xl text-wine">{latestCert.coupleNames}</p>
          <p className="text-sm text-wine/80">{latestCert.weddingName} · {latestCert.city} · {latestCert.eventDate}</p>

          <div className="mx-auto flex max-w-2xl flex-wrap justify-center gap-2 pt-2 text-xs font-semibold">
            {latestCert.co2eSavedPct > 0 && <span className="rounded-full bg-peach/70 px-3 py-1 text-wine">✦ ~{latestCert.co2eSavedPct}% lighter footprint</span>}
            {latestCert.treeYearEquiv > 0 && <span className="rounded-full bg-turmeric/40 px-3 py-1 text-wine">✦ ~{latestCert.treeYearEquiv} tree-years* saved</span>}
            {latestCert.smokeReducedPct === 100 && <span className="rounded-full bg-peach/70 px-3 py-1 text-wine">✦ 100% smoke-free celebration plan</span>}
            {latestCert.plasticSavedKg > 0 && <span className="rounded-full bg-turmeric/40 px-3 py-1 text-wine">✦ ~{latestCert.plasticSavedKg.toFixed(1)} kg plastic avoided</span>}
            {latestCert.energySavedPct > 0 && <span className="rounded-full bg-peach/70 px-3 py-1 text-wine">✦ ~{latestCert.energySavedPct}% less lighting power</span>}
            {latestCert.mealsRescued > 0 && <span className="rounded-full bg-turmeric/40 px-3 py-1 text-wine">✦ ~{latestCert.mealsRescued} meals shared</span>}
            {latestCert.saplingsPlanned > 0 && <span className="rounded-full bg-peach/70 px-3 py-1 text-wine">✦ {latestCert.saplingsPlanned} sapling(s) celebrated</span>}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-8 pt-3">
            {qrDataUrl && (
              <div className="rounded-2xl border border-gold/50 bg-white p-2 text-center">
                <img src={qrDataUrl} alt={`QR code for ${latestCert.certificateId}`} className="h-28 w-28" />
                <p className="mt-1 text-[10px] font-semibold text-wine/70">Scan to view keepsake</p>
              </div>
            )}
            <div className="text-left text-xs space-y-1 text-wine/85">
              <p><b>Keepsake ID:</b> <span className="font-mono">{latestCert.certificateId}</span></p>
              <p><b>Integrity hash:</b> <span className="font-mono">{latestCert.integrityHash}</span></p>
              <p><b>Saved on:</b> {latestCert.issuedAt.slice(0, 10)}</p>
              <p><b>Factor version:</b> {latestCert.factorVersion}</p>
              <Link className="inline-block underline text-sindoor font-semibold pt-1" href={`/certification/verify/?id=${encodeURIComponent(latestCert.certificateId)}&hash=${encodeURIComponent(latestCert.integrityHash)}`}>
                Open verification page →
              </Link>
            </div>
          </div>

          <p className="mx-auto max-w-2xl text-[11px] text-wine/65">{latestCert.issuerNote}</p>

          <div className="no-print flex justify-center gap-2 pt-1">
            <button className="btn-primary" onClick={exportPdf}>
              {hasApi() ? <FileDown size={16} /> : <Printer size={16} />}
              {hasApi() ? "Download PDF Keepsake" : "Print / Save PDF"}
            </button>
          </div>
        </section>
      )}

      {/* Past Keepsake Versions */}
      {(s.certificates ?? []).length > 0 && (
        <section className="card space-y-2">
          <h3 className="font-display text-xl text-sindoor">Saved Keepsake Snapshots</h3>
          <ul className="space-y-1.5 text-xs">
            {s.certificates!.map(c => (
              <li key={c.certificateId + c.issuedAt} className="card-inner flex flex-wrap items-center justify-between gap-2">
                <span><b className="font-mono">{c.certificateId}</b> · ~{c.co2eSavedPct}% lighter footprint · ~{c.treeYearEquiv} tree-years*</span>
                <span>Saved {c.issuedAt.slice(0, 10)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
