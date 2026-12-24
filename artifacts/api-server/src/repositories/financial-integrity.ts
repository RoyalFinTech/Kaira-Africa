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
 const duplicatePaymentCandidates:Array<{candidateKey:string;currency:string;amountMinor:string;transactionType:string;paymentMethod:string;customerId:string;transactionIds:string[];references:string[];windowHours:24;reviewOnly:true}>=[];
 for(const [key,rows] of groups){const sorted=[...rows].sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime());let cluster:IntegrityTransaction[]=[];
  for(const row of sorted){if(cluster.length&&row.createdAt.getTime()-cluster[0].createdAt.getTime()>DAY_MS){if(cluster.length>1)duplicatePaymentCandidates.push(toCandidate(key,cluster));cluster=[];}cluster.push(row);}
  if(cluster.length>1)duplicatePaymentCandidates.push(toCandidate(key,cluster));
 }
 return {generatedAt:new Date().toISOString(),mode:"read_only" as const,reconciliationStatus:"not_linked" as const,transactionCount:txRows.length,ledgerEntryCount:ledgerRows.length,
  transactionTotalsByCurrency:[...transactionTotals].sort(([a],[b])=>a.localeCompare(b)).map(([currency,amountMinor])=>({currency,amountMinor:amountMinor.toString()})),
  ledgerTotalsByCurrency:[...ledgerTotals].sort(([a],[b])=>a.localeCompare(b)).map(([currency,amountMinor])=>({currency,amountMinor:amountMinor.toString()})),
  transactionExceptionCount:transactionExceptions.length,ledgerExceptionCount:ledgerExceptions.length,duplicatePaymentCandidates,
  safeguards:{duplicateRule:"Completed transactions with the same customer, currency, exact minor-unit amount, type and payment method within a 24-hour window.",duplicateCandidatesAreNotConfirmed:true,amountAndDateAloneNeverCreateAMatch:true,transactionToLedgerMatchingEnabled:false,financialRecordsModified:false,nextRequirement:"An explicit reviewed transaction-to-ledger link is required before reconciliation statuses can be trusted."}};
}
function toCandidate(key:string,rows:IntegrityTransaction[]){const [customerId,currency,amountMinor,transactionType,paymentMethod]=key.split("|");return{candidateKey:key,currency,amountMinor,transactionType,paymentMethod,customerId,transactionIds:rows.map(r=>r.id),references:rows.map(r=>r.reference),windowHours:24 as const,reviewOnly:true as const};}
