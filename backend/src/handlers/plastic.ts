import {
  copyPlasticItemsForEvent,
  DEFAULT_PLASTIC_CATALOGUE,
  DEFAULT_PLASTIC_STATE,
  generatePlasticRecommendations,
  generateQuickSetupInventory,
  parseInvoiceLines,
  PlasticAuditItem,
  PlasticAuditState,
  resolveCatalogue,
  summarizePlasticAudit,
  SupplierDraftSubmission,
  validatePlasticQuantity,
} from "../../../shared";
import { body, handler, HttpError, json, role } from "../lib/http";
import { put, queryPk } from "../lib/aws";
import { loadWedding } from "./weddings";

const CATALOGUE_PK = "CATALOGUE#PLASTIC";

async function loadCatalogueOverrides(): Promise<NonNullable<PlasticAuditState["catalogueOverrides"]>> {
  const rows = await queryPk(CATALOGUE_PK, "ITEM#");
  const map: NonNullable<PlasticAuditState["catalogueOverrides"]> = {};
  for (const row of rows) {
    if (row.itemId && row.override) map[String(row.itemId)] = row.override;
  }
  return map;
}

async function saveWeddingState(wid: string, state: any) {
  const { listings, donations, ...rest } = state;
  await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: new Date().toISOString() });
}

export const main = handler(async (e) => {
  const wid = e.pathParameters?.id;

  // ---------- Central reference weight catalogue ----------
  if (e.routeKey === "GET /plastic/catalogue") {
    const overrides = await loadCatalogueOverrides();
    return json(200, {
      items: resolveCatalogue(overrides, DEFAULT_PLASTIC_CATALOGUE),
      overrides,
    });
  }

  if (e.routeKey === "PUT /plastic/catalogue/{itemId}") {
    const itemId = e.pathParameters?.itemId;
    if (!itemId || !DEFAULT_PLASTIC_CATALOGUE.some(c => c.id === itemId)) {
      throw new HttpError(404, "Catalogue item not found");
    }
    const b = body(e);
    const weightG = b.defaultWeightG !== undefined ? Number(b.defaultWeightG) : undefined;
    const sharePct = b.plasticSharePct !== undefined ? Number(b.plasticSharePct) : undefined;
    if (weightG !== undefined && (!Number.isFinite(weightG) || weightG < 0 || weightG > 50_000)) {
      throw new HttpError(400, "defaultWeightG must be between 0 and 50000 grams");
    }
    if (sharePct !== undefined && (!Number.isFinite(sharePct) || sharePct < 0 || sharePct > 100)) {
      throw new HttpError(400, "plasticSharePct must be between 0 and 100");
    }
    const override = {
      ...(weightG !== undefined ? { defaultWeightG: weightG } : {}),
      ...(sharePct !== undefined ? { plasticSharePct: sharePct } : {}),
      ...(typeof b.containsPlastic === "boolean" ? { containsPlastic: b.containsPlastic } : {}),
      ...(typeof b.materialType === "string" && b.materialType.trim() ? { materialType: b.materialType.trim() } : {}),
      ...(b.defaultPerPacket !== undefined ? { defaultPerPacket: Math.max(1, Number(b.defaultPerPacket) || 1) } : {}),
      ...(b.defaultPerBox !== undefined ? { defaultPerBox: Math.max(1, Number(b.defaultPerBox) || 1) } : {}),
      ...(typeof b.notes === "string" ? { notes: b.notes.trim() } : {}),
      updatedAt: new Date().toISOString(),
      updatedBy: role(e),
    };
    await put({ pk: CATALOGUE_PK, sk: `ITEM#${itemId}`, itemId, override, updatedAt: override.updatedAt });
    const overrides = await loadCatalogueOverrides();
    return json(200, { itemId, override, items: resolveCatalogue(overrides, DEFAULT_PLASTIC_CATALOGUE) });
  }

  // ---------- Wedding-scoped plastic audit endpoints ----------
  if (!wid) throw new HttpError(400, "wedding id required");

  if (e.routeKey === "GET /weddings/{id}/plastic") {
    const s = await loadWedding(wid);
    const globalOverrides = await loadCatalogueOverrides();
    const plasticAudit: PlasticAuditState = {
      ...DEFAULT_PLASTIC_STATE,
      ...(s.plasticAudit ?? {}),
      catalogueOverrides: { ...globalOverrides, ...(s.plasticAudit?.catalogueOverrides ?? {}) },
    };
    const catalogue = resolveCatalogue(plasticAudit.catalogueOverrides, DEFAULT_PLASTIC_CATALOGUE);
    return json(200, {
      plasticAudit,
      catalogue,
      summary: summarizePlasticAudit(plasticAudit, catalogue),
      recommendations: generatePlasticRecommendations(plasticAudit, catalogue),
    });
  }

  if (e.routeKey === "PUT /weddings/{id}/plastic") {
    const b = body<Partial<PlasticAuditState>>(e);
    const s = await loadWedding(wid);
    const items = Array.isArray(b.items) ? b.items : (s.plasticAudit?.items ?? []);
    for (const item of items) {
      const check = validatePlasticQuantity(Number(item.quantity), item.unit, item.itemsPerContainer);
      if (!check.ok) throw new HttpError(400, `${item.name ?? item.catalogueId}: ${check.error}`);
    }
    const nextPlastic: PlasticAuditState = {
      ...DEFAULT_PLASTIC_STATE,
      ...(s.plasticAudit ?? {}),
      ...b,
      items,
      draftSavedAt: new Date().toISOString(),
    };
    const nextState = { ...s, plasticAudit: nextPlastic };
    await saveWeddingState(wid, nextState);
    const catalogue = resolveCatalogue(nextPlastic.catalogueOverrides, DEFAULT_PLASTIC_CATALOGUE);
    return json(200, {
      plasticAudit: nextPlastic,
      summary: summarizePlasticAudit(nextPlastic, catalogue),
      recommendations: generatePlasticRecommendations(nextPlastic, catalogue),
    });
  }

  if (e.routeKey === "POST /weddings/{id}/plastic/setup") {
    const b = body(e);
    const s = await loadWedding(wid);
    const globalOverrides = await loadCatalogueOverrides();
    const catalogue = resolveCatalogue({ ...globalOverrides, ...(s.plasticAudit?.catalogueOverrides ?? {}) });
    const generated = generateQuickSetupInventory(
      {
        expectedGuests: Number(b.expectedGuests ?? s.wedding.guests ?? 200),
        functionsCount: Number(b.functionsCount ?? Math.max(1, s.events.length)),
        cateringStyle: b.cateringStyle,
        waterArrangement: b.waterArrangement,
        decorStyle: b.decorStyle,
        skippedFields: Array.isArray(b.skippedFields) ? b.skippedFields : undefined,
      },
      catalogue,
      s.events[0]?.id
    );
    const nextPlastic: PlasticAuditState = {
      ...DEFAULT_PLASTIC_STATE,
      ...(s.plasticAudit ?? {}),
      mode: "quick",
      setup: generated.setup,
      items: b.merge ? [...(s.plasticAudit?.items ?? []), ...generated.items] : generated.items,
      hasCompletedSetup: true,
      draftSavedAt: new Date().toISOString(),
    };
    await saveWeddingState(wid, { ...s, plasticAudit: nextPlastic });
    return json(201, {
      plasticAudit: nextPlastic,
      summary: summarizePlasticAudit(nextPlastic, catalogue),
      recommendations: generatePlasticRecommendations(nextPlastic, catalogue),
    });
  }

  if (e.routeKey === "POST /weddings/{id}/plastic/copy-event") {
    const { fromEventId, toEventId } = body(e);
    if (!fromEventId || !toEventId || fromEventId === toEventId) {
      throw new HttpError(400, "Distinct fromEventId and toEventId are required");
    }
    const s = await loadWedding(wid);
    const current = s.plasticAudit ?? { ...DEFAULT_PLASTIC_STATE };
    const copied = copyPlasticItemsForEvent(current.items, String(fromEventId), String(toEventId));
    if (copied.length === 0) throw new HttpError(404, "No plastic items found for source function");
    const nextPlastic: PlasticAuditState = {
      ...current,
      items: [...current.items, ...copied],
      draftSavedAt: new Date().toISOString(),
    };
    await saveWeddingState(wid, { ...s, plasticAudit: nextPlastic });
    return json(200, { copiedCount: copied.length, copied, plasticAudit: nextPlastic });
  }

  if (e.routeKey === "POST /weddings/{id}/plastic/parse-invoice") {
    const b = body(e);
    const rawText = typeof b.rawText === "string" ? b.rawText : "";
    if (!rawText.trim()) {
      return json(200, {
        candidates: [],
        note: "Binary/image OCR is not enabled on this deployment. Paste invoice lines or upload CSV/text to extract draft rows, then confirm material composition and weights.",
        verified: false,
      });
    }
    const globalOverrides = await loadCatalogueOverrides();
    const catalogue = resolveCatalogue(globalOverrides);
    const candidates = parseInvoiceLines(rawText, catalogue);
    return json(200, {
      candidates,
      note: "Extracted candidates are drafts only. Confirm material composition (plastic vs plastic-free) and unit weights before importing.",
      verified: false,
    });
  }

  if (e.routeKey === "POST /weddings/{id}/plastic/supplier-submit") {
    const b = body(e);
    if (!b.supplierName?.trim()) throw new HttpError(400, "supplierName is required");
    const items: PlasticAuditItem[] = Array.isArray(b.items) ? b.items : [];
    for (const item of items) {
      const check = validatePlasticQuantity(Number(item.quantity), item.unit, item.itemsPerContainer);
      if (!check.ok) throw new HttpError(400, `${item.name ?? item.catalogueId}: ${check.error}`);
    }
    const s = await loadWedding(wid);
    const current = s.plasticAudit ?? { ...DEFAULT_PLASTIC_STATE };
    const sub: SupplierDraftSubmission = {
      id: b.id ?? `sup-${Date.now()}`,
      supplierName: String(b.supplierName).trim(),
      role: b.role ?? "caterer",
      contact: b.contact ? String(b.contact) : undefined,
      eventId: b.eventId ? String(b.eventId) : undefined,
      items: items.map(i => ({ ...i, status: i.status === "verified" ? "recorded" : i.status, supplierName: String(b.supplierName).trim() })),
      evidence: Array.isArray(b.evidence) ? b.evidence : [],
      status: b.submitFinal ? "submitted_for_review" : "draft",
      updatedAt: new Date().toISOString(),
    };
    await put({ pk: `WEDDING#${wid}`, sk: `SUPPLIER#${sub.id}`, submission: sub, updatedAt: sub.updatedAt });
    const prevSubs = (current.supplierSubmissions ?? []).filter(x => x.id !== sub.id);
    const nextPlastic: PlasticAuditState = {
      ...current,
      supplierSubmissions: [...prevSubs, sub],
      draftSavedAt: sub.updatedAt,
    };
    await saveWeddingState(wid, { ...s, plasticAudit: nextPlastic });
    return json(201, { submission: sub, plasticAudit: nextPlastic });
  }

  throw new HttpError(404, "Route not found");
});
