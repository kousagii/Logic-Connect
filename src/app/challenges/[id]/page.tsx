import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { challenges } from "@/lib/catalog";
import { ChallengePlayer } from "@/components/challenge-player";
export function generateStaticParams() { return challenges.map(challenge => ({ id: challenge.id })); }
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params; return { title: challenges.find(challenge => challenge.id === id)?.title ?? "Challenge not found" };
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; if (!challenges.some(challenge => challenge.id === id)) notFound();
  return <ChallengePlayer key={id} id={id}/>;
}
