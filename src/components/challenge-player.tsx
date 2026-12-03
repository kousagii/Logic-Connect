"use client";
import Link from "next/link";
import { useState } from "react";
import { challenges } from "@/lib/catalog";
import { GATES, evaluateCircuit, matchesTruthTable, type Bit, type Circuit, type GateType } from "@/lib/logic";
import { CircuitBoard } from "./circuit-board";
import { ChallengeEditor, challengeLayout } from "./challenge-editor";
import { TruthTable } from "./truth-table";
import { useLearning } from "./progress-provider";
import { Icon } from "./icons";
export function ChallengePlayer({ id }: { id: string }) {
  const challenge = challenges.find(item => item.id === id)!;
  const index = challenges.findIndex(item => item.id === id), next = challenges[index + 1];
  const [answer, setAnswer] = useState<Bit | null>(null), [choice, setChoice] = useState<GateType | null>(null);
  const reference = challengeLayout(challenge.circuit);
  const initialCircuit = () => ({ ...reference, nodes: reference.nodes.filter(node => node.kind !== "gate"), connections: [] });
  const [connectionCircuit, setConnectionCircuit] = useState<Circuit>(initialCircuit);
  const [editorVersion, setEditorVersion] = useState(0);
  const [inputs, setInputs] = useState(challenge.inputs);
  const [hints, setHints] = useState(0), [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [solution, setSolution] = useState(false), [validation, setValidation] = useState("");
  const { recordAttempt } = useLearning();
  const circuit: Circuit = challenge.kind === "connect" ? connectionCircuit
    : challenge.kind === "gate" ? { ...challenge.circuit, nodes: challenge.circuit.nodes.map(node => node.id === challenge.missingGate && node.kind === "gate" && choice ? { ...node, gate: choice, label: choice } : node) } : challenge.circuit;
  function check() {
    if (challenge.kind === "predict" && answer === null) { setValidation("Choose 0 or 1 before checking your answer."); return; }
    if (challenge.kind === "gate" && choice === null) { setValidation("Choose a gate before checking your answer."); return; }
    const correct = challenge.kind === "predict" ? answer === evaluateCircuit(challenge.circuit, challenge.inputs).values.out : matchesTruthTable(circuit, challenge.expected!);
    const text = correct ? challenge.explanation : challenge.kind === "predict" ? challenge.explanation
      : challenge.kind === "gate" ? "That choice does not match every target row. Check the gate’s input count and compare its rule with the table."
      : "This circuit does not match every target row yet. Make sure every gate input and the final output are connected, then trace the signal.";
    setFeedback({ correct, text }); setValidation(""); recordAttempt(challenge.id, correct);
  }
  function retry() { setFeedback(null); setSolution(false); setAnswer(null); setChoice(null); setValidation(""); }
  return <><div className="challenge-breadcrumb"><Link href="/challenges">All challenges</Link><span>Challenge {index + 1} of {challenges.length}</span></div>
    <h1 className="sr-only">{challenge.title}</h1>
    <p className="activity-instruction">{challenge.description}</p><div className={"workspace-grid challenge-workspace" + (challenge.kind === "connect" ? " connection-workspace" : "")}><section className="panel challenge-playground"><div className="panel-heading"><h2>{solution ? "Solution" : "Circuit"}</h2><span className="mini-label">{challenge.kind !== "connect" ? feedback || solution ? "Output shown for the current inputs" : "Output hidden until you check your answer" : "Build and connect the circuit"}</span></div>
      {challenge.kind === "connect" ? <ChallengeEditor key={(solution ? "solution" : "attempt") + editorVersion} circuit={solution ? reference : circuit} reference={reference} inputs={inputs} locked={Boolean(feedback) || solution} onChange={nextCircuit => { setConnectionCircuit(nextCircuit); setValidation(""); }} onToggle={id => setInputs(previous => ({ ...previous, [id]: previous[id] === 1 ? 0 : 1 }))}/> : <CircuitBoard key={solution ? "solution" : "attempt"} circuit={solution ? challenge.circuit : circuit} inputs={inputs}
        hideOutput={!solution && !feedback}
        hiddenGateIds={!solution && challenge.kind === "gate" && !choice ? [challenge.missingGate!] : []}
        onToggle={challenge.kind === "predict" ? undefined : id => setInputs(previous => ({ ...previous, [id]: previous[id] === 1 ? 0 : 1 }))}
        /> }
      {challenge.kind === "predict" && <fieldset className="answer-field"><legend>What will the output be?</legend><div className="answer-options">{([0, 1] as const).map(bit => <button key={bit} className={"answer-button" + (answer === bit ? " selected" : "")} aria-pressed={answer === bit} disabled={Boolean(feedback)} onClick={() => { setAnswer(bit); setValidation(""); }}><strong>{bit}</strong><span>{bit === 1 ? "HIGH" : "LOW"}</span></button>)}</div></fieldset>}
      {challenge.kind === "gate" && <fieldset className="answer-field"><legend>Choose the missing gate</legend><div className="gate-choices">{GATES.map(type => <button key={type} className={"choice-button" + (choice === type ? " selected" : "")} aria-pressed={choice === type} disabled={Boolean(feedback)} onClick={() => { setChoice(type); setValidation(""); }}>{type}</button>)}</div></fieldset>}
      {validation && <p className="form-error" role="alert">{validation}</p>}
      {feedback && <section className={"challenge-feedback " + (feedback.correct ? "correct" : "incorrect")} role="status"><Icon name={feedback.correct ? "check" : "bulb"} size={23}/><div><h3>{feedback.correct ? "Correct" : "Incorrect"}</h3><p>{feedback.text}</p></div></section>}
      <div className="challenge-actions">{!feedback ? <button className="button primary" onClick={check}>Check answer</button> : <><button className="button secondary" onClick={retry}>Continue</button>{!solution && <button className="button subtle" onClick={() => setSolution(true)}>See solution</button>}{feedback.correct && <Link className="button primary" href={next ? "/challenges/" + next.id : "/progress"}>{next ? "Next challenge" : "View my progress"}</Link>}</>}{challenge.kind === "connect" && !feedback && <button className="button subtle" onClick={() => { setConnectionCircuit(initialCircuit()); setEditorVersion(value => value + 1); }}><Icon name="reset" size={16}/>Reset circuit</button>}</div>
    </section><aside className="challenge-sidebar">{challenge.expected ? <TruthTable circuit={challenge.circuit} expected={challenge.expected} target/> : <section className="panel prediction-note"><div className="activity-icon predict"><Icon name="bulb" size={24}/></div><h2>Predict the output</h2><p>The inputs are fixed for this challenge. Use the gate’s rule to predict the output.</p><p className="input-givens">{Object.entries(challenge.inputs).map(([key, value]) => <span key={key}>Input {key.toUpperCase()} <b>{value}</b></span>)}</p><Link href="/" className="text-link">Review the gates</Link></section>}
      <section className="panel hint-panel"><div className="panel-heading"><h2>Hints</h2><Icon name="bulb" size={18}/></div><p>Use a hint if you need help.</p>{hints > 0 && <ol className="hint-list">{challenge.hints.slice(0, hints).map(hint => <li key={hint}>{hint}</li>)}</ol>}<button className="button secondary" disabled={hints === 2} onClick={() => setHints(Math.min(2, hints + 1))}>{hints === 0 ? "Show a hint" : hints === 1 ? "Another hint" : "Both hints shown"}</button></section></aside></div>
    <div className="quiet-note"><Icon name="info" size={17}/><p>{challenge.kind === "predict" ? "After checking your answer, read the explanation or try again." : "Your answer must work for every input combination."}</p></div>
  </>;
}
