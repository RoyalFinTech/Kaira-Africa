import test from "node:test";
import assert from "node:assert/strict";
import { quantile, describe, correlation, linearRegression, completeMonthlySeries, outlierBounds } from "../src/lib/statistics";

test("quantile interpolates odd and even samples and rejects invalid input",()=>{assert.equal(quantile([1,2,3,4],.5),2.5);assert.equal(quantile([1,2,3,4,5],.5),3);assert.equal(quantile([],0.5),null);assert.equal(quantile([1],2),null);});
test("descriptive statistics use sample variance and handle constants",()=>{assert.equal(describe([2,4,6]).varianceSample,4);assert.equal(describe([5,5,5]).mode,5);assert.equal(describe([5,5,5]).standardDeviationSample,0);assert.equal(describe([Infinity,NaN]).count,0);});
test("correlation handles aligned, mismatched and constant series",()=>{assert.equal(correlation([1,2,3],[2,4,6]),1);assert.equal(correlation([1,2],[2]),null);assert.equal(correlation([1,1,1],[2,3,4]),null);});
test("regression requires three points and reports prediction bounds",()=>{assert.equal(linearRegression([1,2]).available,false);const model=linearRegression([2,4,6,8]);assert.equal(model.available,true);assert.equal(model.rSquared,1);assert.equal(model.forecast[0].value,10);assert.ok(model.forecast[0].lower95!==null);});
test("calendar completion inserts zero-activity months",()=>{const rows=completeMonthlySeries([{month:"2026-01",amount:10,count:1},{month:"2026-03",amount:30,count:2}],new Date("2026-01-01T00:00:00Z"),new Date("2026-03-31T00:00:00Z"));assert.deepEqual(rows.map(x=>x.month),["2026-01","2026-02","2026-03"]);assert.equal(rows[1].amount,0);assert.equal(rows[1].count,0);});
test("IQR provides review bounds without removing values",()=>{assert.deepEqual(outlierBounds([1,2,3,4,100]),{lower:-2,upper:6,method:"1.5×IQR review rule"});});
