import "server-only";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import type { CanonicalReportExport } from "./report-export";

const receiptSchema = z.object({ scanId: z.string().uuid(), status: z.literal("completed") });
const fixtures = new Map([
  ["individual-selection", { receipt: "klaro-individual-selection-localhost-full-site-receipt.json", port: 3583 }],
  ["mixed-nested-iframe", { receipt: "klaro-mixed-nested-iframe-localhost-full-site-receipt.json", port: 3526 }],
  ["mixed-cross-origin-iframe", { receipt: "klaro-mixed-cross-origin-iframe-localhost-full-site-receipt.json", port: 3508 }],
  ["worker", { receipt: "klaro-worker-localhost-full-site-receipt.json", port: 3504 }],
  ["iframe", { receipt: "klaro-iframe-localhost-full-site-receipt.json", port: 3498 }],
  ["cross-origin", { receipt: "klaro-cross-origin-localhost-full-site-receipt.json", port: 3496 }],
  ["local-storage", { receipt: "klaro-local-storage-localhost-full-site-receipt.json", port: 3486 }],
  ["cross-page-reject-override", { receipt: "klaro-loopback-reject-override-localhost-full-site-receipt.json", port: 3434 }],
  ["withdrawal-after-accept", { receipt: "klaro-withdrawal-comparison-localhost-full-site-receipt.json", port: 3454 }],
  ["withdrawal-default", { receipt: "klaro-withdrawal-default-localhost-full-site-receipt.json", port: 3567 }],
  ["withdrawal-cookie-expiry", { receipt: "klaro-withdrawal-cookie-expiry-localhost-full-site-receipt.json", port: 3491 }],
  ["cookie-expiry", { receipt: "klaro-cookie-expiry-localhost-full-site-receipt.json", port: 3491 }],
  ["expired-reject-return", { receipt: "klaro-expired-reject-return-localhost-full-site-receipt.json", port: 3489 }],
  ["later-reject-return", { receipt: "klaro-later-reject-return-localhost-full-site-receipt.json", port: 3455 }],
  ["later-withdrawal-return", { receipt: "klaro-later-withdrawal-return-localhost-full-site-receipt.json", port: 3456 }],
]);

export async function localCrossPageRejectDocument(report: CanonicalReportExport, request: Request) {
  const fixture = fixtures.get(request.headers.get("x-certscore-local-document-fixture") ?? "");
  if (process.env.NODE_ENV !== "development" ||
      !fixture ||
      !/^(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(request.headers.get("host") ?? "") ||
      !["localhost", "127.0.0.1"].includes(new URL(request.url).hostname)) return report;

  const input = await readFile(resolve(process.cwd(),
    "../../artifacts/cross-page-reject-localhost", fixture.receipt), "utf8")
    .catch(error => { if (error.code !== "ENOENT") throw error; });
  if (!input) return report;
  const receipt = receiptSchema.safeParse(JSON.parse(input));
  if (!receipt.success || receipt.data.scanId !== report.scan.id) return report;

  // Relabel only this synthetic report's fixture host. The document safety
  // checks still run on the rendered output.
  const host = String.raw`(?:127\.0\.0\.1|localhost)`;
  return JSON.parse(JSON.stringify(report)
    .replace(new RegExp(String.raw`http://${host}:${fixture.port}\b`, "gi"), "https://canary.example.com")
    .replace(new RegExp(String.raw`\b${host}(?::${fixture.port})?\b`, "gi"), "canary.example.com")) as CanonicalReportExport;
}
