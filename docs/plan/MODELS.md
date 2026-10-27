# Local Runtime, Models and Hardware

## Proposed implementation route

Use an app-owned, pinned llama.cpp executable bundled with the desktop app. The native host supervises it, exposes narrow typed inference commands and downloads curated GGUF weights separately. This minimizes the player's setup steps and lets the app manage progress, integrity, one-model-at-a-time loading and shutdown.

This route is implemented in the private P3 Windows build. Development inference, cancellation, lifecycle and private packaging checks are recorded in root docs/verification.md; frozen model qualification, network-disabled play and Linux/macOS verification remain open. Framework capabilities alone do not establish those results.

| Alternative | Useful property | Why not the default |
| --- | --- | --- |
| User-installed Ollama or similar runtime | Fast developer experiment; familiar model management | Additional installation/service and ownership concerns for a beginner-facing product |
| Browser inference | Potentially simple browser delivery | Hardware/browser support, weight storage and lifetime need a separate proof; not assumed equivalent |
| Fixed-camera native game engine | Strong game tooling | Adds a separate UI/runtime integration path when one small 2D room is sufficient |
| Cloud inference | Avoids local resource constraints | Conflicts with selected local/offline purpose |

A developer may use an external runtime for a disposable experiment, clearly labeled. The finished setup flow must still meet the agreed install/switch/offline contract. Changing to an external-runtime dependency is a product decision, not a hidden implementation shortcut.

## Initial candidates, not a release catalog

Start with one family to reduce differences in chat templates and licensing investigation. The official Qwen model cards list Qwen3-1.7B, Qwen3-4B and Qwen3-8B with Apache-2.0 license metadata. These are reasonable **candidate checkpoints**, not a claim that they are newest, best or suitable. Investigate non-thinking mode for bounded responses. Verify actual runtime behavior, not merely a prompt requesting no thinking.

| Tier | Initial candidate | Proposed evaluation configuration | Hardware hypothesis to test |
| --- | --- | --- | --- |
| Light | Qwen3-1.7B | GGUF Q4_K_M candidate, short context, one request | 8 GB total RAM, supported CPU-only laptop |
| Balanced | Qwen3-4B | Same action contract/context limit, CPU and available acceleration | 16 GB total RAM, ordinary modern laptop/desktop |
| Larger, optional | Qwen3-8B | Same lesson rules; accelerated path if qualified | 24-32 GB total RAM or independently tested GPU configuration |

These RAM figures are test hypotheses, not minimum requirements or download sizes. Runtime/KV cache, OS, graphics and app memory all matter. GPU/VRAM support, CPU instruction sets, OS versions, quantization source, download bytes, disk space and actual latency remain unknown. Do not publish compatibility claims from parameter counts or GGUF file size.

Resolve exact artifacts before downloading: upstream revision, quantizer/repository identity, file name, immutable artifact URL, bytes, SHA-256, license/notice requirements and compatible pinned runtime. The upstream source-weight license alone is insufficient provenance for a third-party conversion. Prefer verified upstream artifacts or a reproducible conversion with documented provenance. Do not invent hashes or use mutable `latest` references in a release manifest.

Model licensing must be described accurately; downloadable weights are not automatically open source. Keep code/art licenses separate from model terms. No model has been qualified by writing this document.

## Target platforms and available testing

Windows, Linux and macOS are desktop product targets from the start. Alex currently has one Windows machine, so Windows is the primary development and test environment. Inventory its actual OS version, architecture, CPU, memory and graphics before pinning prerequisites; Windows 11 x64 remains a hypothesis until confirmed. Do not equate a framework's supported-platform list with tested Tiny Robot support.

| Target | Test approach | Evidence boundary |
| --- | --- | --- |
| Windows | Native development, full packaged gameplay, model lifecycle and measured performance on Alex's machine | Results apply to the recorded machine/configuration; one machine does not establish all Light/Balanced hardware claims |
| Linux | Proposed full desktop VM on Windows for Linux build, installer, webview, filesystem, offline gameplay and CPU inference checks | Record distro, VM software, virtual CPU/RAM and graphics configuration; VM results do not establish native Linux GPU support or representative physical-device latency |
| macOS | Arrange access to a Mac or a suitable remote Mac/tester for build, packaging and native interaction checks | Remains untested until actual macOS evidence exists; Windows/Linux tests cannot substitute |

Select Linux distro, VM tooling and guest resource allocation during setup after checking the Windows host. A VM is a proposed method, not an installed environment or a validated low-end hardware proxy. Containers or headless tests can supplement checks but do not establish desktop rendering, installer or input behavior. Choose supported OS versions and CPU architectures from verified build/test results; cross-platform scope does not promise every architecture or distribution.

Maintain separate target, built, VM-tested, native-tested and release-qualified status per OS/architecture/backend. Platform-specific candidates may be reviewed separately, but unfinished targets remain visible; do not declare the complete cross-platform release finished while one is unqualified. Preserve shared lesson, inference and save contracts while isolating platform-specific paths, binaries and lifecycle behavior in the host.

A CPU path is required for the Light claim. Evaluate one accelerated backend only when it materially helps Balanced on available hardware. Pin and package its required dependencies and fallback behavior. Do not build an automatic matrix of every GPU vendor and OS for the first release.

## Player model setup

The private P5 prototype exposes E4B and a clearly labeled Qwen3 4B comparison
candidate. Its development observations do not establish release qualification or
Light hardware support. The release-catalog requirements below still apply before
calling the finished product qualified.

1. Inspect available OS/architecture and best-effort memory/disk information locally. Label incomplete detection. Offer manual choice and tested examples.
2. Show only release-qualified entries. Each card shows model name, tier, exact download size, required available disk, supported/tested configurations, observed response-time context and license link.
3. On explicit Download, check disk headroom, fetch from the catalog's fixed permitted origin and redirects, write to a temporary app-owned file and display received bytes.
4. Cancellation stops transfer and removes partial bytes by default. First version may restart downloads instead of implementing resumability; the UI must say so. Handle connection loss and disk-full without corrupting installed models.
5. Verify expected length and SHA-256; only then atomically move to the installed-model directory. A mismatch blocks loading and offers a fresh download.
6. Start the selected model. Ready means health check and a bounded schema-response probe passed. Probe time is separate from gameplay latency.
7. Offline launch uses the bundled catalog and installed artifacts. License notices/help are bundled too; no font, catalog or asset fetch is needed to play.

Exact peak disk requirement includes temporary files and any old model retained during replacement. Downloading a second model must not silently remove the first. Deletion is explicit and affects model files only; progress and saved replays survive.

## Process boundary

The host launches only the bundled binary with application-owned arguments and a verified model path inside application storage. Do not expose a generic shell command to the frontend. Run one model process and one active generation, with an explicit context/output cap and thread budget.

If using llama-server transport, bind to loopback only on an available port, require a per-session random credential, and keep credentials/endpoint out of rendered content and logs. The native host is the only intended caller. Prove that the pinned server rejects unauthorized requests and that unused executable/tool capabilities cannot be reached. Disable optional tools, remote model fetching, browsing and other unnecessary features. If the chosen build cannot narrow this surface adequately, use a smaller sidecar protocol or different build before release.

The frontend loads only bundled app resources and has a restrictive CSP. Native commands accept catalog IDs and validated request data, not arbitrary paths, URLs or process arguments. The host validates all IPC inputs. Prompt text and model output never become executable markup or commands.

On app close, cancel generation, stop the owned process and verify no orphan remains. Test crash recovery, port collisions and stale process cleanup. Never kill unrelated user runtime processes. Avoid repeated background loading after failure.

## Switching

Switch only from a stopped/finished attempt. Snapshot/persist required state, invalidate request identity, stop and unload the old model, release its memory, then load the new one. Keep lesson and attempt records intact. Confirm readiness before enabling Run.

A failed switch leaves the room accessible and clearly shows no model ready. Let the user reload the previous installed model or select Light; do not silently reload or download something else. Run paired comparisons sequentially to avoid doubling memory needs.

## Qualification and performance budget

P6 evaluation targets selected October 26, not measurements: warm response median at most 5 seconds and p95 at most 12 seconds on Balanced; median at most 10 seconds and p95 at most 20 seconds on Light; loading generally within 30 seconds on the tested device; 30 FPS or better during inference with responsive Stop and typing. Light remains unqualified. Revise targets only through an explicit decision; never replace observed results with target values.

Measure the complete app and model together. Record model-load time, warm/cold generation, schema validation and time to first visible action separately. Animated path duration is not model latency. Include clarification calls and malformed/timeout results in qualification statistics.

A catalog entry qualifies only with the same fixed cases, repeat counts and evaluation process in [Verification](VERIFICATION.md). If Light cannot produce usable outcomes, first simplify response shape/context or evaluate a smaller alternative. If it still fails, report the gap and revisit support. No fabricated Light badge or cloud fallback.

## Updates and cost

Use a bundled versioned catalog; app upgrades introduce new approved entries. No background catalog or model updates in v1. Existing attempts retain exact model/runtime identity. Offer manual app update instructions; do not require a separate update service.

No hosted inference cost or Gecko Road backend is needed. Development still costs hardware time, app packaging/signing effort, distribution bandwidth and maintenance. Model downloads use the verified distributor's permitted channel. Before public distribution, check its availability and terms and record a recovery path for removed artifacts. Do not promise zero cost or unlimited hosting.
