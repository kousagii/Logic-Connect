import { type Bit, type Circuit, type CircuitNode, type GateType } from "./logic";
const input = (id: string, x: number, y: number): CircuitNode => ({ id, kind: "input", label: id.toUpperCase(), position: { x, y } });
const gate = (id: string, type: GateType, x: number, y: number): CircuitNode => ({ id, kind: "gate", gate: type, label: type, position: { x, y } });
const output = (x = 615, y = 155): CircuitNode => ({ id: "out", kind: "output", label: "Output", position: { x, y } });
export const gateLessons: Record<GateType, { subtitle: string; description: string; example: string }> = {
  AND: { subtitle: "Both conditions matter", description: "An AND gate produces 1 only when both inputs are 1. If either input is 0, the output is 0.", example: "A secure door opens only when the keycard is valid AND the PIN is correct." },
  OR: { subtitle: "One is enough", description: "An OR gate produces 1 when at least one input is 1. This includes the case where both inputs are 1.", example: "A warning light turns on when the door is open OR the battery is low. Both can be true." },
  NOT: { subtitle: "Flip the signal", description: "A NOT gate has one input and reverses it. An input of 0 becomes 1, and an input of 1 becomes 0.", example: "A night light turns on when it is NOT bright outside." },
  XOR: { subtitle: "Different makes a difference", description: "An XOR gate produces 1 when its two inputs are different. Matching inputs produce 0.", example: "A two-switch light changes state when exactly one switch is on." },
  NAND: { subtitle: "AND, turned around", description: "NAND means NOT AND. Its output is 0 only when both inputs are 1. In every other case it produces 1.", example: "An alert stays on unless both safety checks have passed." }
};
export function singleGate(type: GateType): Circuit {
  return { id: "gate-" + type.toLowerCase(), title: type + " gate", description: gateLessons[type].description,
    nodes: type === "NOT" ? [input("a", 70, 155), gate("g1", type, 335, 155), output()]
      : [input("a", 70, 90), input("b", 70, 225), gate("g1", type, 335, 155), output()],
    connections: type === "NOT" ? [{ from: "a", to: "g1", port: 0 }, { from: "g1", to: "out", port: 0 }]
      : [{ from: "a", to: "g1", port: 0 }, { from: "b", to: "g1", port: 1 }, { from: "g1", to: "out", port: 0 }] };
}
export const circuits: Circuit[] = [
  { ...singleGate("AND"), id: "all-clear", title: "The two-check lock", description: "Discover why both checks must pass before a door can open." },
  { id: "invert-and", title: "A safety alert", description: "Combine AND with NOT to make an alert that stays on until both checks pass.",
    nodes: [input("a", 55, 90), input("b", 55, 225), gate("g1", "AND", 240, 155), gate("g2", "NOT", 435, 155), output()],
    connections: [{ from: "a", to: "g1", port: 0 }, { from: "b", to: "g1", port: 1 }, { from: "g1", to: "g2", port: 0 }, { from: "g2", to: "out", port: 0 }] },
  { id: "quiet-room", title: "The quiet-room detector", description: "Turn on the quiet signal only when neither sensor detects activity.",
    nodes: [input("a", 55, 90), input("b", 55, 225), gate("g1", "OR", 240, 155), gate("g2", "NOT", 435, 155), output()],
    connections: [{ from: "a", to: "g1", port: 0 }, { from: "b", to: "g1", port: 1 }, { from: "g1", to: "g2", port: 0 }, { from: "g2", to: "out", port: 0 }] },
  { id: "backup-access", title: "A backup way in", description: "Require two checks together, or let the backup key grant access.",
    nodes: [input("a", 55, 55), input("b", 55, 155), input("c", 240, 280), gate("g1", "AND", 240, 100), gate("g2", "OR", 435, 155), output()],
    connections: [{ from: "a", to: "g1", port: 0 }, { from: "b", to: "g1", port: 1 }, { from: "g1", to: "g2", port: 0 }, { from: "c", to: "g2", port: 1 }, { from: "g2", to: "out", port: 0 }] },
  { id: "smart-light", title: "The smart light", description: "Switch on when either motion sensor is active, but only when daylight is off.",
    nodes: [input("a", 55, 55), input("b", 55, 155), input("c", 55, 280), gate("g1", "OR", 240, 100), gate("g2", "NOT", 240, 265), gate("g3", "AND", 435, 155), output()],
    connections: [{ from: "a", to: "g1", port: 0 }, { from: "b", to: "g1", port: 1 }, { from: "c", to: "g2", port: 0 }, { from: "g1", to: "g3", port: 0 }, { from: "g2", to: "g3", port: 1 }, { from: "g3", to: "out", port: 0 }] }
];
export type ChallengeKind = "predict" | "gate" | "connect";
export interface Challenge {
  id: string; title: string; description: string; kind: ChallengeKind; topic: GateType;
  circuit: Circuit; inputs: Record<string, Bit>; hints: [string, string]; explanation: string;
  missingGate?: string; expected?: Bit[];
}
export const challenges: Challenge[] = [
  { id: "predict-and", title: "Predict an AND output", description: "A is 1 and B is 0. Predict the output of this AND gate.", kind: "predict", topic: "AND", circuit: singleGate("AND"), inputs: { a: 1, b: 0 }, hints: ["How many inputs must be 1 for AND?", "Both inputs must be 1. Here, B is 0."], explanation: "Only one condition passed. AND requires both, so the output is 0." },
  { id: "predict-or", title: "Predict an OR output", description: "Both inputs are 1. Does an OR gate still produce 1?", kind: "predict", topic: "OR", circuit: singleGate("OR"), inputs: { a: 1, b: 1 }, hints: ["OR includes the case where both conditions are true.", "At least one is enough; two is also allowed."], explanation: "OR is inclusive. Both inputs being 1 still satisfies its rule, so the output is 1." },
  { id: "predict-not", title: "Predict a NOT output", description: "The input is 0. Predict the output after NOT.", kind: "predict", topic: "NOT", circuit: singleGate("NOT"), inputs: { a: 0 }, hints: ["NOT has only one input.", "It produces the opposite of that input."], explanation: "NOT reverses 0 to 1. The output is 1." },
  { id: "predict-xor", title: "Predict an XOR output", description: "Both inputs are 1. Predict the XOR output.", kind: "predict", topic: "XOR", circuit: singleGate("XOR"), inputs: { a: 1, b: 1 }, hints: ["XOR is different from OR.", "XOR needs inputs that differ; these two match."], explanation: "The inputs match. XOR produces 1 only when they differ, so the output is 0." },
  { id: "predict-nand", title: "Predict a NAND output", description: "Both inputs are 1. What does NAND produce?", kind: "predict", topic: "NAND", circuit: singleGate("NAND"), inputs: { a: 1, b: 1 }, hints: ["First consider what AND would produce.", "AND gives 1, then NAND reverses it."], explanation: "AND would produce 1. NAND reverses that result, producing 0." },
  { id: "gate-and", title: "Require both inputs", description: "Choose the gate that produces 1 only for the input pair 1, 1.", kind: "gate", topic: "AND", circuit: singleGate("AND"), inputs: { a: 0, b: 0 }, missingGate: "g1", expected: [0, 0, 0, 1], hints: ["Read the target truth table.", "Look for the rule that requires both conditions."], explanation: "AND matches all four rows: only 1 AND 1 produces 1." },
  { id: "gate-or", title: "Accept either input", description: "Choose the gate that is off only when both inputs are 0.", kind: "gate", topic: "OR", circuit: singleGate("OR"), inputs: { a: 0, b: 0 }, missingGate: "g1", expected: [0, 1, 1, 1], hints: ["The output should turn on for either input.", "It should remain on when both inputs are 1."], explanation: "OR matches every row. It produces 0 only for 0, 0." },
  { id: "gate-xor", title: "Detect different inputs", description: "Choose a gate that is on for different inputs and off for matching inputs.", kind: "gate", topic: "XOR", circuit: singleGate("XOR"), inputs: { a: 0, b: 0 }, missingGate: "g1", expected: [0, 1, 1, 0], hints: ["Compare the last row with OR.", "Matching 1 inputs must produce 0."], explanation: "XOR is the difference detector: 0,1 and 1,0 produce 1; matching pairs produce 0." },
  { id: "gate-invert", title: "Complete a safety alert", description: "AND handles the checks. Choose the final gate so the output is off only when both checks pass.", kind: "gate", topic: "NAND", circuit: circuits[1], inputs: { a: 0, b: 0 }, missingGate: "g2", expected: [1, 1, 1, 0], hints: ["The first gate already produces AND.", "The last gate must reverse AND's result."], explanation: "A NOT gate after AND produces NAND. Its output is 0 only when both original inputs are 1." },
  { id: "connect-and", title: "Connect an AND gate", description: "Connect A and B to AND, then connect the gate to Output.", kind: "connect", topic: "AND", circuit: singleGate("AND"), inputs: { a: 0, b: 0 }, expected: [0, 0, 0, 1], hints: ["Select a source port, then a destination port.", "Give AND two inputs and send its output to the final Output."], explanation: "Both switches feed AND. The final output is 1 only when both switches are 1." },
  { id: "connect-nand", title: "Build a NAND circuit", description: "Connect the inputs through AND, then NOT, to reproduce NAND.", kind: "connect", topic: "NAND", circuit: circuits[1], inputs: { a: 0, b: 0 }, expected: [1, 1, 1, 0], hints: ["Build AND first.", "Send AND's result into NOT before reaching Output."], explanation: "The first gate checks both inputs. The second reverses the result. Together they implement NAND." },
  { id: "connect-quiet", title: "Connect a quiet-room sensor", description: "Use OR followed by NOT. The output should be on only when both sensors are off.", kind: "connect", topic: "NOT", circuit: circuits[2], inputs: { a: 0, b: 0 }, expected: [1, 0, 0, 0], hints: ["First detect whether either sensor is on.", "Reverse that result to detect when neither sensor is on."], explanation: "OR detects any activity. NOT reverses that result, so the quiet signal is 1 only for 0,0." }
];
export const challengeIds = challenges.map(challenge => challenge.id);
export const kindLabel: Record<ChallengeKind, string> = { predict: "Predict the output", gate: "Find the gate", connect: "Connect the circuit" };
