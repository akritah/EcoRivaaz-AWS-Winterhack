/** Maps a wedding event name or ID to its compact ceremony image in /images/. */
export function ceremonyImageFor(eventNameOrId: string): string {
  const s = (eventNameOrId ?? "").toLowerCase();
  if (s.includes("haldi")) return "/images/haldi.jpg";
  if (s.includes("mehendi") || s.includes("mehndi") || s.includes("henna")) return "/images/mehendi.jpg";
  if (s.includes("sangeet") || s.includes("cocktail") || s.includes("dance") || s.includes("music")) return "/images/sangeet.jpeg";
  if (s.includes("phera") || s.includes("wedding") || s.includes("vivah") || s.includes("ceremony") || s.includes("baraat") || s.includes("mandap")) return "/images/pheras.webp";
  if (s.includes("reception") || s.includes("dinner") || s.includes("gala") || s.includes("engagement")) return "/images/reception.webp";
  if (s.includes("sapling") || s.includes("dharti") || s.includes("sankalp") || s.includes("tree") || s.includes("garden") || s.includes("plant")) return "/images/sapling.webp";
  return "/images/pheras.webp";
}
