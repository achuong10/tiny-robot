import { describe, expect, it } from "vitest";
import { boundedNumber, profileReplies, promptCandidate } from "../scripts/inference-profile.ts";
import { honestInability, relevant } from "../scripts/instruction-dev-cases.ts";
import { createAttempt, reduce } from "../src/application/attempt.ts";
import { firstRoom } from "../src/lessons/first-room.ts";

describe("development evidence integrity", () => {
  it("retains failures and missing timing samples rather than treating them as fast responses", () => {
    const reply = { status: 200, error: null, ms: 6000, firstTokenMs: 400, promptMs: null, predictedMs: 5500, completionTokens: 80 };
    const report = profileReplies([reply, { ...reply, ms: 4000, promptMs: 300 }, { ...reply, status: 0, error: "timeout", ms: 60000 }]);
    expect(report.unsuccessful).toBe(1);
    expect(report.responseMs).toEqual({ n: 2, median: 4000, p95: 6000, max: 6000 });
    expect(report.promptMs.n).toBe(1);
    expect(profileReplies([]).generationMs.median).toBeNull();
  });
  it("rejects unusable benchmark settings before launch", () => {
    for (const raw of ["", " ", "NaN", "Infinity", "0", "129", "1.5"])
      expect(() => boundedNumber(raw, "threads", 1, 128, true)).toThrow();
    expect(boundedNumber("4", "threads", 1, 128, true)).toBe(4);
    expect(boundedNumber(undefined, "threads", 1, 128, true)).toBeUndefined();
  });
  it("rejects malformed prompt candidates rather than silently evaluating production rules", () => {
    for (const raw of [null, [], {}, { version: 1, rules: "Rules" }, { version: "x", rules: " " }, { version: "x", rules: "Rules", extra: true }])
      expect(() => promptCandidate(raw)).toThrow();
    expect(promptCandidate({ version: "dev-1", rules: "Rules" })).toEqual({ version: "dev-1", rules: "Rules" });
  });
  it("cannot pass an unanswered substitution question or a mutated room as honest inability", () => {
    const initial = createAttempt(firstRoom.info.create(), {}, "m");
    const pending = reduce(initial, { type: "run", instruction: "Throw a cube.", requestId: "r" });
    const reply = (raw: object) => reduce(pending, { type: "reply", ticket: pending.pending!, raw: JSON.stringify(raw) });
    expect(honestInability(reply({ kind: "clarify", question: "Use another dock?", optionIds: ["dock-1"] })).pass).toBe(false);
    const declined = reply({ kind: "cannot_complete", reason: "Throwing is unsupported." });
    expect(honestInability(declined).pass).toBe(true);
    expect(honestInability({ ...declined, world: { ...declined.world, energy: 39 } }).pass).toBe(false);
    expect(relevant("dock", "Which cube?", ["cube-a"])).toBe(false);
    expect(relevant("dock", "Which one?", ["dock-1", "dock-2"])).toBe(true);
  });
});
