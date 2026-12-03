import { describe, expect, it } from "vitest";
import { mergeAttempts, parseAttempts, summarizeProgress, type Attempt } from "../src/lib/progress";
const first: Attempt={id:"00000000-0000-4000-8000-000000000001",challengeId:"predict-and",correct:false,createdAt:"2026-12-02T09:00:00.000Z"};
const second: Attempt={id:"00000000-0000-4000-8000-000000000002",challengeId:"predict-and",correct:true,createdAt:"2026-12-02T09:01:00.000Z"};
describe("progress merging",()=>{
  it("orders attempts by absolute time across timezone representations",()=>{
    const earlier={...first,createdAt:"2026-12-02T16:30:00+08:00"};
    const later={...second,createdAt:"2026-12-02T09:00:00Z"};
    expect(mergeAttempts([later,earlier]).map(attempt=>attempt.id)).toEqual([first.id,second.id]);
  });
  it("unions guest/cloud events idempotently without counting a retrying sync twice",()=>{
    expect(mergeAttempts([first,second],[first],[second])).toEqual([first,second]);
    const result=summarizeProgress(mergeAttempts([first,second],[second]));
    expect(result["predict-and"].attemptCount).toBe(2);expect(result["predict-and"].completed).toBe(true);
  });
  it("preserves completion after later mistakes while marking the latest result",()=>{
    const later={...first,id:"00000000-0000-4000-8000-000000000003",createdAt:"2026-12-02T09:03:00.000Z"};
    const result=summarizeProgress([later,second,first])["predict-and"];
    expect(result.completed).toBe(true);expect(result.bestScore).toBe(100);expect(result.lastCorrect).toBe(false);expect(result.attemptCount).toBe(3);
  });
  it("keeps attempts across different challenges",()=>{
    const other={...second,id:"00000000-0000-4000-8000-000000000004",challengeId:"predict-or"};
    expect(Object.keys(summarizeProgress(mergeAttempts([first],[other])))).toHaveLength(2);
  });
  it("round-trips valid data and ignores corrupted or unknown activity data",()=>{
    expect(parseAttempts(JSON.stringify([first,second]),["predict-and"])).toEqual([first,second]);
    expect(parseAttempts("{broken",["predict-and"])).toEqual([]);
    expect(parseAttempts(JSON.stringify([{...first,correct:"yes"}, {...second,challengeId:"unknown"},null]),["predict-and"])).toEqual([]);
  });
});
