"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ReactFlow, ReactFlowProvider, Controls, Background, BackgroundVariant, useReactFlow, type Connection as FlowConnection, type OnNodesChange, type OnEdgesChange } from "@xyflow/react";
import { GATES, addConnection, inputCount, type Bit, type CircuitNode, type GateType } from "@/lib/logic";
import { circuits } from "@/lib/catalog";
import { CIRCUIT_LIMIT, asCircuit, circuitDraftKey, circuitFingerprint, createCircuitDocument, parseCircuitDocument, playgroundTruthTable, runCircuit, type CircuitDocument } from "@/lib/playground";
import { GateSymbol } from "./circuit-board";
import { Icon } from "./icons";
import { editorNodeTypes, editorEdgeTypes, type EditorNode, type EditorEdge } from "./playground-nodes";
import { useCircuitLibrary } from "./use-circuit-library";
import Link from "next/link";

type Tool = "input" | "output" | GateType;
type DialogKind = "library" | "switch" | "clear" | "delete" | null;
const fingerprint = circuitFingerprint;
const wireId = (to: string, port: number) => to + ":" + port;
const messageOf = (error: unknown) => error instanceof Error ? error.message : "That action could not be completed.";
export function Playground() { return <ReactFlowProvider><Editor/></ReactFlowProvider>; }

function Editor() {
  const library = useCircuitLibrary();
  const flow = useReactFlow<EditorNode, EditorEdge>();
  const [doc, setDoc] = useState<CircuitDocument | null>(null), docRef = useRef<CircuitDocument | null>(null);
  const [loadedScope, setLoadedScope] = useState("");
  const [truthOpen, setTruthOpen] = useState(false);
  const [running, setRunning] = useState(false), [notice, setNotice] = useState(""), [draftError, setDraftError] = useState(false);
  const [selectedNodes, setSelectedNodes] = useState<string[]>([]), [selectedWires, setSelectedWires] = useState<string[]>([]);
  const [paletteOpen, setPaletteOpen] = useState(false), [dialog, setDialog] = useState<DialogKind>(null);
  const [nextDocument, setNextDocument] = useState<CircuitDocument | null>(null), [deleteId, setDeleteId] = useState("");
  const [from, setFrom] = useState(""), [to, setTo] = useState("");
  const [dragPreview, setDragPreview] = useState<{ tool: Tool; x: number; y: number } | null>(null);
  const [historyTick, setHistoryTick] = useState(0);
  const history = useRef<{ past: CircuitDocument[]; future: CircuitDocument[] }>({ past: [], future: [] });
  const dragging = useRef<CircuitDocument | null>(null), paletteDrag = useRef<{ tool: Tool; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false), canvas = useRef<HTMLDivElement>(null), modal = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null), fitNext = useRef(false);
  const setDocument = useCallback((next: CircuitDocument) => { docRef.current = next; setDoc(next); }, []);
  useEffect(() => {
    if (!library.ready) return;
    let next: CircuitDocument;
    try {
      const raw = localStorage.getItem(circuitDraftKey(library.user?.id));
      next = raw ? parseCircuitDocument(JSON.parse(raw)) : createCircuitDocument();
    } catch { next = createCircuitDocument(); setNotice("The previous draft could not be restored. Saved circuits are still available under Open."); }
    setDocument(next); setLoadedScope(library.scope); setRunning(false);
    setSelectedNodes([]); setSelectedWires([]); history.current = { past: [], future: [] }; setHistoryTick(t => t + 1);
  }, [library.ready, library.scope, library.user?.id, setDocument]);
  useEffect(() => {
    if (!doc || loadedScope !== library.scope) return;
    const timer = setTimeout(() => {
      let snapshot: CircuitDocument;
      try { snapshot = parseCircuitDocument(doc); } catch { return; }
      try { localStorage.setItem(circuitDraftKey(library.user?.id), JSON.stringify(snapshot)); setDraftError(false); }
      catch { setDraftError(true); }
    }, 250);
    return () => clearTimeout(timer);
  }, [doc, loadedScope, library.scope, library.user?.id]);
  useEffect(() => {
    if (!doc) return;
    const frame = requestAnimationFrame(() => {
      void flow.setViewport(doc.viewport);
      if (fitNext.current) { fitNext.current = false; void flow.fitView({ padding: .2, maxZoom: 1 }); }
    });
    return () => cancelAnimationFrame(frame);
  }, [doc?.id, flow]);
  useEffect(() => {
    const element = modal.current;
    if (dialog && element && !element.open) element.showModal();
    if (!dialog && element?.open) element.close();
  }, [dialog]);

  const remember = useCallback((snapshot: CircuitDocument) => {
    history.current.past = [...history.current.past.slice(-49), structuredClone(snapshot)];
    history.current.future = []; setHistoryTick(t => t + 1);
  }, []);
  const commit = useCallback((next: CircuitDocument, keepHistory = true, stop = true) => {
    if (keepHistory && docRef.current) remember(docRef.current);
    setDocument({ ...next, updatedAt: new Date().toISOString() });
    if (stop) setRunning(false);
  }, [remember, setDocument]);
  const toggle = useCallback((id: string) => {
    const current = docRef.current; if (!current) return;
    commit({ ...current, inputs: { ...current.inputs, [id]: current.inputs[id] === 1 ? 0 : 1 } }, false, false);
  }, [commit]);
  const evaluation = useMemo(() => {
    if (!doc || !running) return null;
    try { return runCircuit(doc); } catch { return null; }
  }, [doc, running]);
  const nodes: EditorNode[] = useMemo(() => doc?.nodes.map(component => ({
    id: component.id, type: "logic", position: component.position, width: 144, height: 116, measured: { width: 144, height: 116 },
    selected: selectedNodes.includes(component.id), ariaLabel: component.label + " " + (component.kind === "gate" ? component.gate + " gate" : component.kind),
    data: { component, value: component.kind === "input" ? doc.inputs[component.id] : evaluation?.values[component.id] ?? null, running, toggle }
  })) ?? [], [doc, evaluation, running, selectedNodes, toggle]);
  const edges: EditorEdge[] = useMemo(() => doc?.connections.map(edge => ({
    id: wireId(edge.to, edge.port), source: edge.from, target: edge.to, sourceHandle: "out", targetHandle: String(edge.port), type: "signal",
    selected: selectedWires.includes(wireId(edge.to, edge.port)), data: { value: running ? evaluation?.values[edge.from] ?? null : null },
    ariaLabel: (doc.nodes.find(n => n.id === edge.from)?.label ?? edge.from) + " to " + (doc.nodes.find(n => n.id === edge.to)?.label ?? edge.to) + " input " + (edge.port + 1)
  })) ?? [], [doc, evaluation, running, selectedWires]);

  const onNodesChange: OnNodesChange<EditorNode> = changes => {
    const current = docRef.current; if (!current) return;
    const next = changes.applyTo(nodes);
    const selection = next.filter(n => n.selected).map(n => n.id);
    if (selection.join() !== selectedNodes.join()) setSelectedNodes(selection);
    const moved = next.some(n => { const old = current.nodes.find(c => c.id === n.id); return old && (old.position.x !== n.position.x || old.position.y !== n.position.y); });
    if (moved) commit({ ...current, nodes: current.nodes.map(n => ({ ...n, position: next.find(item => item.id === n.id)?.position ?? n.position })) }, !dragging.current, false);
  };
  const onEdgesChange: OnEdgesChange<EditorEdge> = changes => {
    const selection = changes.applyTo(edges).filter(e => e.selected).map(e => e.id);
    if (selection.join() !== selectedWires.join()) setSelectedWires(selection);
  };
  function connect(connection: FlowConnection) {
    const current = docRef.current; if (!current) return;
    try {
      if (!connection.source || !connection.target || connection.targetHandle === null) throw Error("Choose an output and a destination input.");
      if (current.connections.length >= 100) throw Error("A circuit can have up to 100 wires.");
      const next = addConnection(asCircuit(current), { from: connection.source, to: connection.target, port: Number(connection.targetHandle) });
      commit({ ...current, connections: next.connections }); setNotice("Wire connected.");
    } catch (error) { setNotice(messageOf(error)); }
  }
  function validConnection(connection: FlowConnection | EditorEdge) {
    const current = docRef.current;
    if (!current || !connection.source || !connection.target || connection.targetHandle == null || current.connections.length >= 100) return false;
    try { addConnection(asCircuit(current), { from: connection.source, to: connection.target, port: Number(connection.targetHandle) }); return true; } catch { return false; }
  }
  function add(tool: Tool, position?: { x: number; y: number }) {
    const current = docRef.current; if (!current) return;
    if (current.nodes.length >= CIRCUIT_LIMIT) { setNotice("A circuit can have up to 50 components."); return; }
    const bounds = canvas.current?.getBoundingClientRect();
    const center = bounds ? flow.screenToFlowPosition({ x: bounds.left + bounds.width / 2, y: bounds.top + bounds.height / 2 }) : { x: 80, y: 80 };
    const desired = position ?? { x: center.x - 72, y: center.y - 58 };
    let point = { x: Math.round(desired.x / 16) * 16, y: Math.round(desired.y / 16) * 16 };
    if (!position) {
      for (let i = 0; i < 50 && current.nodes.some(n => Math.abs(n.position.x - point.x) < 140 && Math.abs(n.position.y - point.y) < 112); i++) point = { x: desired.x + (i % 4) * 176 - 176, y: desired.y + Math.floor(i / 4) * 144 };
    }
    const id = "n_" + crypto.randomUUID();
    const number = current.nodes.filter(n => tool === "input" || tool === "output" ? n.kind === tool : n.kind === "gate" && n.gate === tool).length + 1;
    const label = tool === "input" ? String.fromCharCode(65 + (number - 1) % 26) + (number > 26 ? "2" : "") : tool === "output" ? "Out " + number : tool + " " + number;
    const component: CircuitNode = tool === "input" || tool === "output" ? { id, kind: tool, label, position: point } : { id, kind: "gate", gate: tool, label, position: point };
    commit({ ...current, nodes: [...current.nodes, component], inputs: tool === "input" ? { ...current.inputs, [id]: 0 } : current.inputs });
    setSelectedNodes([id]); setSelectedWires([]); setPaletteOpen(false); setNotice(label + " added.");
  }
  function pointerDown(event: ReactPointerEvent<HTMLButtonElement>, tool: Tool) {
    if (event.button !== 0) return;
    paletteDrag.current = { tool, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = paletteDrag.current; if (!drag) return;
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved) setDragPreview({ tool: drag.tool, x: event.clientX, y: event.clientY });
  }
  function pointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
    const drag = paletteDrag.current; paletteDrag.current = null; setDragPreview(null);
    if (!drag?.moved) return;
    suppressClick.current = true; setTimeout(() => { suppressClick.current = false; }, 0);
    const bounds = canvas.current?.getBoundingClientRect();
    if (bounds && event.clientX >= bounds.left && event.clientX <= bounds.right && event.clientY >= bounds.top && event.clientY <= bounds.bottom)
      add(drag.tool, flow.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }
  function undo(redo = false) {
    const current = docRef.current; if (!current) return;
    const source = redo ? history.current.future : history.current.past;
    const snapshot = source.pop(); if (!snapshot) return;
    (redo ? history.current.past : history.current.future).push(structuredClone(current));
    setDocument({ ...snapshot, updatedAt: new Date().toISOString() }); setRunning(false); setSelectedNodes([]); setSelectedWires([]); setHistoryTick(t => t + 1);
  }
  function removeSelection() {
    const current = docRef.current; if (!current || !selectedNodes.length && !selectedWires.length) return;
    const inputs = { ...current.inputs }; selectedNodes.forEach(id => delete inputs[id]);
    commit({ ...current, nodes: current.nodes.filter(n => !selectedNodes.includes(n.id)), connections: current.connections.filter(e => !selectedNodes.includes(e.from) && !selectedNodes.includes(e.to) && !selectedWires.includes(wireId(e.to, e.port))), inputs });
    setSelectedNodes([]); setSelectedWires([]); setNotice("Selection deleted.");
  }
  function load(next: CircuitDocument, fit = false) {
    fitNext.current = fit; setDocument(structuredClone(next)); history.current = { past: [], future: [] };
    setHistoryTick(t => t + 1); setRunning(false); setSelectedNodes([]); setSelectedWires([]); setNotice(""); library.clearMessage(); setDialog(null);
  }
  function switchTo(next: CircuitDocument, fit = false) {
    const current = docRef.current, saved = library.entries.find(e => e.document.id === current?.id)?.document;
    fitNext.current = fit;
    if (current && (current.nodes.length || current.title !== "Untitled circuit") && (!saved || fingerprint(saved) !== fingerprint(current))) { setNextDocument(next); setDialog("switch"); }
    else load(next, fit);
  }
  async function save(copy = false) {
    const current = docRef.current; if (!current) return false;
    setNotice("");
    try {
      const next = parseCircuitDocument({ ...current, title: current.title.trim() });
      if (copy) { next.id = crypto.randomUUID(); next.title = (next.title.slice(0, 73) + " (copy)").slice(0, 80); setDocument(next); }
      return await library.save(next);
    } catch (error) { setNotice(messageOf(error)); return false; }
  }
  async function exportDocument() {
    if (!docRef.current) return;
    const blob = new Blob([JSON.stringify(docRef.current, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), anchor = document.createElement("a");
    anchor.href = url; anchor.download = "logic-connect-circuit.json"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  const current = doc && loadedScope === library.scope ? doc : null;
  const selected = current?.nodes.find(n => selectedNodes.includes(n.id));
  const sources = current?.nodes.filter(n => n.kind !== "output") ?? [];
  const targets = current?.nodes.flatMap(n => n.kind === "input" ? [] : Array.from({ length: n.kind === "gate" ? inputCount(n.gate) : 1 }, (_, port) => ({ node: n, port }))) ?? [];
  let table: ReturnType<typeof playgroundTruthTable> = [], tableError = "";
  if (current && truthOpen) { try { table = playgroundTruthTable(current); } catch (error) { tableError = messageOf(error); } }
  const palette = <><p className="pg-palette-title">Components</p><p className="pg-palette-help">Drag onto the canvas or select to add.</p>{(["input", "output", ...GATES] as Tool[]).map(tool => <button key={tool} className="pg-palette-item" onPointerDown={event => pointerDown(event, tool)} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={() => { paletteDrag.current = null; setDragPreview(null); }} onClick={() => { if (!suppressClick.current) add(tool); }} aria-label={"Add " + tool + (GATES.includes(tool as GateType) ? " gate" : "")}>{tool === "input" ? <Icon name="reset"/> : tool === "output" ? <Icon name="bulb"/> : <svg viewBox="-60 -45 120 90" width="38" height="30" aria-hidden="true"><GateSymbol type={tool}/></svg>}<span>{tool === "input" ? "Input switch" : tool === "output" ? "Output indicator" : tool}</span></button>)}</>;

  if (!current) return <div className="loading-state" role="status"><p>Loading the playground…</p></div>;
  return <div className="playground" data-history={historyTick}><h1 className="sr-only">Playground</h1>
    <div className="pg-toolbar"><label className="pg-title">Circuit name<input value={current.title} maxLength={80} onChange={event => commit({ ...current, title: event.target.value }, false, false)}/></label>
      <div className="pg-file-actions"><button className="button secondary" onClick={() => switchTo(createCircuitDocument())}>New</button><button className="button secondary" onClick={() => { setDialog("library"); void library.refresh(); }}>Open</button><button className="button secondary" disabled={library.busy} onClick={() => void save()}>Save</button><button className="button secondary" disabled={library.busy} onClick={() => void save(true)}>Save copy</button></div>
      <div className="pg-run-actions"><button className="button primary" disabled={running} onClick={() => { try { runCircuit(current); setRunning(true); setNotice("Simulation running. Change an input to update the outputs."); } catch (error) { setNotice(messageOf(error)); } }}>Run</button><button className="button secondary" disabled={!running} onClick={() => { setRunning(false); setNotice("Simulation stopped."); }}>Stop</button></div>
    </div>
    <div className="pg-status-row"><span className={"pg-mode" + (running ? " running" : "")}>{running ? "Running" : "Editing"}</span><span>{current.nodes.length}/50 components · {current.connections.length} wires</span><span>{library.user ? "Account library" : "Saved on this device"}</span></div>
    {(notice || library.message) && <p className="pg-notice" role="status">{notice || library.message}</p>}
    {(draftError || library.storageError) && <p className="form-error" role="alert">Your browser could not save this circuit. Download a copy before leaving this page.</p>}
    <div className="pg-edit-tools"><button className="button secondary" onClick={() => setPaletteOpen(!paletteOpen)} aria-expanded={paletteOpen} aria-controls="pg-palette" id="pg-add-toggle">Add component</button><button className="button subtle" disabled={!history.current.past.length} onClick={() => undo()}>Undo</button><button className="button subtle" disabled={!history.current.future.length} onClick={() => undo(true)}>Redo</button><button className="button subtle" disabled={!selectedNodes.length && !selectedWires.length} onClick={removeSelection}>Delete selection</button><button className="button subtle" onClick={() => commit({ ...current, inputs: Object.fromEntries(current.nodes.filter(n => n.kind === "input").map(n => [n.id, 0 as Bit])) }, true, false)}>Reset inputs</button><button className="button subtle" disabled={!current.nodes.length} onClick={() => setDialog("clear")}>Clear</button>
      <label className="pg-example"><span className="sr-only">Open an example circuit</span><select value="" onChange={event => { const example = circuits.find(c => c.id === event.target.value); if (example) switchTo(createCircuitDocument(example), true); }}><option value="">Examples</option>{circuits.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
    </div>
    <div className="pg-editor"><aside id="pg-palette" className={"pg-palette" + (paletteOpen ? " is-open" : "")} aria-label="Circuit components">{palette}</aside>
      <div ref={canvas} className="pg-canvas" aria-label="Circuit canvas" onKeyDown={event => {
        if ((event.target as HTMLElement).closest("input,select,textarea,button")) return;
        if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); removeSelection(); }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") { event.preventDefault(); undo(event.shiftKey); }
      }}>
        <ReactFlow<EditorNode, EditorEdge> nodes={nodes} edges={edges} nodeTypes={editorNodeTypes} edgeTypes={editorEdgeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={connect} isValidConnection={validConnection}
          onNodeDragStart={() => { dragging.current = structuredClone(docRef.current); }}
          onNodeDragStop={() => { if (dragging.current && docRef.current && fingerprint(dragging.current) !== fingerprint(docRef.current)) remember(dragging.current); dragging.current = null; }}
          onMoveEnd={(_event, viewport) => { if (docRef.current) commit({ ...docRef.current, viewport }, false, false); }}
          onPaneClick={() => { setSelectedNodes([]); setSelectedWires([]); }} defaultViewport={current.viewport} minZoom={.2} maxZoom={2} snapToGrid snapGrid={[16, 16]} deleteKeyCode={null} connectOnClick nodesFocusable edgesFocusable autoPanOnNodeFocus>
          <Background variant={BackgroundVariant.Lines} gap={32} color="#E5E5E5" bgColor="#FFFFFF"/><Controls showInteractive={false}/>
        </ReactFlow>
        {!current.nodes.length && <div className="pg-empty"><Icon name="circuit" size={36}/><p>Add components to build a circuit.</p><span>Use the component list or open an example.</span></div>}
      </div>
    </div>
    {dragPreview && <div className="pg-drag-preview" style={{ left: dragPreview.x + 12, top: dragPreview.y + 12 }}>{dragPreview.tool}</div>}
    {selected && <section className="pg-selection"><label>Component label<input value={selected.label} maxLength={32} onChange={event => commit({ ...current, nodes: current.nodes.map(n => n.id === selected.id ? { ...n, label: event.target.value } : n) }, false, false)}/></label><button className="button secondary" onClick={removeSelection}>Delete component</button></section>}
    <details className="pg-connections" open><summary>Connections <span>{current.connections.length} wires</span></summary><p>Connect an output to a gate input or an output indicator.</p>
      <form className="pg-wire-form" onSubmit={event => { event.preventDefault(); const [target, port] = to.split(":"); connect({ source: from, target, targetHandle: port, sourceHandle: "out" }); }}><label>From<select value={from} onChange={event => setFrom(event.target.value)} required><option value="">Choose an output</option>{sources.map(n => <option key={n.id} value={n.id}>{n.label} output</option>)}</select></label><label>To<select value={to} onChange={event => setTo(event.target.value)} required><option value="">Choose an input</option>{targets.map(({ node, port }) => <option key={node.id + port} value={node.id + ":" + port}>{node.label} input {port + 1}</option>)}</select></label><button className="button secondary" type="submit">Connect</button></form>
      {!!current.connections.length && <ul className="pg-wire-list">{current.connections.map((e, i) => <li key={wireId(e.to, e.port)}><span>{current.nodes.find(n => n.id === e.from)?.label} to {current.nodes.find(n => n.id === e.to)?.label}, input {e.port + 1}</span><button className="icon-button" aria-label={"Remove wire " + (i + 1)} onClick={() => commit({ ...current, connections: current.connections.filter(edge => edge !== e) })}><Icon name="close" size={18}/></button></li>)}</ul>}
    </details>
    <details className="pg-truth" onToggle={event => setTruthOpen(event.currentTarget.open)}><summary>Truth table</summary>{tableError ? <p>{tableError}</p> : <div className="table-wrap"><table><thead><tr>{current.nodes.filter(n => n.kind === "input" || n.kind === "output").map(n => <th key={n.id} scope="col">{n.label}</th>)}</tr></thead><tbody>{table.map((row, i) => <tr key={i}>{current.nodes.filter(n => n.kind === "input" || n.kind === "output").map(n => <td key={n.id}>{n.kind === "input" ? row.inputs[n.id] : row.outputs[n.id]}</td>)}</tr>)}</tbody></table></div>}</details>
    <div className="pg-transfer"><button className="text-button" onClick={() => void exportDocument()}>Download circuit</button><button className="text-button" onClick={() => fileInput.current?.click()}>Import circuit</button><input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Import circuit file" onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = ""; if (!file) return;
      if (file.size > 262144) { setNotice("Circuit files must be smaller than 256 KB."); return; }
      try { const imported = parseCircuitDocument(JSON.parse(await file.text())); switchTo({ ...imported, id: crypto.randomUUID(), updatedAt: new Date().toISOString() }, true); } catch (error) { setNotice(messageOf(error)); }
    }}/><span>{library.user ? "Your saved circuits are private." : "Sign in to save circuits across devices."}</span>{!library.user && library.configured && <Link className="text-link" href="/sign-in">Sign in</Link>}</div>
    <dialog ref={modal} className="pg-dialog" aria-labelledby="pg-dialog-title" onCancel={() => setDialog(null)} onClick={event => { if (event.target === event.currentTarget) setDialog(null); }}>
      <div className="pg-dialog-heading"><h2 id="pg-dialog-title">{dialog === "library" ? "Saved circuits" : dialog === "switch" ? "Save your changes?" : dialog === "clear" ? "Clear the circuit?" : "Delete saved circuit?"}</h2><button className="icon-button" aria-label="Close dialog" onClick={() => setDialog(null)}><Icon name="close"/></button></div>
      {dialog === "library" ? <><p>{library.user ? "Account circuits and copies saved on this device." : "Circuits saved in this browser."}</p>{library.entries.length ? <ul className="pg-library">{library.entries.map(entry => <li key={entry.document.id}><div><strong>{entry.document.title}</strong><small>{new Date(entry.document.updatedAt).toLocaleDateString()} · {entry.document.nodes.length} components · {library.user && entry.cloudRevision && !entry.pending ? "Account" : "Device"}</small></div><div><button className="button secondary" onClick={() => switchTo(entry.document)}>Open</button><button className="text-button" disabled={library.busy} onClick={() => { setDeleteId(entry.document.id); setDialog("delete"); }}>Delete</button></div></li>)}</ul> : <p className="pg-empty-library">No saved circuits yet. Build a circuit and select Save.</p>}</> : dialog === "switch" ? <><p>Save the current circuit before opening another one.</p><div className="pg-dialog-actions"><button className="button primary" disabled={library.busy} onClick={async () => { if (await save() && nextDocument) load(nextDocument, fitNext.current); }}>Save and open</button><button className="button secondary" onClick={() => { if (nextDocument) load(nextDocument, fitNext.current); }}>Discard changes</button><button className="text-button" onClick={() => setDialog(null)}>Keep editing</button></div></> : dialog === "clear" ? <><p>This removes all components and wires. You can undo this change.</p><div className="pg-dialog-actions"><button className="button primary" onClick={() => { commit({ ...current, nodes: [], connections: [], inputs: {} }); setDialog(null); }}>Clear</button><button className="button secondary" onClick={() => setDialog(null)}>Cancel</button></div></> : <><p>The saved copy will be removed. Your open draft will stay on this device.</p><div className="pg-dialog-actions"><button className="button primary" disabled={library.busy} onClick={async () => { if (await library.remove(deleteId)) setDialog("library"); }}>Delete</button><button className="button secondary" onClick={() => setDialog("library")}>Cancel</button></div></>}
      {(library.message || library.storageError) && <p className="pg-dialog-message" role="status">{library.storageError ? "Device storage is unavailable. Download your circuit before leaving." : library.message}</p>}
    </dialog>
  </div>;
}
