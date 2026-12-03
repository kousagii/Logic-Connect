import { describe, expect, it } from "vitest";
import { singleGate, circuits } from "../src/lib/catalog";
import { asCircuit, circuitFingerprint, circuitDraftKey, circuitLibraryKey, createCircuitDocument, mergeCircuitLibraries, parseCircuitDocument, playgroundTruthTable, readLibrary, runCircuit, type LibraryEntry } from "../src/lib/playground";

describe("playground documents and simulation", () => {
  it("round-trips an editable circuit, positions, switches, and viewport", () => {
    const doc = createCircuitDocument(circuits[4]);
    doc.inputs.a = 1; doc.viewport = { x: -120, y: 64, zoom: .75 };
    expect(parseCircuitDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    expect(runCircuit(doc).values.out).toBe(1);
  });
  it("saves an incomplete draft but explicitly refuses to run it", () => {
    const doc = createCircuitDocument(singleGate("AND")); doc.connections = [];
    expect(parseCircuitDocument(doc).connections).toEqual([]);
    expect(() => runCircuit(doc)).toThrow("Connect");
  });
  it("does not treat a missing input value as zero", () => {
    const doc = createCircuitDocument(singleGate("AND")); delete doc.inputs.a;
    expect(() => parseCircuitDocument(doc)).toThrow("0 or 1");
    expect(() => runCircuit(doc)).toThrow("Connect");
  });
  it("requires an output before running an empty canvas", () => {
    expect(parseCircuitDocument(createCircuitDocument()).nodes).toEqual([]);
    expect(() => runCircuit(createCircuitDocument())).toThrow("Add an output");
  });
  it("generates every output column, including fan-out", () => {
    const doc = createCircuitDocument(singleGate("XOR"));
    doc.nodes.push({ id: "out2", kind: "output", label: "Second", position: { x: 700, y: 300 } });
    doc.connections.push({ from: "g1", to: "out2", port: 0 });
    expect(playgroundTruthTable(doc).map(row => row.outputs)).toEqual([
      { out: 0, out2: 0 }, { out: 1, out2: 1 }, { out: 1, out2: 1 }, { out: 0, out2: 0 }
    ]);
  });
  it("rejects cyclic imported connections", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    doc.connections[0] = { from: "g1", to: "g1", port: 0 };
    expect(() => parseCircuitDocument(doc)).toThrow("loop");
  });
  it("rejects duplicate wires into one input", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    doc.connections.push({ from: "b", to: "g1", port: 0 });
    expect(() => parseCircuitDocument(doc)).toThrow("already has");
  });
  it("rejects unsupported formats, gate types, positions, and reserved node IDs", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    expect(() => parseCircuitDocument({ ...doc, schemaVersion: 2 })).toThrow("not supported");
    expect(() => parseCircuitDocument({ ...doc, viewport: { x: 0, y: 0, zoom: 0 } })).toThrow("canvas position");
    expect(() => parseCircuitDocument({ ...doc, nodes: [{ ...doc.nodes[0], position: { x: Infinity, y: 0 } }] })).toThrow("invalid data");
    expect(() => parseCircuitDocument({ ...doc, nodes: [{ ...doc.nodes[0], id: "constructor" }] })).toThrow("invalid data");
    expect(() => parseCircuitDocument({ ...doc, nodes: [{ ...doc.nodes[1], kind: "gate", gate: "script" }] })).toThrow("unsupported");
  });
  it("rejects oversized circuit documents", () => {
    const doc = createCircuitDocument();
    const nodes = Array.from({ length: 51 }, (_, i) => ({ id: "a" + i, kind: "input", label: "A", position: { x: 0, y: 0 } }));
    expect(() => parseCircuitDocument({ ...doc, nodes })).toThrow("50 components");
  });
  it("limits truth tables without limiting the saved circuit to six inputs", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    for (let i = 0; i < 5; i++) { doc.nodes.push({ id: "extra" + i, kind: "input", label: "Extra " + i, position: { x: 0, y: 0 } }); doc.inputs["extra" + i] = 0; }
    expect(parseCircuitDocument(doc).nodes.length).toBe(9);
    expect(() => playgroundTruthTable(doc)).toThrow("6 inputs");
  });
  it("does not store unrecognized imported properties", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    const clean = parseCircuitDocument({ ...doc, executable: "doSomething()", nodes: doc.nodes.map(n => ({ ...n, html: "<script/>" })) });
    expect(clean).not.toHaveProperty("executable");
    expect(clean.nodes[0]).not.toHaveProperty("html");
    expect(asCircuit(clean).nodes).toEqual(clean.nodes);
  });
});

describe("saved circuit records", () => {
  it("does not mark a saved round-trip as dirty because of object property order", () => {
    const doc = createCircuitDocument(singleGate("AND"));
    expect(circuitFingerprint(doc)).toBe(circuitFingerprint(parseCircuitDocument(JSON.parse(JSON.stringify(doc)))));
    const moved = structuredClone(doc); moved.nodes[0].position.x += 16;
    expect(circuitFingerprint(moved)).not.toBe(circuitFingerprint(doc));
  });
  const entry = (pending: boolean, title = "Test", revision: number | null = 1): LibraryEntry => {
    const document = createCircuitDocument(singleGate("AND")); document.title = title;
    return { document, cloudRevision: revision, pending };
  };
  it("keeps unsynced edits instead of overwriting them with a cloud copy", () => {
    const local = entry(true, "Local", 1), remote = { ...entry(false, "Remote", 2), document: { ...local.document, title: "Remote" } };
    expect(mergeCircuitLibraries([local], [remote])[0].document.title).toBe("Local");
    expect(mergeCircuitLibraries([local], [remote])[0].cloudRevision).toBe(1);
  });
  it("loads a newer cloud copy when there are no pending local edits", () => {
    const local = entry(false, "Old"), remote = { ...entry(false, "New", 2), document: { ...local.document, title: "New" } };
    expect(mergeCircuitLibraries([local], [remote])[0].document.title).toBe("New");
  });
  it("merges by stable document ID without duplicates", () => {
    const local = entry(true);
    expect(mergeCircuitLibraries([local], [local])).toHaveLength(1);
    expect(mergeCircuitLibraries(mergeCircuitLibraries([local], [local]), [local])).toHaveLength(1);
  });
  it("preserves valid circuits when one stored item is damaged", () => {
    const good = entry(true);
    expect(readLibrary(JSON.stringify([good, { document: "invalid" }]))).toEqual([good]);
    expect(readLibrary("broken")).toEqual([]);
  });
  it("isolates account libraries and drafts from guests and each other", () => {
    expect(new Set([circuitLibraryKey(), circuitLibraryKey("user-a"), circuitLibraryKey("user-b"), circuitDraftKey(), circuitDraftKey("user-a")]).size).toBe(5);
  });
});

for (const gate of ["NOR", "XNOR"] as const) it("round-trips and runs saved " + gate + " circuits", () => {
  const document = createCircuitDocument(singleGate(gate));
  const restored = parseCircuitDocument(JSON.parse(JSON.stringify(document)));
  expect(restored).toEqual(document);
  expect(playgroundTruthTable(restored).map(row => row.outputs.out)).toEqual(gate === "NOR" ? [1,0,0,0] : [1,0,0,1]);
});

