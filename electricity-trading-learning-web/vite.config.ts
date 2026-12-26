import net from "node:net";
import { defineConfig, type Plugin, type UserConfig } from "vite";

const DEFAULT_DEV_PORT = 5173;
const DEFAULT_PREVIEW_PORT = 4173;
const MAX_PORT_SCAN = 500;
const RETRYABLE_PORT_ERRORS = new Set(["EACCES", "EADDRINUSE"]);

export type ListenHost = string | boolean | undefined;

export type ProbeResult =
  | { ok: true; port: number }
  | { ok: false; code: string };

export function normalizeListenHost(host: ListenHost): string | undefined {
  if (host === undefined || host === false) {
    return "localhost";
  }
  if (host === true) {
    return undefined;
  }
  return host;
}

export function probePort(port: number, host: string | undefined): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();

    const onError = (err: NodeJS.ErrnoException) => {
      if (err.code && RETRYABLE_PORT_ERRORS.has(err.code)) {
        resolve({ ok: false, code: err.code });
        return;
      }
      reject(err);
    };

    server.once("error", onError);
    server.listen(port, host, () => {
      server.removeListener("error", onError);
      const address = server.address();
      const boundPort = typeof address === "object" && address !== null ? address.port : port;
      server.close((closeErr) => {
        if (closeErr) {
          reject(closeErr);
          return;
        }
        resolve({ ok: true, port: boundPort });
      });
    });
  });
}

export async function resolveAvailablePort(
  desiredPort: number,
  host: ListenHost,
  probe: (port: number, listenHost: string | undefined) => Promise<ProbeResult> = probePort,
  maxScan: number = MAX_PORT_SCAN,
): Promise<{ port: number; fallbackFrom?: { port: number; code: string } }> {
  if (desiredPort <= 0) {
    return { port: desiredPort };
  }

  const listenHost = normalizeListenHost(host);
  const limit = Math.min(desiredPort + Math.max(1, maxScan) - 1, 65535);
  let firstFailure: { port: number; code: string } | undefined;

  for (let port = desiredPort; port <= limit; port += 1) {
    const result = await probe(port, listenHost);
    if (result.ok) {
      return firstFailure
        ? { port: result.port, fallbackFrom: firstFailure }
        : { port: result.port };
    }
    firstFailure ??= { port: desiredPort, code: result.code };
  }

  const ephemeral = await probe(0, listenHost);
  if (ephemeral.ok) {
    return {
      port: ephemeral.port,
      fallbackFrom: firstFailure ?? { port: desiredPort, code: "EACCES" },
    };
  }

  throw new Error(`无法在主机 ${listenHost ?? "*"} 上分配可用端口（起始端口 ${desiredPort}）`);
}

export function fallbackPortPlugin(
  resolver: typeof resolveAvailablePort = resolveAvailablePort,
): Plugin {
  return {
    name: "electricity-trading-learning-web:port-fallback",
    async config(userConfig: UserConfig, env) {
      if (env.command !== "serve") {
        return;
      }
      const isPreview = Boolean(env.isPreview);
      const section = isPreview ? userConfig.preview : userConfig.server;
      const strictPort = isPreview
        ? (userConfig.preview?.strictPort ?? userConfig.server?.strictPort)
        : userConfig.server?.strictPort;
      if (strictPort) {
        return;
      }

      const desiredPort = section?.port ?? (isPreview ? DEFAULT_PREVIEW_PORT : DEFAULT_DEV_PORT);
      if (desiredPort <= 0) {
        return;
      }

      const host = isPreview
        ? (userConfig.preview?.host ?? userConfig.server?.host)
        : userConfig.server?.host;
      const resolved = await resolver(desiredPort, host);

      if (resolved.fallbackFrom) {
        console.info(
          `端口 ${resolved.fallbackFrom.port} 不可用（${resolved.fallbackFrom.code}），已改用端口 ${resolved.port}。`,
        );
        return isPreview
          ? { preview: { port: resolved.port } }
          : { server: { port: resolved.port } };
      }
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [fallbackPortPlugin()],
  build: {
    target: "es2022",
    rollupOptions: {
      output: {
        manualChunks: {
          "math-vendor": ["katex"],
          "markdown-vendor": ["marked", "dompurify"],
        },
      },
    },
  },
});
