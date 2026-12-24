import {Router,type IRouter} from "express";
import {eq} from "drizzle-orm";
import {db,transactions,dailyLedgerEntries} from "@workspace/db";
import {requireUser,requireBusiness,requireRole} from "../middlewares/auth";
import {buildFinancialIntegrityReport} from "../repositories/financial-integrity";
const router:IRouter=Router();
/** Read-only Phase 4 integrity indicators. No transaction/ledger matching or writes. */
router.get("/audit-reconciliation/integrity",requireUser,requireRole("owner","admin"),async(req,res)=>{
 const businessId=requireBusiness(req);
 const [txRows,ledgerRows]=await Promise.all([
  db.select({id:transactions.id,reference:transactions.reference,amountMinor:transactions.amountMinor,currency:transactions.currency,type:transactions.type,status:transactions.status,customerId:transactions.customerId,paymentMethod:transactions.paymentMethod,createdAt:transactions.createdAt}).from(transactions).where(eq(transactions.businessId,businessId)),
  db.select({id:dailyLedgerEntries.id,amountMinor:dailyLedgerEntries.amountMinor,currency:dailyLedgerEntries.currency,description:dailyLedgerEntries.description,entryType:dailyLedgerEntries.entryType,status:dailyLedgerEntries.status,createdAt:dailyLedgerEntries.createdAt}).from(dailyLedgerEntries).where(eq(dailyLedgerEntries.businessId,businessId))
 ]);
 res.json(buildFinancialIntegrityReport(txRows,ledgerRows));
});
export default router;
