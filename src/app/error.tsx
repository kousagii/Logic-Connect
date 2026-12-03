"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) { return <section className="empty-page"><p className="eyebrow">SOMETHING WENT WRONG</p><h1>Something interrupted this page.</h1><p>Try loading this page again. If it still fails, return to Explore.</p><div className="challenge-actions"><button className="button primary" onClick={reset}>Try again</button><Link className="button secondary" href="/">Back to Explore</Link></div></section>; }
