export function formatScanUsageDate(date: string, month: "short" | "long" = "long") {
  return new Intl.DateTimeFormat("en-US", {
    month,
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(date));
}

export function formatScanUsageResetDate(monthlyPeriodEnd: string, month: "short" | "long" = "long") {
  // Workspace date boundaries are inclusive, while promotion timestamps already mark the next period.
  const resetDate = monthlyPeriodEnd.length === 10
    ? new Date(Date.parse(`${monthlyPeriodEnd}T00:00:00Z`) + 24 * 60 * 60 * 1000).toISOString()
    : monthlyPeriodEnd;
  return formatScanUsageDate(resetDate, month);
}
