export type Bit = 0 | 1;
export const GATES = ["AND", "OR", "NOT", "XOR", "NAND", "NOR", "XNOR"] as const;
export type GateType = typeof GATES[number];
export interface Position { x: number; y: number }
export type CircuitNode =
  | { id: string; kind: "input"; label: string; position: Position }
  | { id: string; kind: "gate"; gate: GateType; label: string; position: Position }
  | { id: string; kind: "output"; label: string; position: Position };
export interface Connection { from: string; to: string; port: number }
export interface Circuit { id: string; title: string; description: string; nodes: CircuitNode[]; connections: Connection[] }
export interface TraceStep { id: string; label: string; value: Bit | null; explanation: string }
export interface Evaluation { values: Record<string, Bit | null>; steps: TraceStep[]; complete: boolean; missing: string[] }
export class CircuitError extends Error { constructor(message: string) { super(message); this.name = "CircuitError"; } }
export const inputCount = (gate: GateType) => gate === "NOT" ? 1 : 2;
export function evaluateGate(gate: GateType, inputs: readonly Bit[]): Bit {
  if (!GATES.includes(gate)) throw new CircuitError("Unknown gate.");
  if (inputs.length !== inputCount(gate) || inputs.some(value => value !== 0 && value !== 1)) throw new CircuitError("Provide the correct number of binary inputs.");
  const [a, b] = inputs;
  switch (gate) {
    case "AND": return a === 1 && b === 1 ? 1 : 0;
    case "OR": return a === 1 || b === 1 ? 1 : 0;
    case "NOT": return a === 1 ? 0 : 1;
    case "XOR": return a !== b ? 1 : 0;
    case "NAND": return a === 1 && b === 1 ? 0 : 1;
    case "NOR": return a === 0 && b === 0 ? 1 : 0;
    case "XNOR": return a === b ? 1 : 0;
  }
}
export function gateExplanation(gate: GateType, inputs: readonly Bit[]): string {
  const result = evaluateGate(gate, inputs);
  const rule = {
    AND: "AND needs both inputs to be 1.",
    OR: "OR needs at least one input to be 1, including when both are 1.",
    NOT: "NOT reverses its single input.",
    XOR: "XOR needs its two inputs to be different.",
    NAND: "NAND reverses AND: only two 1 inputs produce 0.",
    NOR: "NOR produces 1 only when both inputs are 0.",
    XNOR: "XNOR produces 1 when its two inputs match."
  }[gate];
  return rule + " With " + inputs.join(" and ") + ", the output is " + result + ".";
}
export function validateCircuit(circuit: Circuit): void {
  const nodes = new Map(circuit.nodes.map(node => [node.id, node]));
  if (nodes.size !== circuit.nodes.length) throw new CircuitError("Node identifiers must be unique.");
  const occupied = new Set<string>();
  for (const edge of circuit.connections) {
    const source = nodes.get(edge.from), target = nodes.get(edge.to);
    if (!source || !target) throw new CircuitError("A connection refers to a missing node.");
    if (source.kind === "output" || target.kind === "input") throw new CircuitError("Connect an input or gate output to a gate or final output.");
    const count = target.kind === "gate" ? inputCount(target.gate) : 1;
    if (!Number.isInteger(edge.port) || edge.port < 0 || edge.port >= count) throw new CircuitError("That input port does not exist.");
    const key = edge.to + ":" + edge.port;
    if (occupied.has(key)) throw new CircuitError("That input already has a connection. Remove it first.");
    occupied.add(key);
  }
  const visiting = new Set<string>(), visited = new Set<string>();
  function visit(id: string) {
    if (visiting.has(id)) throw new CircuitError("That connection would create a loop. Signals must move forward.");
    if (visited.has(id)) return;
    visiting.add(id);
    for (const edge of circuit.connections.filter(edge => edge.to === id)) visit(edge.from);
    visiting.delete(id); visited.add(id);
  }
  for (const node of circuit.nodes) visit(node.id);
}
export function evaluateCircuit(circuit: Circuit, inputs: Record<string, Bit>): Evaluation {
  validateCircuit(circuit);
  const nodes = new Map(circuit.nodes.map(node => [node.id, node]));
  const values: Record<string, Bit | null> = {};
  const steps: TraceStep[] = [], missing: string[] = [];
  function evaluate(id: string): Bit | null {
    if (Object.hasOwn(values, id)) return values[id];
    const node = nodes.get(id)!;
    if (node.kind === "input") {
      const value = inputs[id];
      if (value !== 0 && value !== 1) { values[id] = null; missing.push(node.label); return null; }
      values[id] = value; return value;
    }
    const count = node.kind === "gate" ? inputCount(node.gate) : 1;
    const incoming: (Bit | null)[] = [];
    for (let port = 0; port < count; port++) {
      const edge = circuit.connections.find(edge => edge.to === id && edge.port === port);
      incoming.push(edge ? evaluate(edge.from) : null);
      if (!edge) missing.push(node.label + " input " + (port + 1));
    }
    const value: Bit | null = incoming.some(value => value === null) ? null
      : node.kind === "gate" ? evaluateGate(node.gate, incoming as Bit[]) : incoming[0];
    values[id] = value;
    steps.push({ id, label: node.label, value, explanation: value === null
      ? node.label + " needs all of its inputs connected before it can produce an output."
      : node.kind === "gate" ? gateExplanation(node.gate, incoming as Bit[]) : "The final output receives " + value + "." });
    return value;
  }
  for (const node of circuit.nodes) evaluate(node.id);
  return { values, steps, complete: missing.length === 0 && Object.values(values).every(value => value !== null), missing: [...new Set(missing)] };
}
export function truthTable(circuit: Circuit) {
  const inputNodes = circuit.nodes.filter(node => node.kind === "input");
  if (inputNodes.length > 8) throw new CircuitError("This learning table supports up to eight inputs.");
  const output = circuit.nodes.find(node => node.kind === "output");
  if (!output) throw new CircuitError("The circuit needs a final output.");
  return Array.from({ length: 2 ** inputNodes.length }, (_, row) => {
    const inputs: Record<string, Bit> = {};
    inputNodes.forEach((node, index) => { inputs[node.id] = (row >> (inputNodes.length - index - 1) & 1) as Bit; });
    return { inputs, output: evaluateCircuit(circuit, inputs).values[output.id] };
  });
}
export function addConnection(circuit: Circuit, connection: Connection): Circuit {
  const next = { ...circuit, connections: [...circuit.connections, connection] };
  validateCircuit(next); return next;
}
export function matchesTruthTable(circuit: Circuit, expected: readonly Bit[]): boolean {
  try {
    const rows = truthTable(circuit);
    return rows.length === expected.length && rows.every((row, index) => row.output === expected[index])
      && evaluateCircuit(circuit, rows[0].inputs).complete;
  } catch { return false; }
}
