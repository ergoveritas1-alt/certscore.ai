import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

function helloBytes(transcript: string, message: "ClientHello" | "ServerHello") {
  const direction = message === "ClientHello" ? ">>>" : "<<<";
  const header = new RegExp(
    "^" + direction + "[^\\n]*\\b" + message + "\\s*\\r?\\n((?:[ \\t]+(?:[\\da-f]{2}[ \\t]*)+\\r?\\n)+)", "im",
  ).exec(transcript);
  if (!header) return null;
  const hello = Buffer.from(header[1]!.replace(/\s+/g, ""), "hex");
  return hello[0] === (message === "ClientHello" ? 1 : 2) ? hello : null;
}

// Both TLS 1.2 hello messages start with the handshake header, version,
// random, and one-byte session ID length before the variable session ID.
const sessionLengthOffset = 38;

function initialCompressionOffer(transcript: string) {
  const hello = helloBytes(transcript, "ClientHello");
  if (!hello || hello.length <= sessionLengthOffset) return null;
  const suitesLengthOffset = sessionLengthOffset + 1 + hello[sessionLengthOffset]!;
  if (suitesLengthOffset + 2 > hello.length) return null;
  const suitesLength = hello.readUInt16BE(suitesLengthOffset);
  const compressionLengthOffset = suitesLengthOffset + 2 + suitesLength;
  const compressionLength = hello[compressionLengthOffset];
  if (!compressionLength || compressionLengthOffset + 1 + compressionLength > hello.length) return null;
  return [...hello.subarray(compressionLengthOffset + 1, compressionLengthOffset + 1 + compressionLength)];
}

function selectedCompressionMethod(transcript: string) {
  const hello = helloBytes(transcript, "ServerHello");
  if (!hello || hello.length <= sessionLengthOffset) return null;
  const compressionOffset = sessionLengthOffset + 1 + hello[sessionLengthOffset]! + 2;
  return hello[compressionOffset] ?? null;
}

const handshakeProfiles = {
  "TLSv1": { flag: "-tls1", suite: "AES128-SHA:@SECLEVEL=0" },
  "TLSv1.1": { flag: "-tls1_1", suite: "AES128-SHA:@SECLEVEL=0" },
  "TLSv1.2": { flag: "-tls1_2", suite: "ECDHE-RSA-AES128-GCM-SHA256:@SECLEVEL=1" },
} as const;

/** Observe only the initial, verified handshake on the loopback fixture. */
export async function observeLocalTlsSafetySignals(
  target: URL, ca: string, signal: AbortSignal, requireDeflateOffer = false,
  protocol: keyof typeof handshakeProfiles = "TLSv1.2",
) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      !/^https:\/\/transport-[a-f0-9]{8}\.fixture\.test:\d{1,5}$/.test(target.origin) ||
      target.href !== target.origin + "/") {
    throw new Error("TLS safety signals require the exact loopback fixture origin");
  }

  const profile = handshakeProfiles[protocol];
  const cipher = requireDeflateOffer ? profile.suite : "ECDHE-RSA-AES128-GCM-SHA256";
  const directory = await mkdtemp(join(tmpdir(), "wc01-local-tls-safety-"));
  try {
    const caPath = join(directory, "fixture-ca.pem");
    await writeFile(caPath, ca, { mode: 0o600 });
    signal.throwIfAborted();
    const transcript = await new Promise<string>((resolve, reject) => {
      const command = execFile("openssl", [
        "s_client", "-connect", "127.0.0.1:" + target.port, "-servername", target.hostname,
        "-CAfile", caPath, "-verify_hostname", target.hostname, "-verify_return_error",
        profile.flag, "-cipher", cipher,
        "-no_legacy_server_connect", "-comp", "-msg", "-no_ign_eof",
      ], { signal, timeout: 3_000, maxBuffer: 96_000 }, (error, stdout) => {
        if (error) reject(new Error("The bounded initial TLS handshake did not complete", { cause: error }));
        else resolve(stdout);
      });
      command.stdin?.end();
    });
    const negotiatedProtocol = /^\s*Protocol\s*:\s*(\S+)/m.exec(transcript)?.[1];
    if (!/^\s*Verify return code: 0 \(ok\)/m.test(transcript) || negotiatedProtocol !== protocol) {
      throw new Error("Expected an authorized handshake for the requested TLS version");
    }

    const compressionOffered = initialCompressionOffer(transcript);
    const compressionMethod = selectedCompressionMethod(transcript);
    if (requireDeflateOffer && (!compressionOffered?.includes(1) || compressionMethod === null ||
        !compressionOffered.includes(compressionMethod))) {
      throw new Error("Expected a DEFLATE offer and a server selection from the offered methods");
    }
    const compressionNegotiated = /^Compression:\s*(\S.*?)\s*$/m.exec(transcript)?.[1] ?? null;
    const secureRenegotiationIndicated = /^Secure Renegotiation IS supported\s*$/m.test(transcript);
    const compressionCheck = compressionNegotiated === "NONE" && compressionOffered
      ? (compressionOffered.some(method => method !== 0) ? "offered_and_not_negotiated" : "client_did_not_offer_non_null")
      : (compressionNegotiated && compressionNegotiated !== "NONE" ? "compression_negotiated" : "unconfirmed");
    return {
      protocol,
      certificateAuthorized: true,
      secureRenegotiationIndicated,
      compressionOffered,
      compressionNegotiated,
      ...(requireDeflateOffer ? { compressionMethod } : {}),
      compressionCheck,
      scope: "Initial handshake only",
    };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
