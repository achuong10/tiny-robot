# Tiny Robot: Complete Build Plan

**Updated:** October 26, 2026

**State:** P3 fully accepted by Alex on October 26 for the private Windows lesson 1 build. P4 lessons and the P5 private choice/comparison implementation are built and await Alex's review. The second model is a comparison candidate; release qualification and Light remain open with P1. P2 visual proof passed Alex's review. Root README.md and docs/verification.md record implementation, artifact identity, acceptance and remaining evidence limits; this package describes the full intended product.
**Current home:** `tiny-robot/docs/plan/`  
**Migration:** Complete folder and selected art reference copied from the website repository. This copy is now canonical.

October 26 continuation: the private Windows review package and 240 frozen native
model attempts are recorded in root docs/verification.md. Both CPU candidates
missed the selected median target; E4B CPU also missed the inability gate. P6/P7
remain incomplete, with platform/tester/offline access recorded as blockers at
Alex's direction. See the P6/P7 plans below; no acceptance or release is inferred.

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
| [P5 choice and comparison](P5.md) | Model lifecycle, management, paired runs and verification sequence |
| [P6 polish and qualification](P6.md) | Selected qualification policy, local checks and remaining evidence gates |
| [P7 package and handoff](P7.md) | Target packages, lifecycle checks, notices and final approval |
| [Verification](VERIFICATION.md) | Deterministic tests, real-model evaluation, usability, offline and release acceptance |
| [Repository and delivery](REPOSITORY.md) | Repository creation, scaffolding, migration, packaging and website handoff |
| [Decisions and open questions](DECISIONS.md) | Established direction, proposed defaults, unresolved choices and change rules |
| [Technical references](REFERENCES.md) | Primary-source basis and the limits of this research |

## Direction versus proposals

Already selected by Alex: local educational game; soft isometric direction A; player choice, download and switching among curated models; mid-range first, Light option and optional Larger option; this repository as the canonical home.

The three-lesson scope remains. The implemented Windows prototype uses TypeScript/React controls, a PixiJS 2D room, a Tauri desktop shell, a supervised llama.cpp sidecar, and local files. Other product surfaces and platforms remain future work; see [Decisions](DECISIONS.md) for selected defaults and [Verification](VERIFICATION.md) for acceptance criteria.

Alex confirmed cross-platform desktop delivery on October 23: Windows, Linux and macOS are targets, with Windows as the primary development/test environment because it is the only physical machine currently available. Linux VM testing is a proposed next test environment; macOS testing access remains to be arranged. Platform support claims require the evidence in [Models](MODELS.md) and [Verification](VERIFICATION.md).

No fixed project time, engineering-effort, agent/tool or founder-review budget caps apply. Estimates inform planning, not automatic stop conditions. Windows hardware, pinned development artifacts, Gemma 4 E4B for P3 and private unsigned NSIS packaging are recorded. Code license and public release remain undecided. The remaining stages retain their original product scope.

## Current checkpoints

1. Complete: portable package migrated with selected image and verified internal links.
2. Complete: standalone repository and P0 native checks; P2 visual proof accepted by Alex.
3. Open: close P1's CPU latency and Light qualification gaps; arrange Linux desktop VM and macOS test access.
4. Complete: Alex fully accepted P3 on October 26, including the Enter-to-send composer, compact prompt transcript and removal of explanatory notes. This closes P3's founder/screen/clarity acceptance gates. Network-disabled testing remains deferred and unverified; no additional beginner session is claimed. The repository's docs/p3-observation.md contains the observation record.
5. Built, awaiting review: P4 lessons 2 and 3 on Windows, October 26. Root docs/verification.md records the checks, real-model observations, package identity and open evidence.
6. Built, awaiting review: private Windows P5 model management and A/B comparison. Qwen3 4B is a labeled comparison candidate; P1/P6 qualification is retained. See [P5](P5.md).

Build a finished narrow experience before adding more rooms or lessons. Keep exact model versions outside gameplay semantics. Do not build a creation-engine platform, multi-agent system, or generic plugin framework for this game.

## Authority and provenance

This folder owns Tiny Robot's detailed plan. The former `docs/tiny-robot-brief.md` becomes a compatibility pointer. Website business direction and publication policy remain in the website repository; this folder does not redefine them.

Basis: Alex's October 22 instructions, the selected Tiny Robot brief on website main at `b02371f078dab26cc6ecce004bf7cbf5c5c393d1`, and its supplied direction A image. The attached AI Creation Engines revision 0.2 describes a separate internal Learning Project Engine trial. Its trial budget, project schema and dependencies are not Tiny Robot requirements.

Recording this plan alone authorizes no downloads, installs, analytics, paid offer, public publication or GitHub Actions workflow. Subsequent requests authorized P0-P3 implementation and private Windows packaging; future stages and public release remain distinct work.

