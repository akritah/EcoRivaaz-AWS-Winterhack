import { StaffReminder, WeddingState } from "../types";

function eventDateIso(baseDate: string, dayOffset: number, timeHHMM: string, deltaMinutes: number): string {
  const [y, m, d] = baseDate.split("-").map(Number);
  const [hh, mm] = timeHHMM.split(":").map(Number);
  const dt = new Date(Date.UTC(y || 2027, (m || 1) - 1, (d || 1) + Math.max(0, dayOffset - 1), hh || 18, mm || 0));
  // Treat wedding times as IST (+05:30) converted to UTC ISO for scheduling consistency
  dt.setUTCMinutes(dt.getUTCMinutes() - 330 + deltaMinutes);
  return dt.toISOString();
}

export function generateWeddingReminders(s: WeddingState): StaffReminder[] {
  const existing = new Map((s.reminders ?? []).map(r => [r.id, r]));
  const out: StaffReminder[] = [];
  const push = (r: Omit<StaffReminder, "status">) => {
    const prev = existing.get(r.id);
    out.push({
      ...r,
      status: prev?.status ?? "pending",
      acknowledgedAt: prev?.acknowledgedAt,
      acknowledgedBy: prev?.acknowledgedBy,
      helpNote: prev?.helpNote,
    });
  };

  const safetyZones = s.zones.filter(z => z.safetyCritical || z.fixtures.some(f => f.type === "emergency"));
  const safetyZoneNames = safetyZones.map(z => z.name).join(", ") || "Entrance, Corridors, Parking";

  // Global safety invariant pinned for lighting crew
  push({
    id: `rem-${s.wedding.id}-lighting-safety-lock`,
    weddingId: s.wedding.id,
    role: "lighting",
    title: "SAFETY RULE: Never switch off emergency or safety lighting",
    description: `Keep emergency & safety fixtures ON at all times in ${safetyZoneNames}. Safety-critical zones must never go below LOW.`,
    dueAt: eventDateIso(s.wedding.date, 1, s.events[0]?.start ?? "10:00", -60),
    priority: "safety",
    safetyLock: true,
    source: "auto_timeline",
  });

  for (const ev of s.events) {
    const mainZone = s.zones.find(z => z.id === ev.zone)?.name ?? ev.zone;
    const unoccupied = s.zones
      .filter(z => !z.safetyCritical && (s.matrix[ev.id]?.[z.id] === "off" || z.occupancy === "unoccupied"))
      .map(z => z.name);

    // Lighting team tasks
    push({
      id: `rem-${s.wedding.id}-${ev.id}-light-on`,
      weddingId: s.wedding.id,
      eventId: ev.id,
      role: "lighting",
      title: `Switch on stage & entrance lighting for ${ev.name}`,
      description: `Bring ${mainZone} and Entrance to scheduled levels 30 min before ${ev.start}. Verify safety paths remain lit.`,
      dueAt: eventDateIso(s.wedding.date, ev.day, ev.start, -30),
      priority: "high",
      source: "auto_timeline",
    });

    push({
      id: `rem-${s.wedding.id}-${ev.id}-light-dim`,
      weddingId: s.wedding.id,
      eventId: ev.id,
      role: "lighting",
      title: `Dim non-essential dining & decorative lights after ${ev.name}`,
      description: `Once ${ev.name} wraps (${ev.end}), step down decorative & dining circuits while leaving emergency/safety circuits untouched.`,
      dueAt: eventDateIso(s.wedding.date, ev.day, ev.end, 15),
      priority: "normal",
      source: "auto_timeline",
    });

    push({
      id: `rem-${s.wedding.id}-${ev.id}-light-off`,
      weddingId: s.wedding.id,
      eventId: ev.id,
      role: "lighting",
      title: `Check occupancy & switch off unused decorative lighting (${ev.name})`,
      description: `Walk ${unoccupied.length ? unoccupied.join(", ") : "unused garden/stage areas"} and switch off unused decorative fixtures after confirming zero occupancy. Never turn off emergency lights.`,
      dueAt: eventDateIso(s.wedding.date, ev.day, ev.end, 30),
      priority: "normal",
      source: "auto_timeline",
    });

    // Food team tasks
    if (ev.catering) {
      push({
        id: `rem-${s.wedding.id}-${ev.id}-food-batch1`,
        weddingId: s.wedding.id,
        eventId: ev.id,
        role: "food",
        title: `Start Batch 1 prep (50% tray fill) for ${ev.name}`,
        description: `Prepare initial batch for ~${ev.guests} planned guests in smaller trays; hold Batch 2/3 for observed consumption.`,
        dueAt: eventDateIso(s.wedding.date, ev.day, ev.start, -45),
        priority: "high",
        source: "auto_timeline",
      });

      push({
        id: `rem-${s.wedding.id}-${ev.id}-food-replenish`,
        weddingId: s.wedding.id,
        eventId: ev.id,
        role: "food",
        title: `Buffet replenishment check during ${ev.name}`,
        description: `Check tray levels 40 min into service before firing Batch 2/3 replenishment.`,
        dueAt: eventDateIso(s.wedding.date, ev.day, ev.start, 40),
        priority: "normal",
        source: "auto_timeline",
      });

      push({
        id: `rem-${s.wedding.id}-${ev.id}-food-leftovers`,
        weddingId: s.wedding.id,
        eventId: ev.id,
        role: "food",
        title: `Record actual leftovers & plate waste after ${ev.name}`,
        description: `Log untouched surplus separately (for ML calibration / FSSAI rescue) and weigh/estimate guest plate waste (for disposal only).`,
        dueAt: eventDateIso(s.wedding.date, ev.day, ev.end, 45),
        priority: "high",
        source: "auto_timeline",
      });
    }
  }

  // Donation / rescue coordinator & organiser tasks
  for (const d of s.donations) {
    const l = s.listings.find(x => x.id === d.listingId);
    if (!l) continue;
    if (d.status === "LISTED") {
      push({
        id: `rem-${s.wedding.id}-${d.id}-rescue-ready`,
        weddingId: s.wedding.id,
        eventId: l.eventId,
        role: "rescue",
        title: `Donation ready: ${l.food} (${l.quantityKg} kg) — notify NGO`,
        description: `Confirm FSSAI-labelled containers are held safely at ${l.pickupLocation} and follow up with matched NGOs before ${new Date(l.pickupDeadline).toLocaleTimeString()}.`,
        dueAt: l.pickupDeadline,
        priority: "high",
        source: "donation_event",
      });
    }
    if (d.status === "ACCEPTED" || d.status === "TIME_SUGGESTED" || d.status === "PICKUP_SCHEDULED") {
      push({
        id: `rem-${s.wedding.id}-${d.id}-organiser-ngo`,
        weddingId: s.wedding.id,
        eventId: l.eventId,
        role: "organiser",
        title: `NGO status (${d.status.replace("_", " ")}): ${l.food}`,
        description: d.suggestedPickupTime
          ? `NGO suggested pickup at ${new Date(d.suggestedPickupTime).toLocaleString()}. Confirm gate handover at ${l.pickupLocation}.`
          : d.pickupTime
          ? `Pickup scheduled for ${new Date(d.pickupTime).toLocaleString()} at ${l.pickupLocation}.`
          : `NGO accepted ${l.food} (${l.quantityKg} kg). Confirm pickup time & handover volunteer.`,
        dueAt: d.pickupTime ?? d.suggestedPickupTime ?? l.pickupDeadline,
        priority: "high",
        source: "donation_event",
      });
    }
  }

  // Preserve any custom/manual reminders already stored
  for (const r of s.reminders ?? []) {
    if (r.source === "manual" && !out.some(x => x.id === r.id)) out.push(r);
  }

  return out.sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

export function isReminderOverdue(r: StaffReminder, now = new Date()): boolean {
  return r.status === "pending" && !r.safetyLock && new Date(r.dueAt).getTime() < now.getTime();
}
