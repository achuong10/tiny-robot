import type { Action } from "../domain/world.ts";
import type { Observation } from "../lessons/observation.ts";

// Untrusted model output enters the game only through parseReply. TypeScript
// types describe the result; this code is the actual boundary.

export const PROTOCOL_VERSION = "tiny-robot-reply/1";
export const LIMITS = Object.freeze({
  actions: 12, text: 240, options: 4, instruction: 1000, rounds: 3,
  outputTokens: 768, contextTokens: 4096, replyBytes: 8192,
});

export type Reply =
  | Readonly<{ kind: "plan"; interpretation: string; actions: readonly Action[] }>
  | Readonly<{ kind: "clarify"; question: string; optionIds: readonly string[] }>
  | Readonly<{ kind: "cannot_complete"; reason: string }>;
export type ParseResult = Readonly<{ ok: true; reply: Reply }> | Readonly<{ ok: false; error: string }>;

class Invalid extends Error {}
function fail(message: string): never { throw new Invalid(message); }

const record = (value: unknown, where: string, keys: readonly string[]): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return fail(`${where} must be an object.`);
  const actual = Object.keys(value);
  const extra = actual.filter(k => !keys.includes(k)), missing = keys.filter(k => !actual.includes(k));
  if (extra.length > 0) fail(`${where} has unknown field ${extra[0]}.`);
  if (missing.length > 0) fail(`${where} is missing ${missing[0]}.`);
  return value as Record<string, unknown>;
};

// Plain text only: rendered as text, never markup. Newlines allowed, other
// control characters rejected.
const text = (value: unknown, where: string): string => {
  if (typeof value !== "string") return fail(`${where} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length === 0) fail(`${where} is empty.`);
  if ([...trimmed].length > LIMITS.text) fail(`${where} exceeds ${LIMITS.text} characters.`);
  if (/[\u0000-\u0009\u000B-\u001F\u007F]/.test(trimmed)) fail(`${where} contains control characters.`);
  return trimmed;
};

const id = (value: unknown, where: string, allowed: readonly string[]): string => {
  if (typeof value !== "string") return fail(`${where} must be an ID.`);
  if (!allowed.includes(value)) fail(`${where} is not a known ID: ${JSON.stringify(value).slice(0, 40)}.`);
  return value;
};

const ids = (value: unknown, where: string, allowed: readonly string[], max: number): string[] => {
  if (!Array.isArray(value)) return fail(`${where} must be a list.`);
  const result = value.map((v, i) => id(v, `${where}[${i}]`, allowed));
  if (result.length > max) fail(`${where} lists more than ${max} IDs.`);
  if (new Set(result).size !== result.length) fail(`${where} repeats an ID.`);
  return result;
};

const known = (o: Observation) => {
  const cubes = o.cubes.map(c => c.id), docks = o.docks.map(d => d.id), zones = o.zones.map(z => z.id);
  return { cubes, docks, zones, targets: [...cubes, ...docks], visible: [...cubes, ...docks, ...zones] };
};

function action(value: unknown, where: string, k: ReturnType<typeof known>): Action {
  const kind = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { kind?: unknown }).kind : undefined;
  if (kind === "move_to") {
    const v = record(value, where, ["kind", "targetId", "avoidZoneIds"]);
    return { kind, targetId: id(v.targetId, `${where}.targetId`, k.targets),
      avoidZoneIds: ids(v.avoidZoneIds, `${where}.avoidZoneIds`, k.zones, k.zones.length) };
  }
  if (kind === "pick_up") {
    const v = record(value, where, ["kind", "objectId"]);
    return { kind, objectId: id(v.objectId, `${where}.objectId`, k.cubes) };
  }
  if (kind === "place") {
    const v = record(value, where, ["kind", "destinationId"]);
    return { kind, destinationId: id(v.destinationId, `${where}.destinationId`, k.docks) };
  }
  return fail(`${where} has an unknown action kind.`);
}

export function parseReply(raw: string, observation: Observation): ParseResult {
  try {
    if (new TextEncoder().encode(raw).length > LIMITS.replyBytes) fail("Reply is oversized.");
    let value: unknown;
    try { value = JSON.parse(raw); } catch { fail("Reply is not complete JSON."); }
    const kind = typeof value === "object" && value !== null && !Array.isArray(value) ? (value as { kind?: unknown }).kind : undefined;
    const k = known(observation);
    if (kind === "plan") {
      const v = record(value, "Reply", ["kind", "interpretation", "actions"]);
      if (!Array.isArray(v.actions)) fail("Reply actions must be a list.");
      const list = v.actions as unknown[];
      if (list.length < 1 || list.length > LIMITS.actions) fail(`Reply must contain 1-${LIMITS.actions} actions.`);
      return { ok: true, reply: { kind, interpretation: text(v.interpretation, "Interpretation"),
        actions: list.map((a, i) => action(a, `Action ${i + 1}`, k)) } };
    }
    if (kind === "clarify") {
      const v = record(value, "Reply", ["kind", "question", "optionIds"]);
      return { ok: true, reply: { kind, question: text(v.question, "Question"),
        optionIds: ids(v.optionIds, "Option IDs", k.visible, LIMITS.options) } };
    }
    if (kind === "cannot_complete") {
      const v = record(value, "Reply", ["kind", "reason"]);
      return { ok: true, reply: { kind, reason: text(v.reason, "Reason") } };
    }
    return fail("Reply has an unknown kind.");
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, error: error.message };
    throw error;
  }
}

// JSON Schema describing the reply. Decoding uses compactGrammar(replySchema(...));
// neither is trusted, and parseReply still validates every reply.
export function replySchema(observation: Observation): object {
  const k = known(observation);
  const str = { type: "string", minLength: 1, maxLength: LIMITS.text };
  const idList = (allowed: readonly string[], max: number) => allowed.length === 0
    ? { type: "array", maxItems: 0 }
    : { type: "array", items: { type: "string", enum: allowed }, maxItems: max, uniqueItems: true };
  const object = (properties: Record<string, object>) =>
    ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  return {
    oneOf: [
      object({ kind: { const: "plan" }, interpretation: str, actions: { type: "array", minItems: 1, maxItems: LIMITS.actions, items: { oneOf: [
        object({ kind: { const: "move_to" }, targetId: { type: "string", enum: k.targets }, avoidZoneIds: idList(k.zones, k.zones.length) }),
        object({ kind: { const: "pick_up" }, objectId: { type: "string", enum: k.cubes } }),
        object({ kind: { const: "place" }, destinationId: { type: "string", enum: k.docks } }),
      ] } } }),
      object({ kind: { const: "clarify" }, question: str, optionIds: idList(k.visible, LIMITS.options) }),
      object({ kind: { const: "cannot_complete" }, reason: str }),
    ],
  };
}

// GBNF for the subset of JSON Schema that replySchema uses, with no
// whitespace outside strings. The runtime's own schema conversion allows
// indentation, which Gemma 4 uses and which roughly doubles reply tokens.
// This grammar is the shipped decoding (adopted October 24; see docs/verification.md).
type SchemaNode = Readonly<{
  oneOf?: readonly SchemaNode[]; const?: unknown; enum?: readonly unknown[]; type?: string;
  minLength?: number; maxLength?: number; items?: SchemaNode; minItems?: number; maxItems?: number;
  properties?: Readonly<Record<string, SchemaNode>>;
}>;
const literal = (s: string): string => `"${s.replace(/[\\"]/g, c => `\\${c}`)}"`;
const json = (v: unknown): string => literal(JSON.stringify(v));

export function compactGrammar(schema: object): string {
  const node = (s: SchemaNode): string => {
    if (s.oneOf) return `(${s.oneOf.map(node).join(" | ")})`;
    if ("const" in s) return json(s.const);
    if (s.enum) return `(${s.enum.map(json).join(" | ")})`;
    if (s.type === "string" && s.maxLength !== undefined) return `"\\"" char{${s.minLength ?? 0},${s.maxLength}} "\\""`;
    if (s.type === "array" && s.maxItems === 0) return `"[]"`;
    if (s.type === "array" && s.items && s.maxItems !== undefined) {
      const item = node(s.items), min = s.minItems ?? 0, rest = `("," ${item}){${Math.max(0, min - 1)},${s.maxItems - 1}}`;
      return min > 0 ? `"[" ${item} ${rest} "]"` : `"[" (${item} ${rest})? "]"`;
    }
    if (s.type === "object" && s.properties)
      return `"{" ${Object.entries(s.properties).map(([k, v]) => `${literal(`${JSON.stringify(k)}:`)} ${node(v)}`).join(` "," `)} "}"`;
    throw new Error(`compactGrammar: unsupported schema node ${JSON.stringify(s).slice(0, 80)}`);
  };
  return `root ::= ${node(schema as SchemaNode)}\n` +
    String.raw`char ::= [^"\\\x7F\x00-\x1F] | "\\" (["\\/bfnrt] | "u" [0-9a-fA-F]{4})` + "\n";
}
