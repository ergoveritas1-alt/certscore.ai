export type ScanUsageSchedule = {
  resetAnchor: string | null;
  transitionStart: string | null;
};

function dateString(date: Date) {
  return date.toISOString().slice(0, 10);
}

function resetInMonth(now: Date, offset: number, resetDay: number) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + offset;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return dateString(new Date(Date.UTC(year, month, Math.min(resetDay, lastDay))));
}

export function isFutureResetDate(value: string, now: Date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value <= dateString(now) || value.startsWith("9999-12")) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && dateString(parsed) === value;
}

export function getMonthlyScanUsageWindow(schedule: ScanUsageSchedule | null, now: Date = new Date()) {
  const today = dateString(now);
  const resetAnchor = schedule?.resetAnchor ?? null;
  const transitionStart = schedule?.transitionStart ?? null;
  const resetDay = resetAnchor ? Number(resetAnchor.slice(-2)) : 1;
  const resetThisMonth = resetInMonth(now, 0, resetDay);
  const transitioning = resetAnchor && transitionStart && today < resetAnchor;
  const periodStart = transitioning
    ? transitionStart
    : today < resetThisMonth ? resetInMonth(now, -1, resetDay) : resetThisMonth;
  const resetDate = transitioning
    ? resetAnchor
    : today < resetThisMonth ? resetThisMonth : resetInMonth(now, 1, resetDay);
  const lastDay = new Date(`${resetDate}T00:00:00Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() - 1);
  return { periodStart, periodEnd: dateString(lastDay), resetDate, resetDay };
}
