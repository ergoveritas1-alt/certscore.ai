import "server-only";
import { cache } from "react";
import { isPlatformAdminEmail } from "../../../server/admin/platform-admin";
import { normalizeEmail } from "../../../server/auth-flows/user";
import { getBetterAuthSessionUser } from "../../../server/better-auth/session";
import { getViewerAccessibleScanStatusProjection } from "../../../server/scans/scan-status-projection";

const reviewers = new Set(["jonneke.roepers@sits.com", "bmasek@gmail.com"]);

const getVerifiedReviewer = cache(async () => {
  const viewer = await getBetterAuthSessionUser({ disableCookieCache: true, requireVerifiedEmail: true });
  const email = viewer && normalizeEmail(viewer.email);
  return viewer && email && reviewers.has(email) ? { id: viewer.id, email } : null;
});

export async function canViewPrivateScanAudit(reportUserEmail?: string) {
  if (reportUserEmail === undefined) return Boolean(await getVerifiedReviewer());
  const email = normalizeEmail(reportUserEmail);
  return reviewers.has(email) && email === (await getVerifiedReviewer())?.email;
}

export async function canViewSharedScanAudit(scanId: string, signedInUserEmail: string) {
  if (!await canViewPrivateScanAudit(signedInUserEmail)) return false;
  const viewer = await getVerifiedReviewer();
  return Boolean(viewer && (isPlatformAdminEmail(viewer.email) || await getViewerAccessibleScanStatusProjection({
    scanId, viewerEmail: viewer.email, viewerUserId: viewer.id,
  })));
}
