import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

type LaterReturnPath = "reject" | "withdrawal";

export function isSelectedLocalLaterReturn(scanId: string, url: string, path: LaterReturnPath, env = process.env) {
  return path === "reject"
    ? scanId === env.CERTSCORE_LOCAL_REJECT_RETURN_SCAN_ID && url === env.CERTSCORE_LOCAL_REJECT_RETURN_PAGE_URL
    : scanId === env.CERTSCORE_LOCAL_WITHDRAWAL_RETURN_SCAN_ID &&
      url === (env.CERTSCORE_LOCAL_WITHDRAWAL_RETURN_PAGE_URL ?? env.CERTSCORE_LOCAL_WITHDRAWAL_PAGE_URL);
}

/** Local crawl workers are separate processes on one host. Keep the claim across page retries. */
export async function claimLocalLaterReturn(
  scanId: string,
  path: LaterReturnPath,
  root = join(tmpdir(), `certscore-later-returns-${process.getuid?.() ?? "local"}`),
) {
  const scanDirectory = join(root, z.string().uuid().parse(scanId));
  try {
    await mkdir(scanDirectory, { recursive: true, mode: 0o700 });
    await mkdir(join(scanDirectory, path), { mode: 0o700 });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      console.warn("[full-site] later-return slot unavailable", { path, reason: (error as NodeJS.ErrnoException).code ?? "unknown" });
    }
    return false;
  }
}
