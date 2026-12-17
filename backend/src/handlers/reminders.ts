// Invoked daily by EventBridge. Queries today's reminder partition (no scans) and publishes to SNS.
import { notify, queryPk } from "../lib/aws";
export const main = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const items = await queryPk(`REMINDER#${today}`);
  for (const r of items) await notify(`Reminder: ${r.title}`, r, { kind: "reminder" });
  console.log(JSON.stringify({ level: "INFO", reminders: items.length, date: today }));
  return { sent: items.length };
};
