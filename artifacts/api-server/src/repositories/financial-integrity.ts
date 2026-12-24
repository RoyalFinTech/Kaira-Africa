export interface IntegrityTransaction { id:string; reference:string; amountMinor:number; currency:string; type:string; status:string; customerId:string|null; paymentMethod:string|null; createdAt:Date; }
export interface IntegrityLedgerEntry { id:string; amountMinor:number; currency:string; description:string; entryType:string; status:string; createdAt:Date; }
const DAY_MS=24*60*60*1000;
export function buildFinancialIntegrityReport(txRows:IntegrityTransaction[],ledgerRows:IntegrityLedgerEntry[]) {
 const transactionTotals=new Map<string,bigint>(),ledgerTotals=new Map<string,bigint>();
 for(const r of txRows) transactionTotals.set(r.currency,(transactionTotals.get(r.currency)??0n)+BigInt(r.amountMinor));
 for(const r of ledgerRows) ledgerTotals.set(r.currency,(ledgerTotals.get(r.currency)??0n)+BigInt(r.amountMinor));
 const transactionExceptions=txRows.filter(r=>r.amountMinor<=0||!r.reference.trim()),ledgerExceptions=ledgerRows.filter(r=>r.amountMinor<=0||!r.description.trim());
 const groups=new Map<string,IntegrityTransaction[]>();
 for(const r of txRows){if(r.status!=="completed"||!r.customerId||!r.paymentMethod||r.amountMinor<=0)continue;const k=[r.customerId,r.currency,r.amountMinor,r.type,r.paymentMethod].join("|");const a=groups.get(k)??[];a.push(r);groups.set(k,a);}
 const duplicatePaymentCandidates:Array<{candidateKey:string;currency:string;amountMinor:string;transactionType:string;paymentMethod:string;transactionIds:string[];references:string[];windowHours:24;reviewOnly:true}>=[];
 // Generate qualifying pairs so overlapping windows (0h, 20h, 40h) do not hide the 20h/40h pair.
 for(const [key,rows] of groups){const sorted=[...rows].sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime());const [customerId,currency,amountMinor,transactionType,paymentMethod]=key.split("|");
  for(let i=0;i<sorted.length;i++){for(let j=i+1;j<sorted.length;j++){if(sorted[j].createdAt.getTime()-sorted[i].createdAt.getTime()>DAY_MS)break;const ids=[sorted[i].id,sorted[j].id];duplicatePaymentCandidates.push({candidateKey:[customerId,currency,amountMinor,transactionType,paymentMethod,...[...ids].sort()].join("|"),currency,amountMinor,transactionType,paymentMethod,transactionIds:ids,references:[sorted[i].reference,sorted[j].reference],windowHours:24,reviewOnly:true});}}
 }
 return {generatedAt:new Date().toISOString(),mode:"read_only" as const,reconciliationStatus:"not_linked" as const,transactionCount:txRows.length,ledgerEntryCount:ledgerRows.length,
  transactionTotalsByCurrency:[...transactionTotals].sort(([a],[b])=>a.localeCompare(b)).map(([currency,amountMinor])=>({currency,amountMinor:amountMinor.toString()})),
  ledgerTotalsByCurrency:[...ledgerTotals].sort(([a],[b])=>a.localeCompare(b)).map(([currency,amountMinor])=>({currency,amountMinor:amountMinor.toString()})),
  transactionExceptionCount:transactionExceptions.length,ledgerExceptionCount:ledgerExceptions.length,duplicatePaymentCandidates,
  safeguards:{duplicateRule:"Completed transactions with the same customer, currency, exact minor-unit amount, type and payment method within a 24-hour pairwise window.",duplicateCandidatesAreNotConfirmed:true,amountAndDateAloneNeverCreateAMatch:true,transactionToLedgerMatchingEnabled:false,financialRecordsModified:false,nextRequirement:"An explicit reviewed transaction-to-ledger link is required before reconciliation statuses can be trusted."}};
}
