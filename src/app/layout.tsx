import type { Metadata } from "next";
import { ProgressProvider } from "@/components/progress-provider";
import { Shell } from "@/components/shell";
import "@xyflow/react/dist/base.css";
import "./globals.css";
import "./playground.css";
export const metadata: Metadata = {
  title: { default: "Logic Connect — Learn digital logic", template: "%s | Logic Connect" },
  description: "An interactive playground for digital logic. Learn seven logic gates, build and run circuits, and practice with thirty hands-on challenges.",
  applicationName: "Logic Connect"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body><ProgressProvider><Shell>{children}</Shell></ProgressProvider></body></html>;
}
