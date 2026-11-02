# Verification and limitations

Updated November 1, 2026. Tiny Robot is an experimental Windows desktop project. This record separates deterministic checks, historical model observations, and unverified product claims.

## Current source checks

Behavior checks recorded against original source baseline `c1651c8` (the same file tree as sanitized commit `f85cfb0`), with showcase preparation and verification refreshed October 30. The preparation adds documentation and native captures, a browser favicon, a page description, and explicit test discovery under `tests/` so ignored preview copies cannot contaminate the suite. Gameplay, prompt text, native behavior, and dependency versions are unchanged. Historical report commit IDs and source digests retain their original provenance.

| Check | Result |
| --- | --- |
| `npm run check` | Passed: TypeScript, 513 tests across 16 files, and documentation links/fences |
| `npm run build` | Passed: production browser bundle |
| `npm run fixture` | Passed: 104 deterministic scenarios plus retained cross-turn route history |
| `npm ci` in a separate source directory | Passed, followed by all 513 tests and the production browser build |
| Separate-source Windows native checks | Passed: 14 Rust tests and an offline, locked desktop build |

The November 1 reconciliation reran the root source checks: all 513 tests, documentation validation, browser build, deterministic fixtures, 14 offline/locked Rust tests, and the Windows desktop build passed. No new model run or rendered acceptance session was performed for this synchronization.

The tests cover simulation rules, all puzzle witnesses, intermediate saves/replay, comparison reconstruction, observation privacy, response validation, lifecycle/cancellation, resource effects, renderer microsteps, and React effect regressions. Fixtures use scripted actions and do not measure model capability.

The separate source directory contained only current source files and separately provisioned pinned runtime archives. Both archives were rechecked by the artifact fetcher before extraction; no runtimes or models were downloaded for that check. Native checks reused the existing Rust toolchain, Cargo cache, Windows prerequisites, and build cache. This verifies relocation of the source and documented runtime layout on this development machine, not installation on a clean machine.

## Recorded native evidence

Before this documentation cleanup, the October 30 source baseline passed 14 Rust tests, an offline desktop build, and deterministic fixtures on Windows. Regression coverage included delayed Pixi initialization/replay acknowledgement and catalog-only model license opening. The actual Windows URL opener was exercised by an isolated production-module probe; the complete installed-app link journey was not.

Earlier private Windows builds exercised explicit model download, verified loading, turns, clarification, Stop, saved replay, model switching, paired comparisons, and process cleanup. Those observations belong to their specific builds and limited early lessons. They do not qualify a fresh install or all 100 levels in the current native application.

The October 30 showcase review used a separately identified source build and isolated saves, with existing Gemma 4 E4B and Qwen3 files checked against their pinned SHA-256 values before reuse. Actual Gemma Vulkan interaction verified level 1 delivery (seven committed microsteps, 33 energy), saved replay, and a saved wording comparison. B deliberately requested the other cube; the game correctly reported the original goal unmet and kept the live best score at 1000. A coached level 31 carry stage reached the temporary socket with 44 energy; this was partial puzzle progress, not a completed level.

A second review copy intentionally omitted the Vulkan runtime. The app reported the missing graphics runtime, fell back to CPU, restored the selected model and saved pair after restart, and allowed Stop during generation. Stop settled with the initial room and all 40 energy unchanged, retained the instruction, and re-enabled Run. Resubmitting that instruction completed the delivery with 33 energy. Both review app exits left no Tiny Robot or llama-server process running. See the [native demonstration](demonstration.md) for selected real-inference captures. This bounded journey does not qualify every model, level, or failure mode.

Development environment: Windows 11 x64, Ryzen 7 7800X3D, approximately 63 GiB RAM, RTX 5070; Node 24.14.1, npm 11.11.0, Rust 1.99.1. This is one development desktop, not representative low-end hardware.

## Real-model puzzle experiment

The recorded run completed October 29, 2026, Pacific time (October 30 UTC), with llama.cpp **b11669**, prompt **p6-puzzles-1**, `compact/3`, 4096-token context, non-thinking generation, and one repeat on Windows Vulkan. Cases and model settings were fixed before the run.

| Cases | Gemma 4 E4B | Qwen3 4B |
| --- | --- | --- |
| Explicitly staged puzzles, levels 31–100 | 70/70 | 70/70 |
| Earlier room/equipment regressions | 2/2 | 2/2 |
| Separate goal-only challenges, at most four turns | **0/14** | **0/14** |

Across 172 attempts and 940 actual replies, all replies parsed, with no reported transport failure or truncation. Every staged case checked intermediate placements, error-free execution, and the final objective; both models finished level 100 with six energy.

Goal-only failures included occupied-dock placements, omitted pickups, and incorrect plate/receiver sequencing. The models can execute explicit player plans; autonomous puzzle planning remains unreliable. Parsing success is not task success. This mixed result must not be described as a fully passed smoke run, release qualification, or proof of educational effectiveness.

The [sanitized result summary](evaluation/puzzles.json) preserves per-case pass/fail results, settings, executed-source digests, and the original report digest. It omits local paths, runtime logs, and transcripts. Full local reports remain ignored; the summary is a historical development record, not an independently reproduced benchmark of this documentation revision.

Reproduction requires separately fetched developer artifacts:

```sh
npm run smoke:inference -- --set puzzles --config gemma4-e4b-vulkan,balanced-vulkan --repeats 1
```

See [development](development.md) for setup and download sizes. A new stochastic run can differ; retain its failures and settings.

The same historical run recorded cancellation becoming idle in 36/38 ms, unauthorized chat/slots returning 401, disabled web root/tools, rejected properties mutation, and process/port cleanup. The occupied-port probe ran for E4B only. These bounded observations do not constitute a full security audit or current cross-platform guarantee.

## Rendered evidence

Earlier browser inspection exercised the grouped 100-level selector, previous/next controls, clue limits, equipment disclosure, larger boards, labels, and keyboard interaction. A 590×820 viewport showed no horizontal overflow. Scripted renderer checks covered conjunction/memory gates, transfers, and all 124 microsteps of the final vault.

The [README image](images/workshop.jpg) is an actual production browser preview with no model loaded. The [completed vault image](images/vault-scripted.jpg) is explicitly labeled scripted renderer evidence. Neither is native/model gameplay evidence. See [image provenance](images/README.md) for capture dates and context.

The refreshed production browser preview was exercised at 1440×900, 640×900, and 390×900. All 100 level options, previous/next navigation, clue disclosure/reset, final-level clue absence, and keyboard focus were checked. Captures had no horizontal overflow or browser console/page errors after the favicon correction. Native window captures remain separate from browser and scripted-renderer evidence.

## Public-content preparation

The current candidate and 426 distinct historical blobs across all 17 locally reachable commits were scanned for common credential formats, credential-bearing URLs, and personal Windows/Unix paths; no matches were found. Tracked history contains no model weights, executable runtimes, environment files, or private-key files. Pattern scanning is bounded evidence, not a complete security audit.

The sanitized puzzle summary was checked against the preserved original report digest, source digests, and per-case results. New native images contain only authored demonstration instructions. The repository's all-rights-reserved notice and npm `UNLICENSED` metadata are consistent. Publisher metadata at the pinned [Gemma](https://huggingface.co/google/gemma-4-E4B-it-qat-q4_0-gguf/tree/4b4a2c1d584be7264f87aac328a1bc739ce81b6c) and [Qwen](https://huggingface.co/Qwen/Qwen3-4B-GGUF/tree/bc640142c66e1fdd12af0bd68f40445458f3869b) revisions identifies Apache-2.0, matching the existing model notices. Models remain separately downloaded, unbundled files.

At Alex's request, all 17 locally reachable commits were rewritten on October 30 to replace the personal author/committer email with the verified GitHub noreply address. Commit file trees, messages, names, dates, and parent topology were checked against the original history; one existing signature was removed because its commit ID changed. The repository's local future-commit email now uses that noreply address. The rewrite preserved the index and every working file; this paragraph is a subsequent documentation update. An ignored local backup and local recovery metadata retain the original history.

Alex authorized reconciliation and remote synchronization on November 1. The sanitized history must replace remote `main` using an explicit expected-old lease, preserving any unexpected remote work rather than merging the unsanitized ancestry back in. Repository synchronization does not authorize changing private visibility or publishing an installer. Existing clones and local recovery metadata can still retain the original history. The historical evaluation's original commit identifiers were retained rather than silently rewriting its evidence.

A Gecko Road case-study draft was built and inspected in an isolated website preview at desktop, tablet, and mobile widths. It labels the prototype, real native demonstration, historical mixed model results, and remaining limits. The saved draft stays outside public website routes and assets. Repository visibility, source synchronization, and website publication remain separate actions.

## Open coverage

- Linux/macOS builds, sidecars, packaging, and native interaction are unverified; pinned runtimes currently target Windows x64 only.
- Low-end hardware compatibility and model qualification across representative machines remain open. Qwen3 is a comparison candidate, not a qualified Light option; both score multipliers remain provisional 1.0.
- Newer levels lack complete CPU, installed-native, network-disabled, and intended-user difficulty coverage. The game's local/offline design is not a completed offline acceptance test.
- Accessibility validation remains incomplete, including screen-reader behavior and broader native zoom/high-contrast coverage.
- Clean-machine installation, current full-campaign lifecycle testing, public distribution, and educational effectiveness are unverified.
