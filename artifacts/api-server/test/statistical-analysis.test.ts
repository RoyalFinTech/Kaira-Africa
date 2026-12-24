import test from "node:test";
import assert from "node:assert/strict";
import {quantile,describe,correlation,completeMonthlySeries,linearRegression,outlierBounds,studentTCritical95} from "../src/lib/statistics";

test("quantiles and descriptive statistics",()=>{assert.equal(quantile([1,2,3,4],.5),2.5);assert.equal(describe([2,4,6]).varianceSample,4);assert.equal(describe([5,5,5]).standardDeviationSample,0);assert.equal(describe([NaN,Infinity]).count,0);});
test("correlation handles aligned and constant series",()=>{assert.equal(correlation([1,2,3],[2,4,6]),1);assert.equal(correlation([1,1,1],[2,3,4]),null);});
test("missing months become zero activity",()=>{const s=completeMonthlySeries([{month:"2026-01",amount:10,count:1},{month:"2026-03",amount:30,count:2}],new Date("2026-01-01Z"),new Date("2026-03-31Z"));assert.deepEqual(s.map(x=>x.month),["2026-01","2026-02","2026-03"]);assert.equal(s[1].amount,0);});
test("Student t critical values reflect small-sample degrees of freedom",()=>{assert.equal(studentTCritical95(1),12.706);assert.equal(studentTCritical95(2),4.303);assert.equal(studentTCritical95(8),2.306);assert.equal(studentTCritical95(40),1.96);});
test("regression includes diagnostics and expanding-window backtest",()=>{const r=linearRegression([2,4,6,8,10,12,14]);assert.equal(r.available,true);assert.equal(r.forecast[0].value,16);assert.equal(r.backtest.available,true);assert.ok(r.backtest.mae!==null);assert.equal(linearRegression([1,2]).available,false);});
test("IQR flags are review thresholds",()=>{assert.deepEqual(outlierBounds([1,2,3,4,100]),{lower:-1,upper:7,method:"1.5×IQR review rule"});});
