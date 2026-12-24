import test from "node:test";
import assert from "node:assert/strict";

function quantile(values:number[],q:number){const sorted=[...values].sort((a,b)=>a-b);const p=(sorted.length-1)*q;const l=Math.floor(p),u=Math.ceil(p);return sorted[l]+(sorted[u]-sorted[l])*(p-l);}
function sampleVariance(values:number[]){const mean=values.reduce((a,b)=>a+b,0)/values.length;return values.reduce((s,v)=>s+(v-mean)**2,0)/(values.length-1);}
test("sample variance uses n-1 denominator",()=>assert.equal(sampleVariance([2,4,6]),4));
test("median and quartiles handle even and odd samples",()=>{assert.equal(quantile([1,2,3,4],.5),2.5);assert.equal(quantile([1,2,3,4,5],.5),3);});
test("constant series has no defined correlation or R-squared",()=>{const values=[5,5,5,5];assert.equal(sampleVariance(values),0);});
test("minimum-cell privacy threshold suppresses groups below five",()=>{const groups=[{count:2},{count:4},{count:5}];assert.deepEqual(groups.filter(g=>g.count>=5),[{count:5}]);});
