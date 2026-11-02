# Screenshot provenance

These are existing captures of Tiny Robot, inspected for this portfolio update. They contain the game's original code-drawn artwork and no personal prompts or desktop chrome. Images are covered by the repository's all-rights-reserved notice.

| Image | Context |
| --- | --- |
| [workshop.jpg](workshop.jpg) | Actual production browser preview of level 100, captured during the campaign expansion. No model is loaded. It shows the initial room and goal, not an inference result. |
| [vault-scripted.jpg](vault-scripted.jpg) | Separate scripted renderer harness using the production renderer/simulator. Level 100 has completed 124/124 microsteps with six energy. The visible scripted/no-model label is retained. This is rendering evidence, not live model play. |

Both captures are from October 29, 2026, Pacific time, and were added to these docs October 30. They were copied without visual editing; no screenshot was generated or retouched to imply successful inference.

## Native captures

The following unedited window captures were taken October 30, 2026, Pacific time, from a source-built Windows review app with a separate application-data identity. They show real Gemma 4 E4B Vulkan inference through llama.cpp b11669, prompt `p6-puzzles-1`, and `compact/3`. The window title identifies the review build. They contain only deliberately entered demonstration instructions, not personal prompts.

| Image | Context |
| --- | --- |
| [native-instruction.jpg](native-instruction.jpg) | Level 1 before submitting the explicit instruction to deliver A and leave B untouched. |
| [native-result.jpg](native-result.jpg) | The actual result: A on Dock 1, B untouched, seven committed microsteps, 33 energy, and goal met. |
| [native-comparison.jpg](native-comparison.jpg) | A saved wording comparison from the same starting room. B deliberately asks for the blue cube instead, and the evaluator correctly reports the original goal unmet. |

The [native demonstration](../demonstration.md) gives the exact instructions and interpretation. These selected captures are not a continuous video, full-campaign acceptance, or model qualification.

## Completed vault: scripted renderer check

![Scripted level 100 renderer check, showing 124 completed microsteps and six energy](vault-scripted.jpg)
