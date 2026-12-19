import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { evaluateGreenMandap, issueGreenMandapCertificate, GreenMandapCertificate } from "../../../shared";
import { body, handler, HttpError, json } from "../lib/http";
import { get, presignGet, put, putObject } from "../lib/aws";
import { loadWedding } from "./weddings";

export const main = handler(async (e) => {
  const wid = e.pathParameters?.id;
  const certId = e.pathParameters?.certId;

  if (e.routeKey === "GET /certifications/{certId}/verify") {
    if (!certId) throw new HttpError(400, "certId required");
    const row = await get(`CERT#${certId}`, "META");
    if (!row || !row.certificate) {
      return json(404, { valid: false, message: "Keepsake ID not found in registry." });
    }
    const cert = row.certificate as GreenMandapCertificate;
    const expired = new Date(cert.expiresAt).getTime() < Date.now();
    return json(200, { valid: !expired && !cert.revalidationRequired, expired, certificate: cert });
  }

  if (!wid) throw new HttpError(400, "wedding id required");

  if (e.routeKey === "GET /weddings/{id}/certification") {
    const s = await loadWedding(wid);
    return json(200, {
      evaluation: evaluateGreenMandap(s),
      certificates: s.certificates ?? [],
    });
  }

  if (e.routeKey === "POST /weddings/{id}/certification/issue") {
    const s = await loadWedding(wid);
    const cert = issueGreenMandapCertificate(s);
    const certificates = [cert, ...(s.certificates ?? []).filter(c => c.certificateId !== cert.certificateId)];
    const { listings, donations, ...rest } = { ...s, certificates };
    await put({ pk: `WEDDING#${wid}`, sk: "STATE", state: rest, updatedAt: cert.issuedAt });
    await put({ pk: `CERT#${cert.certificateId}`, sk: "META", certificate: cert, updatedAt: cert.issuedAt });
    return json(201, { certificate: cert, certificates });
  }

  if (e.routeKey === "POST /weddings/{id}/certification/pdf") {
    const b = body(e);
    const s = await loadWedding(wid);
    const cert = (s.certificates ?? []).find(c => c.certificateId === b.certificateId) ?? issueGreenMandapCertificate(s);

    const pdf = await PDFDocument.create();
    const page = pdf.addPage([842, 595]); // landscape keepsake
    const bold = await pdf.embedFont(StandardFonts.TimesRomanBold);
    const reg = await pdf.embedFont(StandardFonts.TimesRoman);
    const wine = rgb(0.39, 0.18, 0.21);
    const gold = rgb(0.77, 0.6, 0.27);
    const sindoor = rgb(0.66, 0.18, 0.2);

    page.drawRectangle({ x: 24, y: 24, width: 794, height: 547, borderColor: gold, borderWidth: 3 });
    page.drawRectangle({ x: 34, y: 34, width: 774, height: 527, borderColor: sindoor, borderWidth: 1 });
    page.drawText("EcoRiwaaz Green Mandap Keepsake", { x: 185, y: 492, size: 30, font: bold, color: sindoor });
    page.drawText("Celebrating Tradition With Heart", { x: 300, y: 454, size: 16, font: reg, color: gold });
    page.drawText(cert.coupleNames, { x: 110, y: 398, size: 24, font: bold, color: wine });
    page.drawText(`${cert.weddingName}  |  ${cert.city}  |  ${cert.eventDate}`, { x: 110, y: 364, size: 14, font: reg, color: wine });
    page.drawText(
      `~${cert.co2eSavedPct}% lower footprint  |  ~${cert.treeYearEquiv} tree-years*  |  ~${cert.plasticSavedKg} kg plastic avoided  |  ~${cert.energySavedPct}% less lighting power`,
      { x: 110, y: 320, size: 12, font: bold, color: sindoor }
    );
    let y = 276;
    for (const h of cert.highlights) {
      page.drawText(`- ${h.label}: ${h.headline} (${h.verified ? "confirmed" : "planned"})`, { x: 120, y, size: 11.5, font: reg, color: wine });
      y -= 22;
    }
    page.drawText(`Keepsake ID: ${cert.certificateId}   |   Integrity Hash: ${cert.integrityHash}`, { x: 110, y: 120, size: 11, font: bold, color: wine });
    page.drawText(`Saved: ${cert.issuedAt.slice(0, 10)}   |   Refresh by: ${cert.expiresAt.slice(0, 10)}   |   Factor version: ${cert.factorVersion}`, { x: 110, y: 98, size: 10, font: reg, color: wine });
    page.drawText(cert.issuerNote, { x: 110, y: 62, size: 8.5, font: reg, color: wine, maxWidth: 640 });

    const bytes = await pdf.save();
    const key = `certificates/${wid}/${cert.certificateId}.pdf`;
    await putObject(key, bytes, "application/pdf");
    return json(200, { url: await presignGet(key), key, certificateId: cert.certificateId });
  }

  throw new HttpError(404, "Route not found");
});
