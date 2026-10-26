# P3 beginner observation

Status: first observation completed October 25; Alex fully accepted P3 on October 26.
One beginner with little or no prior AI experience completed the goal in five
turns (score 200), answered a real clarification, then completed a revised attempt
in one turn (score 1000). The agent launched the app and gave neutral task prompts;
it entered no gameplay input. Outside facilitator help was not reported.

The participant could not explain the model's input or whether retrying trained it.
Retained instruction text made it unclear what would be resent. The result-checking
interview question was itself unclear, so that answer is not evidence that the
participant failed to inspect the room. Two valid but ineffective move plans also
left the room unchanged without a useful explanation.

The October 25 follow-up added explanations beside the controls and feedback for
plans that make no changes. On October 26 Alex rejected the explanatory block as
unnecessary and requested a simpler interaction: Enter submits a single-line
instruction, the composer clears after acceptance, and a compact transcript shows
submitted prompts and clarification answers beside the goal. Failed prompts return
for editing. The explanatory block is removed. Alex accepted this revised UX as
part of full P3 acceptance; no additional participant repeat was conducted and no
learning-efficacy claim follows from one observed participant.
Participant installation, download, restart and replay were not observed. The test
computer already contained the app, model and QA scores. Raw instructions, answers,
transcripts and screenshots remain only in ignored output/p3-beginner/.
Network-disabled testing remains deferred and unverified. Alex's acceptance closes
P3 with that recorded evidence limit; it does not claim an offline test passed.

Use the current private Windows candidate identified in [Verification](verification.md).
It uses the model already installed on the test computer; do not count that as a
first-time model-download observation. Do not download another model for this check.

## Before the session

- Choose one person reasonably matching the beginner audience. Record prior AI
  experience using an anonymous participant label; no identifying details needed.
- Record the candidate installer SHA-256, date, Windows version and whether the
  model and app were already installed.
- Let the participant run the private installer and launch Tiny Robot. Explain
  that this is an unfinished local prototype. Record any installation help.
- Keep the first room reset. Do not give the participant an instruction to copy.

## Observe

Ask: "Read the goal and try to complete it. Say what you are looking for or
expecting as you go."

1. Observe finding the goal, writing an instruction, Run and checking the room.
2. Let them answer a clarification if the model asks. If none occurs, record that;
   do not manufacture a question or claim the flow was observed.
3. Ask them to revise or try a different instruction. Observe continuation versus
   Reset and whether the feedback makes the next step clear.
4. Ask them to close/reopen the app and find a saved turn to replay. Explain that
   the best score and saved turns persist, while the live room starts fresh.

Avoid coaching unless blocked. For each intervention record what blocked them,
what help was given and whether they recovered. Record visible errors, confusion
and unexpected model results without attributing hidden reasoning to the model.

## Ask afterward

- What did the robot receive? Could it see the goal card?
- After a Run, how did you decide whether the goal was met? Would the written
  reply alone be enough? Does success prove the model understood?
- Did revising the instruction train the model?
- What would you change about the screen or feedback?

## Record and decide

Add dated observations and interventions to the verification record. Separate
participant statements, observed actions and facilitator interpretation. Resolve
critical installation, first-loop and feedback issues before P4. An unobserved
clarification remains a coverage gap. Alex retains the screen/creative review.
If proceeding before an acceptance gate closes, record Alex's explicit continuation
decision and the remaining limitation; never label the gate passed.
