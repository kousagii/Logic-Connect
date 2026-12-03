import type { Metadata } from "next";
import { Circuits } from "@/components/circuits";
export const metadata: Metadata = { title: "Circuits" };
export default function Page() { return <Circuits/>; }
