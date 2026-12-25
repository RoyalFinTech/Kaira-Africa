import { Router, type IRouter } from "express";
import { z } from "zod";
import { pool } from "@workspace/db";
import { requireUser, requireBusiness, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const uuidSchema = z.string().uuid();
const reasonSchema = z.string().trim().min(3).max(1000);
const linkBodySchema = z.object({
  transactionId: uuidSchema,
  ledgerEntryId: uuidSchema,
  amountMinor: z.string().regex(/^[1-9][0-9]{0,17}$/),
  reason: reasonSchema,
});
const reversalBodySchema = z.object({ reason: reasonSchema });

function sendValidationError(res: import("express").Response, message: string) {
  return res.status(400).json({ error: message });
}

/** Explicit, owner/admin-reviewed links only. Similar amounts/dates never create a link. */
router.get(
  "/audit-reconciliation/links",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      `SELECT l.id, l.transaction_id AS "transactionId",
              t.reference AS "transactionReference",
              l.ledger_entry_id AS "ledgerEntryId",
              d.description AS "ledgerDescription",
              l.amount_minor::text AS "amountMinor", l.currency,
              l.reason, l.created_by AS "createdBy", l.created_at AS "createdAt",
              l.reversed_at AS "reversedAt", l.reversed_by AS "reversedBy",
              l.reversal_reason AS "reversalReason"
         FROM financial_reconciliation_links l
         JOIN transactions t ON t.id = l.transaction_id AND t.business_id = l.business_id
         JOIN daily_ledger_entries d ON d.id = l.ledger_entry_id AND d.business_id = l.business_id
        WHERE l.business_id = $1
        ORDER BY l.created_at DESC
        LIMIT 500`,
      [businessId],
    );
    res.json({
      links: result.rows,
      limit: 500,
      note: "Links are explicit review decisions. Reversed links remain visible in history.",
    });
  },
);

router.post(
  "/audit-reconciliation/links",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const parsed = linkBodySchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, "Provide valid transactionId, ledgerEntryId, positive integer amountMinor string, and reason.");
    const { transactionId, ledgerEntryId, amountMinor, reason } = parsed.data;
    const requested = BigInt(amountMinor);
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const txResult = await client.query(
        `SELECT id, amount_minor::text AS amount_minor, currency, status
           FROM transactions
          WHERE business_id = $1 AND id = $2
          FOR UPDATE`,
        [businessId, transactionId],
      );
      const ledgerResult = await client.query(
        `SELECT id, amount_minor::text AS amount_minor, currency
           FROM daily_ledger_entries
          WHERE business_id = $1 AND id = $2
          FOR UPDATE`,
        [businessId, ledgerEntryId],
      );
      if (!txResult.rowCount || !ledgerResult.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Transaction or ledger entry was not found in this business." });
      }
      const tx = txResult.rows[0] as { amount_minor: string; currency: string; status: string };
      const ledger = ledgerResult.rows[0] as { amount_minor: string; currency: string };
      if (tx.status !== "completed") {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "Only completed transactions can be reconciled." });
      }
      if (tx.currency !== ledger.currency) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "Currencies must match exactly; no implicit FX conversion is allowed." });
      }
      if (BigInt(tx.amount_minor) <= 0n || BigInt(ledger.amount_minor) <= 0n || requested > BigInt(tx.amount_minor) || requested > BigInt(ledger.amount_minor)) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "The link amount must be positive and cannot exceed either source record." });
      }
      const allocationResult = await client.query(
        `SELECT
           COALESCE((SELECT SUM(amount_minor) FROM financial_reconciliation_links
                      WHERE business_id = $1 AND transaction_id = $2 AND reversed_at IS NULL), 0)::text AS transaction_allocated,
           COALESCE((SELECT SUM(amount_minor) FROM financial_reconciliation_links
                      WHERE business_id = $1 AND ledger_entry_id = $3 AND reversed_at IS NULL), 0)::text AS ledger_allocated`,
        [businessId, transactionId, ledgerEntryId],
      );
      const allocated = allocationResult.rows[0] as { transaction_allocated: string; ledger_allocated: string };
      if (BigInt(allocated.transaction_allocated) + requested > BigInt(tx.amount_minor) ||
          BigInt(allocated.ledger_allocated) + requested > BigInt(ledger.amount_minor)) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "This link would over-allocate a transaction or ledger entry." });
      }
      const inserted = await client.query(
        `INSERT INTO financial_reconciliation_links
           (business_id, transaction_id, ledger_entry_id, amount_minor, currency, created_by, reason)
         VALUES ($1, $2, $3, $4::bigint, $5, $6, $7)
         RETURNING id, transaction_id AS "transactionId", ledger_entry_id AS "ledgerEntryId",
                   amount_minor::text AS "amountMinor", currency, reason, created_at AS "createdAt"`,
        [businessId, transactionId, ledgerEntryId, amountMinor, tx.currency, req.user!.id, reason],
      );
      const link = inserted.rows[0];
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'reconciliation_link_created', 'reconciliation_link', $3, $4, $5::jsonb, $6::jsonb)`,
        [businessId, req.user!.id, link.id, reason,
          JSON.stringify({ transactionAllocatedMinor: allocated.transaction_allocated, ledgerAllocatedMinor: allocated.ledger_allocated }),
          JSON.stringify({ linkId: link.id, transactionId, ledgerEntryId, amountMinor, currency: tx.currency,
            transactionAllocatedMinor: (BigInt(allocated.transaction_allocated) + requested).toString(),
            ledgerAllocatedMinor: (BigInt(allocated.ledger_allocated) + requested).toString() })],
      );
      await client.query("COMMIT");
      return res.status(201).json({ link, reconciliationStatus: "explicitly_linked", financialRecordsModified: false });
    } catch (error) {
      await client.query("ROLLBACK");
      const code = (error as { code?: string }).code;
      if (code === "23505") return res.status(409).json({ error: "These source records already have a link. Reverse it before creating another." });
      throw error;
    } finally {
      client.release();
    }
  },
);

router.post(
  "/audit-reconciliation/links/:linkId/reverse",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.linkId).success) return sendValidationError(res, "A valid link ID is required.");
    const parsed = reversalBodySchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, "A reversal reason of 3 to 1000 characters is required.");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        `SELECT id, transaction_id, ledger_entry_id, amount_minor::text AS amount_minor,
                currency, reason, created_by, created_at
           FROM financial_reconciliation_links
          WHERE business_id = $1 AND id = $2 AND reversed_at IS NULL
          FOR UPDATE`,
        [businessId, req.params.linkId],
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "An active link with this ID was not found in this business." });
      }
      const link = found.rows[0];
      const reversed = await client.query(
        `UPDATE financial_reconciliation_links
            SET reversed_at = now(), reversed_by = $3, reversal_reason = $4
          WHERE business_id = $1 AND id = $2 AND reversed_at IS NULL
          RETURNING id, reversed_at AS "reversedAt", reversed_by AS "reversedBy", reversal_reason AS "reversalReason"`,
        [businessId, req.params.linkId, req.user!.id, parsed.data.reason],
      );
      const after = { ...link, reversedAt: reversed.rows[0].reversedAt, reversedBy: req.user!.id, reversalReason: parsed.data.reason };
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'reconciliation_link_reversed', 'reconciliation_link', $3, $4, $5::jsonb, $6::jsonb)`,
        [businessId, req.user!.id, req.params.linkId, parsed.data.reason, JSON.stringify(link), JSON.stringify(after)],
      );
      await client.query("COMMIT");
      return res.json({ link: { id: req.params.linkId, ...reversed.rows[0] }, reconciliationStatus: "link_reversed", financialRecordsModified: false });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);


const inventoryLinkBodySchema = z.object({
  ledgerEntryId: uuidSchema,
  movementId: uuidSchema,
  reason: reasonSchema,
});
const inventoryUnlinkBodySchema = z.object({ reason: reasonSchema });

/** Review-only stock linkage. No quantity or financial source values are changed. */
router.get(
  "/audit-reconciliation/inventory-movements",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const [summary, ledgerSales, unlinkedMovements] = await Promise.all([
      pool.query(
        `SELECT
           count(*) FILTER (WHERE m.id IS NOT NULL)::int AS "linkedSales",
           count(*) FILTER (WHERE m.id IS NULL)::int AS "unlinkedLedgerSales",
           (SELECT count(*)::int FROM inventory_movements im
             WHERE im.business_id = $1 AND im.type = 'sale' AND im.daily_ledger_entry_id IS NULL) AS "unlinkedSaleMovements"
         FROM daily_ledger_entries d
         LEFT JOIN inventory_movements m
           ON m.business_id = d.business_id AND m.daily_ledger_entry_id = d.id
        WHERE d.business_id = $1 AND d.entry_type = 'sale' AND d.product_id IS NOT NULL`,
        [businessId],
      ),
      pool.query(
        `SELECT d.id AS "ledgerEntryId", d.description, d.recorded_date AS "recordedDate",
                d.created_at AS "createdAt", d.product_id AS "productId",
                p.name AS "productName", p.sku, d.quantity, d.currency,
                d.amount_minor::text AS "amountMinor",
                m.id AS "movementId", m.quantity_delta AS "quantityDelta",
                m.type AS "movementType", m.created_at AS "movementCreatedAt",
                CASE WHEN m.id IS NULL THEN 'unlinked'
                     WHEN m.product_id <> d.product_id OR m.quantity_delta <> -d.quantity OR m.type <> 'sale'
                       THEN 'exception'
                     ELSE 'linked' END AS status
           FROM daily_ledger_entries d
           JOIN inventory_products p ON p.id = d.product_id AND p.business_id = d.business_id
           LEFT JOIN inventory_movements m
             ON m.business_id = d.business_id AND m.daily_ledger_entry_id = d.id
          WHERE d.business_id = $1 AND d.entry_type = 'sale' AND d.product_id IS NOT NULL
          ORDER BY d.created_at DESC LIMIT 200`,
        [businessId],
      ),
      pool.query(
        `SELECT m.id AS "movementId", m.product_id AS "productId", p.name AS "productName",
                p.sku, m.quantity_delta AS "quantityDelta", m.reason,
                m.created_at AS "createdAt"
           FROM inventory_movements m
           JOIN inventory_products p ON p.id = m.product_id AND p.business_id = m.business_id
          WHERE m.business_id = $1 AND m.type = 'sale' AND m.daily_ledger_entry_id IS NULL
          ORDER BY m.created_at DESC LIMIT 200`,
        [businessId],
      ),
    ]);
    res.json({
      summary: summary.rows[0],
      ledgerSales: ledgerSales.rows,
      unlinkedSaleMovements: unlinkedMovements.rows,
      limit: 200,
      note: "Legacy records are not auto-matched. Link only after reviewing product, quantity, timing and source evidence. Matching never changes stock or financial amounts.",
    });
  },
);

router.post(
  "/audit-reconciliation/inventory-movements/link",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const parsed = inventoryLinkBodySchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, "Provide valid ledgerEntryId, movementId and a review reason.");
    const { ledgerEntryId, movementId, reason } = parsed.data;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const ledgerResult = await client.query(
        `SELECT id, product_id, quantity, currency, entry_type
           FROM daily_ledger_entries WHERE business_id = $1 AND id = $2 FOR UPDATE`,
        [businessId, ledgerEntryId],
      );
      const movementResult = await client.query(
        `SELECT id, product_id, quantity_delta, type, daily_ledger_entry_id
           FROM inventory_movements WHERE business_id = $1 AND id = $2 FOR UPDATE`,
        [businessId, movementId],
      );
      if (!ledgerResult.rowCount || !movementResult.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "The ledger sale or inventory movement was not found in this business." });
      }
      const ledger = ledgerResult.rows[0] as { id: string; product_id: string; quantity: number | null; currency: string; entry_type: string };
      const movement = movementResult.rows[0] as { id: string; product_id: string; quantity_delta: number; type: string; daily_ledger_entry_id: string | null };
      if (ledger.entry_type !== "sale" || !ledger.product_id || !ledger.quantity ||
          movement.type !== "sale" || movement.product_id !== ledger.product_id ||
          movement.quantity_delta !== -ledger.quantity) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "The product and exact quantity evidence do not agree. No link was created." });
      }
      if (movement.daily_ledger_entry_id) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "This inventory movement is already linked to another ledger sale." });
      }
      const [product] = (await client.query(
        "SELECT currency FROM inventory_products WHERE business_id = $1 AND id = $2",
        [businessId, ledger.product_id],
      )).rows as Array<{ currency: string }>;
      if (!product || product.currency !== ledger.currency) {
        await client.query("ROLLBACK");
        return res.status(409).json({ error: "The inventory product and ledger sale currencies do not agree." });
      }
      await client.query(
        "UPDATE inventory_movements SET daily_ledger_entry_id = $3 WHERE business_id = $1 AND id = $2 AND daily_ledger_entry_id IS NULL",
        [businessId, movementId, ledgerEntryId],
      );
      const after = { ledgerEntryId, movementId, productId: ledger.product_id, quantity: ledger.quantity, currency: ledger.currency };
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'inventory_movement_link_created', 'inventory_movement_link', $3, $4, $5::jsonb, $6::jsonb)`,
        [businessId, req.user!.id, movementId, reason, JSON.stringify({ dailyLedgerEntryId: null }), JSON.stringify(after)],
      );
      await client.query("COMMIT");
      return res.status(201).json({ link: after, status: "explicitly_linked", inventoryQuantityChanged: false, financialRecordsChanged: false });
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") return res.status(409).json({ error: "This ledger sale or inventory movement is already linked." });
      throw error;
    } finally {
      client.release();
    }
  },
);

router.post(
  "/audit-reconciliation/inventory-movements/:movementId/unlink",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    if (!uuidSchema.safeParse(req.params.movementId).success) return sendValidationError(res, "A valid movement ID is required.");
    const parsed = inventoryUnlinkBodySchema.safeParse(req.body);
    if (!parsed.success) return sendValidationError(res, "A reversal reason of 3 to 1000 characters is required.");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        `SELECT id, daily_ledger_entry_id AS "ledgerEntryId", product_id AS "productId",
                quantity_delta AS "quantityDelta", type
           FROM inventory_movements
          WHERE business_id = $1 AND id = $2 AND daily_ledger_entry_id IS NOT NULL
          FOR UPDATE`,
        [businessId, req.params.movementId],
      );
      if (!found.rowCount) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "An active inventory link was not found in this business." });
      }
      const before = found.rows[0];
      await client.query(
        "UPDATE inventory_movements SET daily_ledger_entry_id = NULL WHERE business_id = $1 AND id = $2",
        [businessId, req.params.movementId],
      );
      await client.query(
        `INSERT INTO financial_audit_events
           (business_id, actor_user_id, event_type, entity_type, entity_id, reason, before_state, after_state)
         VALUES ($1, $2, 'inventory_movement_link_reversed', 'inventory_movement_link', $3, $4, $5::jsonb, $6::jsonb)`,
        [businessId, req.user!.id, req.params.movementId, parsed.data.reason, JSON.stringify(before), JSON.stringify({ ...before, ledgerEntryId: null })],
      );
      await client.query("COMMIT");
      return res.json({ movementId: req.params.movementId, status: "link_reversed", inventoryQuantityChanged: false, financialRecordsChanged: false });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },
);

router.get(
  "/audit-reconciliation/audit-events",
  requireUser,
  requireRole("owner", "admin"),
  async (req, res) => {
    const businessId = requireBusiness(req);
    const result = await pool.query(
      `SELECT id, actor_user_id AS "actorUserId", event_type AS "eventType",
              entity_type AS "entityType", entity_id AS "entityId", reason,
              before_state AS "beforeState", after_state AS "afterState",
              created_at AS "createdAt"
         FROM financial_audit_events
        WHERE business_id = $1
        ORDER BY created_at DESC
        LIMIT 500`,
      [businessId],
    );
    res.json({ events: result.rows, immutable: true, limit: 500 });
  },
);

export default router;
