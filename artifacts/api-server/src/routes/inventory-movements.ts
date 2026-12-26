import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, inventoryProducts, inventoryMovements } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";
import { displayName } from "../lib/display-name";
import { recordActivitySafely } from "../repositories/activity-logs";
import { BadRequestError, NotFoundError } from "../lib/http-errors";

const router: IRouter = Router();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const movementInput = z.object({
  type: z.enum(["purchase", "return", "damaged", "expired", "lost", "adjustment_in", "adjustment_out", "sold"]),
  quantity: z.number().int().positive().max(100000),
  reason: z.string().trim().max(200).optional(),
  recordedDate: z.string().regex(datePattern).optional(),
}).superRefine((value, context) => {
  if (["damaged", "expired", "lost", "adjustment_in", "adjustment_out"].includes(value.type) && !value.reason?.trim()) {
    context.addIssue({ code: "custom", path: ["reason"], message: "Add a reason for this stock movement." });
  }
  if (value.type === "sold") {
    context.addIssue({ code: "custom", path: ["type"], message: "Record a sale through the Daily Ledger so the sale amount and stock reduction stay linked." });
  }
});

router.get("/inventory/products/:id/movements", requireUser, async (req, res) => {
  const businessId = requireBusiness(req);
  const productId = z.string().uuid().parse(req.params.id);
  const [product] = await db.select({ id: inventoryProducts.id }).from(inventoryProducts).where(and(
    eq(inventoryProducts.id, productId), eq(inventoryProducts.businessId, businessId),
  )).limit(1);
  if (!product) throw new NotFoundError("Inventory product not found");
  const movements = await db.select().from(inventoryMovements).where(and(
    eq(inventoryMovements.businessId, businessId), eq(inventoryMovements.productId, productId),
  )).orderBy(desc(inventoryMovements.createdAt));
  res.json(movements.map((movement) => ({
    id: movement.id, type: movement.type, quantityDelta: movement.quantityDelta,
    reason: movement.reason, dailyLedgerEntryId: movement.dailyLedgerEntryId,
    recordedAt: movement.createdAt.toISOString(), userId: movement.userId,
  })));
});

router.post("/inventory/products/:id/movements", requireUser, requireRole("owner", "admin", "manager", "staff"), async (req, res) => {
  const businessId = requireBusiness(req);
  const productId = z.string().uuid().parse(req.params.id);
  const input = movementInput.parse(req.body);
  const quantityDelta = ["purchase", "return", "adjustment_in"].includes(input.type) ? input.quantity : -input.quantity;
  const result = await db.transaction(async (tx) => {
    const [product] = await tx.select().from(inventoryProducts).where(and(
      eq(inventoryProducts.id, productId), eq(inventoryProducts.businessId, businessId),
    )).limit(1).for("update");
    if (!product) throw new NotFoundError("Inventory product not found");
    const nextQuantity = product.quantity + quantityDelta;
    if (nextQuantity < 0) throw new BadRequestError("This movement exceeds available stock. Available: " + product.quantity + " " + product.unit);
    const [updated] = await tx.update(inventoryProducts).set({ quantity: nextQuantity, updatedAt: new Date() })
      .where(and(eq(inventoryProducts.id, product.id), eq(inventoryProducts.businessId, businessId))).returning();
    const [movement] = await tx.insert(inventoryMovements).values({
      businessId, productId: product.id, userId: req.user!.id,
      quantityDelta, type: input.type, reason: input.reason?.trim() || null,
      ...(input.recordedDate ? { createdAt: new Date(input.recordedDate + "T12:00:00.000Z") } : {}),
    }).returning();
    return { product: updated, movement };
  });
  await recordActivitySafely({
    businessId, userId: req.user!.id, userName: displayName(req.user!), action: "updated",
    entityType: "inventory_product", entityId: result.product.id, entityName: result.product.name,
    description: displayName(req.user!) + " recorded " + input.type + " stock movement for " + result.product.name +
      " (" + (quantityDelta > 0 ? "+" : "") + quantityDelta + ")",
    status: "success",
  });
  res.status(201).json({
    product: { id: result.product.id, quantity: result.product.quantity },
    movement: { id: result.movement.id, type: result.movement.type, quantityDelta: result.movement.quantityDelta,
      reason: result.movement.reason, recordedAt: result.movement.createdAt.toISOString() },
  });
});

export default router;
