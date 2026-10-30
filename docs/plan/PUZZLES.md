# Puzzle campaign: levels 31–100

Alex requested seventy varied levels with increasing difficulty, less guidance
and more mechanics. The campaign has seven fixed ten-level chapters. It uses
the existing local model, three validated actions and deterministic simulator.
Every puzzle has a verified authored solution. Fixed rows build deterministic
layouts; there is no random level generation, automatic solver, hidden scripted
player, unlock requirement or new native command.

## Progression and assistance

| Levels | Chapter | Focus | Optional clues per puzzle |
| --- | --- | --- | --- |
| 31–40 | Keyworks | Keyed sockets, temporary space, rotations and charging buffers | 3 |
| 41–50 | Memory and signals | Permanent activation, simultaneous plate signals, releasing operators | 2 |
| 51–55 | Transfer works | Blocked receivers, remote keys, return channels | 2 |
| 56–60 | Transfer works | Transfers combined with charging and memory | 1 |
| 61–70 | Traffic lab | Directional entry and different return routes | 1 |
| 71–75 | Relay chains | Combined signals and arrival effects; fourth operator introduced | 1 |
| 76–80 | Relay chains | Four-cube staging and linked relays | 0 |
| 81–90 | Conservation lab | Smaller resource margins, heavy return trips and restricted routes | 0 |
| 91–100 | Master vaults | Four operators, two remembered conjunctions, transfers, arrows and reserves | 0 |

Clues are hidden until the player chooses Reveal clue. Their allowance never
increases; the last twenty-five puzzles have none. Selecting another level resets
the revealed list. Clues do not alter scoring or get sent to the model. Automatic
feedback names completed placements, missing requirements and actual execution
errors; it does not print a move sequence. The final objective and factual equipment
rulebook remain available at every level. Hiding rules or destinations is not the
source of difficulty. New instructions are always player-written.

Difficulty grows through interacting constraints, temporary storage dependencies,
6×6–8×8 layouts, four labeled cubes and progressively smaller energy slack.
The first chapter's witnesses use four or five carry stages; the final chapter's
use eight or nine. These are feasibility witnesses, not proven minimum solutions
or claims of a validated human difficulty curve. Learner testing remains open.

## New mechanics

- **Keyed sockets:** accepts lists restrict new placements by cube ID. A cube
  already parked on the wrong socket can be removed. Source and receiver keys
  both apply to transfers. A rejected placement spends no energy.
- **Memory gates:** a gate marked L permanently remembers activation. Once its
  required plates have been occupied together, the operators may leave. Reset
  restores the initial memory state.
- **Conjunction gates:** & means the primary plate AND every additional linked
  plate must be occupied simultaneously. A non-memory conjunction closes when
  any operator leaves; a memory conjunction stays open after activation.
- **Transfer docks:** a sender marked T sends a newly placed cube directly to
  its linked receiver for the usual one placement energy. The robot stays beside
  the sender. Both ends must be empty and accept the cube. The receiver's plate
  or finite charger can activate on arrival. Transfers are atomic and do not
  chain; failed transfers leave all state unchanged. A transferred cube must be
  retrieved from its actual receiver. Initial occupancy alone does not transfer.
- **Directional floor:** arrows constrain entry direction into that cell. Exit
  direction is unrestricted. BFS honors these physical restrictions automatically;
  the player still must communicate soft quiet-patch avoidance on every move.

Earlier heavy carrying, finite charging and plate gates combine with these rules.
Only move_to, pick_up and place exist. A cube can occupy a normal, keyed, plate,
charger or receiving dock; one cube is carried at a time. The fourth cube is green
with a D symbol, never identified by color alone. All other docks must finish empty
where the objective says so. Memory activation, actual charger use, route history,
final placements and energy reserves are independently evaluated.

## Authoring and verification

The catalog and layout builders are fixed source data. Source puzzle tuning stores
only numerical starting energy and explicit directional tiles. The developer-only
authoring command is node scripts/author-puzzles.ts. It runs independently authored
carry-stage witnesses through the production simulator before writing static tuning.
Starting energy covers every prefix before a recharge and the final reserve, plus
a decreasing cushion. The final five witnesses have zero extra starting-energy
cushion. This is not an optimality proof. Gameplay does not import witnesses.

The fixture command and regression suite exercise every puzzle, intermediate
saved/replayed turns, comparison reconstruction, resource requirements, withheld
private data, transfer animation poses and reset behavior. The inference development
set labels all seventy staged feasibility cases separately from fourteen goal-only
challenges. The latter get at most four turns and stop when the objective is met;
their failures remain failures. Neither set establishes learner acceptance or model
release qualification. Old levels and saved pair recordings keep their identities;
new exact comparisons require a fresh p6-puzzles-1 turn. Recent turn history also
respects the unchanged native four-megabyte storage limit.

## Complete level index

The stage count is the authored witness's number of carry sequences, not turns,
optimal actions or a required order exposed by the game. A turn may contain up to
twelve actions, so players may combine several stages. Energy is the starting
amount; the goal names required finite charging stops and reserves.

| Level | Puzzle | Board | Start energy | Clues | Witness stages | Objective |
| --- | --- | --- | --- | --- | --- | --- |
| 31 | The wrong socket | 6×6 | 57 | 3 | 4 | A → Dock 2; B → Dock 1; C → Dock 8. All other docks empty. |
| 32 | Opposite corners | 6×6 | 61 | 3 | 4 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. |
| 33 | The third wheel | 6×6 | 62 | 3 | 4 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. |
| 34 | Counter-rotation | 6×6 | 55 | 3 | 4 | A → Dock 8; B → Dock 1; C → Dock 2. All other docks empty. |
| 35 | A blue-sized gap | 7×7 | 73 | 3 | 4 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. |
| 36 | The last free socket | 7×7 | 67 | 3 | 4 | A → Dock 8; B → Dock 1; C → Dock 2. All other docks empty. |
| 37 | Weight in the balance | 7×7 | 57 | 3 | 4 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Use each charger at Docks 7. |
| 38 | Two useful detours | 7×7 | 56 | 3 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Use each charger at Docks 7, 6. |
| 39 | The outer circuit | 8×8 | 50 | 3 | 5 | A → Dock 8; B → Dock 1; C → Dock 2. All other docks empty. Use each charger at Docks 7, 6. |
| 40 | A place for everything | 8×8 | 43 | 3 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Use each charger at Docks 7, 6. |
| 41 | A gate that remembers | 6×6 | 65 | 2 | 4 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. |
| 42 | Two signals, one door | 6×6 | 31 | 2 | 3 | A → Dock 1; B → Dock 3; C → Dock 5. All other docks empty. |
| 43 | Borrowed power | 7×7 | 53 | 2 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5. |
| 44 | Shared current | 7×7 | 23 | 2 | 3 | A → Dock 1; B → Dock 3; C → Dock 5. All other docks empty. Use each charger at Docks 5. |
| 45 | Memory under load | 7×7 | 34 | 2 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. |
| 46 | Release both operators | 7×7 | 80 | 2 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. |
| 47 | The stored signal | 8×8 | 72 | 2 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5. |
| 48 | The long way back | 8×8 | 54 | 2 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. |
| 49 | Double release | 8×8 | 56 | 2 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. |
| 50 | After the lights go out | 8×8 | 47 | 2 | 6 | A → Dock 2; B → Dock 1; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. |
| 51 | Someone at the other end | 6×6 | 36 | 2 | 3 | A → Dock 1; B → Dock 3; C → Dock 2. All other docks empty. Keep at least 1 energy. |
| 52 | Send the key | 6×6 | 43 | 2 | 3 | A → Dock 1; B → Dock 3; C → Dock 8. All other docks empty. Keep at least 1 energy. |
| 53 | Power on arrival | 7×7 | 41 | 2 | 3 | A → Dock 1; B → Dock 3; C → Dock 2. All other docks empty. Use each charger at Docks 1. Keep at least 1 energy. |
| 54 | Leave the sender behind | 7×7 | 55 | 2 | 4 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Keep at least 1 energy. |
| 55 | The return channel | 7×7 | 66 | 2 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Keep at least 1 energy. |
| 56 | Freight without the trip | 8×8 | 52 | 1 | 4 | A → Dock 1; B → Dock 8; C → Dock 2. All other docks empty. Activate memory Gate 1. Use each charger at Docks 1. Keep at least 1 energy. |
| 57 | Two receivers | 8×8 | 36 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 3, 2. Keep at least 1 energy. |
| 58 | A charged exchange | 8×8 | 55 | 1 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Keep at least 1 energy. |
| 59 | Power from two sides | 8×8 | 56 | 1 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 6, 8. Keep at least 1 energy. |
| 60 | Nothing stays at the sender | 8×8 | 47 | 1 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Keep at least 1 energy. |
| 61 | Follow the floor | 7×7 | 58 | 1 | 4 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Keep at least 2 energy. |
| 62 | Against the current | 7×7 | 63 | 1 | 4 | A → Dock 8; B → Dock 1; C → Dock 2. All other docks empty. Keep at least 2 energy. |
| 63 | A one-way memory | 7×7 | 69 | 1 | 4 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Keep at least 2 energy. |
| 64 | Cross traffic | 7×7 | 41 | 1 | 3 | A → Dock 1; B → Dock 3; C → Dock 2. All other docks empty. Keep at least 2 energy. |
| 65 | Signals at the junction | 8×8 | 75 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Keep at least 2 energy. |
| 66 | Return through the junction | 8×8 | 43 | 1 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Keep at least 2 energy. |
| 67 | Heavy traffic | 8×8 | 59 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 8. Keep at least 2 energy. |
| 68 | Every detour counts | 8×8 | 58 | 1 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Use each charger at Docks 7, 6. Keep at least 2 energy. |
| 69 | Arrival lane | 8×8 | 39 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 3, 2. Keep at least 2 energy. |
| 70 | The final junction | 8×8 | 51 | 1 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 6, 8. Keep at least 2 energy. |
| 71 | Crossed signals | 8×8 | 59 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 8. Keep at least 3 energy. |
| 72 | Release and return | 8×8 | 50 | 1 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. Keep at least 3 energy. |
| 73 | Exchange at the boundary | 8×8 | 50 | 1 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Keep at least 3 energy. |
| 74 | A chain of arrivals | 8×8 | 40 | 1 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 3, 2. Keep at least 3 energy. |
| 75 | The fourth operator | 8×8 | 68 | 1 | 8 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6. Keep at least 3 energy. |
| 76 | Weighted decisions | 8×8 | 73 | 0 | 8 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6. Keep at least 3 energy. |
| 77 | Keep something in reserve | 8×8 | 53 | 0 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 6, 8. Keep at least 3 energy. |
| 78 | An operator in transit | 8×8 | 71 | 0 | 8 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6. Keep at least 3 energy. |
| 79 | The quiet exchange | 8×8 | 57 | 0 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Never enter quiet-patch. Keep at least 3 energy. |
| 80 | The workshop chain | 8×8 | 57 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 3 energy. |
| 81 | Conserve the signal | 8×8 | 75 | 0 | 8 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6. Keep at least 4 energy. |
| 82 | Lean relay | 8×8 | 41 | 0 | 6 | A → Dock 2; B → Dock 1; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 6, 8. Keep at least 4 energy. |
| 83 | No spare current | 8×8 | 51 | 0 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 6. Keep at least 4 energy. |
| 84 | The expensive return | 8×8 | 49 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 4 energy. |
| 85 | Exchange without waste | 8×8 | 57 | 0 | 5 | A → Dock 2; B → Dock 8; C → Dock 1. All other docks empty. Activate memory Gate 1. Use each charger at Docks 5, 8. Keep at least 4 energy. |
| 86 | Quiet power | 8×8 | 47 | 0 | 6 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 6, 8. Never enter quiet-patch. Keep at least 4 energy. |
| 87 | The narrow margin | 8×8 | 58 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 4 energy. |
| 88 | Arrival on reserve | 8×8 | 25 | 0 | 5 | A → Dock 1; B → Dock 2; C → Dock 8. All other docks empty. Activate memory Gate 1. Use each charger at Docks 3, 2. Never enter quiet-patch. Keep at least 4 energy. |
| 89 | Reverse the account | 8×8 | 51 | 0 | 9 | A → Dock 2; B → Dock 1; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 4 energy. |
| 90 | Balance the ledger | 8×8 | 50 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 4 energy. |
| 91 | First seal | 8×8 | 67 | 0 | 8 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6. Keep at least 6 energy. |
| 92 | Second seal | 8×8 | 55 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 6 energy. |
| 93 | Cargo beyond the locks | 8×8 | 77 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 6 energy. |
| 94 | Silence at the locks | 8×8 | 53 | 0 | 9 | A → Dock 1; B → Dock 2; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 6 energy. |
| 95 | New operators | 8×8 | 49 | 0 | 9 | A → Dock 1; C → Dock 2; D → Dock 8; B → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 6 energy. |
| 96 | The long retrieval | 8×8 | 82 | 0 | 9 | A → Dock 1; C → Dock 2; D → Dock 8; B → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 6 energy. |
| 97 | Another side of the lock | 8×8 | 75 | 0 | 9 | A → Dock 2; D → Dock 1; B → Dock 8; C → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Keep at least 6 energy. |
| 98 | No borrowed answers | 8×8 | 50 | 0 | 9 | A → Dock 1; D → Dock 2; B → Dock 8; C → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 6 energy. |
| 99 | One last reserve | 8×8 | 71 | 0 | 9 | A → Dock 2; B → Dock 1; C → Dock 8; D → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 6 energy. |
| 100 | The hundredth room | 8×8 | 78 | 0 | 9 | A → Dock 2; D → Dock 1; B → Dock 8; C → Dock 7. All other docks empty. Activate both memory gates. Use each charger at Docks 5, 6, 10. Never enter quiet-patch. Keep at least 6 energy. |
