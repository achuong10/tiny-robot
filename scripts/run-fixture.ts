import { runPlan } from "../src/domain/world.ts";
import { createFirstRoom, deliveryFixture, objectiveComplete } from "../src/lessons/first-room.ts";
const result = runPlan(createFirstRoom(), deliveryFixture);
console.log(JSON.stringify({ mode: "scripted-fixture", complete: objectiveComplete(result.world), ...result }, null, 2));
if (result.error || !objectiveComplete(result.world)) process.exitCode = 1;

