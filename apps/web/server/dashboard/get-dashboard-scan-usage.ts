"use server";

import { queryOne } from "@website-signal-risk-scanner/db";
import { readWorkspaceMonthlyScanUsage } from "../scans/monthly-scan-usage";

export type DashboardScanUsage = {
  accountCreatedAt: string;
  monthlyLimit: number | null;
  monthlyPeriodEnd: string;
  monthlyPeriodStart: string;
  monthlyScansUsed: number;
  remainingPercent: number | null;
  totalScans: number;
};

export async function getDashboardScanUsage(input: {
  accountCreatedAt: string;
  monthlyLimit: number | null;
  organizationId: string;
}): Promise<DashboardScanUsage> {
  const { getPromotionalEntitlement } = await import("../promotions/entitlement");
  const [promotion, total] = await Promise.all([
    getPromotionalEntitlement(input.organizationId),
    queryOne<{ count: number }>(`select count(*)::int as count from scans where organization_id = $1`, [input.organizationId], { readOnly: true })
  ]);
  if (promotion?.active && promotion.period) {
    return { accountCreatedAt: input.accountCreatedAt, monthlyLimit: promotion.limit,
      monthlyPeriodStart: promotion.period.start.toISOString(), monthlyPeriodEnd: promotion.period.end.toISOString(),
      monthlyScansUsed: promotion.used, remainingPercent: Math.max(0,Math.round(100*(1-promotion.used/promotion.limit))), totalScans: total?.count ?? 0 };
  }
  const usage = await readWorkspaceMonthlyScanUsage(input.organizationId);
  const monthlyScansUsed = usage.used;
  const monthlyLimit = input.monthlyLimit;
  const remainingPercent =
    typeof monthlyLimit === "number" && monthlyLimit > 0
      ? Math.max(0, Math.round(100 - (monthlyScansUsed / monthlyLimit) * 100))
      : null;

  return {
    accountCreatedAt: input.accountCreatedAt,
    monthlyLimit,
    monthlyPeriodEnd: usage.periodEnd,
    monthlyPeriodStart: usage.periodStart,
    monthlyScansUsed,
    remainingPercent,
    totalScans: total?.count ?? 0
  };
}
