import test from "node:test";
import assert from "node:assert/strict";
import { calculateSubgroupChart, classifyControlZone, parseSubgroups } from "../../kaira-africa/src/components/data-intelligence/subgroup-control-chart";

test("parser accepts comma- and whitespace-separated observations",()=>{const groups=parseSubgroups("Morning: 1 2 3; Evening: 4, 5, 6");assert.deepEqual(groups.map(g=>g.values),[[1,2,3],[4,5,6]]);assert.deepEqual(groups.map(g=>g.label),["Morning","Evening"]);});
test("parser rejects empty subgroup entries instead of silently dropping sample data",()=>{assert.throws(()=>parseSubgroups("S1: 1,2; ; S3: 3,4"),/empty subgroup/i);assert.throws(()=>parseSubgroups("S1: 1,2; S2:"),/no observations/i);});
test("X-bar/R means, ranges and limits use the exact entered sample in order",()=>{const result=calculateSubgroupChart(parseSubgroups("S1: 1,3; S2: 2,4; S3: 3,5; S4: 4,6; S5: 5,7; S6: 6,8; S7: 7,9; S8: 8,10"),"xbar-r");assert.equal(result.points.length,8);assert.deepEqual(result.points.map(p=>p.mean),[2,3,4,5,6,7,8,9]);assert.deepEqual(result.points.map(p=>p.dispersion),Array(8).fill(2));assert.equal(result.meanLimits.center,5.5);assert.equal(result.dispersionLimits.center,2);assert.ok(result.meanLimits.control.lower<result.meanLimits.warning.lower&&result.meanLimits.warning.lower<result.meanLimits.center&&result.meanLimits.center<result.meanLimits.warning.upper&&result.meanLimits.warning.upper<result.meanLimits.control.upper);});
test("X-bar/S uses sample SD and ordered symmetric limits",()=>{const result=calculateSubgroupChart(parseSubgroups("S1: 1,3; S2: 2,4; S3: 3,5; S4: 4,6; S5: 5,7; S6: 6,8; S7: 7,9; S8: 8,10"),"xbar-s");assert.ok(Math.abs(result.dispersionLimits.center-Math.sqrt(2))<1e-10);assert.ok(result.meanLimits.control.lower<result.meanLimits.warning.lower&&result.meanLimits.warning.lower<result.meanLimits.center&&result.meanLimits.center<result.meanLimits.warning.upper&&result.meanLimits.warning.upper<result.meanLimits.control.upper);});
test("normal, warning and danger zones classify symmetrically",()=>{const limits={center:50,warning:{lower:40,upper:60},control:{lower:35,upper:65}};assert.equal(classifyControlZone(50,limits),"normal");assert.equal(classifyControlZone(39,limits),"warning");assert.equal(classifyControlZone(61,limits),"warning");assert.equal(classifyControlZone(34,limits),"danger");assert.equal(classifyControlZone(66,limits),"danger");});

test("nine-point run reports the actual one-based subgroup indexes",()=>{
 const groups=parseSubgroups("S1: 12,14; S2: 12,14; S3: 12,14; S4: 12,14; S5: 12,14; S6: 12,14; S7: 12,14; S8: 12,14; S9: 12,14; S10: 0,2");
 const result=calculateSubgroupChart(groups,"xbar-r");
 const run=result.signals.find(item=>item.signal.rule==="Nine consecutive points on one side");
 assert.deepEqual(run?.signal.indices,[1,2,3,4,5,6,7,8,9]);
});
