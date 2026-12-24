import assert from "node:assert/strict";
import test from "node:test";
import { dailyLedgerCurrencySchema } from "../src/lib/daily-ledger-currency";
import { fromMinorUnits, toMinorUnits } from "../src/lib/money";

test("ledger accepts Africa-wide currencies and major international currencies",()=>{
 for(const currency of ["GMD","NGN","SLE","XOF","XAF","ZMW","ZWG","KES","ZAR","EUR","GBP","USD"]) assert.equal(dailyLedgerCurrencySchema.parse(currency),currency);
 assert.equal(dailyLedgerCurrencySchema.default("GMD").parse(undefined),"GMD");
 assert.throws(()=>dailyLedgerCurrencySchema.parse("ZZZ"));
});
test("minor units respect ISO zero-decimal CFA and franc currencies",()=>{
 for(const currency of ["XOF","XAF","BIF","DJF","GNF","KMF","RWF","UGX","JPY"]){assert.equal(toMinorUnits(125, currency),125);assert.equal(fromMinorUnits(125,currency),125);}
});
test("three-decimal African dinars preserve millimes",()=>{for(const currency of ["LYD","TND"]){assert.equal(toMinorUnits(125.125,currency),125125);assert.equal(fromMinorUnits(125125,currency),125.125);}});
test("ISO minor-unit precision is enforced",()=>{assert.equal(toMinorUnits(12.34,"GMD"),1234);assert.equal(toMinorUnits(12.345,"TND"),12345);assert.equal(toMinorUnits(125,"XOF"),125);assert.throws(()=>toMinorUnits(12.345,"GMD"));assert.throws(()=>toMinorUnits(12.5,"XOF"));});
test("two-decimal African currencies preserve cents",()=>{
 for(const currency of ["GMD","NGN","SLE","ZMW","ZWG","GHS","KES","ZAR","EGP","MAD"]){assert.equal(toMinorUnits(125.5,currency),12550);assert.equal(fromMinorUnits(12550,currency),125.5);}
});
test("ledger preserves large whole amounts without truncation",()=>{
 for(const currency of ["GMD","NGN","SLE","XOF","XAF","ZMW"]){const minor=toMinorUnits(100000,currency);assert.equal(fromMinorUnits(minor,currency),100000);}
});
