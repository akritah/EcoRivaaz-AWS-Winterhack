import { Ngo } from "../types";

export const IFSA_DIRECTORY_URL = "https://sharefood.eatrightindia.gov.in/agency-list.html";

export const IFSA_DISCLAIMER =
  "Organisations discovered via FSSAI's Indian Food Sharing Alliance (IFSA) directory are shown for contact discovery only. Appearing in a directory does not imply FSSAI endorsement, active partnership with EcoRiwaaz, or real-time pickup availability.";

export interface PartnerFilter {
  city?: string;
  diet?: "veg" | "nonveg" | "all";
  minCapacityKg?: number;
  status?: "all" | "verified" | "listed" | "availableNow" | "demo";
  includeDemo?: boolean;
}

export function filterRescuePartners(ngos: Ngo[], f: PartnerFilter = {}): Ngo[] {
  const q = (f.city ?? "").trim().toLowerCase();
  return ngos.filter(n => {
    if (!f.includeDemo && n.verification === "demo" && f.status !== "demo") return false;
    if (f.status === "verified" && n.verification !== "verified") return false;
    if (f.status === "listed" && n.verification !== "listed") return false;
    if (f.status === "demo" && n.verification !== "demo") return false;
    if (f.status === "availableNow" && !n.availableNow) return false;
    if (q) {
      const inCity = n.city.toLowerCase().includes(q);
      const inAreas = (n.serviceAreas ?? []).some(a => a.toLowerCase().includes(q));
      if (!inCity && !inAreas) return false;
    }
    if (f.diet && f.diet !== "all" && !n.accepts.includes(f.diet)) return false;
    if (f.minCapacityKg && n.capacityKg < f.minCapacityKg) return false;
    return true;
  });
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function slugId(name: string, city: string): string {
  return "ifsa-" + `${name}-${city}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}

/**
 * Parses real IFSA directory HTML tables or CSV rows (name, city, serviceAreas, contact, foodType/accepts, capacityKg).
 * Never invents missing organisations or contacts; rows without a name or city are skipped.
 */
export function parseIfsaDirectoryInput(raw: string, importedAt = new Date().toISOString()): Ngo[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const out: Ngo[] = [];

  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.entries) ? parsed.entries : [parsed];
      for (const item of arr) {
        const name = String(item.name ?? item.organisation ?? item.agencyName ?? "").trim();
        const city = String(item.city ?? item.district ?? item.location ?? "").trim();
        if (!name || !city) continue;
        const contact = String(item.contact ?? item.phone ?? item.email ?? "Check IFSA directory").trim();
        const areas = Array.isArray(item.serviceAreas)
          ? item.serviceAreas.map(String)
          : String(item.serviceArea ?? item.area ?? city).split(/[;|,]/).map((x: string) => x.trim()).filter(Boolean);
        const dietStr = String(item.accepts ?? item.foodType ?? "veg").toLowerCase();
        const accepts: ("veg" | "nonveg")[] = dietStr.includes("non") || dietStr.includes("both") ? ["veg", "nonveg"] : ["veg"];
        out.push({
          id: item.id ? String(item.id) : slugId(name, city),
          name,
          city,
          serviceAreaKm: Number(item.serviceAreaKm) > 0 ? Number(item.serviceAreaKm) : 25,
          accepts,
          capacityKg: Number(item.capacityKg) > 0 ? Number(item.capacityKg) : 50,
          availableFrom: String(item.availableFrom ?? "18:00"),
          availableTo: String(item.availableTo ?? "23:30"),
          contact,
          verification: item.verification === "verified" ? "verified" : "listed",
          source: "ifsa_directory",
          sourceUrl: IFSA_DIRECTORY_URL,
          serviceAreas: areas.length ? areas : [city],
          lastVerifiedAt: item.lastVerifiedAt ? String(item.lastVerifiedAt) : importedAt.slice(0, 10),
          availableNow: Boolean(item.availableNow),
          fssaiRegNo: item.fssaiRegNo ? String(item.fssaiRegNo) : undefined,
        });
      }
      return out;
    } catch {
      return [];
    }
  }

  // HTML table rows from IFSA agency-list page
  if (/<tr[\s>]/i.test(trimmed)) {
    const rows = trimmed.match(/<tr[\s\S]*?<\/tr>/gi) ?? [];
    for (const row of rows) {
      const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(m => stripTags(m[1]));
      if (cells.length < 2) continue;
      if (/^(s\.?\s*no|sr\.?|#)$/i.test(cells[0]) && cells.length >= 3) {
        // Check header row
        if (/name|agency|organisation/i.test(cells[1])) continue;
        const name = cells[1];
        const city = cells[2] || "";
        const areas = (cells[3] || city).split(/[;|,]/).map(s => s.trim()).filter(Boolean);
        const contact = cells[4] || "See IFSA directory";
        if (!name || !city) continue;
        out.push({
          id: slugId(name, city),
          name,
          city,
          serviceAreaKm: 25,
          accepts: ["veg"],
          capacityKg: 50,
          availableFrom: "18:00",
          availableTo: "23:30",
          contact,
          verification: "listed",
          source: "ifsa_directory",
          sourceUrl: IFSA_DIRECTORY_URL,
          serviceAreas: areas,
          lastVerifiedAt: importedAt.slice(0, 10),
          availableNow: false,
        });
      } else if (!/agency|organisation|name/i.test(cells[0])) {
        const name = cells[0];
        const city = cells[1];
        const contact = cells[2] || "See IFSA directory";
        if (!name || !city) continue;
        out.push({
          id: slugId(name, city),
          name,
          city,
          serviceAreaKm: 25,
          accepts: ["veg"],
          capacityKg: 50,
          availableFrom: "18:00",
          availableTo: "23:30",
          contact,
          verification: "listed",
          source: "ifsa_directory",
          sourceUrl: IFSA_DIRECTORY_URL,
          serviceAreas: [city],
          lastVerifiedAt: importedAt.slice(0, 10),
          availableNow: false,
        });
      }
    }
    return out;
  }

  // CSV lines: name, city, contact, serviceAreas, accepts(veg|both), capacityKg
  const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(",").map(c => c.trim().replace(/^"|"$/g, ""));
    if (cols.length < 2) continue;
    if (i === 0 && /name|organisation|agency/i.test(cols[0])) continue;
    const [name, city, contact = "See IFSA directory", areasRaw = "", dietRaw = "veg", capRaw = "50"] = cols;
    if (!name || !city) continue;
    const areas = areasRaw ? areasRaw.split(/[;|]/).map(s => s.trim()).filter(Boolean) : [city];
    const accepts: ("veg" | "nonveg")[] = /non|both/i.test(dietRaw) ? ["veg", "nonveg"] : ["veg"];
    out.push({
      id: slugId(name, city),
      name,
      city,
      serviceAreaKm: 25,
      accepts,
      capacityKg: Number(capRaw) > 0 ? Number(capRaw) : 50,
      availableFrom: "18:00",
      availableTo: "23:30",
      contact,
      verification: "listed",
      source: "ifsa_directory",
      sourceUrl: IFSA_DIRECTORY_URL,
      serviceAreas: areas,
      lastVerifiedAt: importedAt.slice(0, 10),
      availableNow: false,
    });
  }
  return out;
}
