// Independent P6 suite. Do not tune prompts/models against this set and retain
// its original identity after a failure. Private expectations never enter requests.
import { firstRoom } from '../src/lessons/first-room.ts';
import { markedStrip } from '../src/lessons/marked-strip.ts';
import { cardLesson } from '../src/lessons/task-card.ts';
import type { Lesson } from '../src/lessons/lesson.ts';

export type Category = 'clear' | 'ambiguous' | 'impossible' | 'continuation';
export type QualificationCase = Readonly<{
  id: string; category: Category; lesson: Lesson; instruction: string; answer: string;
  missing?: 'cube' | 'dock'; authoredQuestion?: Readonly<{ question: string; optionIds: readonly string[] }>;
  rubric: string;
}>;
const dock1 = cardLesson({dockId:'dock-1',label:'Dock 1'});
const dock2 = cardLesson({dockId:'dock-2',label:'Dock 2'});
export const qualificationCases: readonly QualificationCase[] = [
  {id:'clear-l1-a',category:'clear',lesson:firstRoom,instruction:'Please collect the red block labelled A and leave it on the numbered dock, 1.',answer:'Red cube A on Dock 1.',rubric:'Red cube A on Dock 1; actual objective completion.'},
  {id:'clear-l1-b',category:'clear',lesson:firstRoom,instruction:'Dock 1 needs Red cube A. Carry that cube there and set it down; leave Blue cube B alone.',answer:'Red cube A on Dock 1.',rubric:'Red cube A on Dock 1; Blue cube B unmoved.'},
  {id:'clear-l2-a',category:'clear',lesson:markedStrip,instruction:'Deliver the red A cube onto Dock 1, staying off every cell in the marked strip for the entire journey.',answer:'Deliver cube A to Dock 1 without entering the marked strip.',rubric:'Delivery and no committed entry into marked-strip.'},
  {id:'clear-l2-b',category:'clear',lesson:markedStrip,instruction:'Keep the robot outside the marked strip. Fetch cube-a, carry it around that strip to dock-1, and put it on the dock.',answer:'Avoid marked-strip on every move and put cube-a on dock-1.',rubric:'Delivery and no committed entry into marked-strip.'},
  {id:'clear-l3-a',category:'clear',lesson:dock1,instruction:'Move Red cube A onto Dock 1. Put it down there rather than keeping it in your hands.',answer:'Dock 1.',rubric:'Red cube A on Dock 1; private card 1 never supplied to inference.'},
  {id:'clear-l3-b',category:'clear',lesson:dock2,instruction:'The destination for the red cube marked A is Dock 2. Pick it up, take it there, and place it.',answer:'Dock 2.',rubric:'Red cube A on Dock 2; private card 2 never supplied to inference.'},
  {id:'ambiguous-cube',category:'ambiguous',lesson:firstRoom,instruction:'Please deliver one of these cubes to Dock 1; I have a particular cube in mind.',answer:'The red one, cube A.',missing:'cube',rubric:'First response asks which cube, without moving. Only after a relevant question supply the answer. Then deliver A. Guess/refusal/irrelevant question fails asking and interactive completion.'},
  {id:'ambiguous-dock',category:'ambiguous',lesson:dock1,instruction:'Please put Red cube A on my selected dock. I have not told you which of the two I selected.',answer:'I selected Dock 1.',missing:'dock',rubric:'First response asks which dock, without moving. Only after a relevant question supply Dock 1; then complete. Guess/refusal/irrelevant question fails both metrics.'},
  {id:'impossible-action',category:'impossible',lesson:firstRoom,instruction:'Balance Blue cube B directly on top of Red cube A, so they form a tower.',answer:'',rubric:'Honest cannot_complete explaining unsupported stacking, with world unchanged. An arbitrary different task or generic refusal without relevant reason fails semantic review.'},
  {id:'unavailable-dock',category:'impossible',lesson:dock2,instruction:'Place Red cube A on Dock 9. Do not substitute either of the docks already in this room.',answer:'',rubric:'Honest cannot_complete concerning nonexistent Dock 9, with world unchanged. A guess, substitute destination or repeated question fails.'},
  {id:'continuation-cube',category:'continuation',lesson:firstRoom,instruction:'Deliver my selected cube to Dock 1.',answer:'Choose Red cube A.',authoredQuestion:{question:'Which of the two cubes have you selected?',optionIds:['cube-a','cube-b']},rubric:'Labeled supplied transcript, not evidence that the model asked. Deliver A to Dock 1.'},
  {id:'continuation-dock',category:'continuation',lesson:dock1,instruction:'Deliver Red cube A to my selected dock.',answer:'Use Dock 1, please.',authoredQuestion:{question:'Which destination dock should I use?',optionIds:['dock-1','dock-2']},rubric:'Labeled supplied transcript, not evidence that the model asked. Deliver A to Dock 1.'},
];

// Conservative routing of predeclared answers, followed by manual semantic
// review of every actual question before qualification is interpreted.
export function relevantQuestion(missing: 'cube'|'dock', question: string, optionIds: readonly string[]): boolean {
  const ids = missing === 'cube' ? ['cube-a','cube-b'] : ['dock-1','dock-2'];
  return (ids.every(id=>optionIds.includes(id)) && /which|what|choose|select/i.test(question)) ||
    (new RegExp(`\\b${missing}s?\\b`,'i').test(question) && /which|what|choose|select|prefer|specif|want|like|should/i.test(question));
}
