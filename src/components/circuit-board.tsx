"use client";
import { useEffect, useId, useRef, useState } from "react";
import { addConnection, evaluateCircuit, inputCount, type Bit, type Circuit, type CircuitNode, type Connection, type GateType } from "@/lib/logic";
import { Icon } from "./icons";
export function GateSymbol({ type, active = false, placeholder = false }: { type: GateType; active?: boolean; placeholder?: boolean }) {
  if (placeholder) return <g><rect className="gate-placeholder" x="-38" y="-32" width="76" height="64" rx="4" strokeWidth="2" strokeDasharray="5 4"/><text x="0" y="9" textAnchor="middle" fontSize="30" className="gate-placeholder-text">?</text></g>;
  return <g className={"gate-shape" + (active ? " active" : "")} strokeWidth="2.5" strokeLinejoin="round">
    {type === "AND" || type === "NAND" ? <path d="M-34-32H3a32 32 0 0 1 0 64h-37Z"/> : type === "NOT" ? <path d="M-34-32 28 0-34 32Z"/> : <><path d="M-37-32Q8-35 38 0 8 35-37 32-15 0-37-32Z"/>{(type === "XOR" || type === "XNOR") && <path d="M-46-32Q-24 0-46 32" fill="none"/>}</>}
    {(type === "NAND" || type === "NOT" || type === "NOR" || type === "XNOR") && <circle cx={type === "NOT" ? 36 : 42} cy="0" r="7" fill="var(--white)"/>}
    <path d={type === "NOT" ? "M-48 0h14M43 0h15" : "M-48-19h15M-48 19h15M" + (["NAND", "NOR", "XNOR"].includes(type) ? "49" : "38") + " 0H58"} fill="none"/>
  </g>;
}
const positionStyle = (point: { x: number; y: number }) => ({ left: point.x / 680 * 100 + "%", top: point.y / 340 * 100 + "%" });
interface Props { circuit: Circuit; inputs: Record<string, Bit>; onToggle?: (id: string) => void; hideOutput?: boolean; hiddenGateIds?: string[]; highlightedId?: string; editable?: boolean; onConnectionsChange?: (edges: Connection[]) => void }
export function CircuitBoard({ circuit, inputs, onToggle, hideOutput = false, hiddenGateIds = [], highlightedId, editable = false, onConnectionsChange }: Props) {
  const descriptionId = useId();
  const boardRef = useRef<HTMLDivElement>(null);
  const [geometry, setGeometry] = useState({ width: 680, height: 340, gateScale: .8, inputHalf: 38 });
  useEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const measure = () => {
      const bounds = board.getBoundingClientRect(), style = getComputedStyle(board);
      const next = { width: bounds.width, height: bounds.height,
        gateScale: Number.parseFloat(style.getPropertyValue("--gate-scale")) || .8,
        inputHalf: Number.parseFloat(style.getPropertyValue("--input-half")) || 38 };
      setGeometry(previous => Object.keys(next).every(key => previous[key as keyof typeof next] === next[key as keyof typeof next]) ? previous : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(board);
    return () => observer.disconnect();
  }, []);
  const center = (node: CircuitNode) => ({ x: node.position.x / 680 * geometry.width, y: node.position.y / 340 * geometry.height });
  const sourcePoint = (node: CircuitNode) => {
    const point = center(node);
    return { x: point.x + (node.kind === "input" ? geometry.inputHalf : 58 * geometry.gateScale), y: point.y };
  };
  const targetPoint = (node: CircuitNode, port: number) => {
    const point = center(node);
    return { x: point.x - (node.kind === "output" ? geometry.inputHalf : 48 * geometry.gateScale),
      y: point.y + (node.kind === "gate" && inputCount(node.gate) === 2 ? (port === 0 ? -19 : 19) * geometry.gateScale : 0) };
  };
  const portStyle = (point: { x: number; y: number }) => ({ left: point.x / geometry.width * 100 + "%", top: point.y / geometry.height * 100 + "%" });
  const [source, setSource] = useState<string | null>(null), [status, setStatus] = useState("");
  const [formSource, setFormSource] = useState(""), [formTarget, setFormTarget] = useState("");
  let values: Record<string, Bit | null> = {};
  try { values = evaluateCircuit(circuit, inputs).values; } catch { /* An incompatible gate selection is explained by challenge feedback. */ }
  const visibleValue = (node: CircuitNode) => node.kind === "input" ? inputs[node.id] : hideOutput ? null : values[node.id];
  function connect(from: string, to: string, port: number) {
    try {
      const next = addConnection(circuit, { from, to, port });
      onConnectionsChange?.(next.connections); setSource(null);
      const label = circuit.nodes.find(node => node.id === to)?.label;
      setStatus("Connected " + from.toUpperCase() + " to " + label + " input " + (port + 1) + ".");
    } catch (error) { setStatus(error instanceof Error ? error.message : "That connection is not valid."); }
  }
  const sources = circuit.nodes.filter(node => node.kind !== "output");
  const targets = circuit.nodes.flatMap(node => node.kind === "input" ? [] : Array.from({ length: node.kind === "gate" ? inputCount(node.gate) : 1 }, (_, port) => ({ node, port })));
  return <div className="board-wrapper">
    <div ref={boardRef} className={"circuit-board" + (circuit.nodes.filter(node => node.kind === "input").length === 3 ? " three-inputs" : "")} aria-describedby={descriptionId} onKeyDown={event => { if (event.key === "Escape") { setSource(null); setStatus("Connection cancelled."); } }}>
      <svg className="circuit-svg" viewBox={"0 0 " + geometry.width + " " + geometry.height} preserveAspectRatio="none" aria-hidden="true">
        {circuit.connections.map(edge => {
          const from = circuit.nodes.find(node => node.id === edge.from)!, to = circuit.nodes.find(node => node.id === edge.to)!;
          if (!from || !to) return null;
          const start = sourcePoint(from), end = targetPoint(to, edge.port), bend = Math.min(60, Math.max(0, (end.x - start.x) * .48));
          const value = visibleValue(from);
          const path = "M" + start.x + " " + start.y + "C" + (start.x + bend) + " " + start.y + " " + (end.x - bend) + " " + end.y + " " + end.x + " " + end.y;
          return <g key={edge.to + edge.port}>{value === 1 && <path d={path} className="signal-wire signal-wire-outline"/>}<path d={path} className={"signal-wire " + (value === 1 ? "high" : value === 0 ? "low" : "unknown")}/></g>;
        })}
      </svg>
      {circuit.nodes.map(node => node.kind === "input" ? <button key={node.id} type="button" className={"input-switch " + (inputs[node.id] === 1 ? "high" : "")} style={positionStyle(node.position)} aria-label={"Input " + node.label + ": " + inputs[node.id] + (onToggle ? ". Toggle input" : "")} aria-pressed={inputs[node.id] === 1} onClick={() => onToggle?.(node.id)} disabled={!onToggle}><span className="input-name">Input {node.label}</span><span className="switch-track"><span className="switch-thumb"/><b>{inputs[node.id]}</b></span><span className="signal-caption">{inputs[node.id] ? "HIGH" : "LOW"}</span></button>
        : node.kind === "output" ? <div key={node.id} className={"output-node " + (visibleValue(node) === 1 ? "high" : visibleValue(node) === 0 ? "low" : "unknown")} style={positionStyle(node.position)}><span>Output</span><strong>{visibleValue(node) ?? "?"}</strong><small>{visibleValue(node) === null || visibleValue(node) === undefined ? hideOutput ? "HIDDEN" : "UNWIRED" : visibleValue(node) ? "HIGH" : "LOW"}</small></div>
        : <div key={node.id} className="gate-node" style={positionStyle(node.position)}><svg className="gate-node-symbol" viewBox="-60 -45 120 90" aria-hidden="true"><GateSymbol type={node.gate} active={visibleValue(node) === 1} placeholder={hiddenGateIds.includes(node.id)}/>{highlightedId === node.id && <rect x="-58" y="-45" width="126" height="90" rx="4" fill="none" className="gate-highlight" strokeWidth="2" strokeDasharray="5 4"/>}</svg><span className="gate-label">{hiddenGateIds.includes(node.id) ? "Missing gate" : node.gate}</span></div>)}
      {editable && <>
        {sources.map(node => <button type="button" key={"source-" + node.id} className={"port source-port" + (source === node.id ? " selected" : "")} style={portStyle(sourcePoint(node))} title={"Source: " + node.label} aria-label={"Connect from " + node.label} aria-pressed={source === node.id} onClick={() => { setSource(node.id); setStatus(node.label + " selected. Choose a destination input."); }}/>)}
        {targets.map(({ node, port }) => <button type="button" key={node.id + port} className="port target-port" style={portStyle(targetPoint(node, port))} title={node.label + " input " + (port + 1)} aria-label={"Connect to " + node.label + " input " + (port + 1)} onClick={() => source ? connect(source, node.id, port) : setStatus("Choose a source port first, or use the connection controls below.")}/>)}
      </>}
    </div>
    <div id={descriptionId} className={editable ? "board-caption" : "sr-only"}>{editable ? "Connect a source to a destination. You can use the ports or the controls below." : circuit.connections.map(edge => {
      const from = circuit.nodes.find(node => node.id === edge.from)!, to = circuit.nodes.find(node => node.id === edge.to)!;
      return (hiddenGateIds.includes(from.id) ? "The missing gate" : from.label) + " connects to " + (hiddenGateIds.includes(to.id) ? "the missing gate" : to.label) + " input " + (edge.port + 1) + ".";
    }).join(" ")}</div>
    {editable && <div className="wiring-area"><form className="wiring-controls" onSubmit={event => { event.preventDefault(); if (formSource && formTarget) { const [id, port] = formTarget.split(":"); connect(formSource, id, Number(port)); } }}>
      <label>From<select value={formSource} onChange={event => setFormSource(event.target.value)} required><option value="">Choose source</option>{sources.map(node => <option key={node.id} value={node.id}>{node.label} output</option>)}</select></label>
      <label>To<select value={formTarget} onChange={event => setFormTarget(event.target.value)} required><option value="">Choose destination</option>{targets.map(({ node, port }) => <option key={node.id + port} value={node.id + ":" + port}>{node.label} input {port + 1}</option>)}</select></label>
      <button className="button secondary" type="submit"><Icon name="link" size={16}/>Connect</button>
    </form><p className="wiring-status" role="status">{status || (source ? "Choose a destination input." : "Select a source to begin.")}</p>
    {circuit.connections.length > 0 && <ul className="connection-list" aria-label="Current connections">{circuit.connections.map((edge, index) => <li key={edge.to + edge.port}><span>{circuit.nodes.find(node => node.id === edge.from)?.label} <span className="muted">to</span> {circuit.nodes.find(node => node.id === edge.to)?.label} · input {edge.port + 1}</span><button className="icon-button" aria-label={"Remove connection " + (index + 1)} onClick={() => { onConnectionsChange?.(circuit.connections.filter((_, i) => i !== index)); setStatus("Connection removed."); }}><Icon name="close" size={15}/></button></li>)}</ul>}
    </div>}
  </div>;
}
