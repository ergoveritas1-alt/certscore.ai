import { createServer } from "node:https";

const configurations = {
  clean: {
    minVersion: "TLSv1.2",
    maxVersion: "TLSv1.3",
    ciphers: "TLS_AES_128_GCM_SHA256:ECDHE-RSA-AES128-GCM-SHA256",
  },
  dirty: {
    minVersion: "TLSv1",
    maxVersion: "TLSv1.2",
    ciphers: "ECDHE-RSA-AES128-GCM-SHA256:AES128-SHA:@SECLEVEL=0",
  },
};

export async function startLocalTlsConfigurationFixture({ variant, key, cert }) {
  if (process.env.NODE_ENV === "production" || process.env.AWS_LAMBDA_RUNTIME_API ||
      (variant !== "clean" && variant !== "dirty")) {
    throw new Error("The TLS configuration fixture is loopback-only");
  }

  const server = createServer({ ...configurations[variant], key, cert, honorCipherOrder: true }, (request, response) => {
    if (request.method !== "GET" || request.url !== "/") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    }).end(`<!doctype html><html lang="en"><title>Local TLS fixture</title><h1>Runtime Transport test</h1><p>Configuration: ${variant}</p></html>`);
  });
  const rejections = new Map();
  server.on("tlsClientError", (error, socket) => {
    if (socket.remotePort && error.code && rejections.size < 256) {
      rejections.set(socket.remotePort, error.code);
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });

  return {
    port: server.address().port,
    handshakeRejection: clientPort => rejections.get(clientPort),
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}
