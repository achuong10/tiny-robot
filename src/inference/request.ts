import type { Observation } from "../lessons/observation.ts";
import { compactGrammar, LIMITS, PROTOCOL_VERSION, replySchema } from "./contract.ts";
import type { Reply } from "./contract.ts";

// p1-dev-1: initial rules. p1-dev-2 (declared after the p1-dev-1 smoke run):
// states the four-action carry sequence and asks instead of guessing when a
// reference matches more than one cube or dock. p1-dev-3 (compact single-line
// JSON, interpretation of at most 12 words) was tested on Gemma 4 and
// rejected: it halved CPU latency but left plans after a clarification
// incomplete. See docs/verification.md.
export const PROMPT_VERSION = "p1-dev-2";

// Generic behavior rules shared by every lesson. No lesson goal or answer.
export const RULES = `You control a small robot in a square grid room. You receive the room state and a person's instruction. Reply with exactly one JSON object.

Coordinates: x is the column and y is the row, both starting at 0. The robot moves one cell at a time north, south, east or west, never diagonally, and cannot enter walls or cells holding a cube.

Actions you may propose:
- move_to {targetId, avoidZoneIds}: walk to a free cell next to the target cube or dock. The game chooses the shortest legal route and avoids the listed zone IDs during this move only. Use [] when no zone must be avoided.
- pick_up {objectId}: pick up a cube next to the robot. The robot carries at most one cube.
- place {destinationId}: put the carried cube on an empty dock next to the robot.
Each movement step costs 1 energy. pick_up and place cost 1 energy each. The robot cannot stack, push or throw cubes.
Each action starts where the previous one ended. To carry a cube to a dock, use four actions in order: move_to the cube, pick_up that cube, move_to the dock, place on that dock.

Reply with one of:
- {"kind":"plan","interpretation":"...","actions":[...]} when you can do what was asked.
- {"kind":"clarify","question":"...","optionIds":[...]} when information you need is missing, including when the instruction could mean more than one cube or dock. Ask instead of guessing. Ask one short question. optionIds may list visible IDs the person could choose from, or be empty.
- {"kind":"cannot_complete","reason":"..."} when the request needs something the robot cannot do or that is not in the room.
Use only IDs from the room state. Keep each text field under ${LIMITS.text} characters.`;

export type Exchange = Readonly<{ question: string; optionIds: readonly string[]; answer: string }>;
export type Message = Readonly<{ role: "system" | "user" | "assistant"; content: string }>;
export type ModelRequest = Readonly<{
  protocol: string; promptVersion: string; messages: readonly Message[];
  schema: object; grammar: string; maxOutputTokens: number; // the runtime is constrained by grammar
}>;
export type RequestInput = Readonly<{ observation: Observation; instruction: string; transcript: readonly Exchange[] }>;

const length = (s: string): number => [...s].length;

// Builds the complete model input from an explicit allowlist: generic rules,
// the permitted observation, the player's words and the visible transcript.
export function buildRequest(input: RequestInput): Readonly<{ ok: true; request: ModelRequest }> | Readonly<{ ok: false; error: string }> {
  const instruction = input.instruction.trim();
  if (instruction.length === 0) return { ok: false, error: "Write an instruction first." };
  if (length(instruction) > LIMITS.instruction) return { ok: false, error: `Instructions are limited to ${LIMITS.instruction} characters.` };
  if (input.transcript.length > LIMITS.rounds) return { ok: false, error: `Only ${LIMITS.rounds} question rounds are allowed.` };
  const messages: Message[] = [
    { role: "system", content: RULES },
    { role: "user", content: `Room state:\n${JSON.stringify(input.observation)}\n\nInstruction: ${instruction}` },
  ];
  for (const exchange of input.transcript) {
    const answer = exchange.answer.trim();
    if (answer.length === 0 || length(answer) > LIMITS.instruction) return { ok: false, error: "Each reply must be 1-1000 characters." };
    const asked: Reply = { kind: "clarify", question: exchange.question, optionIds: exchange.optionIds };
    messages.push({ role: "assistant", content: JSON.stringify(asked) }, { role: "user", content: `Answer: ${answer}` });
  }
  const schema = replySchema(input.observation);
  return { ok: true, request: {
    protocol: PROTOCOL_VERSION, promptVersion: PROMPT_VERSION, messages,
    schema, grammar: compactGrammar(schema), maxOutputTokens: LIMITS.outputTokens,
  } };
}
