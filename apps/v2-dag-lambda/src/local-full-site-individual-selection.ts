import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

/** Local crawl workers are separate processes on one host. Keep the claim across page retries. */
export async function claimLocalIndividualSelection(
  scanId: string,
  root = join(tmpdir(), `certscore-individual-selection-${process.getuid?.() ?? "local"}`),
) {
  const scanDirectory = join(root, z.string().uuid().parse(scanId));
  try {
    await mkdir(scanDirectory, { recursive: true, mode: 0o700 });
    await mkdir(join(scanDirectory, "individual-selection"), { mode: 0o700 });
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
      console.warn("[full-site] local Individual selection slot unavailable", { reason: (error as NodeJS.ErrnoException).code ?? "unknown" });
    }
    return false;
  }
}
