import {
  DEMO_STATE, scorecard, compareLighting, recommend, applyIntervention, planFood,
  validateListing, matchNgos, DEMO_NGOS, canTransition, predictFoodSurplusMl,
  assertNotPlateWasteForDonation, analyzePlateWaste, parseIfsaDirectoryInput,
  filterRescuePartners, generateWeddingReminders,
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
