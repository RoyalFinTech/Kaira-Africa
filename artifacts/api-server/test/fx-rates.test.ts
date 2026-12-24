import assert from "node:assert/strict";
import test from "node:test";
import { crossRate,convertFxAmount } from "../src/services/fx-rates.service";

test("cross rates derive correctly from a shared USD base",()=>{
 assert.equal(crossRate({USD:1,EUR:.9,NGN:1500},"NGN","EUR"),.9/1500);
 assert.equal(crossRate({USD:1,EUR:.9},"EUR","EUR"),1);
 assert.equal(crossRate({USD:1},"GMD","EUR"),null);
});
test("conversion respects target currency minor-unit precision",()=>{
 assert.equal(convertFxAmount(100,2,"GMD"),200);
 assert.equal(convertFxAmount(100,2.1,"XOF"),210);
 assert.equal(convertFxAmount(100,2.1,"XAF"),210);
 assert.equal(convertFxAmount(100,2.123,"EUR"),212.3);
});
test("invalid or unsafe conversions fail closed",()=>{
 assert.throws(()=>convertFxAmount(-1,2,"GMD"));
 assert.throws(()=>convertFxAmount(Number.MAX_SAFE_INTEGER,100,"GMD"));
});
