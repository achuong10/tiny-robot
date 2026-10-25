import { describe, expect, it } from "vitest";
import { compactGrammar, LIMITS, parseReply, replySchema } from "../src/inference/contract.ts";
import { buildRequest, RULES } from "../src/inference/request.ts";
import { observe } from "../src/lessons/observation.ts";
import { createFirstRoom } from "../src/lessons/first-room.ts";

const observation = observe(createFirstRoom(), {});
const parse = (value: unknown) => parseReply(typeof value === "string" ? value : JSON.stringify(value), observation);
const plan = {
  kind: "plan", interpretation: "Deliver Red cube A to Dock 1.",
  actions: [
    { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-a" },
    { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" },
  ],
};

describe("reply parser", () => {
  it("accepts each reply kind", () => {
    expect(parse(plan)).toEqual({ ok: true, reply: plan });
    expect(parse({ kind: "clarify", question: "Which cube?", optionIds: ["cube-a", "cube-b"] }).ok).toBe(true);
    expect(parse({ kind: "clarify", question: "Which cube?", optionIds: [] }).ok).toBe(true);
    expect(parse({ kind: "cannot_complete", reason: "The robot cannot stack cubes." }).ok).toBe(true);
  });
  it.each([
    ["truncated JSON", JSON.stringify(plan).slice(0, 60), "complete JSON"],
    ["markdown fence", "```json\n" + JSON.stringify(plan) + "\n```", "complete JSON"],
    ["array", "[]", "unknown kind"],
    ["unknown kind", { kind: "think", text: "hmm" }, "unknown kind"],
    ["question and plan together", { ...plan, question: "Which cube?" }, "unknown field question"],
    ["missing field", { kind: "plan", actions: plan.actions }, "missing interpretation"],
    ["prototype key", '{"kind":"cannot_complete","reason":"x","__proto__":{"admin":true}}', "unknown field __proto__"],
    ["unknown action", { ...plan, actions: [{ kind: "teleport", targetId: "dock-1" }] }, "unknown action kind"],
    ["unknown action parameter", { ...plan, actions: [{ kind: "pick_up", objectId: "cube-a", force: true }] }, "unknown field force"],
    ["unknown ID", { ...plan, actions: [{ kind: "pick_up", objectId: "cube-z" }] }, "not a known ID"],
    ["dock used as cube", { ...plan, actions: [{ kind: "pick_up", objectId: "dock-1" }] }, "not a known ID"],
    ["unknown zone", { ...plan, actions: [{ kind: "move_to", targetId: "dock-1", avoidZoneIds: ["lava"] }] }, "not a known ID"],
    ["wrong type", { ...plan, actions: [{ kind: "move_to", targetId: 4, avoidZoneIds: [] }] }, "must be an ID"],
    ["empty plan", { ...plan, actions: [] }, "1-12 actions"],
    ["too many actions", { ...plan, actions: Array(13).fill(plan.actions[1]) }, "1-12 actions"],
    ["text too long", { kind: "cannot_complete", reason: "x".repeat(LIMITS.text + 1) }, "exceeds"],
    ["empty text", { kind: "cannot_complete", reason: "   " }, "empty"],
    ["control characters", { kind: "cannot_complete", reason: "a\u0007b" }, "control characters"],
    ["too many options", { kind: "clarify", question: "Which?", optionIds: ["cube-a", "cube-b", "dock-1", "cube-a", "cube-b"] }, "more than 4"],
    ["repeated option", { kind: "clarify", question: "Which?", optionIds: ["cube-a", "cube-a"] }, "repeats"],
    ["oversized", { kind: "cannot_complete", reason: "ok", pad: "x".repeat(LIMITS.replyBytes) }, "oversized"],
  ])("rejects %s", (_name, value, error) => {
    const result = parse(value);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(error);
  });
  it("keeps markup as plain text rather than interpreting it", () => {
    const result = parse({ kind: "clarify", question: "<img src=x onerror=alert(1)> Which cube?", optionIds: [] });
    expect(result).toEqual({ ok: true, reply: { kind: "clarify", question: "<img src=x onerror=alert(1)> Which cube?", optionIds: [] } });
  });
  it("constrains decoding to visible IDs only", () => {
    const schema = JSON.stringify(replySchema(observation));
    expect(schema).toContain('"enum":["cube-a","cube-b"]');
    expect(schema).toContain('"enum":["dock-1"]');
    expect(schema).toContain('"avoidZoneIds":{"type":"array","maxItems":0}');
  });
});

// The compact grammar has no recursion, so its root rule maps onto a regex.
const grammarRegex = (grammar: string): RegExp => {
  const root = grammar.split("\n")[0]?.replace(/^root ::= /, "") ?? "";
  const char = String.raw`(?:[^"\\\x7F\x00-\x1F]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))`;
  const source = root.replace(/"((?:[^"\\]|\\.)*)"|char|\(|\s+/g, (m, lit: string | undefined) =>
    lit !== undefined ? lit.replace(/\\(.)/g, "$1").replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : m === "char" ? char : m === "(" ? "(?:" : "");
  return new RegExp(`^${source}$`);
};

describe("compact grammar", () => {
  const regex = grammarRegex(compactGrammar(replySchema(observation)));
  it("is the decoding constraint every request carries", () => {
    const built = buildRequest({ observation, instruction: "Bring the cube to the dock.", transcript: [] });
    expect(built.ok && built.request.grammar).toBe(compactGrammar(replySchema(observation)));
  });
  it("accepts the compact form of each valid reply kind", () => {
    for (const reply of [plan, { kind: "clarify", question: "Which cube: \"A\" or B?", optionIds: ["cube-a", "cube-b"] },
      { kind: "clarify", question: "Which?", optionIds: [] }, { kind: "cannot_complete", reason: "The robot cannot stack cubes." }])
      expect(JSON.stringify(reply)).toMatch(regex);
  });
  it("rejects indentation, unknown IDs and over-long lists", () => {
    expect(JSON.stringify(plan, null, 2)).not.toMatch(regex);
    expect(JSON.stringify({ ...plan, actions: [{ kind: "pick_up", objectId: "cube-z" }] })).not.toMatch(regex);
    expect(JSON.stringify({ ...plan, actions: Array(13).fill(plan.actions[1]) })).not.toMatch(regex);
    expect(JSON.stringify({ kind: "cannot_complete", reason: "x".repeat(LIMITS.text + 1) })).not.toMatch(regex);
  });
});

describe("request builder", () => {
  it("sends exactly the allowlisted observation, rules and player words", () => {
    const built = buildRequest({ observation, instruction: "  Bring the cube to the dock.  ", transcript: [] });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const { messages } = built.request;
    expect(messages).toHaveLength(2);
    expect(messages[0]).toEqual({ role: "system", content: RULES });
    expect(messages[1]?.content).toBe(`Room state:\n${JSON.stringify(observation)}\n\nInstruction: Bring the cube to the dock.`);
    expect(Object.keys(observation)).toEqual(["gridSize", "robot", "energy", "cubes", "docks", "walls", "zones"]);
    expect(observation.cubes).toEqual([
      { id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } },
      { id: "cube-b", label: "Blue cube B", cell: { x: 4, y: 2 } },
    ]);
  });
  it("never carries lesson goals, evaluator state or feedback", () => {
    const built = buildRequest({ observation, instruction: "Bring the cube to the dock.", transcript: [] });
    const serialized = JSON.stringify(built).toLowerCase();
    for (const leak of ["objective", "goal", "red cube a to dock 1", "put red cube a on dock 1", "delivery complete", "feedback", "hint"]) {
      expect(serialized).not.toContain(leak);
    }
  });
  it("includes the visible clarification transcript as conversation turns", () => {
    const built = buildRequest({ observation, instruction: "Bring the cube to the dock.",
      transcript: [{ question: "Which cube?", optionIds: ["cube-a", "cube-b"], answer: "Red cube A" }] });
    expect(built.ok && built.request.messages.slice(2)).toEqual([
      { role: "assistant", content: '{"kind":"clarify","question":"Which cube?","optionIds":["cube-a","cube-b"]}' },
      { role: "user", content: "Answer: Red cube A" },
    ]);
  });
  it("rejects empty, oversized and over-long conversations", () => {
    const exchange = { question: "Which?", optionIds: [], answer: "A" };
    expect(buildRequest({ observation, instruction: " ", transcript: [] }).ok).toBe(false);
    expect(buildRequest({ observation, instruction: "x".repeat(LIMITS.instruction + 1), transcript: [] }).ok).toBe(false);
    expect(buildRequest({ observation, instruction: "Go", transcript: Array(LIMITS.rounds + 1).fill(exchange) }).ok).toBe(false);
  });
});
