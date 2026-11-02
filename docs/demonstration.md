# Native demonstration

These selected screenshots show real local inference in the Windows desktop app on October 30, 2026. They are unedited captures, not a continuous video or a scripted model response. The review build used a separate application-data identity; existing model files were SHA-256 checked and reused without downloading models.

## Give an instruction

Level 1 asks for Red cube A on Dock 1. The player entered:

> Pick up Red cube A and place it on Dock 1. Leave Blue cube B where it is.

![Initial native room and the instruction before submission](images/native-instruction.jpg)

## Inspect the actual result

Gemma 4 E4B, running through llama.cpp b11669 on Vulkan with prompt `p6-puzzles-1` and `compact/3`, proposed moving to A, picking it up, moving to Dock 1, and placing it. The simulator committed seven microsteps. A reached Dock 1, B stayed in place, and energy fell from 40 to 33. The game reported the goal met and saved the turn.

![Native result: red cube A on Dock 1, goal met, and 33 energy](images/native-result.jpg)

## Compare a different instruction

From the same recorded starting room, the player deliberately requested the other cube:

> Pick up Blue cube B and place it on Dock 1. Leave Red cube A where it is.

The model delivered B. The game reported **Goal not met**, because the player goal still required A. This is an intentional contrast, not a claim that the model misunderstood the second instruction. Both actual responses committed seven microsteps; the pair was saved separately and the live best score stayed 1000.

![Saved native comparison: A meets the goal; B deliberately requests a different cube and misses the goal](images/native-comparison.jpg)

One successful delivery and one controlled contrast demonstrate this interaction, not general model reliability. See [verification](verification.md) for broader historical results and open coverage, and [image provenance](images/README.md) for capture details.
