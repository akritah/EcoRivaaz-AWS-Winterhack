"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Heart, XCircle } from "lucide-react";
import { GreenMandapCertificate } from "@shared";
import { useWedding } from "@/lib/store";
import { call, hasApi } from "@/lib/api";
import { Heading } from "@/components/ui";

function VerifyInner() {
  const params = useSearchParams();
  const { s } = useWedding();
  const id = params.get("id") ?? "";
  const hash = params.get("hash") ?? "";
  const [cert, setCert] = useState<GreenMandapCertificate | null>(null);
  const [status, setStatus] = useState<"loading" | "valid" | "expired" | "not_found">("loading");

  useEffect(() => {
    if (!id) { setStatus("not_found"); return; }
    const localMatch = (s.certificates ?? []).find(c => c.certificateId === id);
    if (localMatch && (!hash || localMatch.integrityHash === hash)) {
      setCert(localMatch);
      setStatus(new Date(localMatch.expiresAt).getTime() < Date.now() ? "expired" : "valid");
      return;
    }
    if (hasApi()) {
      call<{ valid: boolean; expired?: boolean; certificate?: GreenMandapCertificate }>("GET", `/certifications/${encodeURIComponent(id)}/verify`)
        .then(r => {
          if (r.certificate && (!hash || r.certificate.integrityHash === hash)) {
            setCert(r.certificate);
            setStatus(r.expired ? "expired" : "valid");
          } else {
            setStatus("not_found");
          }
        })
        .catch(() => setStatus("not_found"));
      return;
    }
    setStatus("not_found");
  }, [id, hash, s.certificates]);

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <Heading title="Keepsake Verification" sub="View and verify an EcoRiwaaz Green Mandap Keepsake." />
      {status === "loading" && <p className="card text-sm">Checking registry...</p>}
      {status === "not_found" && (
        <div className="card border-l-4 border-marigold flex items-start gap-3">
          <XCircle className="text-marigold shrink-0" />
          <div>
            <p className="font-bold text-sindoor">Keepsake ID not found here</p>
            <p className="text-xs text-wine/80 mt-1">Checked ID: <span className="font-mono">{id || "none"}</span>. In local mode, keepsakes created in this browser session are available on this device.</p>
          </div>
        </div>
      )}
      {cert && (status === "valid" || status === "expired") && (
        <div className="card border-4 border-double border-gold bg-ivory text-center space-y-3 p-6">
          <div className="flex items-center justify-center gap-2 text-sindoor">
            {status === "valid" ? <Heart className="text-vermillion" size={18} /> : <CheckCircle2 className="text-marigold" size={18} />}
            <span className="font-bold">{status === "valid" ? "EcoRiwaaz Green Mandap Keepsake" : "Archived Keepsake Snapshot"}</span>
          </div>
          <p className="font-display text-3xl text-wine">{cert.coupleNames}</p>
          <p className="text-sm text-wine/80">{cert.weddingName} · {cert.city}</p>
          <div className="flex flex-wrap justify-center gap-2 text-xs font-semibold">
            {cert.co2eSavedPct > 0 && <span className="rounded-full bg-peach px-3 py-1">~{cert.co2eSavedPct}% lighter footprint</span>}
            {cert.treeYearEquiv > 0 && <span className="rounded-full bg-turmeric/40 px-3 py-1">~{cert.treeYearEquiv} tree-years*</span>}
            {cert.plasticSavedKg > 0 && <span className="rounded-full bg-peach px-3 py-1">~{cert.plasticSavedKg.toFixed(1)} kg plastic avoided</span>}
          </div>
          <div className="card-inner text-xs space-y-1 text-left">
            <p><b>Keepsake ID:</b> <span className="font-mono">{cert.certificateId}</span></p>
            <p><b>Integrity hash:</b> <span className="font-mono">{cert.integrityHash}</span></p>
            <p><b>Saved on:</b> {cert.issuedAt.slice(0, 10)}</p>
          </div>
          <p className="text-[11px] text-wine/70">{cert.issuerNote}</p>
        </div>
      )}
    </div>
  );
}

export default function VerifyCertificatePage() {
  return <Suspense fallback={<p className="card">Loading keepsake...</p>}><VerifyInner /></Suspense>;
}
