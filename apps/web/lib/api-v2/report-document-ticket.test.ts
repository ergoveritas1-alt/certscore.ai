import assert from "node:assert/strict";
import test from "node:test";
import { issueReportDownloadTicket } from "./report-download-ticket";
import { issueReportDocumentTicket, verifyReportDocumentTicket } from "./report-document-ticket";

test("document tickets bind scan, workspace, user, format, view and generation for five minutes", () => {
  const scope = {
    scanId: "e411bc39-0595-41ea-ab27-704e9da79db5",
    organizationId: "dbe69a34-d82f-4596-9ecc-394be378e783",
    userId: "ba65f9ca-4e40-45a9-983f-6b224ffacc4b",
    format: "pdf",
    reviewFocus: "ccpa_cpra",
    timeZone: "UTC",
    generation: "a".repeat(64),
  } as const;
  const now = 1_750_000_000_000;
  const secret = "fixture-document-secret";
  const { ticket } = issueReportDocumentTicket(scope, secret, now);
  const expires = (now + 300_000) / 1_000;
  assert.deepEqual(verifyReportDocumentTicket(ticket, scope.scanId, secret, now + 299_000), { ...scope, expires });
  assert.equal(verifyReportDocumentTicket(ticket, scope.scanId, secret, now + 300_000), null);
  assert.equal(verifyReportDocumentTicket(ticket, scope.userId, secret, now), null);
  const [, signature] = ticket.split(".");
  const modified = Buffer.from(JSON.stringify({ ...scope, format: "docx", expires })).toString("base64url");
  assert.equal(verifyReportDocumentTicket(`${modified}.${signature}`, scope.scanId, secret, now), null);
  const evidence = issueReportDownloadTicket(scope.scanId, scope.organizationId, secret, now);
  assert.equal(verifyReportDocumentTicket(evidence.ticket, scope.scanId, secret, now), null);
});
