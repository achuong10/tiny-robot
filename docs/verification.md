# Verification and limitations

Updated December 24, 2026. Tiny Robot is an experimental Windows desktop project. Deterministic checks, historical model observations, and product acceptance are separate evidence.

## Local checks

Run from the repository root; see [development](development.md) for prerequisites.

| Check | Latest result |
| --- | --- |
| `npm run check` | Passed: TypeScript, 505 tests across 16 files, documentation links and fences |
| `npm run build` | Passed: production browser bundle |
| `npm run fixture` | Passed: 104 deterministic scenarios plus retained cross-turn route history |
| `npm run test:native -- --locked` | Passed: 15 Rust tests on Windows x64 |
| `npm run build:desktop -- --ci -- --offline --locked` | November 30: Windows executable built using the installed toolchain and runtime artifacts |
| `npm run package:windows -- --ci -- --offline --locked` | November 30: unsigned Windows x64 NSIS preview built with bundled CPU/Vulkan runtimes, app-local Microsoft C++ libraries, and dependency notices |
| `npm audit` | No known npm vulnerabilities reported |

The desktop build and installer were not repeated after November 30. The public preview therefore does not contain the December 24 fixes for replay start and for reporting a failed last write of a model download.

GitHub Actions repeats the first three checks on Linux and the Rust tests on Windows for every pull request and every push to `main`. It downloads no model or llama.cpp runtime and builds no installer, so it does not cover real inference or packaging.

Coverage includes simulator rules, all puzzle witnesses, intermediate saves/replay, comparison reconstruction, observation privacy, response validation, lifecycle/cancellation, equipment effects, renderer microsteps, and React effects. Developer-download checks cover checksum/length rejection, interrupted transfers, HTTP errors, and failed file replacement. Fixtures and synthetic tests do not measure model capability.

The November 30 builds reused the development machine's Rust toolchain, Cargo cache, Windows prerequisites, and pinned runtime files. No models or AI runtimes were downloaded for them; Tauri fetched its pinned NSIS packaging tools. The December 24 Rust tests ran with the bundled runtimes left out of the build configuration, as on GitHub Actions. A previous separate-source install/build also passed on this machine; a clean-machine install remains unverified.

## Windows preview packaging

The November 30 preview includes the app, both pinned llama.cpp runtimes, Microsoft C++ redistributable DLLs beside each executable, and original/third-party dependency notices. Models remain separate explicit downloads. The installer is unsigned; see [installation](install.md) for access and requirements.

An installer with the same resources and application source, but a separate review name and app-data identity, was installed on the development Windows desktop. Both packaged runtimes started with `--version`. An existing Gemma 4 E4B file was SHA-256 checked before reuse without downloading. The installed app loaded it on Vulkan and completed the documented level 1 instruction: seven microsteps, 33 energy, goal met, score 1000. The turn and best score were saved. Closing the window left no app or llama-server process running. The normal player profile was not used.

This isolates the packaging journey and preserves existing saves; it does not prove a clean PC, unsigned-installer acceptance, model-download delivery, or full-campaign behavior. The public preview retains those limits.

## Native interaction

The October 30, 2026 Windows review used a separately identified source build with isolated saves. Existing Gemma 4 E4B and Qwen3 files were checked against their pinned SHA-256 values before reuse.

Actual Gemma Vulkan interaction verified level 1 delivery (seven committed microsteps, 33 energy), saved replay, and a saved wording comparison. B deliberately requested the other cube; the evaluator reported the original goal unmet and retained the live best score of 1000. A coached level 31 stage reached its temporary socket with 44 energy; that was partial progress.

A second review copy omitted the Vulkan runtime. The app reported the missing runtime, fell back to CPU, restored the selected model and saved pair after restart, and allowed Stop during generation. Stop retained the instruction and left the initial room and 40 energy unchanged. Resubmission completed the delivery with 33 energy. Both app exits left no Tiny Robot or llama-server process running. These observations belong to that build and bounded journey, not all models, levels, or failure modes. See the [native demonstration](demonstration.md).

Development environment: Windows 11 x64, Ryzen 7 7800X3D, approximately 63 GiB RAM, RTX 5070; Node 24.14.1, npm 11.11.0, Rust 1.99.1. This is one desktop, not representative low-end hardware. A bounded Vulkan smoke check on November 1 passed explicit delivery and held-cube continuation for both catalog models (four attempts, six replies), plus cancellation, restart, authorization, and cleanup probes. This was developer-harness execution, not full native interaction or model qualification.

## Historical model experiment

The run completed October 29, 2026, Pacific time, with llama.cpp **b11669**, prompt **p6-puzzles-1**, `compact/3`, 4096-token context, non-thinking generation, one repeat, and Windows Vulkan. Cases and settings were fixed before the run.

| Cases | Gemma 4 E4B | Qwen3 4B |
| --- | --- | --- |
| Explicitly staged puzzles, levels 31–100 | 70/70 | 70/70 |
| Earlier room/equipment regressions | 2/2 | 2/2 |
| Separate goal-only challenges, at most four turns | **0/14** | **0/14** |

Across 172 attempts and 940 replies, all replies parsed, with no reported transport failure or truncation. Staged cases checked intermediate placements, error-free execution, and the final objective; both models finished level 100 with six energy. Goal-only failures included occupied destinations, omitted pickups, and incorrect plate/receiver sequencing.

The models executed detailed player plans; autonomous puzzle planning remained unreliable. Parsing success is not task success. These mixed results do not establish a fully passed smoke run, model qualification, or educational effectiveness.

The [sanitized result summary](evaluation/puzzles.json) retains per-case failures, settings, executed-source digests, and the original report digest. Its source hashes describe the historical tree, including tools since retired. It omits local paths, logs, and transcripts; it is not a benchmark rerun of the current revision.

To repeat the puzzle experiment with separately fetched artifacts:

```sh
npm run smoke:inference -- --set puzzles --config gemma4-e4b-vulkan,balanced-vulkan --repeats 1
```

New stochastic results can differ. Reports preserve all attempted cases, failures, settings, and timings. `--profile` omits security, cancellation, and restart probes, so it cannot establish a full smoke pass. The historical run observed cancellation, loopback authorization, disabled web/tools, and process cleanup; those bounded probes are not a full security audit.

## Rendered evidence

Earlier production-browser inspection exercised all 100 level options, navigation, clue disclosure/reset, final-level clue absence, equipment rules, keyboard focus, and larger boards. Checks at 1440×900, 640×900, and 390×900 found no horizontal overflow or console/page errors. Scripted renderer checks covered conjunction/memory gates, transfers, and all 124 microsteps of the final vault.

The [README image](images/workshop.jpg) is a browser preview with no model loaded. The [completed vault image](images/vault-scripted.jpg) is explicitly labeled scripted renderer evidence. Native images show selected real inference. See [image provenance](images/README.md) for dates and context.

## Public source content

On November 1, the candidate files and 437 distinct historical blobs across 18 locally reachable commits were scanned for common credential formats, credential-bearing URLs, and personal Windows/Unix paths; no matches were found. That reachable history contained no model weights, executable runtimes, environment files, or private-key files. Commit identities used GitHub noreply addresses. This bounded historical scan does not establish the contents of later commits, unreachable objects, other clones, or remote-only references.

Original source and artwork remain all rights reserved. Dependencies, bundled runtime components, and separately downloaded models retain their own terms; see [LICENSE](../LICENSE) and [third-party notices](../src-tauri/notices/THIRD-PARTY-NOTICES.txt). Public source availability grants no open-source reuse license.

## Open coverage

- Linux/macOS builds, runtimes, packaging, and native interaction remain unverified; pinned runtimes target Windows x64 only.
- Low-end hardware and model qualification remain open. Qwen3 is a comparison candidate; both score multipliers are provisional 1.0.
- Newer levels lack complete CPU, installed-native, network-disabled, and intended-user difficulty coverage.
- Accessibility validation remains incomplete, including screen-reader behavior and broader native zoom/high-contrast coverage.
- Clean-machine installation, current full-campaign lifecycle testing, and educational effectiveness remain unverified.
