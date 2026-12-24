import test from "node:test";
import assert from "node:assert/strict";
import { individualsMovingRangeChart } from "../src/lib/control-charts";

test("Individuals chart calculates centre, warning and control limits from moving ranges", () => {
  const result = individualsMovingRangeChart([10,11,9,10,12,11,10,9].map((value,index)=>({label:`S${index+1}`,value})));
  assert.equal(result.observations,8);
  assert.equal(result.centerLine,10.25);
  assert.ok(result.controlLimits.upper > result.warningLimits.upper);
  assert.ok(result.controlLimits.lower < result.warningLimits.lower);
  assert.equal(result.points.length,8);
});
test("Individuals chart flags a point beyond the upper control limit", () => {
  const result = individualsMovingRangeChart([10,11,9,10,12,11,10,40].map((value,index)=>({label:`S${index+1}`,value})));
  assert.ok(result.signals.some(signal=>signal.rule==="Beyond 3σ" && signal.indices.includes(8)));
});
test("Individuals chart rejects insufficient, invalid and constant data", () => {
  assert.throws(()=>individualsMovingRangeChart([1,2,3].map((value,index)=>({label:String(index),value}))),/at least 8/i);
  assert.throws(()=>individualsMovingRangeChart(Array.from({length:8},(_,index)=>({label:String(index),value:1}))),/no process variation/i);
  assert.throws(()=>individualsMovingRangeChart(Array.from({length:8},(_,index)=>({label:String(index),value:index===0?NaN:index}))),/finite numeric/i);
});
