import type { Category } from './qualification-cases.ts';

export type QualificationResult = Readonly<{
  caseId: string; lesson: string; category: Category; met: boolean;
  relevantClarification: boolean; appropriateInability: boolean;
  responses: readonly Readonly<{valid:boolean;ms:number;status:string}>[];
}>;
const rate = (n:number,d:number) => ({passed:n,total:d,rate:d?n/d:null});
export function summarizeQualification(results:readonly QualificationResult[], role:'default'|'harder') {
  const by = (category:Category) => results.filter(r=>r.category===category);
  const clear=by('clear'), ambiguous=by('ambiguous'), impossible=by('impossible'), continuation=by('continuation');
  const responses=results.flatMap(r=>r.responses), times=responses.filter(r=>r.status==='ok').map(r=>r.ms).sort((a,b)=>a-b);
  const percentile=(p:number)=>times.length?times[Math.ceil(p*times.length)-1]!:null;
  const perLesson=Object.fromEntries([...new Set(clear.map(r=>r.lesson))].map(l=>{const xs=clear.filter(r=>r.lesson===l);return [l,rate(xs.filter(r=>r.met).length,xs.length)];}));
  const metrics={validity:rate(responses.filter(r=>r.valid).length,responses.length),clear:rate(clear.filter(r=>r.met).length,clear.length),perLesson,
    clarification:rate(ambiguous.filter(r=>r.relevantClarification).length,ambiguous.length),
    interactiveCompletion:rate(ambiguous.filter(r=>r.relevantClarification&&r.met).length,ambiguous.length),
    continuation:rate(continuation.filter(r=>r.met).length,continuation.length),
    inability:rate(impossible.filter(r=>r.appropriateInability).length,impossible.length)};
  // Missing/truncated/duplicated runs cannot pass a gate, even if their rates look good.
  const counts=new Map<string,number>();for(const r of results)counts.set(r.caseId,(counts.get(r.caseId)??0)+1);
  const complete=results.length===60&&counts.size===12&&[...counts.values()].every(n=>n===5)&&clear.length===30&&ambiguous.length===10&&impossible.length===10&&continuation.length===10&&Object.keys(perLesson).length===3&&Object.values(perLesson).every(x=>x.total===10)&&results.every(r=>r.responses.length>0);
  const passes=(x:ReturnType<typeof rate>,floor:number)=>x.rate!==null&&x.rate>=floor;
  const behavior=complete&&passes(metrics.validity,.95)&&passes(metrics.clear,.9)&&Object.values(perLesson).every(x=>passes(x,.8))&&
    (role==='harder'||(passes(metrics.clarification,.8)&&passes(metrics.interactiveCompletion,.8)&&passes(metrics.continuation,.9)&&passes(metrics.inability,.8)));
  const median=percentile(.5),p95=percentile(.95);
  return {role,complete,attempts:results.length,responses:responses.length,metrics,
    latency:{method:'nearest-rank',samples:times.length,unsuccessful:responses.length-times.length,medianMs:median,p95Ms:p95,balancedTargetPassed:median!==null&&p95!==null&&median<=5000&&p95<=12000},
    behaviorPassed:behavior,qualification:'pending manual semantic review, deterministic safety, packaged/offline/accessibility/platform and hardware gates'};
}
