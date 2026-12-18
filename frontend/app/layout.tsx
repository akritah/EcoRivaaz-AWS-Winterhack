import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Rozha_One, Mukta } from "next/font/google";
import { WeddingProvider } from "@/lib/store";
import { Shell } from "@/components/Shell";

const rozha = Rozha_One({ weight: "400", subsets: ["latin"], variable: "--font-rozha" });
const mukta = Mukta({ weight: ["400", "600", "700"], subsets: ["latin"], variable: "--font-mukta" });
export const metadata: Metadata = {
  title: "EcoRiwaaz: celebrate your traditions, create a better legacy",
  description: "Plan an Indian wedding with smarter lighting, less food waste and gentler celebrations.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#C83E36" };

export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${rozha.variable} ${mukta.variable}`}><body><WeddingProvider><Shell>{children}</Shell></WeddingProvider></body></html>;
}
