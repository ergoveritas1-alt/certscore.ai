import assert from "node:assert/strict";
import test from "node:test";
import { getMonthlyScanUsageWindow, isFutureResetDate } from "./monthly-scan-usage-window";

test("the default resets at the start of each UTC calendar month", () => {
  assert.deepEqual(getMonthlyScanUsageWindow(null, new Date("2026-12-31T23:59:59.999Z")), {
    periodStart: "2026-12-01", periodEnd: "2026-12-31", resetDate: "2027-01-01", resetDay: 1
  });
  assert.equal(getMonthlyScanUsageWindow(null, new Date("2027-01-01T00:00:00Z")).periodStart, "2027-01-01");
});

test("rescheduling carries the used period from its last reset until the chosen date", () => {
  const schedule = { resetAnchor: "2027-01-15", transitionStart: "2026-12-01" };
  assert.deepEqual(getMonthlyScanUsageWindow(schedule, new Date("2027-01-15T00:59:59+01:00")), {
    periodStart: "2026-12-01", periodEnd: "2027-01-14", resetDate: "2027-01-15", resetDay: 15
  });
  assert.deepEqual(getMonthlyScanUsageWindow(schedule, new Date("2027-01-15T00:00:00Z")), {
    periodStart: "2027-01-15", periodEnd: "2027-02-14", resetDate: "2027-02-15", resetDay: 15
  });
});

test("short months clip the reset day without changing the recurring day", () => {
  const schedule = { resetAnchor: "2028-01-31", transitionStart: "2028-01-01" };
  assert.equal(getMonthlyScanUsageWindow(schedule, new Date("2028-02-28T12:00:00Z")).resetDate, "2028-02-29");
  assert.deepEqual(getMonthlyScanUsageWindow(schedule, new Date("2028-02-29T00:00:00Z")), {
    periodStart: "2028-02-29", periodEnd: "2028-03-30", resetDate: "2028-03-31", resetDay: 31
  });
});

test("reset changes require a real future UTC date", () => {
  const now = new Date("2027-02-26T23:30:00Z");
  for (const invalid of ["2027-02-25", "2027-02-26", "2027-02-29", "2027-2-27", "2027-02-27T00:00:00Z"]) {
    assert.equal(isFutureResetDate(invalid, now), false);
  }
  assert.equal(isFutureResetDate("2027-02-27", now), true);
  assert.equal(isFutureResetDate("2028-02-29", now), true);
});
