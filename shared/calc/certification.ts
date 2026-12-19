import { GreenMandapCertificate, GreenMandapHighlight, WeddingState } from "../types";
import { FACTORS_VERSION } from "../data/factors";
import { computeEnvironmentalImpact } from "./impact";
import { compareLighting } from "./lighting";
import { portionsFromKg } from "./food";
import { summarizePlasticAudit } from "./plastic";

export interface CertificationEvaluation {
  headline: string;
  blessingMessage: string;
  co2eSavedPct: number;
  co2eSavedKg: number;
  treeYearEquiv: number;
  plasticSavedKg: number;
  energySavedPct: number;
  energySavedKwh: number;
  smokeReducedPct: number;
  mealsRescued: number;
  saplingsPlanned: number;
  saplingsPlanted: number;
  evidenceCount: number;
  highlights: GreenMandapHighlight[];
  disclaimer: string;
}

/** Deterministic integrity fingerprint for local + server verification. */
export function computeIntegrityHash(payload: string): string {
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0")).toUpperCase();
}

export function generateCertificateId(weddingId: string, year = new Date().getFullYear()): string {
  const token = computeIntegrityHash(`${weddingId}:${year}`).slice(0, 6);
  return `ER-GM-${year}-${token}`;
}

/**
 * Celebratory, non-competitive Green Mandap keepsake summary.
 * No tiers, no rankings, no shaming — celebrates every thoughtful step taken.
 */
export function evaluateGreenMandap(s: WeddingState): CertificationEvaluation {
  const impact = computeEnvironmentalImpact(s);
  const light = compareLighting(s.events, s.zones, s.matrix);
  const plastic = summarizePlasticAudit(s.plasticAudit);

  const celebVerified = s.applied.includes("utsav_of_lights") && s.applied.includes("verified_utsav");
  const energyVerified = s.measuredKwh != null && s.measuredKwh > 0;
  const rescuedKg = s.donations
    .filter(d => d.status === "COMPLETED")
    .reduce((a, d) => a + (d.collectedKg ?? 0), 0);
  const mealsRescued = portionsFromKg(rescuedKg);
  const foodVerified = rescuedKg > 0;
  const plasticVerified = plastic.countsByStatus.verified > 0 || (s.plasticAudit?.evidence?.length ?? 0) > 0;
  const saplingsPlanned = s.activities.reduce((a, x) => a + x.saplings, 0);
  const saplingsPlanted = s.activities.filter(a => a.planted && !!a.evidenceUrl).reduce((a, x) => a + x.saplings, 0);

  const co2eSavedPct = impact.baselineCo2eKg > 0
    ? Math.min(100, Math.round((impact.projectedSavedCo2eKg / impact.baselineCo2eKg) * 100))
    : 0;

  const energySavedKwh = s.lightingMode === "optimised" ? Math.round(light.savedKwh) : 0;
  const energySavedPct = s.lightingMode === "optimised" ? Math.round(light.pctReduction) : 0;

  const smokeReducedPct = s.fireworks.length === 0
    ? 100
    : s.applied.includes("utsav_of_lights")
      ? 100
      : 0;

  const evidenceCount =
    (energyVerified ? 1 : 0) +
    (celebVerified ? 1 : 0) +
    s.donations.filter(d => d.status === "COMPLETED").length +
    (s.plasticAudit?.evidence?.length ?? 0) +
    s.activities.filter(a => a.planted && a.evidenceUrl).length;

  const highlights: GreenMandapHighlight[] = [
    {
      key: "celebration",
      label: "Joyful, Gentler Celebrations",
      headline: smokeReducedPct === 100 ? "100% smoke-free plan" : "Lighter celebration options available",
      detail: smokeReducedPct === 100
        ? (celebVerified ? "Confirmed fireworks-free celebration for guests and neighbours." : "Planned without fireworks — quieter skies and cleaner air around your venue.")
        : "You can swap any fireworks session for LED shows, dhol, or a floral shower whenever you're ready.",
      verified: celebVerified,
    },
    {
      key: "energy",
      label: "Mindful Venue Lighting",
      headline: energySavedPct > 0 ? `~${energySavedPct}% less electricity planned` : "Smart lighting ready whenever you like",
      detail: energySavedPct > 0
        ? `Estimated ${energySavedKwh} kWh saved while keeping every safety and emergency light bright.`
        : "Switch to the timeline-aware lighting plan to save electricity automatically.",
      verified: energyVerified,
    },
    {
      key: "plastic",
      label: "Thoughtful Materials",
      headline: plastic.adoptedSavingsKg > 0 ? `~${plastic.adoptedSavingsKg.toFixed(1)} kg plastic saved` : plastic.totalItems > 0 ? `${plastic.totalItems} material(s) thoughtfully mapped` : "Ready to explore reusable swaps",
      detail: plastic.adoptedSavingsKg > 0
        ? "Swapping single-use items for reusable wedding favourites keeps the celebration clutter-free."
        : "Even swapping water bottles or straws makes a warm, visible difference.",
      verified: plasticVerified,
    },
    {
      key: "food",
      label: "Sharing Abundance",
      headline: mealsRescued > 0 ? `~${mealsRescued} meals shared` : "Food rescue ready for your menu",
      detail: mealsRescued > 0
        ? `${rescuedKg.toFixed(1)} kg of safe, untouched surplus handed over cleanly to community partners.`
        : "Right-sizing portions and planning a rescue pickup helps surplus reach people warmly.",
      verified: foodVerified,
    },
    {
      key: "community",
      label: "Growing a Living Legacy",
      headline: saplingsPlanted > 0 ? `${saplingsPlanted} sapling(s) planted` : saplingsPlanned > 0 ? `${saplingsPlanned} sapling(s) planned` : "Optional Dharti Sankalp keepsake",
      detail: saplingsPlanted > 0
        ? "Native saplings planted with care notes (celebrated as a living gift, not counted as carbon offsets)."
        : "Plant a native sapling together as a sweet blessing for your new chapter.",
      verified: saplingsPlanted > 0,
    },
  ];

  const hasAnyPositive = co2eSavedPct > 0 || plastic.adoptedSavingsKg > 0 || energySavedPct > 0 || smokeReducedPct === 100 || mealsRescued > 0 || saplingsPlanned > 0;
  const headline = hasAnyPositive
    ? `${s.wedding.coupleNames} made thoughtful choices that count.`
    : `Welcome to ${s.wedding.coupleNames}'s Green Mandap Keepsake.`;

  const blessingMessage = hasAnyPositive
    ? `Every small step matters. Together, your current choices point toward ~${co2eSavedPct}% lower estimated footprint (${impact.projectedSavedCo2eKg} kg CO₂e avoided — roughly ${impact.treeYearEquivSavedProjected} tree-years* of reference absorption) while keeping every tradition joyful.`
    : "Celebrating your love thoughtfully starts with one small step — save your plan anytime and watch this keepsake bloom with every choice you make.";

  return {
    headline,
    blessingMessage,
    co2eSavedPct,
    co2eSavedKg: impact.projectedSavedCo2eKg,
    treeYearEquiv: impact.treeYearEquivSavedProjected,
    plasticSavedKg: plastic.adoptedSavingsKg,
    energySavedPct,
    energySavedKwh,
    smokeReducedPct,
    mealsRescued,
    saplingsPlanned,
    saplingsPlanted,
    evidenceCount,
    highlights,
    disclaimer: "EcoRiwaaz Green Mandap Keepsake is a warm, self-reported celebration summary — not a competitive rating or official government/ISO certification. *Tree-year figures are illustrative reference equivalents, not carbon offsets.",
  };
}

/** Issue a keepsake certificate snapshot celebrating the couple's thoughtful choices (valid 12 months). */
export function issueGreenMandapCertificate(s: WeddingState, now = new Date()): GreenMandapCertificate {
  const ev = evaluateGreenMandap(s);
  const year = now.getFullYear();
  const certificateId = generateCertificateId(s.wedding.id, year);
  const issuedAt = now.toISOString();
  const expires = new Date(now);
  expires.setFullYear(expires.getFullYear() + 1);
  const expiresAt = expires.toISOString();

  const fingerprintInput = JSON.stringify({
    certificateId,
    weddingId: s.wedding.id,
    co2eSavedKg: ev.co2eSavedKg,
    plasticSavedKg: ev.plasticSavedKg,
    energySavedKwh: ev.energySavedKwh,
    mealsRescued: ev.mealsRescued,
    issuedAt: issuedAt.slice(0, 10),
    factorVersion: FACTORS_VERSION,
  });

  return {
    certificateId,
    weddingId: s.wedding.id,
    weddingName: s.wedding.name,
    coupleNames: s.wedding.coupleNames,
    city: s.wedding.city,
    eventDate: s.wedding.date,
    title: "Green Mandap Keepsake",
    blessingMessage: ev.blessingMessage,
    co2eSavedPct: ev.co2eSavedPct,
    co2eSavedKg: ev.co2eSavedKg,
    treeYearEquiv: ev.treeYearEquiv,
    plasticSavedKg: ev.plasticSavedKg,
    energySavedPct: ev.energySavedPct,
    energySavedKwh: ev.energySavedKwh,
    smokeReducedPct: ev.smokeReducedPct,
    mealsRescued: ev.mealsRescued,
    saplingsPlanned: ev.saplingsPlanned,
    evidenceCount: ev.evidenceCount,
    issuedAt,
    expiresAt,
    integrityHash: computeIntegrityHash(fingerprintInput),
    revalidationRequired: false,
    factorVersion: FACTORS_VERSION,
    issuerNote: ev.disclaimer,
    highlights: ev.highlights,
  };
}
