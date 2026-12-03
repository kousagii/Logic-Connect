"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { GATES, evaluateGate, gateExplanation, type Bit, type GateType } from "@/lib/logic";
import { gateLessons, singleGate } from "@/lib/catalog";
import { CircuitBoard, GateSymbol } from "./circuit-board";
import { TruthTable } from "./truth-table";
import { Icon } from "./icons";
export function Explore() {
  const [selected, setSelected] = useState<GateType>("AND");
  const [inputs, setInputs] = useState<Record<string, Bit>>({ a: 1, b: 0 });
  const circuit = useMemo(() => singleGate(selected), [selected]);
  const bits = selected === "NOT" ? [inputs.a] : [inputs.a, inputs.b];
  const output = evaluateGate(selected, bits);
  return <>
    <h1 className="sr-only">Explore</h1>
    <div className="gate-tabs" role="tablist" aria-label="Logic gates">{GATES.map((type, index) => <button key={type} role="tab" id={"tab-" + type} aria-selected={selected === type} aria-controls="gate-lesson" tabIndex={selected === type ? 0 : -1} className={"gate-tab" + (selected === type ? " active" : "")} onClick={() => setSelected(type)} onKeyDown={event => {
      const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
      const next = direction ? (index + direction + GATES.length) % GATES.length : event.key === "Home" ? 0 : event.key === "End" ? GATES.length - 1 : -1;
      if (next >= 0) { event.preventDefault(); setSelected(GATES[next]); document.getElementById("tab-" + GATES[next])?.focus(); }
    }}><svg width="40" height="30" viewBox="-60 -42 120 84" aria-hidden="true"><GateSymbol type={type} active={selected === type}/></svg><span>{type}</span><small>{type === "NOT" ? "1 input" : "2 inputs"}</small></button>)}</div>
    <section id="gate-lesson" role="tabpanel" aria-labelledby={"tab-" + selected}>
      <div className="workspace-grid"><div className="panel playground-panel" id="playground"><div className="panel-heading"><h2>{selected} gate</h2><span className="live-label"><span/>Live circuit</span></div><p className="panel-subtitle">{gateLessons[selected].description} Change an input to see the result.</p><CircuitBoard circuit={circuit} inputs={inputs} onToggle={id => setInputs(previous => ({ ...previous, [id]: previous[id] === 1 ? 0 : 1 }))}/><div className={"result-explanation" + (output === 1 ? " high" : "")} aria-live="polite"><div className="result-bit">{output}</div><div><strong>Output explanation</strong><p>{gateExplanation(selected, bits)}</p></div></div></div><TruthTable circuit={circuit} inputs={inputs}/></div>
      <div className="learning-cards"><section className="learning-card"><div className="learning-card-icon"><Icon name="bulb"/></div><div><h3>Example</h3><p>{gateLessons[selected].example}</p></div></section><section className="practice-card"><div><h3>Predict an output</h3><p>Answer a question about this gate and read the explanation.</p></div><Link className="button secondary" href={"/challenges/predict-" + selected.toLowerCase()}>Practice {selected}</Link></section></div>
    </section><div className="quiet-note"><Icon name="info" size={17}/><p><strong>0 means LOW (off). 1 means HIGH (on).</strong></p></div>
  </>;
}
