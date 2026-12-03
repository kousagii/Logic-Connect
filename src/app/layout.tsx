import type { Metadata } from "next";
import { ProgressProvider } from "@/components/progress-provider";
import { Shell } from "@/components/shell";
import "./globals.css";
export const metadata: Metadata = {
  title: { default: "Logic Connect — Learn digital logic", template: "%s | Logic Connect" },
  description: "An interactive playground for digital logic. Explore gates, trace circuits, and learn through twelve hands-on challenges.",
  applicationName: "Logic Connect"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body><ProgressProvider><Shell>{children}</Shell></ProgressProvider></body></html>;
}
