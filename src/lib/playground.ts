import { GATES, evaluateCircuit, validateCircuit, type Bit, type Circuit, type CircuitNode, type Connection, type GateType } from "./logic";

export const CIRCUIT_LIMIT = 50;
export interface CircuitDocument {
  schemaVersion: 1;
  id: string;
  title: string;
  nodes: CircuitNode[];
  connections: Connection[];
  inputs: Record<string, Bit>;
  viewport: { x: number; y: number; zoom: number };
  updatedAt: string;
}
export interface LibraryEntry { document: CircuitDocument; cloudRevision: number | null; pending: boolean }
export const circuitLibraryKey = (userId?: string) => "logic-connect:circuits:" + (userId ?? "guest") + ":v1";
export const circuitDraftKey = (userId?: string) => circuitLibraryKey(userId) + ":draft";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const nodeId = /^[a-z][a-z0-9_-]{0,63}$/i;
const unsafe = new Set(["__proto__", "constructor", "prototype"]);
const object = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const coordinate = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 100000;
export const asCircuit = (doc: CircuitDocument): Circuit => ({ id: doc.id, title: doc.title, description: "", nodes: doc.nodes, connections: doc.connections });
export function createCircuitDocument(template?: Circuit): CircuitDocument {
  const nodes = template ? structuredClone(template.nodes).map(n => ({ ...n, position: { x: n.position.x * 1.2, y: n.position.y * 1.3 } })) : [];
  return { schemaVersion: 1, id: crypto.randomUUID(), title: template?.title ?? "Untitled circuit", nodes,
    connections: template ? structuredClone(template.connections) : [], inputs: Object.fromEntries(nodes.filter(n => n.kind === "input").map(n => [n.id, 0 as Bit])),
    viewport: { x: 32, y: 32, zoom: 1 }, updatedAt: new Date().toISOString() };
}
export function parseCircuitDocument(value: unknown): CircuitDocument {
  if (!object(value) || value.schemaVersion !== 1 || typeof value.id !== "string" || !uuid.test(value.id)) throw Error("This circuit file is not supported.");
  if (typeof value.title !== "string" || !value.title.trim() || value.title.length > 80) throw Error("Use a circuit name of 1 to 80 characters.");
  if (!Array.isArray(value.nodes) || value.nodes.length > CIRCUIT_LIMIT || !Array.isArray(value.connections) || value.connections.length > 100) throw Error("A circuit can have up to 50 components and 100 wires.");
  const nodes: CircuitNode[] = value.nodes.map((node: unknown) => {
    if (!object(node) || typeof node.id !== "string" || !nodeId.test(node.id) || unsafe.has(node.id) || typeof node.label !== "string" || !node.label.trim() || node.label.length > 32 || !object(node.position) || !coordinate(node.position.x) || !coordinate(node.position.y)) throw Error("A component has invalid data.");
    const base = { id: node.id, label: node.label, position: { x: node.position.x, y: node.position.y } };
    if (node.kind === "input" || node.kind === "output") return { ...base, kind: node.kind };
    if (node.kind === "gate" && GATES.includes(node.gate as GateType)) return { ...base, kind: "gate", gate: node.gate as GateType };
    throw Error("This circuit contains an unsupported component.");
  });
  const connections: Connection[] = value.connections.map((edge: unknown) => {
    if (!object(edge) || typeof edge.from !== "string" || typeof edge.to !== "string" || typeof edge.port !== "number") throw Error("A wire has invalid data.");
    return { from: edge.from, to: edge.to, port: edge.port };
  });
  if (!object(value.inputs)) throw Error("The input values are missing.");
  const inputData = value.inputs;
  const inputs = Object.fromEntries(nodes.filter(n => n.kind === "input").map(n => {
    const bit = inputData[n.id];
    if (bit !== 0 && bit !== 1) throw Error("Each input must be 0 or 1.");
    return [n.id, bit];
  })) as Record<string, Bit>;
  if (!object(value.viewport) || !coordinate(value.viewport.x) || !coordinate(value.viewport.y) || typeof value.viewport.zoom !== "number" || !Number.isFinite(value.viewport.zoom) || value.viewport.zoom < .2 || value.viewport.zoom > 2) throw Error("The saved canvas position is invalid.");
  if (typeof value.updatedAt !== "string" || !Number.isFinite(Date.parse(value.updatedAt))) throw Error("The circuit has no valid save date.");
  const doc: CircuitDocument = { schemaVersion: 1, id: value.id, title: value.title.trim(), nodes, connections, inputs,
    viewport: { x: value.viewport.x, y: value.viewport.y, zoom: value.viewport.zoom }, updatedAt: value.updatedAt };
  validateCircuit(asCircuit(doc));
  return doc;
}
export function readLibrary(raw: string | null): LibraryEntry[] {
  if (!raw) return [];
  try {
    const entries: unknown = JSON.parse(raw);
    if (!Array.isArray(entries)) return [];
    const valid = new Map<string, LibraryEntry>();
    for (const item of entries) {
      try {
        if (!object(item)) continue;
        const doc = parseCircuitDocument(item.document);
        const revision = item.cloudRevision;
        valid.set(doc.id, { document: doc, cloudRevision: typeof revision === "number" && Number.isSafeInteger(revision) && revision > 0 ? revision : null, pending: item.pending !== false });
      } catch { /* Keep other valid documents when one record is damaged. */ }
    }
    return [...valid.values()];
  } catch { return []; }
}
export function mergeCircuitLibraries(local: LibraryEntry[], remote: LibraryEntry[]): LibraryEntry[] {
  const result = new Map(remote.map(item => [item.document.id, item]));
  for (const item of local) {
    const cloud = result.get(item.document.id);
    if (!cloud || item.pending) result.set(item.document.id, item);
  }
  return [...result.values()].sort((a, b) => Date.parse(b.document.updatedAt) - Date.parse(a.document.updatedAt));
}
export function circuitFingerprint(doc: CircuitDocument): string {
  return JSON.stringify([doc.title.trim(), doc.nodes.map(n => [n.id, n.kind, n.label, n.kind === "gate" ? n.gate : null, n.position.x, n.position.y]),
    doc.connections.map(e => [e.from, e.to, e.port]), Object.entries(doc.inputs).sort(([a], [b]) => a.localeCompare(b))]);
}
export function runCircuit(doc: CircuitDocument) {
  if (!doc.nodes.some(n => n.kind === "output")) throw Error("Add an output indicator before running.");
  const evaluation = evaluateCircuit(asCircuit(doc), doc.inputs);
  if (!evaluation.complete) throw Error("Connect " + evaluation.missing.join(", ") + " before running.");
  return evaluation;
}
export function playgroundTruthTable(doc: CircuitDocument) {
  const inputs = doc.nodes.filter(n => n.kind === "input");
  const outputs = doc.nodes.filter(n => n.kind === "output");
  if (inputs.length > 6) throw Error("Truth tables support up to 6 inputs.");
  runCircuit(doc);
  return Array.from({ length: 2 ** inputs.length }, (_, row) => {
    const values = Object.fromEntries(inputs.map((n, i) => [n.id, (row >> (inputs.length - i - 1) & 1) as Bit]));
    const evaluation = evaluateCircuit(asCircuit(doc), values);
    return { inputs: values, outputs: Object.fromEntries(outputs.map(n => [n.id, evaluation.values[n.id]])) };
  });
}
