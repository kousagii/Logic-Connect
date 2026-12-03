import type { Metadata } from "next";
import { Challenges } from "@/components/challenges";
export const metadata: Metadata = { title: "Challenges" };
export default function Page() { return <Challenges/>; }
