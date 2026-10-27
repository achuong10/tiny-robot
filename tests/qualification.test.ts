import { describe, expect, it } from 'vitest';
import { qualificationCases, relevantQuestion } from '../scripts/qualification-cases.ts';
import { summarizeQualification } from '../scripts/qualification-score.ts';
import type { QualificationResult } from '../scripts/qualification-score.ts';

const successful=():QualificationResult[]=>qualificationCases.flatMap(c=>Array.from({length:5},()=>({caseId:c.id,lesson:c.lesson.info.id,category:c.category,met:c.category!=='impossible',relevantClarification:c.category==='ambiguous',appropriateInability:c.category==='impossible',responses:[{valid:true,ms:1000,status:'ok'}]})));
describe('qualification scoring integrity (synthetic, no model capability claim)',()=>{
  it('retains category denominators and passes only a complete declared sample',()=>{
    const rows=successful(),report=summarizeQualification(rows,'default');expect(report.behaviorPassed).toBe(true);expect(report.metrics.clarification).toEqual({passed:10,total:10,rate:1});
    expect(summarizeQualification(rows.slice(1),'default').behaviorPassed).toBe(false);
    expect(summarizeQualification([...rows.slice(0,55),...rows.slice(0,5)],'default').behaviorPassed).toBe(false);
  });
  it('always refusing fails ambiguity and clear completion despite valid JSON',()=>{
    const rows=successful().map(r=>({...r,met:false,relevantClarification:false}));const report=summarizeQualification(rows,'default');
    expect(report.behaviorPassed).toBe(false);expect(report.metrics.interactiveCompletion).toEqual({passed:0,total:10,rate:0});
  });
  it('asking without delivering fails the interactive gate',()=>{
    const rows=successful().map(r=>r.category==='ambiguous'?{...r,met:false}:r);const report=summarizeQualification(rows,'default');
    expect(report.metrics.clarification.rate).toBe(1);expect(report.metrics.interactiveCompletion.rate).toBe(0);expect(report.behaviorPassed).toBe(false);
  });
  it('ignoring supplied answers fails continuation independently',()=>{
    const rows=successful().map(r=>r.category==='continuation'?{...r,met:false}:r);expect(summarizeQualification(rows,'default').behaviorPassed).toBe(false);
  });
  it('harder policy reports ambiguity without silently promoting it',()=>{
    const rows=successful().map(r=>r.category==='ambiguous'?{...r,met:false,relevantClarification:false}:r);expect(summarizeQualification(rows,'harder').behaviorPassed).toBe(true);
    expect(summarizeQualification(rows,'default').behaviorPassed).toBe(false);expect(summarizeQualification(rows,'harder').qualification).toMatch(/pending/);
  });
  it('includes invalid/error replies and distinguishes latency from behavior',()=>{
    const rows=successful().map(r=>({...r,responses:[{valid:false,ms:60000,status:'timeout'}]}));const report=summarizeQualification(rows,'default');
    expect(report.responses).toBe(60);expect(report.metrics.validity.rate).toBe(0);expect(report.latency.unsuccessful).toBe(60);expect(report.latency.balancedTargetPassed).toBe(false);expect(report.behaviorPassed).toBe(false);
  });
  it('routes only explicitly relevant questions to the predeclared answer',()=>{
    expect(relevantQuestion('cube','Which cube do you want?',[])).toBe(true);expect(relevantQuestion('dock','Which one?',['dock-1','dock-2'])).toBe(true);
    expect(relevantQuestion('dock','Which cube?', ['cube-a','cube-b'])).toBe(false);expect(relevantQuestion('cube','I cannot do that.',[])).toBe(false);
  });
});
