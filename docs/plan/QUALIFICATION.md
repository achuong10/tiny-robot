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
