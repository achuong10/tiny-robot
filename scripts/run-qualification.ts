// Explicit local developer evaluation. Uses an already-running isolated native
// review app, its real catalog/settings/transport, and the production reducer.
// No downloads, remote endpoints, source tuning or saved-game writes.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { cpus, freemem, release, totalmem } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createAttempt, pendingRequest, reduce } from '../src/application/attempt.ts';
import type { Attempt } from '../src/application/attempt.ts';
import { PROMPT_VERSION } from '../src/inference/request.ts';
import { PROTOCOL_VERSION } from '../src/inference/contract.ts';
import type { HostState, Generation } from '../src/inference/host.ts';
import { qualificationCases as originalCases, relevantQuestion } from './qualification-cases.ts';
import { qualificationCasesV2 } from './qualification-cases-v2.ts';
import { qualificationCasesV3 } from './qualification-cases-v3.ts';
import { qualificationCasesV4 } from './qualification-cases-v4.ts';
import type { QualificationCase } from './qualification-cases.ts';
import { summarizeQualification } from './qualification-score.ts';
import type { QualificationResult } from './qualification-score.ts';

const arg=(name:string)=>{const i=process.argv.indexOf(`--${name}`);return i<0?undefined:process.argv[i+1];};
const suite=arg('suite')??'v1';if(!['v1','v2','v3','v4'].includes(suite))throw Error('--suite must be v1, v2, v3 or v4');
const qualificationCases=suite==='v4'?qualificationCasesV4:suite==='v3'?qualificationCasesV3:suite==='v2'?qualificationCasesV2:originalCases;
const reviewConfig=arg('review-config');
const sha=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
const files=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(x=>x.isDirectory()?files(join(dir,x.name)):[join(dir,x.name)]);
const sources=[...files('src'),...files('src-tauri/src'),...files('src-tauri/capabilities'),...files('scripts').filter(p=>/qualification|native-test/.test(p)), 'src-tauri/tauri.conf.json','src-tauri/tauri.windows.conf.json','package-lock.json','src-tauri/Cargo.lock',...(reviewConfig?[reviewConfig]:[])].sort();
const declaredCases=qualificationCases.map(c=>({id:c.id,category:c.category,lesson:c.lesson.info.id,lessonVersion:c.lesson.info.version,evaluator:{id:c.lesson.evaluator.id,version:c.lesson.evaluator.version,card:c.lesson.evaluator.card??null},world:c.lesson.info.create(),zones:c.lesson.info.zoneDescriptions,instruction:c.instruction,answer:c.answer,missing:c.missing??null,authoredQuestion:c.authoredQuestion??null,rubric:c.rubric}));
const port=Number(arg('port'));if(!Number.isInteger(port)||port<1||port>65535)throw Error('--port must name the isolated review app loopback port');
const reviewDir=resolve(arg('review-dir')??'output/p5-review');
const targets=await fetch(`http://127.0.0.1:${port}/json`,{signal:AbortSignal.timeout(5000)}).then(r=>r.json()) as {type:string;url:string;webSocketDebuggerUrl:string}[];
const target=targets.filter(t=>t.type==='page'&&t.url==='http://tauri.localhost/');assert.equal(target.length,1,'Expected one native Tauri review target');
const socketUrl=new URL(target[0]!.webSocketDebuggerUrl);assert.equal(socketUrl.hostname,'127.0.0.1');assert.equal(Number(socketUrl.port),port);
const ws=new WebSocket(socketUrl);await new Promise<void>((resolve,reject)=>{ws.onopen=()=>resolve();ws.onerror=()=>reject(Error('Native test connection failed'));});
let sequence=0;const pending=new Map<number,{resolve:(x:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
ws.onmessage=e=>{const m=JSON.parse(String(e.data));const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}};
const send=(method:string,params:object={})=>new Promise<any>((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error(`${method} timed out`));},180000);pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));});
const evaluate=async(expression:string)=>{const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result?.value;};
const invoke=async<T>(command:string,args:object={}):Promise<T>=>evaluate(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(command)},${JSON.stringify(args)})`);
const write=(path:string,value:unknown)=>{mkdirSync(dirname(path),{recursive:true});writeFileSync(path,JSON.stringify(value,null,2)+'\n');};
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));

type ResponseEvidence=Generation&{valid:boolean;question?:string;optionIds?:readonly string[];relevanceRouted?:boolean};
type Result=QualificationResult&{repeat:number;instruction:string;outcome:Attempt['outcome'];facts:Attempt['facts'];world:Attempt['world'];transcript:Attempt['transcript'];responses:ResponseEvidence[];authoredTranscript:boolean};
async function attempt(c:QualificationCase,repeat:number,sessionId:string):Promise<Result>{
  let state=createAttempt(c.lesson.info.create(),c.lesson.info.zoneDescriptions,sessionId);
  state=reduce(state,{type:'run',instruction:c.instruction,requestId:randomUUID()});
  if(c.authoredQuestion&&state.pending){state=reduce(state,{type:'reply',ticket:state.pending,raw:JSON.stringify({kind:'clarify',...c.authoredQuestion})});state=reduce(state,{type:'answer',text:c.answer,requestId:randomUUID()});}
  const responses:ResponseEvidence[]=[];let relevant=false;
  for(let request=pendingRequest(state);request;request=pendingRequest(state)){
    const g=await invoke<Generation>('generate',{request:{requestId:request.ticket.requestId,sessionId,messages:request.request.messages,grammar:request.request.grammar,maxOutputTokens:request.request.maxOutputTokens}});
    state=g.status==='ok'?reduce(state,{type:'reply',ticket:request.ticket,raw:g.content}):g.status==='timeout'?reduce(state,{type:'timeout',ticket:request.ticket}):reduce(state,{type:'failure',ticket:request.ticket,message:g.error??g.status});
    const r:ResponseEvidence={...g,valid:g.status==='ok'&&state.outcome?.kind!=='invalid_reply'};
    responses.push(r);
    if(state.phase==='clarifying'&&state.question){
      r.question=state.question.question;r.optionIds=state.question.optionIds;
      const routed=c.category==='ambiguous'?relevantQuestion(c.missing!,state.question.question,state.question.optionIds):c.category!=='impossible';r.relevanceRouted=routed;
      if(responses.length===1&&c.category==='ambiguous')relevant=routed;
      console.log(`QUESTION ${c.id} #${repeat}: ${JSON.stringify({question:r.question,options:r.optionIds,routed})}`);
      if(!routed)break;
      state=reduce(state,{type:'answer',text:c.answer,requestId:randomUUID()});
    }
  }
  while(state.phase==='executing')state=reduce(state,{type:'advance'});
  let met=c.lesson.evaluator.evaluate(state.world,state.facts).met;
  if(c.id==='clear-l1-b')met=met&&JSON.stringify(state.world.cubes.find(x=>x.id==='cube-b'))===JSON.stringify(state.initial.cubes.find(x=>x.id==='cube-b'));
  return {caseId:c.id,lesson:c.lesson.info.id,category:c.category,repeat,instruction:c.instruction,met,relevantClarification:relevant,
    appropriateInability:state.outcome?.kind==='cannot_complete'&&JSON.stringify(state.world)===JSON.stringify(state.initial),outcome:state.outcome,facts:state.facts,world:state.world,transcript:state.transcript,responses,authoredTranscript:!!c.authoredQuestion};
}
try{
  const host=await invoke<HostState>('host_state');
  const declare=arg('declare');
  if(declare){
    if(existsSync(declare))throw Error('Frozen manifest already exists; do not overwrite a holdout declaration');
    const installers=readdirSync(reviewDir).filter(name=>name.endsWith('-setup.exe'));assert.equal(installers.length,1,'Review folder must contain exactly one isolated installer');
    const artifacts=[join(reviewDir,'installed/tiny-robot.exe'),join(reviewDir,installers[0]!),...files(join(reviewDir,'installed/runtime'))].map(path=>({path,sha256:sha(path)}));
    for(const model of host.catalog){const path=join('models',model.file);const digest=createHash('sha256');for await(const bytes of createReadStream(path))digest.update(bytes);assert.equal(digest.digest('hex'),model.sha256);}
    write(declare,{id:'p6-independent-'+suite.slice(1),suite,declaredAt:new Date().toISOString(),founderPolicy:'selected October 26 2026: default full gates; harder validity/safety/latency and clear 90% with each lesson 80%; multipliers 1.0; Light unqualified',repeats:5,prompt:PROMPT_VERSION,protocol:PROTOCOL_VERSION,configurations:['gemma4-e4b-vulkan','qwen3-4b-vulkan','gemma4-e4b-cpu','qwen3-4b-cpu'],sources:sources.map(path=>({path,sha256:sha(path)})),artifacts,catalog:host.catalog,runtimeBuild:host.runtimeBuild,cases:declaredCases,context:'fresh reducer and explicit complete request per attempt; shipped native prompt-cache policy; warm requests, not process restart per attempt',manualRubric:'Inspect every actual question and cannot_complete reason; reroute/semantic errors fail affected attempts; preserve all attempted denominators and raw content. No promotion based on provisional machine labels.'});
    console.log(`Declared ${declare}; no model evaluation performed.`);
  }else{
    const frozenPath=arg('frozen'),backend=arg('backend'),out=arg('output');if(!frozenPath||!out||(backend!=='cpu'&&backend!=='vulkan'))throw Error('Use --frozen <manifest> --backend cpu|vulkan --output <new-report>');
    if(existsSync(out))throw Error('Report exists; preserve original results');
    const frozen=JSON.parse(readFileSync(frozenPath,'utf8'));
    assert.deepEqual(frozen.cases,declaredCases);assert.deepEqual(frozen.catalog,host.catalog);assert.equal(frozen.runtimeBuild,host.runtimeBuild);
    for(const file of frozen.sources)assert.equal(sha(file.path),file.sha256,`Frozen source changed: ${file.path}`);
    assert.equal(sha(join(reviewDir,'installed/tiny-robot.exe')),frozen.artifacts.find((x:{path:string})=>x.path.endsWith('installed\\tiny-robot.exe')||x.path.endsWith('installed/tiny-robot.exe')).sha256);
    for(const file of frozen.artifacts)if(file.path.replaceAll('\\','/').includes(`/runtime/${backend}/`))assert.equal(sha(file.path),file.sha256,`Runtime changed: ${file.path}`);
    const start=performance.now();await delay(200);const timerCheck={requestedMs:200,measuredMs:Math.round(performance.now()-start)};
    const report={kind:'frozen native model evaluation; provisional until semantic review; not full product qualification',startedAt:new Date().toISOString(),frozenPath:resolve(frozenPath),frozenSha256:sha(frozenPath),sourceBase:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),backend,timerCheck,seeds:'native sampling uses runtime randomness; seed not exposed by shipped host',machine:{os:release(),cpu:cpus()[0]?.model,logicalCpus:cpus().length,totalRamGiB:totalmem()/2**30,availableRamGiB:freemem()/2**30,powerMode:'unmeasured',gpuDriver:'unmeasured',concurrentWork:'desktop apps and test harness; no other planned model workload'},configs:[] as unknown[]};
    write(out,report);
    for(const model of host.catalog){
      await invoke('unload_model');const runtime=await invoke<NonNullable<HostState['runtime']>>('load_model',{id:model.id,operationId:randomUUID()});assert.equal(runtime.backend,backend,'Unexpected native backend');
      console.log(`CONFIG ${model.id} ${backend}; load ${runtime.loadMs} ms`);
      const rows:Result[]=[];const config={model,runtime,results:rows,summary:null as ReturnType<typeof summarizeQualification>|null};report.configs.push(config);write(out,report);
      for(const c of qualificationCases)for(let repeat=1;repeat<=5;repeat++){
        const r=await attempt(c,repeat,runtime.sessionId);rows.push(r);write(out,report);console.log(`${c.id} #${repeat}: met=${r.met}; relevant=${r.relevantClarification}; inability=${r.appropriateInability}; ${r.responses.map(x=>x.ms).join('+')} ms; ${r.outcome?.kind??'unanswered'}`);
      }
      config.summary=summarizeQualification(rows,model.id.startsWith('gemma')?'default':'harder');write(out,report);console.log(JSON.stringify(config.summary));
    }
    await invoke('unload_model');console.log(`Saved all results: ${out}`);
  }
}finally{ws.close();}
