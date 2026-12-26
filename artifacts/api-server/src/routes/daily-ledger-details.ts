import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, dailyLedgerEntries } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";
import { displayName } from "../lib/display-name";
import { recordActivitySafely } from "../repositories/activity-logs";
import { BadRequestError, NotFoundError } from "../lib/http-errors";
import { fromMinorUnits, toMinorUnits } from "../lib/money";
import { dailyLedgerCurrencySchema } from "../lib/daily-ledger-currency";

const router: IRouter = Router();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const paymentInput = z.object({
  amount: z.number().finite().positive().max(1_000_000_000),
  paymentMethod: z.enum(["cash", "bank_transfer", "mobile_money", "card", "other"]),
  recordedDate: z.string().regex(datePattern).optional(),
  remarks: z.string().trim().max(500).optional(),
});

function serialize(entry: typeof dailyLedgerEntries.$inferSelect) {
  return {
    id: entry.id, entryType: entry.entryType, description: entry.description,
    amount: fromMinorUnits(Number(entry.amountMinor), entry.currency),
    balance: entry.entryType === "debt" ? fromMinorUnits(Number(entry.balanceMinor ?? entry.amountMinor), entry.currency) : null,
    currency: entry.currency, customerName: entry.customerName, status: entry.status,
    recordedDate: entry.recordedDate, paymentMethod: entry.paymentMethod,
    remarks: entry.remarks, relatedEntryId: entry.relatedEntryId ?? null,
    createdAt: entry.createdAt.toISOString(),
  };
}

router.get("/daily-ledger/:id/details", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const entryId = z.string().uuid().parse(req.params.id);
  const [entry] = await db.select().from(dailyLedgerEntries).where(and(
    eq(dailyLedgerEntries.id, entryId), eq(dailyLedgerEntries.businessId, businessId),
  )).limit(1);
  if (!entry) throw new NotFoundError("Daily ledger entry not found");
  const payments = entry.entryType === "debt"
    ? await db.select().from(dailyLedgerEntries).where(and(
        eq(dailyLedgerEntries.businessId, businessId),
        eq(dailyLedgerEntries.relatedEntryId, entry.id),
        eq(dailyLedgerEntries.entryType, "debt_payment"),
      )).orderBy(desc(dailyLedgerEntries.recordedDate), desc(dailyLedgerEntries.createdAt))
    : [];
  const paidMinor = entry.entryType === "debt"
    ? Math.max(0, Number(entry.amountMinor) - Number(entry.balanceMinor ?? entry.amountMinor))
    : 0;
  res.json({
    entry: serialize(entry),
    payments: payments.map(serialize),
    paid: fromMinorUnits(paidMinor, entry.currency),
    outstanding: entry.entryType === "debt" ? fromMinorUnits(Number(entry.balanceMinor ?? entry.amountMinor), entry.currency) : null,
  });
});

router.post("/daily-ledger/:id/payments", requireUser, requireRole("owner", "admin", "manager", "staff"), async (req, res) => {
  const businessId = requireBusiness(req);
  const entryId = z.string().uuid().parse(req.params.id);
  const input = paymentInput.parse(req.body);
  const payment = await db.transaction(async (tx) => {
    const [debt] = await tx.select().from(dailyLedgerEntries).where(and(
      eq(dailyLedgerEntries.id, entryId), eq(dailyLedgerEntries.businessId, businessId),
    )).limit(1).for("update");
    if (!debt) throw new NotFoundError("Daily ledger entry not found");
    if (debt.entryType !== "debt") throw new BadRequestError("Payments can only be recorded against a credit/debt entry");
    if (debt.status === "paid") throw new BadRequestError("This credit entry is already fully paid");
    const balanceMinor = Number(debt.balanceMinor ?? debt.amountMinor);
    const amountMinor = toMinorUnits(input.amount, debt.currency);
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new BadRequestError("Enter a valid payment amount");
    if (amountMinor > balanceMinor) throw new BadRequestError("Payment exceeds the outstanding balance of " +
      fromMinorUnits(balanceMinor, debt.currency) + " " + debt.currency);
    const remainingMinor = balanceMinor - amountMinor;
    const [created] = await tx.insert(dailyLedgerEntries).values({
      businessId, createdBy: req.user!.id, entryType: "debt_payment",
      description: "Payment received for: " + debt.description,
      category: "Customer repayment", amountMinor, balanceMinor: null,
      currency: debt.currency, customerName: debt.customerName, productId: null,
      quantity: null, dueDate: null, status: "recorded",
      recordedDate: input.recordedDate ?? new Date().toISOString().slice(0, 10),
      paymentMethod: input.paymentMethod,
      remarks: input.remarks?.trim() || null,
      relatedEntryId: debt.id,
    }).returning();
    await tx.update(dailyLedgerEntries).set({
      balanceMinor: remainingMinor, status: remainingMinor === 0 ? "paid" : "unpaid",
      updatedAt: new Date(),
    }).where(and(eq(dailyLedgerEntries.id, debt.id), eq(dailyLedgerEntries.businessId, businessId)));
    return created;
  });
  await recordActivitySafely({
    businessId, userId: req.user!.id, userName: displayName(req.user!), action: "created",
    entityType: "daily_ledger_payment", entityId: payment.id, entityName: payment.description,
    description: displayName(req.user!) + " recorded a " + fromMinorUnits(Number(payment.amountMinor), payment.currency) +
      " " + payment.currency + " payment against credit entry " + entryId,
    status: "success",
  });
  res.status(201).json(serialize(payment));
});

export default router;
