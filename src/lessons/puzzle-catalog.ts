export type PuzzlePattern = "swap" | "cycle" | "latch" | "and" | "transfer" | "remote" | "exchange" | "traffic" | "relay" | "vault";
export type PuzzleRow = Readonly<{ id: string; title: string; pattern: PuzzlePattern; size: 6 | 7 | 8; variant: number;
  reverse?: boolean; pivot?: "a" | "b" | "c"; heavy?: boolean; charged?: boolean; detour?: boolean; latch?: boolean;
  traffic?: boolean; ports?: boolean; avoid?: boolean; rightCargo?: boolean; roleShift?: number; extraHeavy?: boolean }>;
const p = (id: string, title: string, pattern: PuzzlePattern, size: 6 | 7 | 8, variant: number, extra: Partial<PuzzleRow> = {}): PuzzleRow =>
  ({ id: `puzzle-${id}`, title, pattern, size, variant, ...extra });

export const PUZZLE_CHAPTERS = ["Keyworks", "Memory and signals", "Transfer works", "Traffic lab", "Relay chains", "Conservation lab", "Master vaults"] as const;
// Fixed authored configurations, not randomly generated at play time. IDs are
// stable save keys. Layout, resource and assistance variation are independent.
export const PUZZLE_ROWS: readonly PuzzleRow[] = [
  p("first-socket", "The wrong socket", "swap", 6, 0),
  p("reverse-sockets", "Opposite corners", "swap", 6, 1, { reverse: true, pivot: "b" }),
  p("third-wheel", "The third wheel", "cycle", 6, 2),
  p("counter-rotation", "Counter-rotation", "cycle", 6, 3, { reverse: true }),
  p("blue-buffer", "A blue-sized gap", "cycle", 7, 4, { pivot: "b" }),
  p("yellow-buffer", "The last free socket", "cycle", 7, 5, { pivot: "c", reverse: true }),
  p("weighted-swap", "Weight in the balance", "cycle", 7, 6, { heavy: true, charged: true }),
  p("two-buffers", "Two useful detours", "cycle", 7, 7, { charged: true, detour: true, pivot: "b" }),
  p("outer-circuit", "The outer circuit", "cycle", 8, 8, { heavy: true, charged: true, detour: true, reverse: true }),
  p("socket-master", "A place for everything", "cycle", 8, 9, { heavy: true, charged: true, detour: true, pivot: "c" }),

  p("first-memory", "A gate that remembers", "latch", 6, 0),
  p("two-signals", "Two signals, one door", "and", 6, 1),
  p("borrowed-key", "Borrowed power", "latch", 7, 2, { charged: true }),
  p("shared-current", "Shared current", "and", 7, 3, { charged: true }),
  p("heavy-memory", "Memory under load", "latch", 7, 4, { heavy: true, charged: true, detour: true }),
  p("release-both", "Release both operators", "and", 7, 5, { latch: true }),
  p("stored-signal", "The stored signal", "and", 8, 6, { latch: true, heavy: true, charged: true }),
  p("long-memory", "The long way back", "latch", 8, 7, { heavy: true, charged: true, detour: true }),
  p("double-release", "Double release", "and", 8, 8, { latch: true, charged: true, detour: true }),
  p("signal-master", "After the lights go out", "and", 8, 9, { latch: true, heavy: true, charged: true, detour: true, reverse: true }),

  p("blocked-receiver", "Someone at the other end", "transfer", 6, 0),
  p("remote-key", "Send the key", "remote", 6, 1),
  p("arrival-charge", "Power on arrival", "transfer", 7, 2, { charged: true }),
  p("remote-memory", "Leave the sender behind", "remote", 7, 3, { latch: true }),
  p("return-channel", "The return channel", "exchange", 7, 4),
  p("heavy-transfer", "Freight without the trip", "transfer", 8, 5, { latch: true, heavy: true, charged: true }),
  p("two-receivers", "Two receivers", "remote", 8, 6, { latch: true, ports: true, charged: true }),
  p("exchange-charge", "A charged exchange", "exchange", 8, 7, { heavy: true, charged: true }),
  p("remote-conjunction", "Power from two sides", "relay", 8, 8, { charged: true, detour: true }),
  p("transfer-master", "Nothing stays at the sender", "exchange", 8, 9, { heavy: true, charged: true }),

  p("first-arrows", "Follow the floor", "traffic", 7, 0, { traffic: true }),
  p("reverse-traffic", "Against the current", "traffic", 7, 1, { traffic: true, reverse: true }),
  p("one-way-memory", "A one-way memory", "latch", 7, 2, { traffic: true }),
  p("cross-traffic", "Cross traffic", "transfer", 7, 3, { traffic: true }),
  p("signal-traffic", "Signals at the junction", "and", 8, 4, { latch: true, traffic: true }),
  p("return-traffic", "Return through the junction", "exchange", 8, 5, { traffic: true, charged: true }),
  p("heavy-traffic", "Heavy traffic", "relay", 8, 6, { traffic: true, heavy: true, charged: true }),
  p("traffic-budget", "Every detour counts", "traffic", 8, 7, { traffic: true, heavy: true, charged: true, detour: true }),
  p("remote-traffic", "Arrival lane", "remote", 8, 8, { traffic: true, latch: true, ports: true, charged: true }),
  p("traffic-master", "The final junction", "relay", 8, 9, { traffic: true, heavy: true, charged: true, detour: true }),

  p("relay-opening", "Crossed signals", "relay", 8, 0, { traffic: true, heavy: true, charged: true }),
  p("relay-release", "Release and return", "and", 8, 1, { latch: true, traffic: true, heavy: true, charged: true, detour: true }),
  p("relay-exchange", "Exchange at the boundary", "exchange", 8, 2, { traffic: true, heavy: true, charged: true }),
  p("remote-chain", "A chain of arrivals", "remote", 8, 3, { traffic: true, latch: true, ports: true, heavy: true, charged: true }),
  p("fourth-operator", "The fourth operator", "vault", 8, 0, { charged: true }),
  p("weighted-vault", "Weighted decisions", "vault", 8, 1, { heavy: true, charged: true }),
  p("relay-reserve", "Keep something in reserve", "relay", 8, 4, { traffic: true, heavy: true, charged: true, detour: true }),
  p("vault-transfer", "An operator in transit", "vault", 8, 2, { heavy: true, charged: true, ports: true }),
  p("restricted-exchange", "The quiet exchange", "exchange", 8, 6, { traffic: true, heavy: true, charged: true, avoid: true }),
  p("relay-master", "The workshop chain", "vault", 8, 3, { heavy: true, charged: true, ports: true, detour: true }),

  p("conserve-memory", "Conserve the signal", "vault", 8, 4, { heavy: true, charged: true, traffic: true }),
  p("conserve-relay", "Lean relay", "relay", 8, 5, { heavy: true, charged: true, detour: true, traffic: true, reverse: true }),
  p("conserve-plates", "No spare current", "and", 8, 0, { heavy: true, charged: true, detour: true, latch: true, traffic: true }),
  p("conserve-transit", "The expensive return", "vault", 8, 5, { heavy: true, charged: true, ports: true, detour: true }),
  p("conserve-exchange", "Exchange without waste", "exchange", 8, 0, { heavy: true, charged: true, traffic: true }),
  p("conserve-quiet", "Quiet power", "relay", 8, 1, { heavy: true, charged: true, detour: true, traffic: true, avoid: true }),
  p("conserve-vault", "The narrow margin", "vault", 8, 6, { heavy: true, charged: true, ports: true, detour: true, avoid: true }),
  p("conserve-arrival", "Arrival on reserve", "remote", 8, 0, { heavy: true, charged: true, latch: true, ports: true, traffic: true, avoid: true }),
  p("conserve-reversal", "Reverse the account", "vault", 8, 7, { heavy: true, charged: true, ports: true, detour: true, reverse: true }),
  p("conserve-master", "Balance the ledger", "vault", 8, 8, { heavy: true, charged: true, ports: true, detour: true, traffic: true, avoid: true }),

  p("vault-one", "First seal", "vault", 8, 10, { heavy: true, charged: true, ports: true, traffic: true }),
  p("vault-two", "Second seal", "vault", 8, 11, { heavy: true, charged: true, ports: true, detour: true, traffic: true }),
  p("vault-three", "Cargo beyond the locks", "vault", 8, 12, { heavy: true, charged: true, ports: true, detour: true, rightCargo: true }),
  p("vault-four", "Silence at the locks", "vault", 8, 13, { heavy: true, charged: true, ports: true, detour: true, traffic: true, avoid: true }),
  p("vault-five", "New operators", "vault", 8, 14, { heavy: true, charged: true, ports: true, detour: true, traffic: true, roleShift: 1 }),
  p("vault-six", "The long retrieval", "vault", 8, 15, { heavy: true, charged: true, ports: true, detour: true, traffic: true, rightCargo: true, roleShift: 1 }),
  p("vault-seven", "Another side of the lock", "vault", 8, 16, { heavy: true, charged: true, ports: true, detour: true, traffic: true, rightCargo: true, reverse: true, roleShift: 2 }),
  p("vault-eight", "No borrowed answers", "vault", 8, 17, { heavy: true, charged: true, ports: true, detour: true, traffic: true, avoid: true, roleShift: 2 }),
  p("vault-nine", "One last reserve", "vault", 8, 18, { heavy: true, charged: true, ports: true, detour: true, traffic: true, avoid: true, rightCargo: true, reverse: true }),
  p("hundred", "The hundredth room", "vault", 8, 19, { heavy: true, extraHeavy: true, charged: true, ports: true, detour: true, traffic: true, avoid: true, rightCargo: true, reverse: true, roleShift: 2 }),
];
