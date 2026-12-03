"use client";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import { Background, BackgroundVariant, Controls, ReactFlow, ReactFlowProvider, useReactFlow, type Connection as FlowConnection, type OnEdgesChange, type OnNodesChange } from "@xyflow/react";
import { addConnection, evaluateCircuit, inputCount, type Bit, type Circuit, type CircuitNode } from "@/lib/logic";
import { GateSymbol } from "./circuit-board";
import { editorEdgeTypes, editorNodeTypes, type EditorEdge, type EditorNode } from "./playground-nodes";

interface Props {
  circuit: Circuit; reference: Circuit; inputs: Record<string, Bit>; locked: boolean;
  onChange: (circuit: Circuit) => void; onToggle: (id: string) => void;
}
export const challengeLayout = (circuit: Circuit): Circuit => ({
  ...circuit, nodes: circuit.nodes.map(node => ({ ...node, position: { x: (node.position.x - 55) * 1.45 + 24, y: (node.position.y - 55) * 1.6 + 24 } }))
});
export function ChallengeEditor(props: Props) {
  return <ReactFlowProvider><Editor {...props}/></ReactFlowProvider>;
}
function Editor({ circuit, reference, inputs, locked, onChange, onToggle }: Props) {
  const flow = useReactFlow<EditorNode, EditorEdge>();
  const canvas = useRef<HTMLDivElement>(null);
  const drag = useRef<{ node: CircuitNode; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [selectedEdges, setSelectedEdges] = useState<string[]>([]);
  const [dragLabel, setDragLabel] = useState<{ label: string; x: number; y: number } | null>(null);
  const result = useMemo(() => {
    if (!running && !locked) return null;
    try { return evaluateCircuit(circuit, inputs); } catch { return null; }
  }, [circuit, inputs, running, locked]);
  const nodes: EditorNode[] = circuit.nodes.map(component => ({
    id: component.id, type: "logic", position: component.position, width: 144, height: 116, measured: { width: 144, height: 116 },
    selected: selected.includes(component.id), draggable: !locked, deletable: !locked && component.kind === "gate",
    ariaLabel: component.label + " " + (component.kind === "gate" ? "gate" : component.kind),
    data: { component, value: component.kind === "input" ? inputs[component.id] : result?.values[component.id] ?? null, running: running || locked, toggle: onToggle }
  }));
  const edges: EditorEdge[] = circuit.connections.map(edge => ({
    id: edge.to + ":" + edge.port, type: "signal", source: edge.from, target: edge.to,
    sourceHandle: "out", targetHandle: String(edge.port), selected: selectedEdges.includes(edge.to + ":" + edge.port), deletable: !locked,
    data: { value: result?.values[edge.from] ?? null },
    ariaLabel: circuit.nodes.find(n => n.id === edge.from)?.label + " to " + circuit.nodes.find(n => n.id === edge.to)?.label + " input " + (edge.port + 1)
  }));
  function update(next: Circuit) { onChange(next); setRunning(false); }
  function connect(connection: FlowConnection) {
    if (locked) return;
    try {
      if (!connection.source || !connection.target || connection.targetHandle == null) throw Error("Choose an output and a destination input.");
      update(addConnection(circuit, { from: connection.source, to: connection.target, port: Number(connection.targetHandle) }));
      setNotice("Wire connected."); setTo("");
    } catch (error) { setNotice(error instanceof Error ? error.message : "This connection is not valid."); }
  }
  const onNodesChange: OnNodesChange<EditorNode> = changes => {
    const next = changes.applyTo(nodes);
    setSelected(next.filter(n => n.selected).map(n => n.id));
    if (locked) return;
    const nextNodes = circuit.nodes.filter(n => n.kind !== "gate" || next.some(item => item.id === n.id))
      .map(n => ({ ...n, position: next.find(item => item.id === n.id)?.position ?? n.position }));
    if (nextNodes.length !== circuit.nodes.length) setRunning(false);
    if (JSON.stringify(nextNodes) !== JSON.stringify(circuit.nodes)) onChange({ ...circuit, nodes: nextNodes, connections: circuit.connections.filter(e => nextNodes.some(n => n.id === e.from) && nextNodes.some(n => n.id === e.to)) });
  };
  const onEdgesChange: OnEdgesChange<EditorEdge> = changes => {
    const next = changes.applyTo(edges); setSelectedEdges(next.filter(e => e.selected).map(e => e.id));
    if (!locked && next.length !== edges.length) update({ ...circuit, connections: circuit.connections.filter(e => next.some(n => n.id === e.to + ":" + e.port)) });
  };
  function add(node: CircuitNode, position?: { x: number; y: number }) {
    if (locked || circuit.nodes.some(n => n.id === node.id)) return;
    update({ ...circuit, nodes: [...circuit.nodes, { ...node, position: position ?? node.position }] });
    setNotice(node.label + " added. Connect its inputs and output.");
  }
  function pointerDown(event: PointerEvent<HTMLButtonElement>, node: CircuitNode) {
    if (locked || event.button !== 0) return;
    suppressClick.current = false; drag.current = { node, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current; if (!current) return;
    if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6) current.moved = true;
    if (current.moved) setDragLabel({ label: current.node.label, x: event.clientX, y: event.clientY });
  }
  function pointerUp(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current; drag.current = null; setDragLabel(null); if (!current) return;
    suppressClick.current = current.moved;
    if (current.moved) {
      const bounds = canvas.current?.getBoundingClientRect();
      if (bounds && event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom)
        add(current.node, flow.screenToFlowPosition({ x: event.clientX - 72, y: event.clientY - 58 }));
    }
  }
  function removeSelected() {
    if (locked) return;
    const removed = new Set(circuit.nodes.filter(n => n.kind === "gate" && selected.includes(n.id)).map(n => n.id));
    update({ ...circuit, nodes: circuit.nodes.filter(n => !removed.has(n.id)), connections: circuit.connections.filter(e => !removed.has(e.from) && !removed.has(e.to) && !selectedEdges.includes(e.to + ":" + e.port)) });
    setSelected([]); setSelectedEdges([]); setNotice("Selection removed.");
  }
  const sources = circuit.nodes.filter(n => n.kind !== "output");
  const targets = circuit.nodes.flatMap(n => n.kind === "input" ? [] : Array.from({ length: n.kind === "gate" ? inputCount(n.gate) : 1 }, (_, port) => ({ node: n, port })));
  return <div className="playground challenge-editor">
    <div className="ce-tools">
      <button className="button secondary" disabled={locked || running} onClick={() => {
        try { const evaluation = evaluateCircuit(circuit, inputs); if (!evaluation.complete) throw Error("Connect every input before running the circuit."); setRunning(true); setNotice("Simulation running. Change an input to test your circuit."); }
        catch (error) { setNotice(error instanceof Error ? error.message : "The circuit could not run."); }
      }}>Run</button>
      <button className="button secondary" disabled={locked || !running} onClick={() => { setRunning(false); setNotice("Simulation stopped."); }}>Stop</button>
      <button className="button subtle" disabled={locked || !selected.some(id => circuit.nodes.some(n => n.id === id && n.kind === "gate")) && selectedEdges.length === 0} onClick={removeSelected}>Delete selection</button>
    </div>
    <p className="ce-help">Drag gates onto the canvas or select them to add. Drag between ports to connect wires. You can move components and use the connection controls below.</p>
    <div className="pg-editor">
      <aside className="pg-palette" aria-label="Challenge components"><p className="pg-palette-title">Components</p>{reference.nodes.filter(n => n.kind === "gate").map(node => <button key={node.id} className="pg-palette-item" disabled={locked || circuit.nodes.some(n => n.id === node.id)} aria-label={"Add " + node.label + " gate"}
        onPointerDown={e => pointerDown(e, node)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { drag.current = null; setDragLabel(null); }} onClick={() => { if (!suppressClick.current) add(node); }}>
        <svg viewBox="-60 -45 120 90" width="38" height="30" aria-hidden="true"><GateSymbol type={node.gate}/></svg><span>{node.label}{circuit.nodes.some(n => n.id === node.id) ? " · Added" : ""}</span></button>)}</aside>
      <div className="pg-canvas" ref={canvas} aria-label="Challenge circuit canvas" onKeyDown={event => {
        if (locked || (event.target as HTMLElement).closest("input,select,textarea,button")) return;
        if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); removeSelected(); }
      }}>
        <ReactFlow<EditorNode, EditorEdge> nodes={nodes} edges={edges} nodeTypes={editorNodeTypes} edgeTypes={editorEdgeTypes}
          onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={connect} nodesConnectable={!locked} nodesDraggable={!locked}
          isValidConnection={connection => { try { addConnection(circuit, { from: connection.source, to: connection.target, port: Number(connection.targetHandle) }); return !locked; } catch { return false; } }}
          fitView fitViewOptions={{ padding: .15, maxZoom: .85 }} minZoom={.2} maxZoom={2} snapToGrid snapGrid={[16, 16]} connectOnClick nodesFocusable edgesFocusable deleteKeyCode={null}>
          <Background variant={BackgroundVariant.Lines} gap={32} color="var(--gray)"/><Controls showInteractive={false}/>
        </ReactFlow>
      </div>
    </div>
    {dragLabel && <div className="pg-drag-preview" style={{ left: dragLabel.x + 12, top: dragLabel.y + 12 }}>{dragLabel.label}</div>}
    <p className="ce-status" role="status">{notice || "Add the gates, connect the circuit, then check your answer."}</p>
    <details className="ce-connections" open><summary>Connections · {circuit.connections.length} wires</summary>
      <form className="pg-wire-form" onSubmit={e => { e.preventDefault(); if (from && to) { const [target, port] = to.split(":"); connect({ source: from, sourceHandle: "out", target, targetHandle: port }); } }}>
        <label>From<select value={from} disabled={locked} required onChange={e => setFrom(e.target.value)}><option value="">Choose an output</option>{sources.map(n => <option key={n.id} value={n.id}>{n.label} output</option>)}</select></label>
        <label>To<select value={to} disabled={locked} required onChange={e => setTo(e.target.value)}><option value="">Choose an input</option>{targets.map(({ node, port }) => <option key={node.id + port} value={node.id + ":" + port}>{node.label} input {port + 1}</option>)}</select></label>
        <button className="button secondary" disabled={locked}>Connect</button>
      </form>
      <ul className="pg-wire-list" aria-label="Current connections">{circuit.connections.map((edge, i) => <li key={edge.to + ":" + edge.port}><span>{circuit.nodes.find(n => n.id === edge.from)?.label} to {circuit.nodes.find(n => n.id === edge.to)?.label}, input {edge.port + 1}</span><button className="button subtle" disabled={locked} aria-label={"Remove wire " + (i + 1)} onClick={() => update({ ...circuit, connections: circuit.connections.filter((_, index) => i !== index) })}>Remove</button></li>)}</ul>
    </details>
  </div>;
}
