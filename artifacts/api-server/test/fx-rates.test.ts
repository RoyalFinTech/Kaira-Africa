import assert from "node:assert/strict";
import test from "node:test";
import { crossRate,convertFxAmount,normalizeCurrencyAmount,assertMatchingFxRateDates } from "../src/lib/fx-conversion";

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
test("source amount precision follows the source currency",()=>{assert.equal(normalizeCurrencyAmount(100.25,"GMD"),100.25);assert.equal(normalizeCurrencyAmount(100,"XOF"),100);assert.throws(()=>normalizeCurrencyAmount(100.25,"XOF"));assert.throws(()=>normalizeCurrencyAmount(100.001,"GMD"));});
test("invalid or unsafe conversions fail closed",()=>{
 assert.throws(()=>convertFxAmount(-1,2,"GMD"));
 assert.throws(()=>convertFxAmount(Number.MAX_SAFE_INTEGER,100,"GMD"));
});


test("cross rates fail closed when source currencies have different dates",()=>{
 assert.throws(()=>assertMatchingFxRateDates("2026-12-24","2026-12-23"),/different source dates/);
 assert.doesNotThrow(()=>assertMatchingFxRateDates("2026-12-24","2026-12-24"));
});
