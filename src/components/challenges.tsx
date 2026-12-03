"use client";
import Link from "next/link";
import { useState } from "react";
import { challenges, kindLabel, type ChallengeKind } from "@/lib/catalog";
import { summarizeProgress } from "@/lib/progress";
import { useLearning } from "./progress-provider";
import { Icon } from "./icons";

export function Challenges() {
  const [filter, setFilter] = useState<ChallengeKind | "all">("all");
  const { attempts } = useLearning();
  const progress = summarizeProgress(attempts);
  const visible = challenges.filter(challenge => filter === "all" || challenge.kind === filter);

  return <>
    <h1 className="sr-only">Challenges</h1>
    <div className="challenge-toolbar">
      <div className="filter-tabs" role="group" aria-label="Filter challenges">
        {(["all", "predict", "gate", "connect"] as const).map(kind =>
          <button key={kind} className={filter === kind ? "active" : ""} aria-pressed={filter === kind} onClick={() => setFilter(kind)}>
            {kind === "all" ? "All challenges" : kind === "predict" ? "Predict output" : kind === "gate" ? "Find the gate" : "Connect the circuit"}
          </button>
        )}
      </div>
      <span className="muted" role="status">{visible.length} {visible.length === 1 ? "challenge" : "challenges"}</span>
    </div>
    <div className="challenge-grid">
      {visible.map(challenge => {
        const status = progress[challenge.id], done = status?.completed;
        return <article className="challenge-card" key={challenge.id}>
          <span className={"activity-icon " + challenge.kind}><Icon name={challenge.kind === "predict" ? "bulb" : challenge.kind === "gate" ? "explore" : "link"} size={22}/></span>
          <div className="challenge-card-copy">
            <p className="eyebrow">{kindLabel[challenge.kind]} · {challenge.topic}</p>
            <h2><Link href={"/challenges/" + challenge.id}>{challenge.title}</Link></h2>
            <p>{challenge.description}</p>
          </div>
          <div className="challenge-card-meta">
            <Link className={"challenge-state" + (done ? " completed" : status ? " continuing" : "")} href={"/challenges/" + challenge.id}>{done && <Icon name="check" size={16}/>}<span>{done ? "Completed" : status ? "Continue" : "Start"}</span><span className="sr-only">: {challenge.title}</span></Link>
          </div>
        </article>;
      })}
    </div>
    <div className="quiet-note"><Icon name="bulb" size={18}/><p>If you get stuck, use a hint or view the solution. You can retry any challenge.</p></div>
  </>;
}
