"use client";
import { memo } from "react";
import { BaseEdge, Handle, Position, getSmoothStepPath, type Node, type NodeProps, type Edge, type EdgeProps } from "@xyflow/react";
import { GateSymbol } from "./circuit-board";
import type { Bit, CircuitNode } from "@/lib/logic";

export type EditorNodeData = { component: CircuitNode; value: Bit | null; running: boolean; toggle: (id: string) => void };
export type EditorNode = Node<EditorNodeData, "logic">;
export type EditorEdge = Edge<{ value: Bit | null }, "signal">;
export const LogicNode = memo(function LogicNode({ id, data, selected }: NodeProps<EditorNode>) {
  const node = data.component, ports = node.kind === "gate" && node.gate !== "NOT" ? 2 : 1;
  return <div className={"pg-node " + node.kind + (selected ? " is-selected" : "") + (data.value === 1 ? " is-high" : "")}>
    <div className="pg-node-label">{node.kind === "input" ? "Input " : ""}{node.label}</div>
    {node.kind === "input" ? <button type="button" className="pg-input nodrag nopan" aria-label={"Input " + node.label + ": " + data.value + ". Toggle input"} aria-pressed={data.value === 1} onClick={() => data.toggle(id)}><b>{data.value}</b><span>{data.value === 1 ? "HIGH" : "LOW"}</span></button>
      : node.kind === "output" ? <div className="pg-output" aria-live="polite"><b>{data.value ?? "—"}</b><span>{data.running ? data.value === null ? "Incomplete" : data.value === 1 ? "HIGH" : "LOW" : "Not running"}</span></div>
      : <svg className="pg-glyph" viewBox="-60 -45 120 90" aria-hidden="true"><GateSymbol type={node.gate} active={data.value === 1}/></svg>}
    {node.kind !== "input" && Array.from({ length: node.kind === "output" ? 1 : ports }, (_, port) =>
      <Handle key={port} type="target" position={Position.Left} id={String(port)} style={{ top: ports === 2 ? 54 + port * 28 : 68 }} aria-label={node.label + " input " + (port + 1)}/>)}
    {node.kind !== "output" && <Handle type="source" position={Position.Right} id="out" style={{ top: 68 }} aria-label={node.label + " output"}/>}
  </div>;
});
export const SignalEdge = memo(function SignalEdge(props: EdgeProps<EditorEdge>) {
  const [path] = getSmoothStepPath({ ...props, borderRadius: 6 });
  const high = props.data?.value === 1, unknown = props.data?.value === null;
  return <><BaseEdge id={props.id} path={path} interactionWidth={24} style={{ stroke: "var(--navy)", strokeWidth: high ? 6 : props.selected ? 5 : 3, strokeDasharray: unknown ? "6 5" : undefined }}/>
    {high && <path d={path} fill="none" stroke="var(--orange)" strokeWidth={3} className="pg-wire-core"/>}</>;
});
export const editorNodeTypes = { logic: LogicNode };
export const editorEdgeTypes = { signal: SignalEdge };
