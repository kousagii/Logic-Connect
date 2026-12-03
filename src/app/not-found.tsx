import Link from "next/link";
export default function NotFound() { return <section className="empty-page"><p className="eyebrow">PAGE NOT FOUND</p><h1>We couldn’t find that page.</h1><p>Choose Explore to learn about gates, or return to the challenge library to keep practicing.</p><Link className="button primary" href="/">Back to Explore</Link></section>; }
