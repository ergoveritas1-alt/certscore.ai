import { createHmac, randomBytes } from "node:crypto";

/** Created and owned by the local coordinator running the existing visit pair. */
export class LocalGpcIdentityScan {
  readonly #key = randomBytes(32);
  #closed = false;
  readonly scopeRef = createHmac("sha256", this.#key).update("certscore:gpc-identity:scope:v1").digest("hex").slice(0, 32);

  private constructor(private readonly scanId: string, readonly wideCoverage: boolean) {}

  static async run<T>(
    scanId: string,
    capture: (identity: LocalGpcIdentityScan) => Promise<T>,
    coverage: "wide" | "reviewed" = "wide",
  ): Promise<T> {
    const identity = new LocalGpcIdentityScan(scanId, coverage === "wide");
    try {
      return await capture(identity);
    } finally {
      identity.#closed = true;
      identity.#key.fill(0);
    }
  }

  tokenFor(scanId: string, value: string) {
    this.assertActive(scanId);
    // Match the retained identity-flow token format without copying key material.
    return {id:"scan-" + createHmac("sha256",this.#key).update(value).digest("hex").slice(0,32),scopeRef:this.scopeRef};
  }

  private assertActive(scanId:string) {
    if (this.#closed || this.scanId !== scanId) throw new Error("Local GPC identity scan scope mismatch");
  }

  copyKey(scanId: string): Buffer {
    this.assertActive(scanId);
    return Buffer.from(this.#key);
  }
}
