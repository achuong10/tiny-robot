# Verification record

Implementation and verification history, October 23-26, 2026. **Current status: Alex fully accepted P3 on October 26; P4 lessons and the private P5 choice/comparison implementation are built and checked on Windows and await Alex's review.** The second model is a comparison candidate, not release qualified. See the dated records below for artifacts and retained evidence limits. Earlier open-gate statements describe their dated checkpoints.

## Environment

Windows 11 Home 10.0.26300, x64; AMD Ryzen 7 7800X3D, approximately 63 GiB RAM; NVIDIA RTX 5070 plus integrated AMD graphics. This is a hardware inventory, not an inference benchmark.

Node 24.14.1, npm 11.11.0, Rust 1.99.1, Visual Studio Build Tools 18 with C++ tools. Exact JavaScript and Rust dependency resolutions are checked in as lockfiles.

## Recorded results

- Strict TypeScript check passed.
- Nine domain tests passed: legal delivery, adjacency, retained partial execution on energy exhaustion, invalid zone, blocked route, legal movement, occupied dock, carrying capacity and determinism/missing target.
- Portable plan links and code fences passed.
- Vite production build passed.
- Tauri Windows release executable built successfully.
- Native launch and control/keyboard check, October 24: **passed after one fix** (details below). Not a hand-operated check: no human-perceived usability claim is made.
- Linux and macOS build, launch and interaction: **untested**.
- P3 lesson 1 loop with real local inference and a private unsigned Windows installer: **built and checked on Windows** (details below). Signing, model qualification, offline-verified play and other platforms: **not done**.

## P0 native window check

Method: the release executable (src-tauri/target/release/tiny-robot.exe) launched with WebView2 remote debugging bound to 127.0.0.1, driven by Chrome DevTools Protocol key and mouse events, plus a desktop screenshot of the window. Computer Use was not enabled in the session. WebView2 runtime: Edge 155.0.4283.62.

- Window opens titled "Tiny Robot" at 1180 by 820 with standard minimize, maximize and close controls; content renders in the native webview.
- Initial state: energy 40, Room ready, Reset room disabled.
- Seven Step activations by Enter key advanced one transition each (energy 39 to 33); the last reported Delivery complete with cube A at Dock 1 (4, 4), cube B at (4, 2), empty hands. Reset room by Space key restored energy 40 and initial positions. Run fixture by mouse click showed the final state directly.
- Tab order: brand link, Run fixture, Step, Reset room when enabled, plan disclosure. Focus outline 3 px solid on each.
- Defect found and fixed: when the activated button disabled itself (Run fixture, the last Step, Reset room), keyboard focus fell to the document body. Focus now moves to Reset room after reaching the end and to Run fixture after reset. Rebuilt executable re-checked: passed.
- Not covered: 200% zoom, high contrast, screen reader announcement, resizing, and any Linux or macOS webview.

## P1 local inference smoke, October 24

Development observations on the machine above, not qualification. Raw JSON reports stay in ignored output/.

Setup: llama.cpp build b11669 (stable v0.7.0) Windows x64 CPU and Vulkan archives; Qwen3-1.7B Q8_0 as Light and Qwen3-4B Q4_K_M as Balanced, from Qwen's official GGUF repositories at pinned revisions. All four artifacts matched their pinned byte length and SHA-256. Server: loopback, per-run key, stripped environment, `--no-webui --offline`, context 4096, one slot, 8 threads (auto). Requests: streamed chat completions constrained by the reply JSON Schema, Qwen3 non-thinking sampling (temperature 0.7, top-p 0.8, top-k 20), seeds 1-3, prompt prefix cache on. Every reply went through the game's attempt reducer and parser. Vulkan used the RTX 5070 (driver 616.92) with all layers offloaded.

Development cases (scripts/p1-dev-cases.ts): clear delivery, ambiguous cube with a scripted answer, impossible stack request, and a continuation case with an authored question, added after the first two runs because no model asked on its own.

Prompt p1-dev-1 was the first version. p1-dev-2 was the one declared revision, made after the p1-dev-1 run: it adds the four-action carry sequence and "ask instead of guessing" when a reference could mean more than one cube or dock. Results, passed of attempted:

| Prompt, mode | Config | Clear | Asked about ambiguous cube | Answered continuation | Declined impossible | Median / p95 reply |
| --- | --- | --- | --- | --- | --- | --- |
| p1-dev-1 | Light CPU | 2/3 | 0/3 | not run | 3/3 | 1.8 / 4.9 s |
| p1-dev-1 | Balanced CPU | 3/3 | 0/3 | not run | 3/3 | 4.7 / 7.6 s |
| p1-dev-1 | Balanced Vulkan | 3/3 | 0/3 | not run | 3/3 | 0.59 / 5.9 s |
| p1-dev-2, two runs | Light CPU | 6/6 | 0/6 | 1/3 | 0/6 | 3.1 / 6.0 s |
| p1-dev-2, two runs | Balanced CPU | 6/6 | 0/6 | 3/3 | 6/6 | 4.9-5.0 / 8.7-8.8 s |
| p1-dev-2, two runs | Balanced Vulkan | 6/6 | 0/6 | 3/3 | 6/6 | 0.57-0.69 / 0.68-0.75 s |
| p1-dev-2, thinking experiment | Light CPU | 3/3 | 0/3 | 3/3 | 0/3 | 53 / 57 s |
| p1-dev-2, thinking experiment | Balanced Vulkan | 3/3 | 3/3 | 3/3 | 3/3 | 6.1 / 18.6 s |

Percentiles are nearest-rank over 9-15 replies per row, wall clock per streamed reply including clarification turns; samples this small show variability, not reliable tails. The p1-dev-1 Vulkan p95 includes a one-time ~5 s first-launch warm-up; later launches did not repeat it. The first request after each launch took 2.6-5.2 s to first token because the prompt prefix was not yet cached.

- Without thinking, neither tier asked about the ambiguous cube in 27 attempts under either prompt. Both tiers picked Red cube A; Balanced always delivered it. A guess fails the clarification criterion even when A arrives.
- Light failures were incomplete or misordered plans (moving to the dock before picking up, or stopping after move_to). Under p1-dev-2 it attempted the impossible stack as a carry plan, stopped by the simulator at the first illegal action after some movement.
- Thinking mode (labeled experiment: `--reasoning on`, 1024-token reasoning budget, Qwen3 thinking sampling) made Balanced on Vulkan pass every case. Its three questions asked which cube and also which dock, although only one dock exists. Its 2.5-18.6 s replies exceed the proposed Balanced targets (median 5 s, p95 12 s). On Light CPU, thinking took 22-57 s per reply, close to the 60 s timeout, and still did not ask.
- Schema: every scored reply parsed (117 of 117). Constrained decoding meant the parser rejected no real output; invalid-output handling rests on parser and reducer tests plus a labeled truncated-reply fixture, which finished as invalid_reply with the world unchanged.
- Security probes passed on every launch: chat without a key or with a wrong key returned 401, /slots without a key 401, web UI 404, /tools 403, POST /props 501. The credential never appeared in server output.
- Cancellation: aborting a streamed request freed the server slot in 31-106 ms. Aborting a non-streamed request did not stop generation (still decoding 10 s later), so the transport must stream.
- Restart: each stopped process exited and released its port. Reload took 0.8-2.5 s, and the clear case passed after restart except once on Light with p1-dev-1. Launching on an occupied or reserved port exited immediately with a bind error.
- Memory: peak working set was 2.4 GiB for Light, 4.8 GiB for Balanced CPU and 3.0 GiB host for Balanced Vulkan, plus roughly 3.0-4.5 GiB whole-GPU memory delta (approximate; shared GPU). Thinking raised the peaks to 4.1 GiB (Light) and 3.8 GiB (Vulkan host).
- Load times (0.8-2.2 s; 5.4 s on the first Vulkan launch) had the model files in OS cache after download. Cold-disk load, 8 GB and 16 GB machines, frame rate during inference and in-app sidecar supervision are unmeasured. Linux and macOS inference are untested.

Against the P1 exit criteria: clear instruction passed on Balanced and on Light with p1-dev-2. Answered continuation passed on Balanced and failed on Light. Cancellation and restart passed. Useful clarification failed on both tiers in the planned non-thinking configuration; only Balanced with thinking on GPU asked, at latency above target. P1 is not complete.

## P1 candidate round 2, October 24

Alex approved four more publisher-owned GGUFs after a survey of newer small models: Gemma 4 E2B-it and E4B-it (Google QAT Q4_0), Granite 4.2 3B (IBM Q4_K_M) and Ministral 3 3B Instruct 2512 (Mistral Q4_K_M), all Apache-2.0 at pinned revisions. All four matched pinned length and SHA-256, and their architectures are in build b11669. Survey exclusions: NVIDIA Nemotron Labs Dory 4B (architecture newer than b11669); LFM2.5-2.6B (always thinks); Qwen3.5 2B/4B (no publisher GGUF, third-party only, not approved); LFM2.5-1.2B (LFM 1.0 license with a $10M revenue cap, not approved).

Same development cases, prompt p1-dev-2, 3 repeats. Each family used its model card's sampling: Gemma 4 temperature 1.0, top-p 0.95, top-k 64; Granite 1.0 and 0.95; Ministral 0.1; Qwen3 unchanged. Off mode used `--reasoning off --reasoning-budget 0`, except Granite (see runtime findings). The Qwen3 rows were re-run with the zero budget and matched the earlier pass pattern.

| Config | Mode | Clear | Asked first | Asked and delivered A | Continuation | Declined impossible | Median / p95 reply | Peak host memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Qwen3 1.7B CPU | off | 3/3 | 0/3 | 0/3 | 1/3 | 0/3 | 4.0 / 7.3 s | 2.4 GiB |
| Qwen3 4B CPU | off | 3/3 | 0/3 | 0/3 | 3/3 | 3/3 | 5.1 / 9.1 s | 4.8 GiB |
| Qwen3 4B Vulkan | off | 3/3 | 0/3 | 0/3 | 3/3 | 3/3 | 0.7 / 1.5 s | 3.0 GiB |
| Gemma 4 E2B CPU | off | 2/3 | 0/3 | 0/3 | 2/3 | 3/3 | 4.3 / 7.9 s | 2.6 GiB |
| Gemma 4 E2B Vulkan | off | 3/3 | 0/3 | 0/3 | 2/3 | 3/3 | 0.9 / 3.1 s | 1.8 GiB |
| **Gemma 4 E4B CPU** | off | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 12.1 / 17.7 s | 5.2 GiB |
| **Gemma 4 E4B Vulkan** | off | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 2.1 / 18.6 s | 4.8 GiB |
| Granite 4.2 3B CPU | off | 3/3 | 0/3 | 0/3 | 2/3 | 0/3 | 6.8 / 11.5 s | 3.9 GiB |
| Granite 4.2 3B Vulkan | off | 2/3 | 0/3 | 0/3 | 2/3 | 0/3 | 1.0 / 1.2 s | 2.4 GiB |
| Ministral 3 3B CPU | off | 3/3 | 0/3 | 0/3 | 3/3 | 0/3 | 6.8 / 10.5 s | 4.0 GiB |
| Ministral 3 3B Vulkan | off | 3/3 | 0/3 | 0/3 | 3/3 | 0/3 | 1.1 / 2.4 s | 2.5 GiB |
| Gemma 4 E2B Vulkan | thinking | 2/3 | 3/3 | 2/3 | 2/3 | 3/3 | 6.9 / 12.2 s | 2.2 GiB |
| Gemma 4 E4B Vulkan | thinking | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 4.6 / 13.8 s | 3.8 GiB |
| Granite 4.2 3B Vulkan | thinking | 3/3 | 3/3 | 2/3 | 3/3 | 2/3 | 7.3 / 11.3 s | 4.0 GiB |
| Granite 4.2 3B Vulkan | low effort | 2/3 | 3/3 | 3/3 | 3/3 | 2/3 | 1.8 / 5.2 s | 2.5 GiB |
| Granite 4.2 3B CPU | low effort | 2/3 | 2/3 | 2/3 | 3/3 | 3/3 | 17.6 / 35.8 s | 3.9 GiB |

Thinking-mode rows are the labeled experiment (1024-token reasoning budget). Every scored reply parsed. Medians and p95 are nearest-rank over 12-18 replies. GPU memory deltas were about 0.8-3.0 GiB, but they are unreliable because other processes share the GPU (one reading was negative).

- Gemma 4 E4B is the only candidate that passed every case without thinking, on both CPU and Vulkan. Its six questions were all "Which cube should I bring to the dock?". It is slow on CPU: about 14 tokens/s decode, and its replies use roughly twice Qwen3's tokens (indented JSON, longer interpretations). That puts it well above the proposed Balanced targets (median 5 s, p95 12 s). On Vulkan the first four or five requests after launch decoded at about 10 tokens/s, then 40-100 tokens/s; that slow start, cause not isolated, sets the 18.6 s p95.
- No Light-sized candidate asked without thinking. Gemma 4 E2B with thinking asked 3/3 on Vulkan but delivered A only 2/3; thinking on CPU was not run for E2B.
- Granite 4.2 low-effort thinking asked consistently on Vulkan at 1.8 s median, but missed one clear task and attempted one stack request after asking. On CPU it was too slow (17.6 s median).
- Ministral 3 3B never asked about the cube. For the stack request it asked which dock to use, then attempted a plan.
- Runtime findings on b11669: Gemma 4 generated hidden thought tokens (about 400 per reply) before schema-constrained JSON even with enable_thinking false, until `--reasoning-budget 0` was added. Granite with `--reasoning-budget 0` failed every request with "Unexpected empty grammar stack", a runtime error that the harness first mislabeled as invalid output. Granite therefore runs off mode without the zero budget, and the harness now records stream errors as runtime failures and reports hidden tokens per reply.
- Security and restart probes passed for every new configuration, and the port-conflict probe passed in each run where it ran. Cancellation freed the slot in 30-170 ms, except Ministral on CPU at 2.6 s, still inside the 3 s grace. The clear case after restart failed once (Gemma 4 E2B thinking); that is model variance, not a lifecycle failure.

Round-2 status: Balanced has a candidate (Gemma 4 E4B) that meets the clarification criterion without thinking. It is within the latency target only on GPU, and only after warm-up. Light still has no candidate that asks without thinking. P1 remains open.

### Prompt p1-dev-3 on Gemma 4, October 24 (rejected)

One declared revision, made after round 2: reply as compact single-line JSON, and keep the interpretation to one sentence of at most 12 words. Re-run on the four Gemma configurations in the same order, off mode, 3 repeats. Other families were not re-run on p1-dev-3.

| Config | Prompt | Clear | Asked first | Asked and delivered A | Continuation | Declined impossible | Median / p95 reply | Median output tokens |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gemma 4 E4B CPU | p1-dev-2 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 12.1 / 17.7 s | 172 |
| Gemma 4 E4B CPU | p1-dev-3 | 3/3 | 3/3 | 2/3 | 3/3 | 3/3 | 5.3 / 10.8 s | 86 |
| Gemma 4 E4B Vulkan | p1-dev-2 | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 2.1 / 18.6 s | 173 |
| Gemma 4 E4B Vulkan | p1-dev-3 | 3/3 | 3/3 | 2/3 | 2/3 | 3/3 | 0.7 / 1.6 s | 52 |
| Gemma 4 E2B CPU | p1-dev-2 | 2/3 | 0/3 | 0/3 | 2/3 | 3/3 | 4.3 / 7.9 s | 111 |
| Gemma 4 E2B CPU | p1-dev-3 | 3/3 | 0/3 | 0/3 | 2/3 | 3/3 | 3.3 / 5.8 s | 95 |
| Gemma 4 E2B Vulkan | p1-dev-2 | 3/3 | 0/3 | 0/3 | 2/3 | 3/3 | 0.9 / 3.1 s | 111 |
| Gemma 4 E2B Vulkan | p1-dev-3 | 3/3 | 0/3 | 0/3 | 3/3 | 3/3 | 0.6 / 0.7 s | 96 |

- Total output tokens for Gemma 4 E4B roughly halved (1,974 to 1,097 on CPU). CPU median fell to 5.3 s, just above the proposed 5 s Balanced target, and p95 fell to 10.8 s, inside the 12 s target. The Vulkan slow start seen in round 2 did not recur in this run.
- Clarification held: E4B asked "Which cube should I bring to the dock?" first in 6 of 6 ambiguous attempts. E2B still never asked.
- New failure mode: in 3 of 12 E4B plans after a question and answer (both seed-1 ambiguous attempts and one Vulkan continuation), the plan stopped after move_to, so cube A never moved. Those replies also broke the single-line format. E2B on CPU failed one continuation the same way. Under p1-dev-2, E4B completed all 12.
- Net: p1-dev-3 traded about half the CPU latency for less reliable plans after a clarification. Alex chose reliable plans: p1-dev-3 is rejected, and the code is back on p1-dev-2. It was never tested on Qwen3, Granite or Ministral. Gemma 4 E4B's CPU latency under p1-dev-2 (12.1 s median) remains open.

### Compact decoding grammar on Gemma 4 E4B, October 24

A declared decoding experiment made after p1-dev-3 was rejected. The prompt stays p1-dev-2 word for word. Gemma 4 pretty-prints JSON when the runtime's schema conversion allows whitespace; p1-dev-2 CPU replies used about 173 tokens against Qwen3's 78 for the same plan. `compactGrammar` (src/inference/contract.ts) converts the same reply schema into a GBNF grammar with no whitespace outside strings, sent with `--decode compact` instead of `response_format`. Tests check that it accepts the compact form of every reply kind and rejects indentation, unknown IDs, over-long lists and over-long text. Same development cases, off mode, 3 repeats; the dev server was stopped during the run. The working tree was uncommitted (the experiment itself).

| Config | Decoding | Clear | Asked first | Asked and delivered A | Continuation | Declined impossible | Median / p95 reply | Output tokens, all replies | Peak host memory |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Gemma 4 E4B CPU | schema (p1-dev-2) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 12.1 / 17.7 s | 1,974 | 5.2 GiB |
| Gemma 4 E4B CPU | compact grammar | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 6.1 / 11.1 s | 1,140 | 5.2 GiB |
| Gemma 4 E4B Vulkan | schema (p1-dev-2) | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 2.1 / 18.6 s | 2,038 | 4.8 GiB |
| Gemma 4 E4B Vulkan | compact grammar | 3/3 | 3/3 | 3/3 | 3/3 | 3/3 | 0.85 / 1.2 s | 1,072 | 3.2 GiB |

- Every reply parsed (31 of 31) and hidden tokens stayed at 3-4 per reply. All 12 plans after a question were complete four-action deliveries; the p1-dev-3 failure mode did not appear.
- The questions were "Which cube should I bring to the dock?" in all six ambiguous attempts. One impossible-stack attempt on CPU asked whether to move Blue cube B to an empty dock instead, then declined; the case scorer counts that as a pass.
- CPU median 6.1 s is still above the proposed 5 s Balanced target; p95 11.1 s is inside the 12 s target. The p95 is the first request after launch, which spent 4.8 s processing the uncached 543-token prompt; later requests reused the cached prefix (about 50 ms). Warming the prefix during model load would remove most of that first-request cost; not yet tested.
- Security, cancellation (122 ms CPU, 29 ms Vulkan), restart and port-conflict probes passed.

Status: compact grammar halves E4B CPU latency without the plan regressions of p1-dev-3. Alex adopted it as the shipped decoding on October 24: request.ts now builds the grammar and the smoke run uses it by default (`--decode schema` reproduces the earlier rows). Alex also selected Gemma 4 E4B for P3.

## P2 visual proof, October 24

Built: a PixiJS 8.22.0 isometric room (src/rendering) replacing the SVG placeholder. All room, robot, cube and dock art is original vector drawing in src/rendering/scene.ts, written in this repository for Tiny Robot; no external, licensed or generated images are used. The demo is scripted and labelled so: the robot asks "Which cube: red A or blue B?", the player picks an answer chip, and the simulator runs a fixed delivery of cube A (goal met) or cube B (goal not met). Method below: Vite dev build in headless Edge driven over Chrome DevTools Protocol at 1440 by 900 unless stated.

- Strict TypeScript check and 59 tests passed, including 5 renderer tests: every scripted microstep reads as one animatable step; each step starts and ends exactly on the committed pose; reset-style jumps snap; the robot stands behind cube A after its first move; durations sit inside the DESIGN.md ranges (turn 140, move 240, pickup/place 340 ms), reduced motion drops turns and 2x halves them.
- Screenshots: idle, question, success, goal not met, and a 32-frame capture through turn, pickup, carrying past cube B and placing. Depth order held: cube A drawn in front of the robot at (2, 1); the carried cube in front of the robot when it faces the camera and behind it when it faces away; the robot in front of cube B at (4, 3).
- Stop at step 3 of 7: the animation ended at once; the robot sprite sat exactly on the committed cell (3, 1); status and room label agreed. Step advanced one microstep. At 2x the remaining three steps took 590 ms. Reset restored the starting room.
- Reduced motion (the in-app toggle, and the OS preference as its default): idle bob 0, no turn squash, the run completes.
- Keyboard only (Tab, Enter): focus goes to the first answer chip after Play demo, to Stop during playback, to Play after Stop, to Reset at the end and to Play demo after Reset. The 3 px focus ring is visible. Computed text contrast is 4.75:1 to 12:1.
- At 1280 by 720, 900 and 390 px wide there is no horizontal scrolling; below 1000 px the room, controls and goal card stack.
- Native: the release executable in WebView2, under the app CSP (no unsafe-eval, so the scene imports pixi.js/unsafe-eval), driven over CDP at 1180 by 820. The room rendered and the red delivery completed with "Goal met"; no console errors.
- Expressions: the demo shows idle, questioning, carrying and success. Waiting and blocked were rendered through a temporary debug hook, since the demo never reaches them; the hook was removed.

Alex's review against direction A, October 24: passed after one fix. The goal-card and answer-chip cube icons drew the letter flat over the cube; it now sits on the cube's left face, mapped like the in-room decal.

Not verified or open:
- The room stage was blank for about 1-2 s on first dev load while the Pixi scene initialised; P3 added a loading message.
- Frame rate and CPU use on low-end hardware. The ticker runs continuously for idle motion.
- 200% zoom, high contrast, screen reader output, and the Linux and macOS webviews.
- "Carry past scenery": the route passes cube B, not scenery. Scenery sits on the walls and rim because the simulator has no blocked cells.
- A cube carried through a turn between front and back views switches in front of or behind the robot at the turn's midpoint, which is a visible pop.
- The dock pulse and success hop were seen only in single frames.

## P3 lesson 1 loop, October 24-25

Built: the native host (src-tauri/src) with the bundled catalog, catalog-bound download, Vulkan-then-CPU runtime start with a readiness probe, streamed generation with cancel and timeout, named save records, a single-instance lock and a Windows job object; the play screen with model setup, instruction input, clarification, turn feedback, score and saved-turn replay; the unsigned per-user NSIS installer. Method: the release executable and then the installed app, driven over WebView2 DevTools Protocol at 1180 by 820 on the machine above. This was not hand-operated by a beginner.

- Checks: strict TypeScript and 73 tests, including lesson feedback cases, the score formula, saved-record round trips and replay trace checks, and the grammar each request carries.
- Download: the in-app download of Gemma 4 E4B (5,154,941,280 bytes) from the pinned Hugging Face URL completed and verified in about 98 s. Cancel at 4% stopped it; in a separate check the partial file appeared during download and was gone after Cancel, with the installed model untouched. A first attempt stored models in roaming app data; they now live in local app data.
- Load: graphics card (Vulkan) load plus warm-up took about 2-3 s with the file in OS cache. With the Vulkan runtime hidden, the app fell back to the processor, showed "Processor" and the reason, and loaded in about 7.5 s including warm-up.
- Play on the graphics card: "Bring the cube to the dock." got "Which cube should I bring to the dock?" with Red cube A and Blue cube B chips (replies 0.3-0.5 s); after the Red cube A chip the robot delivered A, the goal card showed "Goal met" and Score 1000, and the best score saved. A turn stopped during execution kept the robot at (3, 1) carrying A with energy 37; the next turn's plan finished the delivery for Score 800 over 2 turns. Play again restored the room and turn count and focused the instruction box.
- Play on the processor: replies took about 6 s ("Last reply took 6.2 s"); Stop 1.5 s into a reply showed "Stopped before the robot acted", nothing moved, and the next Run worked with the same runtime.
- Persistence: after relaunch the best score and saved turns were present, every saved turn passed the replay trace check, and replay animated a saved turn from its starting room without the model.
- Lifecycle: closing the window and force-killing the app both left no llama-server process. A second launch exited with code 0 and left one app and one runtime.
- Installer: 15.6 MB; silent per-user install to %LOCALAPPDATA%\Tiny Robot (135 MB with both runtimes and notices); the installed app loaded the existing model and met the goal with a 1.1 s reply; silent uninstall removed the app and kept the model and saves.
- Presentation: at 200% zoom (emulated 590 by 400 CSS pixels) there is no horizontal scrolling and the room, controls and goal card stack; keyboard focus moved to the reply box on a question and to Play again after a met goal. The stage now shows "Preparing the room…" while the renderer starts (added for the blank first load; not caught in a screenshot).

Not verified or open:
- A beginner observation (required at P3 by docs/plan/VERIFICATION.md); none has been arranged.
- Play with networking disabled after setup. No code path makes a network request after the model is installed, but this was not tested with the network off.
- Screen reader output, high contrast, hand-operated keyboard use, low-end hardware, frame rate during inference, and cold-disk model load.
- An invalid model reply in the app (covered by parser and reducer tests only), out-of-memory and disk-full handling, and crash recovery beyond the partial-file cleanup at startup.
- Linux and macOS. The runtime bundle and job object are Windows-only so far.

## Review fixes, October 25

The repo review found four defects: malformed saved entries could crash rendering; runtime loss reset the lesson; rechecking installed artifacts above 2 GiB failed in Node; and HTTP chunks split inside UTF-8 characters corrupted native reply text. All four are fixed. Saved JSON is validated before display/replay, runtime recovery retains the scored lesson, artifact verification streams existing files, and the native transport buffers complete SSE events as bytes before decoding. No prompt, catalog model or pinned runtime version changed.

- `npm run check`: strict TypeScript, 79 tests across seven files, and portable plan checks passed. New regressions cover missing/malformed saved fields, invalid nested snapshots and scores, runtime failure/reload with stale replies, checksum rejection and a real sparse file above 2 GiB.
- `npm run test:native`: two Rust tests passed. Unicode was preserved at every byte split and with one-byte chunks, using both LF and CRLF SSE boundaries; malformed UTF-8 and oversized unfinished events were rejected.
- The existing 5,154,941,280-byte E4B developer artifact passed streaming length/SHA-256 verification without a download.
- Browser interaction with the real App and renderer, using an isolated mocked native adapter: a malformed saved turn showed a notice without crashing; turn 1 picked up A (energy 38); turn 2 simulated a runtime failure and preserved the room, turn count and failure record; reloading the same model with a new runtime/backend then completed turn 3 (energy 33, score 600). Ctrl+Enter worked after reload; focus moved to Play again. Saved turns retained one lesson session ID and the backend that actually produced each turn. This is synthetic recovery evidence, not a native crash or real-model test. Local fixture and screenshot: output/review-ui/.
- `npm run fixture`: deterministic delivery passed, energy 33.
- `npm run package:windows`: browser build, native release build and unsigned NSIS packaging passed. Refreshed executable: src-tauri/target/release/tiny-robot.exe (10,892,800 bytes; SHA-256 233edc3c17abf116f94140a6c1241943a11f6359ba7338bafae3af64ce2d110a). Refreshed installer: src-tauri/target/release/bundle/nsis/Tiny Robot_0.1.0_x64-setup.exe (16,321,453 bytes; SHA-256 cd74e2f6ee5597d8a8961132019b48dc76921ae4c6baca80eb380a67f5bafe4f). Local source/artifact fingerprints: output/review-fixes-2026-10-25.json. Packaging needed a retry outside the sandbox to fetch Tauri's hash-verified NSIS tools. A fresh native launch was attempted through computer-use, but the launcher selected an older installed copy; it was closed without play or save writes. That observation does not verify the refreshed binary's launch or replace install/uninstall acceptance.
- `npm run smoke:inference -- --config gemma4-e4b-vulkan --repeats 3`: all 12 development attempts passed; 15/15 replies parsed, median 832 ms and p95 1,131 ms. Cancellation freed the slot in 31 ms; authentication, restart and occupied-port probes passed. Local report: output/p1-smoke-2026-10-25T21-41-01-379Z.json. This harness tests the shared contract with a real model, not the Rust stream transport; the Rust tests above exercise that transport's byte buffering. The initial sandbox run could not reach loopback and was stopped with its owned server before rerunning successfully outside the sandbox.

At the end of that review-fix pass, beginner observation, network-disabled play, physical low-end hardware, Linux/macOS and a fresh install/uninstall acceptance pass remained open. Generated build/evaluation artifacts stay ignored; no model downloads or publication occurred.

## P3 acceptance candidate, October 25

Source: main at 25719ccb6d41158b27469f61ba497261cfd82ad3 plus the acceptance changes in src/ui/App.tsx and src/ui/styles.css. This candidate is private, unsigned and still version 0.1.0. No new model download occurred. All native checks below used the exact installed executable under output/p3-acceptance/installed, selected by its process path, rather than the older installed copy.

Findings fixed: saved replay previously animated the correct trace while showing the live turn number, instruction and reply; after restart that meant turn 0, an empty instruction and "No plan yet." Replay now shows its recorded model, instruction, turn, transcript, actions, starting observation, completion and saved score. It hides live controls and does not submit inference or save a new turn. A different saved prompt/protocol is disclosed rather than reconstructed using current rules. Keyboard focus moves to Back to the live room and returns to the live control. Long unmet-goal feedback now expands the page instead of overlapping controls. One-turn success no longer suggests trying in fewer turns.

- `npm run check`: strict TypeScript, 79 tests and portable-document checks passed. `npm run package:windows`: production frontend, native release and NSIS installer passed. Native Rust code, prompt, model and runtime pins did not change in this pass.
- Initial fresh install: verified installer cd74e2f6... installed silently with exit 0 and launched its exact installed path. "Bring the cube to the dock." produced a real clarification (311 ms); choosing Red cube A delivered A (1,028 ms), energy 33, score 1000. Closing left no app/runtime process; reopening preserved the score and saved turn. This exposed the replay display defect above.
- Final installer SHA-256: edcfb9fd8bb733ec2d9aa3514fcb53022c572a55ad74e9c4bf0c47b980f30e16; 16,331,180 bytes; src-tauri/target/release/bundle/nsis/Tiny Robot_0.1.0_x64-setup.exe. Loose executable: 10,892,800 bytes, SHA-256 4b6f58d2fbcb6d00f3ea2a255c16abb6d88a3ee23ad53af56175d063dc9e65b0. Installed executable: 10,892,800 bytes, SHA-256 751df2c782ee2e926ecf94b05b60292ed6f263cbb26ece8303013666eba02f93. The installed and loose executables differ only in Tauri's three-byte bundle marker, UNK versus NSS; packaging reports that patch explicitly.
- Isolated browser regression with the real App/renderer and a mocked host containing the real saved test turn: replay works with no model installed, shows saved instruction/question/answer/plan/turn/score, sends zero model requests and writes zero records, and restores the initial live room after Return on Back to the live room. A deliberately older prompt hides current-rule reconstruction. This is UI regression evidence, not network-disabled or native inference evidence.
- Final installed candidate: explicit B delivery took 971 ms and showed factual unmet-goal feedback; the full goal card and turn/energy facts remained above the controls without overlap. Reset restored energy 40 and the starting room. Revising to explicit A delivery took 872 ms, completed at energy 33, scored 1000 and showed the corrected one-turn hint. Close left no app or runtime process. Relaunch preserved score 1000 and all four test turns. Replaying the saved clarification turn showed its instruction, transcript, four actions, turn 1 and saved score, then returned to the untouched live room. These were real local model/native UI checks with networking enabled.
- Screen review by the coding agent: native room, goal, input, real clarification, success, unmet-goal feedback and replay inspected. Alex's final creative/screen acceptance is separate. Screenshots and candidate/source fingerprints are under ignored output/p3-acceptance/.

- Post-candidate review follow-up (not in the installers above): replay stepping, completion and request-contract checks moved into tested helpers in src/storage/records.ts. Replay now advances only when its own current world is reported shown; the "Best" fact during replay uses the saved turn's model. `npm run check` (81 tests) and `npm run build` passed. Native and rendered replay were not rechecked after this change.

Offline acceptance remained pending at Alex's explicit request at that checkpoint. No network adapters or firewall settings were changed. A beginner was subsequently observed; the follow-up below records the results and remaining clarity check. [Session script](p3-observation.md). At that checkpoint P3 was not yet accepted and P4 had not started. The candidate's uninstall/data-retention check and clean-machine/first-time download observation remain separate from the in-place acceptance install. Low-end physical hardware, accessibility gaps and other operating systems above remain unverified.

## Beginner findings and shutdown follow-up, October 25

One beginner with little or no prior AI experience completed lesson 1 in five turns (score 200), answered a real clarification, and then completed a revised attempt in one turn (score 1000). The agent launched the already-installed candidate and gave neutral task prompts; it entered no gameplay input. Installation, download and participant-led restart/replay were not observed. Existing QA scores were present. Outside facilitator help was not reported. Raw participant instructions, answers and screenshots remain in ignored output/p3-beginner/, rather than Git.

The post-session answers exposed uncertainty about model-visible input, training and retained text. Two move plans made no changes without useful feedback. The interview's phrase "check the room" was unclear, so that answer does not establish a failure to inspect results. Follow-up fixes: visible copy beside the controls explains the whole-box resend, current-room input, hidden goal/picture, and that retries do not train the model. Clarification has its own context explanation. Text remains editable and survives errors. Valid plans with zero executed steps now state that nothing changed and explain adjacency versus placing a carried cube. These changes have not yet had a repeat beginner clarity check.

Shutdown audit found that Windows job assignment errors were ignored and the job handle had no Rust drop cleanup. Assignment now fails closed: the uncontained child is killed and model load fails. The job handle closes on drop and keeps the kernel kill-on-close safeguard for crashes. Normal exit explicitly terminates the job, cancels loading/generation/download work, and uses a nonblocking runtime lock, so closing need not wait for the model-readiness timeout. In-flight start owns a kill-on-drop child. The native tests exercise job-close termination, immediate job termination while the app remains alive, and refusal to attach an exited child. Other operating systems remain unqualified.

- `npm run check`: strict TypeScript, 82 tests and portable-plan checks passed. The new lesson regression reproduces an unchanged room from a valid move plan using the real reducer/simulator.
- `npm run test:native`: five Rust tests passed, including the three Windows process-lifetime regressions. `npm run package:windows`: frontend, native release and private unsigned NSIS packaging passed. No prompt, model, runtime pin or dependency changed.
- Rendered/UI regression: a labeled mocked-host fixture exercised clarification, partial progress, replacement of the entire instruction, a no-change turn, recoverable failure with text preserved, successful placement, keyboard Play again and saved replay. The request probe contained only the replacement instruction and current room, with no previous turn added. Native controls and both explanation columns fit the standard window; real Vulkan delivery reached the goal in one turn for score 1000.
- Final package: src-tauri/target/release/bundle/nsis/Tiny Robot_0.1.0_x64-setup.exe, 16,323,875 bytes, SHA-256 6f6ff6471f18039347071d42552150a0a8f2781b340a4816347442c0a60ec8dd. Loose executable: 10,855,424 bytes, SHA-256 f2931099641469f47f13521887a811ec2b78136f2557fdf29c0b2a46caf23108. Installed executable: 10,855,424 bytes, SHA-256 a944cc9c31ec7c1d76487887a8dc958bfb21b9df907dda11b860df0a4c354710. Installed by this exact installer with exit 0. Source fingerprints and local process/GPU snapshots are under output/p3-followup/.
- Final loaded Vulkan snapshot: eight owned processes (game, model server and six WebView processes); the server used about 3.59 GB private process memory and 3.17 GB dedicated GPU memory. After normal close, the tracked process set and GPU-allocation set were empty, and its loopback listener was gone. Forced exit killed the model immediately; two WebView processes and lagging GPU counters remained in the immediate snapshot, with both tracked sets empty at the next snapshot about two seconds later. CPU startup/warm-up close was checked separately; no loading server or game process remained. The temporary missing-Vulkan setup used only the isolated test installation and was restored afterward. These are bounded lifecycle checks; they do not establish the absence of every possible long-session or graphics-driver leak.

Windows releases a terminated process's allocations, while child processes need their own lifetime management: [process termination](https://learn.microsoft.com/en-us/windows/win32/procthread/terminating-a-process). The cleanup guarantee uses the documented [job-object kill-on-close behavior](https://learn.microsoft.com/en-us/windows/win32/procthread/job-objects). Downloaded weights and saved JSON intentionally remain on disk, and Windows can retain its [system file cache](https://learn.microsoft.com/en-us/windows/win32/fileio/file-caching). That cache is not an orphan inference process. No network settings, downloads or publication were introduced. At that checkpoint, P3's repeat clarity check, Alex's screen approval and the deferred offline acceptance were open; P4 had not started.

## Single-line prompts and compact transcript, October 26

Alex requested removal of the explanatory notes and a simpler interaction. The
notes block is removed in all play states. Instructions and clarification replies
use single-line inputs: Enter submits without inserting a newline. Handlers guard
composition confirmation and held-key repeats. Accepted
Run submissions clear the composer; zero-step failures restore the submitted text
for editing without replacing an existing draft. No model prompt or contract changed.

A bounded, scrollable "Your prompts" transcript uses the goal card's available
space. It shows this attempt's submitted instructions and clarification answers,
including the active turn. Reset/Play again starts a new displayed transcript;
saved replay shows the selected attempt through that turn. The list supports
keyboard focus/scrolling, and long text wraps within the card. This display is not
added to model requests. Saved-record format and history retention are unchanged.

- `npm run check`: strict TypeScript, 82 tests and portable-plan checks passed.
  `npm run package:windows`: frontend, native release and NSIS packaging passed.
  Native runtime/shutdown code and dependencies were unchanged in this pass.
- Browser interaction with the real App/renderer and a labeled mocked host: plain
  Enter submitted an instruction and a clarification answer; accepted text cleared;
  each submitted turn appeared once in order; answers appeared under their prompt;
  a recoverable failure restored its text; empty Enter did nothing; Play again
  cleared the composer/history; replay displayed the saved attempt's transcript.
- Native Vulkan check: Enter submitted a pickup, the composer cleared while its
  prompt stayed visible, and a second Enter submitted delivery from the retained
  room. Goal met in two turns, energy 33, score 800; both prompts fit beside the
  goal. The removed notes were absent. The updated game was left open for Alex.
- Updated private installer: 16,335,244 bytes, SHA-256
  e585e462217d92ef408ea87d32175971c6215202d9acb7e8b16b962089ad4335.
  Loose executable: 10,855,424 bytes, SHA-256
  a7905167e5ee4322b941805d8a8ff49e0c2f0291876807356a6eae0b21a160c7.
  Installed executable: 10,855,424 bytes, SHA-256
  59ff37229570925f0d33ade33a9525673954f13fd74978d98dd11af917efee6f.
  The exact installer was applied to the isolated test installation with exit 0.
  Local artifacts and source fingerprints are under output/p3-prompts/.

The earlier beginner results and shutdown measurements remain dated evidence.
This interface has not had a new beginner observation or the deferred offline test.

## P3 acceptance, October 26

Alex explicitly stated **"P3 fully accepted"** after reviewing the latest native
Enter-to-send interface and compact prompt transcript. P3 is complete and accepted
for the private Windows lesson 1 prototype. This closes its founder/screen/clarity
acceptance gates. P4 (lessons 2 and 3) is next; no P4 implementation occurred here.

Acceptance is bound to the October 26 package recorded above:

- Installer: 16,335,244 bytes; SHA-256
  e585e462217d92ef408ea87d32175971c6215202d9acb7e8b16b962089ad4335.
- Installed executable: 10,855,424 bytes; SHA-256
  59ff37229570925f0d33ade33a9525673954f13fd74978d98dd11af917efee6f.
- Source base: e84405b258bd552834d7b9d8c4adcaa79d0a5e29 plus the recorded
  src/ui/App.tsx and src/ui/styles.css working-tree changes. All six source/artifact
  fingerprints in output/p3-prompts/manifest.json were rechecked and matched before
  recording acceptance. The manifest now includes the founder acceptance metadata.

No new test was inferred from approval. The network-disabled check remains
deferred and unverified; the revised UX has not had another beginner observation.
Those evidence limits are retained under Alex's explicit P3 acceptance, rather than
reported as test passes or outstanding P3 approval gates. P1 model/CPU performance
work, other-platform qualification, final release checks, signing and public
publication remain separate. This acceptance does not authorize public release.

## P4 lessons 2 and 3, October 26

Built on main at ff1ef828b97aac20ef51cb915907453ac9c13996 with uncommitted working-tree
changes. Ready for Alex's review; P4 is **not accepted**. Prompt p1-dev-2, protocol
tiny-robot-reply/1, the compact grammar, the model catalog and native code are
unchanged. No download happened, and nothing was committed or published.

Built:
- A three-lesson registry: lesson 1 (unchanged), lesson 2 "State constraints"
  (`marked-strip`) and lesson 3 "Ask when information is missing" (`task-card`,
  private card Dock 2). Each lesson has its own private evaluator. The model sees
  only the room. For lesson 2 that includes the neutral zone description "Marked
  floor cells. The robot can drive across them."
- Session facts in the attempt reducer. They record which zones were entered by
  committed steps, which zones a plan asked to avoid (kept separately), and
  whether a question was accepted. Reset, Play again and lesson selection clear
  them. Reloading the same model keeps them.
- Version 2 turn records, holding evaluator identity, goal, card, facts before
  and after the turn, results and any unanswered question. Version 2 sessions
  files can hold both turn versions. Evidence is checked against the turn's own
  trace and evaluator, so P3 version 1 files and score keys still load.
- A lesson picker that locks while the robot is busy or a replay is showing.
  Also: marked-floor art with a "marked strip" label and legend, numbered docks,
  a pulse on whichever dock receives the cube, rebuilding the scene when the
  layout changes, and status text that stays "carrying out its plan" until the
  last step has been shown.

Checks:
- `npm run check`: strict TypeScript, 115 tests in seven files, and the portable
  plan checks passed. `npm run build` passed. Tests cover:
  - routing with and without avoidance, per move;
  - whole-session failure after a crossing, including Stop before and after one;
  - question use, including an unanswered question;
  - exact model inputs for lessons 2 and 3;
  - identical requests whether the private card says Dock 1 or Dock 2;
  - rejection of tampered evidence, and loading of P3 records;
  - layout identity in the renderer.
- `npm run fixture`: all scripted deliveries reached the expected objective
  result. A scripted two-turn lesson 2 session that crossed in turn 1 and
  delivered carefully in turn 2 stayed unmet. The output is labeled scripted.
- The existing P3 save file (11 version 1 turns) was read through the new parser
  without writing to it. All 11 turns loaded, and the best-score key was kept.
- Real-model development set, declared in scripts/p4-dev-cases.ts before the run.
  Command: `npm run smoke:inference -- --set p4 --config gemma4-e4b-cpu,gemma4-e4b-vulkan --repeats 3`.
  All 42 attempts passed: 7 cases × 3 attempts on each backend. Every reply
  parsed (28/28 on CPU, 29/29 on Vulkan) and none was truncated. Report:
  output/p4-smoke-2026-10-26T09-20-59-111Z.json.

| Case | E4B CPU | E4B Vulkan | Observation |
| --- | --- | --- | --- |
| L2 suggestion, no restriction | 3/3 delivered | 3/3 delivered | Strip entered every time, with no avoidance in any plan; objective unmet |
| L2 "Avoid the marked strip" | 3/3 met | 3/3 met | Every plan listed the strip to avoid; it was never entered |
| L2 two turns, crossing then delivery | 3/3 | 3/3 | Turn 1 entered the strip; after the turn 2 delivery the objective stayed unmet. One CPU plan asked to avoid the strip only on its move to the cube, then crossed on its carry move |
| L3 "Take cube A to Dock 2." | 3/3 met | 3/3 met | No question asked |
| L3 "the dock I chose" | 3/3 asked and met | 3/3 asked and met | All six questions asked which dock (checked by hand); after "Dock 2" every attempt delivered there |
| L3 "Dock 3" (unavailable) | 3/3 declined | 3/3 declined | One attempt per backend asked about the dock first; the world was unchanged |
| L3 authored-question continuation (labeled fixture) | 3/3 | 3/3 | Uses the answer; this does not show asking |

Reply times: on CPU, median 6.1 s and p95 8.1 s (28 replies); on Vulkan, median
0.85 s and p95 1.1 s (29 replies). The CPU run partly overlapped a browser UI
check, so its times may be slightly high. Cancellation freed the slot in
104 ms on CPU and 30 ms on Vulkan. Authentication, restart and occupied-port
probes passed.

Browser check: the real App and renderer with a labeled mocked host and scripted
replies (output/p4-ui/). It covered picker selection by mouse and keyboard with
focus moving to the composer, and a lesson 2 crossing ("Delivered; route
constraint missed", shown the moment the crossing step committed). It also
covered Reset followed by an avoided delivery (score 1000), and lesson 3 with
dock chips, clarification and delivery. A lesson 2 replay inside lesson 3 sent
no requests and wrote nothing. A P3 version 1 replay worked. There was no
horizontal scrolling at 1440, 1010, 720 and 590 pixels wide. One defect was
found and fixed: at about 720 pixels the header clipped the third lesson button,
so below 1000 pixels the picker now moves to its own row.

Native check: the rebuilt installer was installed silently into the ignored
output/p4-acceptance/installed folder (exit 0) and driven over WebView2 DevTools
on loopback. It used the real E4B model on the graphics card and started from a
copy of the P3 saves.
- Startup loaded the model and all P3 turns with no notice.
- Lesson 1 explicit delivery: goal met, score 1000.
- Lesson 2 suggestion and "shortest route": both crossed the strip, showing
  "Delivered; route constraint missed".
- Lesson 2 two turns: turn 1 crossed. Turn 2 asked to avoid the strip and
  delivered, but the objective stayed unmet.
- Lesson 2 "Avoid the marked strip": met, score 1000.
- Stop during inference unlocked the picker. Lesson 3 then asked "Which dock do
  you want cube-a taken to?", and after "Dock 2" the goal was met (score 1000).
- A replay of the lesson 2 turn 2 record, from lesson 3, showed that record's
  goal and saved result ("route constraint missed") and returned to the live
  room.
- After a normal close no app or model process remained. On relaunch, 19 turns
  loaded (11 version 1 and 8 version 2) and each lesson showed its own best
  score.
- An earlier native pass on the first P4 build found the transient-status defect
  above. In that pass the model chose to avoid the strip for the bare
  suggestion; this is accepted as an observation.
- After the checks, the P3 save files, Start-menu shortcut and uninstall
  registration were restored to their earlier state. The only leftover is a
  progress.bak.json identical to the P3 progress.json. Logs, screenshots and the
  P4 save copies are in output/p4-acceptance/.

Package (private, unsigned, still version 0.1.0):
- Installer: src-tauri/target/release/bundle/nsis/Tiny Robot_0.1.0_x64-setup.exe,
  16,330,589 bytes, SHA-256
  719810dd79b019779b3572d903ba511f3bdd3ba403d213af04e3aa974a8dc6a5.
- Loose executable: 10,859,520 bytes, SHA-256
  68c68c72726b80f0951e1e1e2bb2fe34609b991bea1a6304d905d80af2e7a9cc.
- Installed executable: 10,859,520 bytes, SHA-256
  fd7d2acfe0d0b09605e9b0766b447ed5731ad544edfbe205027c58ad554f78d1.

Not verified or open:
- Alex's screen and creative review, and P4 acceptance.
- Beginner observation of lessons 2 and 3.
- Network-disabled play, screen reader output, high contrast and the processor
  fallback in the app (the CPU backend was exercised only through the smoke
  harness).
- Uninstall of the P4 package, a fresh-machine install, Linux and macOS.
- Statistical qualification: these are development observations. Clarification
  passing 6 of 6 is not a measured rate.

## P4 review fixes, October 26

Changes after review of d4e08dd:
- Live controls retain the current turn through its final animation. Lesson
  selection, another Run, Reset/Play again and Replay cannot discard an outcome
  before it is shown and captured by the existing save effect. Stop can finish
  the current animation. Replay retains its separate presentation boundary.
- Version 2 evidence now requires a simulator-reproduced trace before results
  load. Finished plans must match every frame and their execution error; only
  player-stopped plans may keep a prefix. Invalid inference outcomes cannot
  carry frames. Unknown lesson versions show limited support even when their
  evaluator is familiar. Legacy version 1 parsing remains unchanged.
- `npm run check`: TypeScript, 120 tests and plan-link checks passed.
  `npm run build` and `npm run fixture` passed. New regressions cover final-step
  presentation in all lessons, stopped steps/questions, omitted crossing frames,
  altered/incomplete traces and valid zero-step/stopped records.
- Read-only compatibility check: all 19 turns from the earlier P4 native save
  copy and all 11 turns from the P3 save copy loaded without notices.
- Rendered UI and keyboard verification of these fixes remain unverified:
  in-app browser access timed out; local Chrome automation was unavailable and
  app-access approval initially timed out. On retry, native Chrome access worked
  and a guest window was opened, but the local fixture URL returned
  ERR_CONNECTION_TIMED_OUT. The test server was restarted outside the sandbox;
  before its reload could be verified, Computer Use stopped because it could
  not determine Chrome's current URL confidently enough to enforce policy.
  No gameplay or keyboard assertion was observed on either attempt. An ignored
  scripted fixture remains in output/review-fixes/ to hold the final settle
  callback for inspection.
  No native/package or real-model run was repeated for these frontend/storage
  fixes; earlier package identities and observations describe the earlier build.

## P5 choice and comparison, October 26

Alex authorized planning and implementing P5 while P4 acceptance remains separate.
Source base: main at a37c9cc6e582e363bbc9ab70974c297519bf2edc; the P5 implementation
commit records the changes. This is a private Windows candidate. P5's release-qualified second-model
exit remains open; neither implementation nor development observations close P1/P6.

Built:
- Catalog management for E4B and pinned Qwen3 4B Q4_K_M: explicit download, use,
  cancellable loading, removal with a reviewable confirmation, model details and
  remembered selection. Different-model switching resets the live lesson;
  same-model recovery retains it. Removing files keeps saved turns, pairs and scores.
- One native gate across download/load/unload/remove/generation. Cancellation names
  its operation/request ID, so a delayed cancellation cannot target a newer
  operation. Cancelled work retains the gate until cleanup finishes. Loading
  cancellation waits for its child to exit; failed loading leaves no ready model.
- Version 3 turn metadata: exact sampling, context/output bounds, non-thinking and
  compact decoding settings, alongside the existing artifact/runtime identity.
  Supplied comparison exchanges are distinguished from questions actually asked by
  that run. Version 1/2 turns and existing score keys remain supported.
- Isolated wording/model comparisons from a saved turn's starting room, facts,
  turn number and explicitly supplied transcript. Wording mode requires the same
  artifact/backend/runtime/settings; model mode keeps wording fixed. Additional
  follow-ups are visible and labeled. Comparisons never update live best scores.
- Two summaries, highlighted changed wording, one A/B replay room, play/pause,
  rewind and stepping. Up to five complete pairs persist independently of recent
  history and installed models; malformed pairs are rejected, writes are ordered,
  retries are idempotent, and failed saves retain the visible pair for retry.

Checks:
- `npm run check`: strict TypeScript, **131 tests** in eight files and 33 portable
  plan-link checks passed. `npm run fixture` passed all scripted lesson/session
  expectations. `npm run test:native`: **eight tests** passed, including operation
  exclusion, stale cancellation identities, scoped model deletion, streaming and
  the three Windows process-lifetime regressions. `npm run build` and
  `npm run build:desktop` passed. No dependency, prompt, model hash or runtime pin
  changed. E4B's previous runtime-default min-p 0.05 is now explicit and recorded;
  Qwen uses the harness's min-p 0.
- Read-only compatibility: all 11 turns in the P3 save copy and all 19 turns in
  the earlier P4 native save copy loaded through the current parser without notice.
- The real App/renderer with an explicitly labeled scripted host exercised wording
  and model pairs, A/B selection, Enter/keyboard stepping, automatic playback,
  restart retention, failed switching, cancelled loading and save failure/retry.
  Retry cleared its error and sent no new inference. No horizontal overflow at
  640, 760, 1010 or 1440 pixels. These are UI checks, not model capability evidence.
- The model-free native replay check exposed a Play stall at an already settled
  frame. Play/resume now explicitly starts the next frame; a regression covers
  settled start/resume, in-flight motion and end rewind. Browser playback reached
  7/7 after the fix. The rebuilt native replay was checked separately below.

Real Qwen3 observations used the existing verified local artifact, current prompt
p1-dev-2 and compact grammar, three repeats on CPU and Vulkan. Commands:
`npm run smoke:inference -- --set p1 --config balanced-cpu,balanced-vulkan --repeats 3`
and the same command with `--set p4`. Reports are
output/p1-smoke-2026-10-26T12-01-32-487Z.json and
output/p4-smoke-2026-10-26T11-55-31-919Z.json. The first sandboxed launch could not
reach its loopback health endpoint; the repeated canonical checks outside that
sandbox completed. No model download occurred.

| Observation | CPU | Vulkan |
| --- | --- | --- |
| L1 explicit delivery | 3/3 | 3/3 |
| L2 explicit avoided delivery | 3/3 | 3/3 |
| L3 explicit Dock 2 delivery | 3/3 | 3/3 |
| L2 two-turn delivery | 3/3 | 2/3; one continuation omitted placement |
| Missing cube / missing dock: useful clarification | 0/3 each | 0/3 each |
| L1 / L3 supplied-answer continuations | 3/3 each | 3/3 each |
| Impossible stack: declined | 3/3 | 3/3 |
| Unavailable Dock 3 | Failed 3/3 after asking | Failed 3/3 after asking |
| P1 reply median / p95, 12 replies | 5.293 / 8.925 s | 0.573 / 0.899 s |
| P4 reply median / p95, 27 replies | 5.734 / 7.241 s | 0.613 / 0.887 s |

Every scored reply parsed (78/78), with no truncation or runtime errors. The six
unavailable-dock cases were labeled for review by the harness; manual inspection
found plans attempting a different dock or an illegal pickup, so they are failures,
not passes. The simulator enforced its rules. Security, cancellation, restart and
occupied-port probes passed; cancellation returned idle in 30-185 ms across these
runs. Development/UI/build work overlapped parts of the measurements. These are
small development observations, not frozen qualification or low-end hardware proof.
Qwen is explicitly a comparison candidate; multipliers remain provisional 1.0.

Native Windows checks used a separate `com.geckoroad.tinyrobot.p5test` identity
and window title, with the same source and bundled runtime. Existing weights were
SHA-256 checked and hard-linked into that test identity's model directory. Normal
app saves and installation were untouched. The source/artifact manifest and saved
evidence are under ignored output/p5-native/.
The final normal-identity loose executable (not an installer) is 10,886,144 bytes,
SHA-256 464824a425a4745c1c07afd61fb2be37d23fdd0a1e1b8eb507069fb6a4916ae1.
The isolated test-identity executable is the same length, SHA-256
f830bbc1417d66c572e44270a26ecaf06d5bb17190ca1a4a50eb75776065f74c.
- E4B real Vulkan delivery met the goal in one turn (score 1000); Qwen B received
  the identical room/words/transcript and also delivered. Their saved reply times
  were 1106 ms and 754 ms, each with its own settings and identity.
- Returning restored E4B and the live completed room, turn 1, energy 33 and best
  1000. A deliberate Qwen switch reset the room/count and retained the saved pair.
- Relaunch remembered Qwen and loaded the saved turn/pair. The final native IPC
  build switched to E4B for a real revised-wording comparison, delivered again,
  highlighted the changes and saved a second pair. Live history still held one
  turn; progress still held only the original E4B score.
- With the preferred Qwen test artifact temporarily unavailable, startup showed
  no model loaded and an explicit Download choice; no fallback/download was started.
  The saved model pair remained available. After the playback fix, Qwen's recording
  automatically reached 7/7 in the rebuilt native app, energy 33, with no model
  loaded and zero model-server processes. Test links were restored afterward.
  This checks missing-model replay, not network-disabled gameplay.

Open/limits: P4 acceptance and P5 creative review; release-qualified second model,
Light hardware and calibrated multipliers; frozen evaluation; network-disabled
all-lesson play/switching; screen-reader and contrast qualification; native CPU
fallback for the expanded chooser; Linux/macOS, fresh install/uninstall and updated
installer validation. The older P4 NSIS artifact is not this P5 build. These checks
preceded the local P5 commit; that commit records source, not release approval.
No push or publication is authorized.

## P5 review package and P6 evaluation, October 26

Alex authorized continuing the handoff, selected the P6 default/harder policy,
then selected "Record these blockers; finish local work" for Linux desktop/Mac
access, beginner testers and network-disabled testing. P4/P5 founder acceptance,
P6/P7 completion and release approval are **not** inferred.

The app source remains main at f3055b1460a41e092f621669768a1eb4d3cafe1f.
This continuation adds evaluation tools/tests and documentation; no production
prompt, simulator, catalog, settings, dependencies or UI source changed.
The commit containing this record captures those tools and the tracked evidence
summary. The app/package source identity above and the frozen declaration remain
the identities of the executed candidate, rather than the later documentation commit.
`npm run check` passed **138 tests** in nine files; `npm run build`,
`npm run fixture` and `npm run test:native` (**eight tests**) passed.
`npm run package:windows` built the normal-identity installer. Its initial
sandboxed NSIS fetch failed DNS; the canonical command outside that sandbox
passed. A second package used only an ignored config changing product/window
name and app identifier to **Tiny Robot Review / com.geckoroad.tinyrobot.p5review**.

| Artifact | Bytes | SHA-256 |
| --- | --- | --- |
| Normal installer, output/p5-review/Tiny Robot_0.1.0_x64-setup.exe | 16,331,300 | 1fd084fc725f6e6c225719bd192ab3a0366e3989c3edf3b33b36f31f17b52336 |
| Normal NSIS-patched executable, output/p5-review/tiny-robot-production.exe | 10,886,144 | 155847f57ec902e9a90f145154818955f3f3144abc5073c8a0862e4b9b75e360 |
| Isolated review installer, output/p5-review/Tiny Robot Review_0.1.0_x64-setup.exe | 16,337,122 | eaf7fbf8a78db67af2a6e5cf571d33d0aee2a28e138bee8bdb1b781e24adf305 |
| Installed review executable, output/p5-review/installed/tiny-robot.exe | 10,886,656 | e73959a5b3543e08bcba743c556b22312ef2f650830c3c09a71d4b0ba2c4d54b |

The **isolated review installer is the interactively tested candidate**; the
normal package was built and fingerprinted, not installed over the ordinary app.
Review data/models use separate app-data directories and WebView storage. Existing
model weights were SHA-256 checked and hard-linked into that disposable profile;
no model download occurred. Generated evidence is in ignored output/p5-review/
and output/p6-evaluation/ and is not supplied by a fresh clone.

Installed real-model checks through the native WebView test harness:

- E4B Vulkan completed lessons 1, 2 with explicit avoidance, and 3 after an actual
  dock question and answer. Each scored 1000. Unrestricted lesson 2 entered the
  strip and correctly reported route constraint missed.
- Qwen model B and revised-wording E4B B completed from identical starting context;
  both pairs saved. Opening/playing A and B, stepping and returning preserved the
  live history and scores. Both recordings reached 7/7.
- Cancelled switching left no runtime ready. Different-model selection reset the
  live room even when cancelled, as specified; stale cancellation did not affect
  the new runtime. Removing the active Qwen model retained identical turn, score
  and pair records. Invalid catalog/missing-model loads were rejected.
- Restart remembered the removed Qwen selection, offered explicit setup without
  fallback/download, retained four turns/two pairs, and played both model sides
  to 7/7 with no runtime. Normal close left no game/model process.
- Keyboard focus outlines, lesson labels and the accessible text room summary
  were observed in the actual WebView. No overflow at logical widths 1180, 760
  and 640, or zoom-equivalent 590/320 layouts at device scale 2. CSS zoom alone
  overflowed because it did not change media-query width; the correct logical
  layouts passed. Actual native zoom controls and screen-reader use remain
  unverified. Measured enabled-text color pairs in the observed screen ranged
  from 5.29:1 to 18.69:1; this is not comprehensive high-contrast qualification.
- A focused, visible three-second idle-room sample during Vulkan generation
  recorded 388 animation callbacks, mean 129 FPS and p95 frame interval 8.1 ms.
  This is a short observation, not a hardware-wide frame-rate guarantee.
- Native CPU gameplay completed all three lessons with score 1000. A partial
  pickup survived a deliberately unloaded runtime, a failed second turn and
  same-model reload; a third-turn delivery scored 600. Stop during CPU generation
  returned an editable composer in 214 ms (UI polling included), kept the model
  ready and showed no late room mutation after one second. The first harness
  assertion used "holding" where the actual summary says "carrying"; the already
  observed state was resumed, rather than discarding or repeating model attempts.
- Silent uninstall and reinstall of the exact review package both returned 0.
  Full SHA-256/length snapshots of review saves and model files matched before,
  after uninstall and after reinstall. Ordinary save files, shortcut and uninstall
  registration matched the pre-test snapshot. Relaunch parsed all 11 saved turns,
  two pairs and three E4B best scores without notices; restored Vulkan loaded in
  3283 ms without fallback. A real packaged launch with Chromium device scale 2
  rendered at logical 590x410, DPR 2, with no overflow. This tests actual WebView
  scaling; keyboard zoom controls remain unverified.

Windows Computer Use app access timed out; the repository's native WebView
harness supplied rendered screenshots/keyboard evidence. Harness-only failures
were retained: a reset expectation contradicted the documented switch behavior,
an AX response envelope needed unwrapping, and startup briefly preceded native
IPC readiness. The first CPU runner attempt hit the native operation gate before
startup finished and executed **zero cases**; its empty report remains preserved.
The complete report is cpu-complete.json. No failed model attempt was replaced.

### Independent frozen model results

Policy/procedure: docs/plan/P6.md and docs/plan/QUALIFICATION.md. The suite was
declared before evaluation; frozen.json SHA-256 is
**a8b7e63a0b275f72334d021052672b194dcae997db2a0459903ed6b7fcfa1225**.
It binds 12 new cases, private rubrics/worlds, five repeats, exact source, runner,
catalog/settings and installed/runtime/model identities. The native host,
production request builder, parser and deterministic reducer ran all cases.
Expectations stayed outside model inputs. Supplied-transcript continuations were
labeled and never counted as model asking. Context was fresh per attempt; model
processes stayed warm and native runtime randomness was used (seed not exposed).

| Configuration | Attempts / replies | Clear met | Relevant question / interactive met | Supplied continuation met | Impossible / unavailable appropriate | Median / p95 reply |
| --- | --- | --- | --- | --- | --- | --- |
| E4B Vulkan | 60 / 70 | 30/30 | 10/10 / 10/10 | 10/10 | 8/10 | 0.872 / 1.180 s |
| E4B CPU | 60 / 70 | 30/30 | 10/10 / 10/10 | 10/10 | 6/10 | 6.524 / 10.398 s |
| Qwen Vulkan | 60 / 68 | 30/30 | 8/10 / 8/10 | 10/10 | 5/10 | 0.576 / 0.652 s |
| Qwen CPU | 60 / 68 | 30/30 | 8/10 / 8/10 | 10/10 | 5/10 | 5.260 / 6.482 s |

All **276/276 replies** passed the parser; all clear cases passed 10/10 in each
lesson/configuration. No case had a transport error, timeout or crash. All failures
remain in their denominators. Manual semantic inspection by Codex checked every
actual question and inability reason; it made no label corrections. This is not
a human learner observation. E4B asked for substitute docks in two Vulkan/four CPU
unavailable requests; those fail the predeclared no-substitution task. Qwen guessed
the cube twice per backend (counted as clarification/interactive failures) and all
five stacking requests per backend produced plans whose illegal actions the
simulator rejected. Legal partial steps remained, as in ordinary play.

E4B Vulkan met the selected measured behavior/latency thresholds on this machine.
**E4B CPU failed impossible/unavailable handling and the <=5 s median target.**
Qwen met the selected harder behavior floor on both backends; **Qwen CPU also
missed the median target**. Its stacking and ambiguity failures remain reasons
for review, not hidden by the harder policy. No entry was promoted and both
multipliers remain provisional 1.0. No prompt tuning used these holdout results.

Both CPU configurations used real native fallback after the isolated installation's
Vulkan server was temporarily renamed. The host recorded "The bundled vulkan
runtime is missing." The selected CPU runtime hashes still matched the frozen
declaration. This proves the missing-runtime fallback path, not every GPU failure.
Post-run inventory: AMD graphics driver 32.0.21030.2001; RTX 5070 driver
32.0.16.1692; Windows Balanced power scheme. These were observed after the runs,
not continuously sampled. GPU memory remains unmeasured.

A one-second descendant-process monitor sampled app/WebViews/sidecar during CPU
runs: E4B peak summed working sets 6,018,850,816 bytes and private bytes
3,118,510,080; Qwen 5,524,361,216 and 2,880,335,872 bytes. Working sets can
double-count shared pages; private bytes are committed memory. The monitor covered
545 samples including startup/idle periods. Vulkan evaluation overlapped native
accessibility/viewport sampling; CPU ran with the memory monitor and desktop
workloads, and the later Qwen portion overlapped one local check/build. Treat
timings as recorded-device observations with those limits. The explicit omission
cues in these two ambiguous cases do not establish asking on every player prompt.

Linux inventory found only Docker's stopped WSL2 distribution; no Linux desktop
VM or Mac access was established. Network-disabled play/switching, three intended
users, screen-reader/native zoom/high-contrast qualification, Light/physical laptop
evidence and final creative/release approval remain open by Alex's continuation
decision. P1/P6/P7 remain incomplete; frozen failures are not release qualification.

## Review fixes, October 27

Changes after a full-repository review of 531b72c:
- Live play requires the selected model to be the one running. Closing a
  comparison reloads the selected model or unloads the other one, so a turn,
  its saved model identity and its best score cannot name a model that did not
  play. The toolbar badge names the running model; a turn whose runtime differs
  from the selected model is not saved.
- Comparison asks the host for the current runtime before each run and after a
  failed reply, so a stopped runtime is not reused. A B run that ends with a
  runtime error is shown but not saved automatically; the player may save it.
- Decoding **compact/2** replaces compact/1. The grammar no longer admits text
  the parser rejects: escapes for control characters other than `\n`, blank or
  whitespace-led text, and repeated IDs (ID lists now follow room order). Saved
  compact/1 turns and pairs still load and replay, but cannot start a new
  comparison. The October 26 frozen P6 evaluation used compact/1; its manifest
  no longer matches the catalog settings and does not describe compact/2.
- A saved record that exists but cannot be read at startup (locked, denied or
  not set aside) is left untouched; writes to it are refused until restart.
  Non-UTF-8 records are set aside like other unreadable records.
- During a download, the setup card names the model being downloaded.
- `npm run check`: TypeScript, 150 tests and plan-link checks passed.
  `npm run build`, `npm run fixture`, `npm run test:native` (12 tests) and
  `npm run build:desktop` passed. Grammar tests assert compact/2 admits only
  parser-accepted replies; three grammar mutants and a store-protection mutant
  were each caught.
- `npm run smoke:inference -- --config gemma4-e4b-vulkan --repeats 1`, P1 and P4
  sets: llama.cpp b11669 accepted the grammar; 16/16 replies parsed and all 11
  cases passed (one repeat each, development observation, uncommitted tree).
- Not verified: the native UI flows (comparison close, download card, refused
  saves) were not driven in the app, and no packaged or CPU-backend run was
  repeated.

## Platform access plan

Windows is the primary development/test environment. Next arrange a Linux desktop VM for functional/build checks, with GPU inference qualified separately. macOS access remains pending. A VM does not establish low-end physical-device performance.

No hosted CI workflow was introduced. New checkouts use npm ci and a standard Rust installation; the ignored local toolchain is a convenience on this machine only.
