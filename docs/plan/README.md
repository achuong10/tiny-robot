# Tiny Robot: Complete Build Plan

**Updated:** October 23, 2026

**State:** Migrated into the standalone Tiny Robot repository with a P0 scaffold. Root README.md and docs/verification.md record implementation and checks; this package describes the full intended product. No model has been tested.  
**Current home:** `tiny-robot/docs/plan/`  
**Migration:** Complete folder and selected art reference copied from the website repository. This copy is now canonical.

Tiny Robot is a small, attractive local game that teaches people to communicate with an instruction-following AI. Give a robot instructions, watch what it actually does, revise the wording, and compare attempts or local models. Players prompt the robot to each goal over turns; fewer turns score more, multiplied by the chosen model's difficulty (Alex, October 24; see [Decisions](DECISIONS.md)).

The finished first version is **one polished room, three lessons, a curated local-model setup flow, and replay/comparison**. A one-lesson prototype is a feasibility checkpoint, not the finished product. The other three teaching concepts are a later expansion, not hidden first-release requirements.

## Read this package

| Document | Owns |
| --- | --- |
| [Product](PRODUCT.md) | Purpose, audience, complete first-version scope, user journeys and exclusions |
| [Lessons](LESSONS.md) | Three concrete scenarios, lesson scoring, feedback and teaching accuracy |
| [Visual and interaction design](DESIGN.md) | Selected concept, screens, assets, motion, accessibility and visual acceptance |
| [Architecture and contracts](ARCHITECTURE.md) | Module boundaries, simulation, model contract, state, persistence and failure handling |
| [Local runtime and models](MODELS.md) | Candidate stack, hardware hypotheses, model installation, catalog and qualification |
| [Build sequence](BUILD.md) | Small implementation packages, dependencies, estimates, gates and stop conditions |
| [Verification](VERIFICATION.md) | Deterministic tests, real-model evaluation, usability, offline and release acceptance |
| [Repository and delivery](REPOSITORY.md) | Repository creation, scaffolding, migration, packaging and website handoff |
| [Decisions and open questions](DECISIONS.md) | Established direction, proposed defaults, unresolved choices and change rules |
| [Technical references](REFERENCES.md) | Primary-source basis and the limits of this research |

## Direction versus proposals

Already selected by Alex: local educational game; soft isometric direction A; player choice, download and switching among curated models; mid-range first, Light option and optional Larger option; this standalone planning folder, migrated later by Alex.

This package preserves the repo's proposed three-lesson scope. It recommends a concrete build route: TypeScript/React controls, PixiJS 2D room, Tauri desktop shell, a supervised llama.cpp sidecar, and local files. These are **planning recommendations pending feasibility**, not claims of approved implementation or proven compatibility.

Alex confirmed cross-platform desktop delivery on October 23: Windows, Linux and macOS are targets, with Windows as the primary development/test environment because it is the only physical machine currently available. Linux VM testing is a proposed next test environment; macOS testing access remains to be arranged. Platform support claims require the evidence in [Models](MODELS.md) and [Verification](VERIFICATION.md).

No fixed project time, engineering-effort, agent/tool or founder-review budget caps apply. Estimates inform planning, not automatic stop conditions. Exact hardware, model artifacts, code license and release channel remain implementation/release decisions. Alex created the repository and authorized migration and scaffolding. The remaining build stages below retain their original product scope.

## First work after planning

1. Complete: portable package migrated with selected image and verified internal links.
2. Complete: standalone repo created and P0 scaffold added using [the handoff procedure](REPOSITORY.md). Manual native launch acceptance remains unverified.
3. Inventory the Windows machine, arrange Linux desktop VM and macOS test access, then prove both model tiers and one styled animated delivery. Mark unavailable configurations untested.
4. Review measured latency, failure behavior, visual quality and remaining effort before authorizing the complete build.

Build a finished narrow experience before adding more rooms or lessons. Keep exact model versions outside gameplay semantics. Do not build a creation-engine platform, multi-agent system, or generic plugin framework for this game.

## Authority and provenance

This folder owns Tiny Robot's detailed plan. The former `docs/tiny-robot-brief.md` becomes a compatibility pointer. Website business direction and publication policy remain in the website repository; this folder does not redefine them.

Basis: Alex's October 22 instructions, the selected Tiny Robot brief on website main at `b02371f078dab26cc6ecce004bf7cbf5c5c393d1`, and its supplied direction A image. The attached AI Creation Engines revision 0.2 describes a separate internal Learning Project Engine trial. Its trial budget, project schema and dependencies are not Tiny Robot requirements.

No downloads, installs, app implementation, analytics, paid offer, public publication, or new GitHub Actions workflow are authorized merely by recording this plan. The subsequent explicit migration/scaffold request authorized P0 implementation here; later product stages remain distinct work.

