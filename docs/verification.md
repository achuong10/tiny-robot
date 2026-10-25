# Verification record

Scaffold verification, October 23-24, 2026.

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
- Installer, signing, offline model inference, model tiers, real-model safety and performance: **not implemented or qualified**.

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

Not verified or open:
- Alex's review against direction A. This is required before broader asset production.
- Frame rate and CPU use on low-end hardware. The ticker runs continuously for idle motion.
- 200% zoom, high contrast, screen reader output, and the Linux and macOS webviews.
- "Carry past scenery": the route passes cube B, not scenery. Scenery sits on the walls and rim because the simulator has no blocked cells.
- A cube carried through a turn between front and back views switches in front of or behind the robot at the turn's midpoint, which is a visible pop.
- The dock pulse and success hop were seen only in single frames.

## Platform access plan

Windows is the primary development/test environment. Next arrange a Linux desktop VM for functional/build checks, with GPU inference qualified separately. macOS access remains pending. A VM does not establish low-end physical-device performance.

No hosted CI workflow was introduced. New checkouts use npm ci and a standard Rust installation; the ignored local toolchain is a convenience on this machine only.
