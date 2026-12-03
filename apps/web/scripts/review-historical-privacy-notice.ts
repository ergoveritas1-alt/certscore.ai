import { parseArgs } from "node:util";
import { readHistoricalPrivacyNoticeReceipt } from "../server/scans/local-historical-privacy-notice";
import { replayLocalHistoricalPrivacyNotice } from "../server/scans/local-v2-dag-report";

async function main() {
  const { values } = parseArgs({ options: {
    "scan-id": { type: "string" }, "archive": { type: "string" }, "receipt": { type: "string" },
    "customer-profile": { type: "string" },
  } });
  const { "scan-id": scanId, archive, receipt, "customer-profile": customerProfile } = values;
  if (!scanId || !/^[a-z0-9][a-z0-9-]{0,127}$/i.test(scanId) || !archive || !receipt ||
      (customerProfile !== undefined && customerProfile !== "sits")) {
    throw new Error("Usage: --scan-id ID --archive DIRECTORY --receipt FILE [--customer-profile sits]");
  }
  const replay = await readHistoricalPrivacyNoticeReceipt({ scanId, archive, receipt, customerProfile });
  const review = await replayLocalHistoricalPrivacyNotice(replay);
  process.stdout.write(JSON.stringify(review, null, 2) + "\n");
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
