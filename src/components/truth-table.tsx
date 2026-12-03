import { truthTable, type Bit, type Circuit } from "@/lib/logic";
export function TruthTable({ circuit, inputs, expected, target = false }: { circuit: Circuit; inputs?: Record<string, Bit>; expected?: Bit[]; target?: boolean }) {
  const rows = truthTable(circuit), names = circuit.nodes.filter(node => node.kind === "input");
  return <section className="truth-panel panel"><div className="panel-heading"><h2>{target ? "Target truth table" : "Truth table"}</h2><span className="mini-label">{rows.length} combinations</span></div><p className="panel-subtitle">{target ? "Your circuit must match every row." : "Compare the output for every input combination."}</p><div className="table-wrap"><table><thead><tr>{names.map(node => <th key={node.id} scope="col">{node.label}</th>)}<th scope="col">OUT</th></tr></thead><tbody>{rows.map((row, i) => {
    const active = inputs && names.every(node => inputs[node.id] === row.inputs[node.id]);
    return <tr key={i} className={active ? "current-row" : ""}>{names.map(node => <td key={node.id}>{row.inputs[node.id]}</td>)}<td><span className={"table-bit " + ((expected?.[i] ?? row.output) === 1 ? "high" : "")}>{expected?.[i] ?? row.output ?? "?"}</span>{active && <span className="sr-only"> Current inputs</span>}</td></tr>;
  })}</tbody></table></div>{inputs && <div className="table-note"><span className="current-swatch"/><span>The marked row matches the current inputs.</span></div>}</section>;
}
