import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { GATES, addConnection, evaluateCircuit, evaluateGate, matchesTruthTable, truthTable, validateCircuit, type Circuit, type GateType } from "../src/lib/logic";
import { challenges, circuits, singleGate } from "../src/lib/catalog";
describe("gate truth tables", () => {
  const fixtures: Record<GateType, number[]> = { AND: [0,0,0,1], OR: [0,1,1,1], NOT: [1,0], XOR: [0,1,1,0], NAND: [1,1,1,0], NOR: [1,0,0,0], XNOR: [1,0,0,1] };
  for (const type of GATES) it(type + " matches its complete expected truth table", () => { expect(truthTable(singleGate(type)).map(row => row.output)).toEqual(fixtures[type]); });
  it("rejects missing, extra, and non-binary inputs", () => {
    expect(() => evaluateGate("AND", [1])).toThrow();
    expect(() => evaluateGate("NOT", [0,1])).toThrow();
    expect(() => evaluateGate("AND", [2 as 0,1])).toThrow();
  });
});
describe("circuit evaluation", () => {
  it("checks all five guided circuits against independent expected outputs", () => {
    expect(truthTable(circuits[0]).map(row => row.output)).toEqual([0,0,0,1]);
    expect(truthTable(circuits[1]).map(row => row.output)).toEqual([1,1,1,0]);
    expect(truthTable(circuits[2]).map(row => row.output)).toEqual([1,0,0,0]);
    expect(truthTable(circuits[3]).map(row => row.output)).toEqual([0,1,0,1,0,1,1,1]);
    expect(truthTable(circuits[4]).map(row => row.output)).toEqual([0,0,1,0,1,0,1,0]);
  });
  it("does not assume missing connections are zero", () => {
    const circuit = { ...singleGate("AND"), connections: [{ from:"a",to:"g1",port:0 },{ from:"g1",to:"out",port:0 }] };
    const result = evaluateCircuit(circuit, { a:1,b:0 });
    expect(result.values.out).toBeNull(); expect(result.complete).toBe(false); expect(result.missing).toContain("AND input 2");
  });
  it("does not assume absent external inputs are zero", () => { expect(evaluateCircuit(singleGate("OR"), { a:0 }).complete).toBe(false); });
  it("supports fan-out and evaluates dependencies independently of node order", () => {
    const circuit = structuredClone(circuits[1]);
    circuit.connections = [{from:"a",to:"g1",port:0},{from:"a",to:"g1",port:1},{from:"g1",to:"g2",port:0},{from:"g2",to:"out",port:0}];
    circuit.nodes.reverse();
    const result = evaluateCircuit(circuit, { a:1,b:0 });
    expect(result.values.out).toBe(0); expect(result.steps.map(step => step.id)).toEqual(["g1","g2","out"]);
  });
  it("rejects duplicate ports, missing references, illegal ports, and reversed connections", () => {
    expect(() => addConnection(singleGate("AND"), {from:"b",to:"g1",port:0})).toThrow("already");
    expect(() => validateCircuit({ ...singleGate("AND"), connections:[{from:"missing",to:"g1",port:0}] })).toThrow("missing node");
    expect(() => validateCircuit({ ...singleGate("AND"), connections:[{from:"a",to:"g1",port:3}] })).toThrow("port");
    expect(() => validateCircuit({ ...singleGate("AND"), connections:[{from:"out",to:"a",port:0}] })).toThrow("Connect");
  });
  it("detects self loops and multi-gate cycles even outside the output path", () => {
    expect(() => validateCircuit({ ...singleGate("NOT"), connections:[{from:"g1",to:"g1",port:0}] })).toThrow("loop");
    const circuit = { ...circuits[1], connections:[{from:"g1",to:"g2",port:0},{from:"g2",to:"g1",port:0},{from:"a",to:"g1",port:1}] };
    expect(() => validateCircuit(circuit)).toThrow("loop");
  });
  it("rejects duplicate node identifiers", () => {
    const circuit=singleGate("NOT"); circuit.nodes.push(circuit.nodes[0]); expect(() => validateCircuit(circuit)).toThrow("unique");
  });
});
describe("challenge grading", () => {
  it("includes 30 unique activities across three types", () => {
    expect(new Set(challenges.map(challenge => challenge.id)).size).toBe(30);
    expect(challenges.filter(c => c.kind==="predict")).toHaveLength(10);
    expect(challenges.filter(c => c.kind==="gate")).toHaveLength(10);
    expect(challenges.filter(c => c.kind==="connect")).toHaveLength(10);
  });
  for (const challenge of challenges.filter(challenge => challenge.expected)) it(challenge.id + " has a valid reference solution", () => {
    expect(matchesTruthTable(challenge.circuit, challenge.expected!)).toBe(true);
  });
  it("rejects a wrong gate even when it matches the current inputs", () => {
    const and=singleGate("AND"), or=singleGate("OR");
    expect(evaluateCircuit(and,{a:0,b:0}).values.out).toBe(evaluateCircuit(or,{a:0,b:0}).values.out);
    expect(matchesTruthTable(or,[0,0,0,1])).toBe(false);
  });
  it("accepts equivalent behavior instead of matching wire identities", () => {
    expect(matchesTruthTable(singleGate("NAND"),[1,1,1,0])).toBe(true);
    expect(matchesTruthTable(circuits[1],[1,1,1,0])).toBe(true);
    const swapped=structuredClone(circuits[0]); swapped.connections[0].from="b";swapped.connections[1].from="a";
    expect(matchesTruthTable(swapped,[0,0,0,1])).toBe(true);
  });
  it("rejects incomplete circuits", () => {
    const circuit: Circuit={...singleGate("AND"),connections:[]};expect(matchesTruthTable(circuit,[0,0,0,1])).toBe(false);
  });
});

describe("expanded challenge content", () => {
  it("keeps a practice route for each of the seven lessons", () => {
    for (const gate of GATES) expect(challenges.some(c => c.id === "predict-" + gate.toLowerCase())).toBe(true);
  });
  it("grades all ten predictions against independently specified results", () => {
    const expected: Record<string, number> = {
      "predict-and": 0, "predict-or": 1, "predict-not": 1, "predict-xor": 0, "predict-nand": 0,
      "predict-nor": 1, "predict-xnor": 0, "predict-safety": 1, "predict-backup": 1, "predict-smart": 0
    };
    for (const challenge of challenges.filter(c => c.kind === "predict"))
      expect(evaluateCircuit(challenge.circuit, challenge.inputs).values.out).toBe(expected[challenge.id]);
  });
  for (const challenge of challenges.filter(c => c.kind === "gate")) it(challenge.id + " accepts the intended gate and rejects every wrong gate", () => {
    const missing = challenge.circuit.nodes.find(n => n.id === challenge.missingGate);
    expect(missing?.kind).toBe("gate");
    for (const gate of GATES) {
      const candidate: Circuit = { ...challenge.circuit, nodes: challenge.circuit.nodes.map(n => n.id === challenge.missingGate && n.kind === "gate" ? { ...n, gate } : n) };
      expect(matchesTruthTable(candidate, challenge.expected!)).toBe(missing?.kind === "gate" && missing.gate === gate);
    }
  });
  it("preserves the twelve original activity IDs for saved progress", () => {
    const originals = ["predict-and","predict-or","predict-not","predict-xor","predict-nand","gate-and","gate-or","gate-xor","gate-invert","connect-and","connect-nand","connect-quiet"];
    expect(originals.every(id => challenges.some(c => c.id === id))).toBe(true);
  });
  for (const challenge of challenges.filter(c => c.kind === "connect")) it(challenge.id + " requires wiring and remains valid after moving nodes", () => {
    expect(matchesTruthTable({ ...challenge.circuit, connections: [] }, challenge.expected!)).toBe(false);
    const moved = { ...challenge.circuit, nodes: challenge.circuit.nodes.map(n => ({ ...n, position: { x: n.position.x + 120, y: n.position.y - 50 } })) };
    expect(matchesTruthTable(moved, challenge.expected!)).toBe(true);
  });
});


it("keeps the database allowlist aligned with the thirty activity IDs", () => {
  const migration = readFileSync(new URL("../supabase/migrations/202612030002_thirty_challenges.sql", import.meta.url), "utf8");
  const allowed = [...migration.matchAll(/'([a-z-]+)'/g)].map(match => match[1]);
  expect(new Set(allowed)).toEqual(new Set(challenges.map(challenge => challenge.id)));
});

