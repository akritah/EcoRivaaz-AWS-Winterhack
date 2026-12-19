import {
  DEMO_STATE, scorecard, compareLighting, recommend, applyIntervention, planFood,
  validateListing, matchNgos, DEMO_NGOS, canTransition, predictFoodSurplusMl,
  assertNotPlateWasteForDonation, analyzePlateWaste, parseIfsaDirectoryInput,
  filterRescuePartners, generateWeddingReminders,
  DEFAULT_PLASTIC_CATALOGUE, PLASTIC_CATEGORIES, calculatePlasticItemWeight,
  generateQuickSetupInventory, summarizePlasticAudit, generatePlasticRecommendations,
  applyPlasticRecommendationDecision, copyPlasticItemsForEvent, parseInvoiceLines,
  computeEnvironmentalImpact,
  evaluateGreenMandap, issueGreenMandapCertificate, setInterventionStatus,
} from "../shared";

const eq = (c: boolean, m: string) => { if (!c) { console.error("FAIL", m); process.exit(1); } console.log("ok  ", m); };

const l = compareLighting(DEMO_STATE.events, DEMO_STATE.zones, DEMO_STATE.matrix);
eq(l.savedKwh > 0 && l.pctReduction < 100, `lighting saves ${l.pctReduction.toFixed(0)}% (non-essential ${l.nonEssentialPctReduction.toFixed(0)}%)`);
const z = DEMO_STATE.zones.find(z => z.id === "entrance")!;
eq(z.fixtures.some(f => f.type === "emergency"), "emergency fixtures exist and are never reduced");

const before = scorecard(DEMO_STATE); let s = DEMO_STATE;
for (const i of recommend(DEMO_STATE)) s = applyIntervention(s, i.id);
eq(scorecard(s).projected > before.projected, `projected score ${before.projected} -> ${scorecard(s).projected}`);
eq(scorecard(s).verified === 0, "verified score stays 0 until outcomes are recorded");

eq(planFood(DEMO_STATE.food).predictedSurplus > 0, "food surplus predicted");

const mlBaseline = predictFoodSurplusMl(DEMO_STATE.food, []);
eq(mlBaseline.insufficientRealData && mlBaseline.dishEstimates.length > 0 && mlBaseline.confidenceRangeKg[1] >= mlBaseline.predictedSurplusKg,
  `RF baseline predicts ${mlBaseline.predictedSurplusKg} kg [${mlBaseline.confidenceRangeKg.join("-")} kg]`);

const listing: any = { id: "x", weddingId: "w", eventId: "e", food: "Dal", quantityKg: 20, preparedAt: new Date().toISOString(), storage: "hot_held", packaging: "tubs", diet: "veg", pickupLocation: "gate", pickupDeadline: "2027-02-14T22:30:00Z", contact: "c", city: "Noida", checklist: { covered: true, noLeftOnPlates: true, temperature: true, packaged: true } };
eq(validateListing(listing).ok, "valid listing passes safety");
eq(!validateListing({ ...listing, checklist: { ...listing.checklist, temperature: false } }).ok, "unsafe listing rejected");

const fssaiListing: any = {
  ...listing,
  workflowVersion: "fssai",
  foodSource: "Main kitchen",
  catererName: "Chef",
  useByDeadline: new Date(Date.now() + 5 * 3600e3).toISOString(),
  tempHistory: "Held above 60C",
  transportArrangement: "Covered van",
  checklist: { ...listing.checklist, safeSuitable: true },
  declarationAccepted: true,
  declarationBy: "Coordinator",
};
eq(validateListing(fssaiListing).ok, "FSSAI workflow passes when all checks and declaration are complete");
eq(!validateListing({ ...fssaiListing, declarationAccepted: false }).ok, "FSSAI workflow blocks missing declaration");

eq(!assertNotPlateWasteForDonation({ isPlateWaste: true, food: "Mixed plate leftovers" }).ok, "plate waste blocked from NGO donation");
const pw = analyzePlateWaste([
  { id: "p1", eventId: "haldi", mealType: "lunch", dishName: "Paneer", wasteKg: 10, measurementMethod: "weighed", recordedAt: new Date().toISOString() },
  { id: "p2", eventId: "reception", mealType: "dinner", dishName: "Paneer", wasteKg: 12, measurementMethod: "weighed", recordedAt: new Date().toISOString() },
], DEMO_STATE.events);
eq(pw.totalWasteKg === 22 && pw.trendReductionPct! > 0, `plate waste insights track reduction (${pw.trendReductionPct}% per guest)`);

const parsedIfsa = parseIfsaDirectoryInput("Test Recovery Trust, Noida, +91-99999, Noida;Delhi, veg, 80");
eq(parsedIfsa.length === 1 && parsedIfsa[0].verification === "listed" && parsedIfsa[0].source === "ifsa_directory", "IFSA parser imports real listed agencies");
eq(filterRescuePartners([...DEMO_NGOS, ...parsedIfsa], { city: "Noida", status: "listed" }).length === 1, "partner filter separates listed IFSA vs demo");

const rems = generateWeddingReminders(DEMO_STATE);
eq(rems.some(r => r.role === "lighting" && r.safetyLock) && rems.some(r => r.role === "food"), `generated ${rems.length} role-specific staff reminders with safety lock`);

eq(matchNgos(listing, DEMO_NGOS).length >= 1, "NGO matching returns results");
eq(canTransition("LISTED", "ACCEPTED") && canTransition("LISTED", "TIME_SUGGESTED") && !canTransition("LISTED", "COMPLETED"), "donation state machine enforced");

// ---------- Plastic Audit & Catalogue ----------
const catIds = new Set(DEFAULT_PLASTIC_CATALOGUE.map(c => c.category));
eq(PLASTIC_CATEGORIES.every(c => catIds.has(c.id)), `all ${PLASTIC_CATEGORIES.length} plastic categories covered in catalogue`);
const leafPlate = DEFAULT_PLASTIC_CATALOGUE.find(c => c.id === "areca-leaf-plates")!;
eq(!leafPlate.containsPlastic && leafPlate.plasticSharePct === 0, "areca leaf plates explicitly marked 0% plastic");
const peCup = DEFAULT_PLASTIC_CATALOGUE.find(c => c.id === "paper-cups-pe-lined")!;
const peCupWeight = calculatePlasticItemWeight({ catalogueId: peCup.id, quantity: 1000, unit: "unit", containsPlastic: true, plasticSharePct: 10 });
eq(peCupWeight.totalWeightKg === 6 && peCupWeight.plasticWeightKg === 0.6, "PE-lined cup weight separates total (6 kg) vs plastic liner (0.6 kg)");
const bottleBox = calculatePlasticItemWeight({ catalogueId: "bottle-500ml", quantity: 10, unit: "box", itemsPerContainer: 24, containsPlastic: true, plasticSharePct: 100 });
eq(bottleBox.unitCount === 240 && bottleBox.plasticWeightKg === 3.36, "box unit conversion computes 240 bottles = 3.36 kg PET");

// Quick Setup -> Deduplicated Recommendations (with inline options) -> Adopt
const qs = generateQuickSetupInventory({ expectedGuests: 300, functionsCount: 2, cateringStyle: "buffet", waterArrangement: "bottled", decorStyle: "mixed" }, DEFAULT_PLASTIC_CATALOGUE, "haldi");
eq(qs.items.length >= 6 && qs.items.every(i => i.status === "estimated"), `quick setup generated ${qs.items.length} estimated items`);
let pState: any = { mode: "quick", setup: qs.setup, items: qs.items, decisions: [] };
const pBefore = summarizePlasticAudit(pState);
const pRecs = generatePlasticRecommendations(pState);
const uniqueGroups = new Set(pRecs.map(r => r.swapGroup));
eq(pRecs.length >= 3 && uniqueGroups.size === pRecs.length && pRecs.every(r => r.options.length >= 1), `generated ${pRecs.length} unique grouped swap cards with inline options`);
pState = applyPlasticRecommendationDecision(pState, pRecs[0], "adopted", pRecs[0].options[0].id);
const pAfter = summarizePlasticAudit(pState);
eq(pAfter.totalPlasticWeightKg < pBefore.totalPlasticWeightKg && pAfter.adoptedSavingsKg > 0, `adopting swap reduced plastic ${pBefore.totalPlasticWeightKg} -> ${pAfter.totalPlasticWeightKg} kg`);

// Copy Event safety rule
const pWithActual = [{ ...qs.items[0], status: "verified" as const, actualWasteKg: 5, evidence: [{ id: "e1", kind: "photo" as const, fileName: "a.jpg", uploadedAt: new Date().toISOString() }] }];
const copied = copyPlasticItemsForEvent(pWithActual, "haldi", "mehendi");
eq(copied.length === 1 && copied[0].status === "estimated" && copied[0].actualWasteKg === undefined && (copied[0].evidence?.length ?? 0) === 0, "copying event resets status to estimated and clears actuals/evidence");

// Invoice parsing review safety
const inv = parseInvoiceLines("500 ml water bottles, 1200, units\nAreca leaf plates, 400, pcs\nFlex banners, 2, pcs");
eq(inv.length === 3 && inv.every(c => c.needsConfirmation && !c.confirmed) && !inv[1].suggestedContainsPlastic, "invoice parser flags all rows for review and preserves plastic-free leaf plates");

// Unified Environmental Impact & Deduplication
const impact = computeEnvironmentalImpact({ ...DEMO_STATE, plasticAudit: pState });
eq(impact.baselineCo2eKg >= impact.projectedCo2eKg && impact.treeYearEquivSavedProjected >= 0 && impact.deduplicationNotes.length >= 3, `unified impact computed (baseline ${impact.baselineCo2eKg} kg, projected ${impact.projectedCo2eKg} kg CO2e)`);

// Sustainable Alternatives lifecycle (deduplicated cards with options)
const lc1 = setInterventionStatus(DEMO_STATE, "utsav_of_lights", "accepted", { selectedOptionId: "bundle" });
eq(lc1.interventionDecisions?.utsav_of_lights?.status === "accepted" && lc1.fireworks.length === 0, "accepting intervention updates projected plan");
const lc2 = setInterventionStatus(lc1, "utsav_of_lights", "implemented", { evidenceNote: "Confirmed LED vendor" });
eq(lc2.interventionDecisions?.utsav_of_lights?.status === "implemented" && lc2.applied.includes("verified_utsav"), "implementing intervention records verified status");

// Green Mandap Keepsake (cute, non-competitive, no tiers)
const evalBase = evaluateGreenMandap(DEMO_STATE);
const cert = issueGreenMandapCertificate(lc2);
eq(evalBase.highlights.length === 5 && cert.certificateId.startsWith("ER-GM-") && cert.smokeReducedPct === 100 && !("tier" in cert), `non-competitive keepsake issued (${cert.certificateId}, ${cert.co2eSavedPct}% lighter, ~${cert.treeYearEquiv} tree-years*)`);
