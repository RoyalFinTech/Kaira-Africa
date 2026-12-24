import test from "node:test";
import assert from "node:assert/strict";
import { buildFinancialIntegrityReport } from "../src/repositories/financial-integrity";
const at=(h:number)=>new Date(Date.UTC(2026,11,24)+h*3600000);
const tx=(id:string,o:Record<string,unknown>={})=>({id,reference:"REF-"+id,amountMinor:12500,currency:"GMD",type:"payment",status:"completed",customerId:"customer-a",paymentMethod:"cash",createdAt:at(1),...o});
test("duplicate payments are conservative pairwise review candidates, never confirmed duplicates",()=>{const r=buildFinancialIntegrityReport([tx("a"),tx("b",{createdAt:at(2)})]as never,[]as never);assert.equal(r.duplicatePaymentCandidates.length,1);assert.equal(r.duplicatePaymentCandidates[0].reviewOnly,true);assert.equal(r.safeguards.duplicateCandidatesAreNotConfirmed,true);});
test("overlapping 24-hour windows do not miss a later qualifying pair",()=>{const r=buildFinancialIntegrityReport([tx("a",{createdAt:at(0)}),tx("b",{createdAt:at(20)}),tx("c",{createdAt:at(40)})]as never,[]as never);assert.deepEqual(r.duplicatePaymentCandidates.map(x=>x.transactionIds),[["a","b"],["b","c"]]);});
test("different customer, currency, amount, type, payment method or distant time do not form candidates",()=>{const rows=[tx("a"),tx("b",{customerId:"customer-b"}),tx("c",{currency:"NGN"}),tx("d",{amountMinor:12501}),tx("e",{type:"refund"}),tx("f",{paymentMethod:"bank_transfer"}),tx("g",{createdAt:at(26)})];const r=buildFinancialIntegrityReport(rows as never,[]as never);assert.equal(r.duplicatePaymentCandidates.length,0);});
test("currency totals remain separate and exact in integer minor units",()=>{const r=buildFinancialIntegrityReport([tx("a"),tx("b",{currency:"NGN",amountMinor:250})]as never,[{id:"l1",amountMinor:300,currency:"GMD",description:"sale",entryType:"sale",status:"recorded",createdAt:at(1)}]as never);assert.deepEqual(r.transactionTotalsByCurrency,[{currency:"GMD",amountMinor:"12500"},{currency:"NGN",amountMinor:"250"}]);assert.deepEqual(r.ledgerTotalsByCurrency,[{currency:"GMD",amountMinor:"300"}]);assert.equal(r.reconciliationStatus,"not_linked");assert.equal(r.safeguards.financialRecordsModified,false);});
test("invalid amount and missing descriptions/references are surfaced as exceptions",()=>{const r=buildFinancialIntegrityReport([tx("a",{amountMinor:0}),tx("b",{reference:" "})]as never,[{id:"l1",amountMinor:-1,currency:"GMD",description:" ",entryType:"sale",status:"recorded",createdAt:at(1)}]as never);assert.equal(r.transactionExceptionCount,2);assert.equal(r.ledgerExceptionCount,1);});
test("bounded scans explicitly disclose incomplete totals and cap candidate payloads",()=>{const rows=Array.from({length:40},(_,i)=>tx(String(i),{createdAt:at(i/2)}));const r=buildFinancialIntegrityReport(rows as never,[]as never,{transactionTruncated:true,ledgerTruncated:false,scanLimit:40});assert.equal(r.scanCoverage.totalsAreComplete,false);assert.equal(r.scanCoverage.transactionScanTruncated,true);assert.equal(r.duplicatePaymentCandidates.length,500);assert.equal(r.scanCoverage.duplicateCandidatesTruncated,true);});

test("risk flags identify extreme amounts only with a sufficient same-currency/type baseline", () => {
  const rows = Array.from({ length: 7 }, (_, i) =>
    tx(`base-${i}`, { amountMinor: "100", customerId: `customer-${i}`, createdAt: at(i * 3) }),
  );
  rows.push(tx("outlier", { amountMinor: "10000", customerId: "customer-outlier", createdAt: at(30) }));
  const r = buildFinancialIntegrityReport(rows as never, [] as never, undefined, at(0));
  const flag = r.riskFlags.find(x => x.flagType === "extreme_amount_outlier");
  assert.ok(flag);
  assert.deepEqual(flag.sourceIds, ["outlier"]);
  assert.equal(flag.amountMinor, "10000");
  assert.equal(flag.reviewOnly, true);
});

test("high-frequency and future-dated transaction signals are review-only", () => {
  const rows = Array.from({ length: 5 }, (_, i) =>
    tx(`rapid-${i}`, { amountMinor: String(100 + i), createdAt: at(i / 12) }),
  );
  rows.push(tx("future", { amountMinor: "300", customerId: "future-customer", createdAt: at(2) }));
  const r = buildFinancialIntegrityReport(rows as never, [] as never, undefined, at(0));
  assert.ok(r.riskFlags.some(x => x.flagType === "high_frequency_customer"));
  assert.ok(r.riskFlags.some(x => x.flagType === "future_dated_transaction" && x.sourceIds[0] === "future"));
  assert.ok(r.riskFlags.every(x => x.reviewOnly));
});

test("risk flags avoid unstable small-sample amount conclusions", () => {
  const rows = Array.from({ length: 7 }, (_, i) =>
    tx(`small-${i}`, { amountMinor: i === 6 ? "100000" : "100", customerId: `customer-${i}` }),
  );
  const r = buildFinancialIntegrityReport(rows as never, [] as never, undefined, at(0));
  assert.equal(r.riskFlags.some(x => x.flagType === "extreme_amount_outlier"), false);
});
