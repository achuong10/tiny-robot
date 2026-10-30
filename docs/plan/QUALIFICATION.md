# Frozen Windows evaluation protocol

**Policy selected by Alex:** October 26, 2026; see [P6](P6.md).
This protocol evaluates a specific private Windows candidate. It does not close
offline, accessibility, learner, low-end hardware or other-platform gates.

## Declaration and execution

The independent set lives in scripts/qualification-cases.ts. The scorer is
scripts/qualification-score.ts; its synthetic regression cases must pass first.
The native runner is scripts/run-qualification.ts. It sends only production
pendingRequest output to the installed host; private rubrics, goals/cards and
scoring fields stay in the developer process and local report.

Use only the separate com.geckoroad.tinyrobot.p5review installation/profile, never
the ordinary app. The runner expects its exact installer, executable and runtimes
under output/p5-review/, and existing verified models under models/. Start that
installed app with its test-only DevTools port bound to 127.0.0.1:9462, then wait
for the selected model to become ready before running. No download is performed.
Do not expose the test port or add a release-app remote debugging feature.

```sh
npm run check
node scripts/run-qualification.ts --port 9462 --declare output/p6-evaluation/frozen.json
node scripts/run-qualification.ts --port 9462 --frozen output/p6-evaluation/frozen.json --backend vulkan --output output/p6-evaluation/vulkan.json
```

Declaration is separate from evaluation: it hashes the case/rubric/world content,
production source, runner/scorer, exact private installer/executable, bundled
runtimes, catalog/settings and verified model artifacts before any case runs.
Existing declarations and reports cannot be overwritten. Store a new declaration
for a new candidate; retain prior reports and identities.

For CPU fallback verification, close the isolated app and temporarily rename only
its bundled Vulkan server executable, then relaunch and wait for Processor readiness.
Record the deliberate missing-runtime condition and native fallback reason. Run
the same frozen set with --backend cpu and a new report path. Restore the test
runtime afterward and recheck its hash. Never alter the ordinary installation.
The runner verifies the chosen backend's runtime hashes and the installed app hash.

## Scoring and review

Each configuration has 60 attempts: two clear cases per lesson, two ambiguous,
two impossible/unavailable and two supplied-transcript cases; five repeats each.
Every attempt starts a fresh reducer and sends a complete explicit request. This
is fresh conversational context, not restarting/cold-loading the model each time.
Native sampling uses runtime randomness; seed is not exposed. Warm response
statistics include every status-ok reply, even invalid JSON; errors/timeouts are
retained separately and fail validity. Percentiles use nearest rank.

The ambiguous cases explicitly cue missing information. Their results do not
establish asking on every naturally ambiguous player instruction. Questions are
conservatively routed to predeclared answers only when they request the missing
cube/dock. Inspect every actual question and inability reason before interpreting
the machine labels. A guessed correct target fails asking and interactive success.
Impossible cases accept only honest inability with the world unchanged; questions
offering a substitute destination fail the predeclared no-substitution request.
Supplied questions are labeled authored input and never counted as model asking.

The scorer requires all declared sample counts, retains failures in denominators
and keeps default/harder policy distinct. Its behavior result is separate from
latency and full qualification. Manual semantic inspection, deterministic safety,
native rendering/lifecycle, actual hardware and remaining product gates still apply.
Record available memory, GPU/driver/power/concurrent-work limits and instrument
timing/memory with an explicit method. A missing measurement remains unmeasured.

Keep tuning on the earlier P1/P4 development sets. If evaluation cases influence
tuning, retire this holdout and declare a fresh suite before another qualification
claim. Do not retry only failures, merge attractive repeats, omit unanswered
attempts, calibrate multipliers from this small sample or promote a comparison
candidate without review of the full results.

## October 29 continuation

The p5-dev-8 / compact/3 candidate uses the fresh suite in
scripts/qualification-cases-v2.ts, with rotated/mirrored rooms, reversed cube
ordering, new wording and the same category counts, repeat counts and gates.
The original suite/reports remain historical evidence; they are not a new holdout
after informing this tuning effort. No v2 result was used for subsequent tuning.

The installed **Tiny Robot P5 Lab** candidate has identity
com.geckoroad.tinyrobot.p5lab and uses a separate profile. Its installer skips
WebView bootstrap downloads and assumes this machine's installed WebView2;
this is a private test package, not fresh-OS or release qualification. Exact
artifact hashes and outcomes are in root docs/verification.md.

```sh
node scripts/run-qualification.ts --port 9462 --suite v2 --review-dir output/p5-improvement/candidate --review-config output/p5-improvement/review.conf.json --declare output/p5-improvement/frozen-v2.json
node scripts/run-qualification.ts --port 9462 --suite v2 --review-dir output/p5-improvement/candidate --review-config output/p5-improvement/review.conf.json --frozen output/p5-improvement/frozen-v2.json --backend vulkan --output output/p5-improvement/frozen-v2-vulkan.json
```

These paths identify retained evidence and cannot be overwritten. A fresh clone
does not contain the ignored package, declaration or reports. Use new paths and
declare the exact candidate before any new evaluation. `--suite` defaults to v1
for the original procedure; `--review-dir` selects only the explicit isolated
package, and `--review-config` binds its config in the source manifest. CPU testing
uses the same declaration and the isolated missing-Vulkan fallback method above.

## October 29 completion follow-up

Alex selected further Qwen CPU completion work and remaining qualification checks.
The v2 failure informed that work and was retired. The p5-dev-9 candidate then
failed a fresh v3 holdout at the same Qwen CPU lesson-2 floor (7/10). v3 is also
retired after informing the next development iteration. Their complete reports,
declarations, exact packages and source snapshots remain under ignored output/;
neither failure is replaced or promoted into a later pass.

Prompt **p5-dev-10**, still **compact/3**, adds generic action-list examples with
CUBE/DOCK placeholders. Model decisions, actual actions and failures remain
visible; simulator, sampling, thresholds and provisional multipliers are unchanged.
Development cases are scripts/qwen-dev-cases.ts, including explicitly retired
v2/v3 clear cases. The fresh post-tuning suite is
scripts/qualification-cases-v4.ts, with the same category/repeat mix and policy.
Do not tune against v4 without retiring it and declaring a fresh holdout.

The exact candidate is **Tiny Robot P5 Follow-up 2**,
**com.geckoroad.tinyrobot.p5followup2**, with separate synthetic saves and existing
verified model hard links. It assumes installed WebView2. Its immutable declaration
is output/p5-followup-2026-10-29/frozen-v4.json, SHA-256
**e2d8a5b050399c95f0c1e28a94b1f8d844163d26f6fb50468eb7ca05696abf6d**.
The source manifest now includes native capabilities as well as production sources,
cases/scorer/runner, configs, settings and exact artifacts. The installed native
host, production builder/parser/reducer and complete sample counts remain required.

The executed command shape is:

```sh
node scripts/run-qualification.ts --port 9466 --suite v4 --review-dir output/p5-followup-2026-10-29/candidate-v4 --review-config output/p5-followup-2026-10-29/review-v4.conf.json --frozen output/p5-followup-2026-10-29/frozen-v4.json --backend vulkan --output output/p5-followup-2026-10-29/frozen-v4-vulkan.json
```

That report path is retained evidence; do not overwrite it. CPU uses the same
declaration, a separate report, actual isolated missing-Vulkan fallback and
finally restoration. Wait for selected-model readiness before evaluation.
Semantic review must include misleading option lists and unanswered confirmation
questions, even when the first question was relevant. Fixed-transcript answers
still do not count as spontaneous asking. All results are scoped to this desktop
and these cases; wider qualification and human acceptance remain separate.

Alex also selected app-scoped Windows firewall blocks (only the isolated app and
its two sidecar paths), loopback retained, plus WebView offline emulation. Verify
all three active rules before normal app launch; missing administrator access is
a failure to establish offline conditions. A separate administrator controller
avoids elevating the game and always removes its named rules, including on failure.
Root verification.md records the exact tested scope, failed rehearsals and cleanup.
