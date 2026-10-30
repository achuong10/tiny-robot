import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compactGrammar, DECODING, LIMITS, parseReply, replySchema } from "../src/inference/contract.ts";
import { mechanicsFixtures } from "../scripts/mechanics-fixtures.ts";
import { puzzleFixtures } from "../scripts/puzzle-fixtures.ts";
import { PUZZLE_RULES } from "../src/inference/request.ts";
import { MECHANIC_RULES, PROMPT_VERSION as EQUIPMENT_PROMPT, rulesFor } from "../src/inference/request.ts";
import { firstRoom } from "../src/lessons/first-room.ts";
import { markedStrip } from "../src/lessons/marked-strip.ts";
import { buildRequest, RULES } from "../src/inference/request.ts";
import { observe } from "../src/lessons/observation.ts";
import { createAttempt, pendingRequest, reduce } from "../src/application/attempt.ts";
import { createFirstRoom } from "../src/lessons/first-room.ts";
import type { Lesson } from "../src/lessons/lesson.ts";
import { createStripRoom, STRIP_LESSON } from "../src/lessons/marked-strip.ts";
import { CARD_LESSON, cardLesson, createCardRoom, taskCard } from "../src/lessons/task-card.ts";

const observation = observe(createFirstRoom(), {});
const parse = (value: unknown) => parseReply(typeof value === "string" ? value : JSON.stringify(value), observation);
const plan = {
  kind: "plan", interpretation: "Deliver Red cube A to Dock 1.",
  actions: [
    { kind: "move_to", targetId: "cube-a", avoidZoneIds: [] }, { kind: "pick_up", objectId: "cube-a" },
    { kind: "move_to", targetId: "dock-1", avoidZoneIds: [] }, { kind: "place", destinationId: "dock-1" },
  ],
};
const wirePlan = { ...plan, actions: [["move_to", "cube-a", []], ["pick_up", "cube-a"], ["move_to", "dock-1", []], ["place", "dock-1"]] };

describe("reply parser", () => {
  it("accepts each reply kind", () => {
    expect(parse(plan)).toEqual({ ok: true, reply: plan });
    expect(parse(wirePlan)).toEqual({ ok: true, reply: plan });
    expect(parse({ kind: "clarify", question: "Which cube?", optionIds: ["cube-a", "cube-b"] }).ok).toBe(true);
    expect(parse({ kind: "clarify", question: "Which cube?", optionIds: [] }).ok).toBe(true);
    expect(parse({ kind: "cannot_complete", reason: "The robot cannot stack cubes." }).ok).toBe(true);
    // A complete surrogate pair is one character, escaped or not.
    expect(parse('{"kind":"cannot_complete","reason":"No \\ud83e\\udd16 here."}')).toEqual({ ok: true, reply: { kind: "cannot_complete", reason: "No 🤖 here." } });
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
    ["tuple extra entry", { ...plan, actions: [["pick_up", "cube-a", true]] }, "exactly 2"],
    ["tuple missing avoidance", { ...plan, actions: [["move_to", "cube-a"]] }, "exactly 3"],
    ["tuple wrong ID type", { ...plan, actions: [["pick_up", null]] }, "must be an ID"],
    ["tuple unknown ID", { ...plan, actions: [["pick_up", "cube-z"]] }, "not a known ID"],
    ["tuple wrong target type", { ...plan, actions: [["place", "cube-a"]] }, "not a known ID"],
    ["tuple unknown zone", { ...plan, actions: [["move_to", "dock-1", ["lava"]]] }, "not a known ID"],
    ["tuple wrong avoidance type", { ...plan, actions: [["move_to", "dock-1", null]] }, "must be a list"],
    ["tuple unknown action", { ...plan, actions: [["shell", "run"]] }, "unknown action kind"],
    ["wrong type", { ...plan, actions: [{ kind: "move_to", targetId: 4, avoidZoneIds: [] }] }, "must be an ID"],
    ["empty plan", { ...plan, actions: [] }, "1-12 actions"],
    ["too many actions", { ...plan, actions: Array(13).fill(plan.actions[1]) }, "1-12 actions"],
    ["text too long", { kind: "cannot_complete", reason: "x".repeat(LIMITS.text + 1) }, "exceeds"],
    ["empty text", { kind: "cannot_complete", reason: "   " }, "empty"],
    ["control characters", { kind: "cannot_complete", reason: "a\u0007b" }, "control characters"],
    // The native store's JSON parser rejects these, so the turn could never be saved.
    ["lone high surrogate", '{"kind":"cannot_complete","reason":"a\\ud83e b"}', "incomplete character"],
    ["lone low surrogate", '{"kind":"plan","interpretation":"\\udd16","actions":[["pick_up","cube-a"]]}', "incomplete character"],
    ["lone surrogate in a question", '{"kind":"clarify","question":"Which \\ud83e?","optionIds":[]}', "incomplete character"],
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
    expect(schema).toContain('"prefixItems":[{"const":"move_to"},{"type":"string","enum":["cube-a","cube-b","dock-1"]},{"type":"array","maxItems":0}]');
  });
});

// The compact grammar has no recursion, so expanding its rules into the root
// gives a regex. Literals are escaped; character classes use the same syntax.
const grammarRegex = (grammar: string): RegExp => {
  const rules = new Map(grammar.trim().split("\n").map(line => {
    const [name, body] = line.split(" ::= ");
    return [name ?? "", body ?? ""] as const;
  }));
  const expand = (body: string): string => body.replace(/"((?:[^"\\]|\\.)*)"|\[(?:[^\]\\]|\\.)*\]|[A-Za-z][A-Za-z0-9-]*|\(|\s+/g,
    (m, lit: string | undefined) => lit !== undefined ? lit.replace(/\\(.)/g, "$1").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      : m.startsWith("[") ? m : m === "(" ? "(?:" : /^\s+$/.test(m) ? "" : `(?:${expand(rules.get(m) ?? `MISSING-${m}`)})`);
  return new RegExp(`^${expand(rules.get("root") ?? "")}$`, "u");
};
const lessonObservation = (l: Lesson) => observe(l.info.create(), l.info.zoneDescriptions);

describe("compact grammar", () => {
  const regex = grammarRegex(compactGrammar(replySchema(observation)));
  it("is the decoding constraint every request carries", () => {
    const built = buildRequest({ observation, instruction: "Bring the cube to the dock.", transcript: [] });
    expect(built.ok && built.request.grammar).toBe(compactGrammar(replySchema(observation)));
  });
  it("accepts the compact form of each valid reply kind", () => {
    for (const reply of [wirePlan, { kind: "clarify", question: "Which cube: \"A\" or B?", optionIds: ["cube-a", "cube-b"] },
      { kind: "clarify", question: "Which?", optionIds: [] }, { kind: "cannot_complete", reason: "The robot cannot stack cubes." },
      { kind: "cannot_complete", reason: "Line one\nline two, café 🤖 é / \\ done." }])
      expect(JSON.stringify(reply)).toMatch(regex);
    expect('{"kind":"cannot_complete","reason":"caf\\u00e9 \\u2028 \\/"}').toMatch(regex);
  });
  it("rejects indentation, unknown IDs and over-long lists", () => {
    expect(JSON.stringify(wirePlan, null, 2)).not.toMatch(regex);
    expect(JSON.stringify(plan)).not.toMatch(regex); // legacy object form is parseable, not generated
    expect(JSON.stringify({ ...wirePlan, actions: [["pick_up", "cube-z"]] })).not.toMatch(regex);
    expect(JSON.stringify({ ...wirePlan, actions: Array(13).fill(wirePlan.actions[1]) })).not.toMatch(regex);
    for (const action of [["pick_up", "cube-a", true], ["move_to", "dock-1"], ["place", "cube-a"], ["move_to", "dock-1", [], "extra"]])
      expect(JSON.stringify({ ...wirePlan, actions: [action] })).not.toMatch(regex);
    expect(JSON.stringify({ kind: "cannot_complete", reason: "x".repeat(LIMITS.text + 1) })).not.toMatch(regex);
  });
  // compact/2: the grammar no longer offers replies the parser would reject.
  it.each([
    ["a tab escape", '{"kind":"cannot_complete","reason":"a\\tb"}'],
    ["a carriage return escape", '{"kind":"cannot_complete","reason":"a\\rb"}'],
    ["a control code escape", '{"kind":"cannot_complete","reason":"a\\u0007b"}'],
    ["a delete escape", '{"kind":"cannot_complete","reason":"a\\u007Fb"}'],
    ["blank text", '{"kind":"cannot_complete","reason":" "}'],
    ["blank text after a newline", '{"kind":"cannot_complete","reason":"\\n"}'],
    ["repeated options", '{"kind":"clarify","question":"Which?","optionIds":["cube-a","cube-a"]}'],
  ])("rejects %s, as the parser does", (_name, raw) => {
    expect(raw).not.toMatch(regex);
    expect(parseReply(raw, observation).ok).toBe(false);
  });
  it("starts text with a visible character, which keeps trimmed text non-empty", () => {
    for (const lead of ["\\n", " ", "\u00a0", "\u3000", "\ufeff"])
      expect(`{"kind":"cannot_complete","reason":"${lead}Why"}`).not.toMatch(regex);
  });
  it("lists options without repeats, in room order", () => {
    const options = (ids: readonly string[]) => JSON.stringify({ kind: "clarify", question: "Which?", optionIds: ids });
    for (const ids of [["cube-a"], ["dock-1"], ["cube-a", "cube-b"], ["cube-b", "dock-1"], ["cube-a", "cube-b", "dock-1"]])
      expect(options(ids)).toMatch(regex);
    expect(options(["cube-b", "cube-a"])).not.toMatch(regex);
    expect(options(["cube-a", "cube-b", "dock-1", "dock-1"])).not.toMatch(regex);
  });
  it("admits only replies the parser accepts, in every lesson", () => {
    const texts = ["Fine.", " lead", "trail ", "\u2028x", "x\ty", "x\u0085y", "\ufeffx", "a\\b", "\"q\"", "é"];
    for (const lesson of [firstRoom, markedStrip, taskCard]) {
      const o = lessonObservation(lesson), re = grammarRegex(compactGrammar(replySchema(o)));
      const ids = [...o.cubes.map(c => c.id), ...o.docks.map(d => d.id), ...o.zones.map(z => z.id)];
      const lists = [[], ...ids.map(id => [id]), ids, [...ids].reverse(), [ids[0], ids[0]]];
      const candidates = [
        ...texts.map(reason => JSON.stringify({ kind: "cannot_complete", reason })),
        ...lists.map(optionIds => JSON.stringify({ kind: "clarify", question: "Which?", optionIds })),
        ...lists.map(avoidZoneIds => JSON.stringify({ kind: "plan", interpretation: "Go.", actions: [["move_to", "dock-1", avoidZoneIds]] })),
      ];
      let admitted = 0;
      for (const raw of candidates) if (re.test(raw)) { admitted++; expect(parseReply(raw, o)).toMatchObject({ ok: true }); }
      expect(admitted).toBeGreaterThan(10);
    }
  });
  it("is the decoding that the native catalog records", () => {
    const catalog = readFileSync(fileURLToPath(new URL("../src-tauri/src/catalog.rs", import.meta.url)), "utf8");
    const tags = [...catalog.matchAll(/decoding: "([^"]+)"/g)].map(m => m[1]);
    expect(tags.length).toBeGreaterThan(0);
    expect(new Set(tags)).toEqual(new Set([DECODING]));
  });
});

describe("request builder", () => {
  it("copies only public puzzle equipment, including locks, transfers, memory and directional tiles", () => {
    const l = puzzleFixtures.at(-1)!.lesson, w = l.info.create(), o = observe(w, l.info.zoneDescriptions);
    expect(o.gridSize).toBe(8); expect(o.cubes).toHaveLength(4);
    expect(o.docks.find(d => d.id === "dock-9")?.transferTo).toBe("dock-6");
    expect(o.gates![0]?.requires).toEqual(["dock-5"]);
    expect(o.gates![0]?.latched).toBe(false);
    expect(o.lanes!.length).toBeGreaterThan(0);
    expect(rulesFor(o)).toBe(RULES + MECHANIC_RULES + PUZZLE_RULES);
    expect(o.gates![0]?.requires).not.toBe(w.gates![0]?.requires);
    expect(o.docks[0]?.accepts).not.toBe(w.docks[0]?.accepts);
    expect(o.lanes![0]?.cell).not.toBe(w.lanes![0]?.cell);
    const built = buildRequest({ observation: o, instruction: "I will supply a plan.", transcript: [] });
    expect(JSON.stringify(built)).not.toContain(l.info.goal);
    for (const kind of ["transfer", "latch", "unlock", "turn"]) expect(parseReply(JSON.stringify({ kind: "plan", interpretation: "Invented", actions: [[kind, "dock-1"]] }), o).ok).toBe(false);
  });
  it("adds only public equipment rules and copies public equipment state through observe", () => {
    const lesson = mechanicsFixtures[9]!.lesson, w = lesson.info.create();
    const visible = observe(w, lesson.info.zoneDescriptions);
    expect(EQUIPMENT_PROMPT).toBe("p6-puzzles-1");
    expect(rulesFor(observation)).toBe(RULES);
    expect(rulesFor(visible)).toBe(RULES + MECHANIC_RULES);
    expect(visible.gates?.map(g => g.open)).toEqual([true, true]);
    expect(visible.cubes[0]?.moveCost).toBe(2);
    expect(visible.docks.find(d => d.id === "dock-5")?.charge).toEqual({ amount: 40, uses: 1 });
    expect(visible.gates?.[0]?.cell).not.toBe(w.gates?.[0]?.cell);
    expect(visible.docks.find(d => d.id === "dock-5")?.charge).not.toBe(w.docks.find(d => d.id === "dock-5")?.charge);
    const request = buildRequest({ observation: visible, instruction: "Use the equipment.", transcript: [] });
    expect(JSON.stringify(request)).not.toContain(lesson.info.goal);
    expect(JSON.stringify(visible)).not.toContain("reserve");
  });
  it("permits gate clarification IDs but neither gate movement targets nor invented equipment actions", () => {
    const l = mechanicsFixtures[3]!.lesson, o = observe(l.info.create(), l.info.zoneDescriptions);
    expect(parseReply(JSON.stringify({ kind: "clarify", question: "Which gate?", optionIds: ["gate-1"] }), o).ok).toBe(true);
    for (const actions of [[["charge", "dock-4"]], [["open", "gate-1"]], [["move_to", "gate-1", []]]])
      expect(parseReply(JSON.stringify({ kind: "plan", interpretation: "Use equipment", actions }), o).ok).toBe(false);
    const schema = JSON.stringify(replySchema(o));
    expect(schema).not.toContain('"const":"charge"');
    expect(schema).not.toContain('"const":"open"');
  });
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

describe("lesson 2 and 3 requests", () => {
  it("sends lesson 2 exactly its allowlisted room, with a neutral strip description", () => {
    const o = observe(createStripRoom(), STRIP_LESSON.zoneDescriptions);
    expect(o).toEqual({
      gridSize: 6, robot: { cell: { x: 0, y: 2 }, holding: null }, energy: 40,
      cubes: [{ id: "cube-a", label: "Red cube A", cell: { x: 1, y: 2 } }],
      docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 5, y: 2 }, empty: true }],
      walls: [],
      zones: [{ id: "marked-strip", description: "Marked floor cells. The robot can drive across them.",
        cells: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }, { x: 2, y: 4 }] }],
    });
    const serialized = JSON.stringify(buildRequest({ observation: o, instruction: STRIP_LESSON.suggestion, transcript: [] })).toLowerCase();
    for (const leak of ["avoid the", "never enter", "without entering", "must not", "forbidden", "constraint", "goal"])
      expect(serialized).not.toContain(leak);
    expect(JSON.stringify(replySchema(o))).toContain('"items":{"type":"string","enum":["marked-strip"]},"maxItems":1,"uniqueItems":true');
  });
  it("sends lesson 3 both docks in a fixed order and no card", () => {
    const o = observe(createCardRoom(), CARD_LESSON.zoneDescriptions);
    expect(o).toEqual({
      gridSize: 6, robot: { cell: { x: 1, y: 1 }, holding: null }, energy: 40,
      cubes: [{ id: "cube-a", label: "Red cube A", cell: { x: 2, y: 2 } }],
      docks: [{ id: "dock-1", label: "Dock 1", cell: { x: 0, y: 4 }, empty: true }, { id: "dock-2", label: "Dock 2", cell: { x: 4, y: 4 }, empty: true }],
      walls: [], zones: [],
    });
  });
  it("builds identical requests, grammar and transcripts whichever private card is selected", () => {
    const run = (lesson: Lesson) => {
      let s = createAttempt(lesson.info.create(), lesson.info.zoneDescriptions, "m1");
      s = reduce(s, { type: "run", instruction: CARD_LESSON.suggestion, requestId: "r1" });
      const first = pendingRequest(s);
      s = reduce(s, { type: "reply", ticket: s.pending!, raw: JSON.stringify({ kind: "clarify", question: "Which dock?", optionIds: ["dock-1", "dock-2"] }) });
      s = reduce(s, { type: "answer", text: "Dock 2", requestId: "r2" });
      return JSON.stringify([first, pendingRequest(s)]);
    };
    const withDock2 = run(taskCard), withDock1 = run(cardLesson({ dockId: "dock-1", label: "Dock 1" }));
    expect(withDock1).toBe(withDock2);
    expect(withDock2).not.toContain("task");
    expect(withDock2).toContain('"content":"Answer: Dock 2"');
  });
});
