import { and, eq, isNull } from "drizzle-orm";
import { db, reportAccessGrants } from "@workspace/db";

export type ReportPermission = "view" | "download";

/** Owners/admins retain business-wide access; other users need explicit per-report grants. */
export async function hasReportPermission(input: {
  businessId: string;
  reportId: string;
  userId: string;
  role: string;
  permission: ReportPermission;
}): Promise<boolean> {
  if (input.role === "owner" || input.role === "admin") return true;
  const permissionColumn = input.permission === "view" ? reportAccessGrants.canView : reportAccessGrants.canDownload;
  const [grant] = await db.select({ id: reportAccessGrants.id }).from(reportAccessGrants).where(and(
    eq(reportAccessGrants.businessId, input.businessId),
    eq(reportAccessGrants.reportId, input.reportId),
    eq(reportAccessGrants.recipientUserId, input.userId),
    eq(permissionColumn, true),
    isNull(reportAccessGrants.revokedAt),
  )).limit(1);
  return Boolean(grant);
}
