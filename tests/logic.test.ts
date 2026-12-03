import { describe, expect, it } from "vitest";
import { GATES, addConnection, evaluateCircuit, evaluateGate, matchesTruthTable, truthTable, validateCircuit, type Circuit, type GateType } from "../src/lib/logic";
import { challenges, circuits, singleGate } from "../src/lib/catalog";
describe("gate truth tables", () => {
  const fixtures: Record<GateType, number[]> = { AND: [0,0,0,1], OR: [0,1,1,1], NOT: [1,0], XOR: [0,1,1,0], NAND: [1,1,1,0] };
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
  it("includes 12 unique activities across three types", () => {
    expect(new Set(challenges.map(challenge => challenge.id)).size).toBe(12);
    expect(challenges.filter(c => c.kind==="predict")).toHaveLength(5);
    expect(challenges.filter(c => c.kind==="gate")).toHaveLength(4);
    expect(challenges.filter(c => c.kind==="connect")).toHaveLength(3);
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
