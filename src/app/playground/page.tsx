import type { Metadata } from "next";
import { Playground } from "@/components/playground";
export const metadata: Metadata = { title: "Playground", description: "Build, run, and save your own logic circuits." };
export default function Page() { return <Playground/>; }
