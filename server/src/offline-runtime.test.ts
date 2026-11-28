import { randomBytes } from "node:crypto";
import { request } from "node:http";
import { mkdtemp, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { io } from "socket.io-client";
import { expect, it, vi } from "vitest";
import { createPlanetfallServer } from "./app.js";

function httpStatus(url: string, headers: Record<string, string>): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const pending = request(url, { headers, signal: AbortSignal.timeout(3000) }, response => {
      response.resume();
      resolve(response.statusCode);
    });
    pending.on("error", reject);
    pending.end();
  });
}

it("isolates the file-backed authority and authenticates its loopback WebSocket", async () => {
  const directory = await mkdtemp(join(tmpdir(), "planetfall-offline-authority-"));
  const capability = randomBytes(32).toString("hex");
  const trusted = { origin: "planetfall://offline", "x-planetfall-offline": capability };
  // Deliberately invalid configuration must be ignored before provider/database setup.
  vi.stubEnv("DATABASE_URL", "not-a-database-url");
  vi.stubEnv("NEON_AUTH_BASE_URL", "not-an-auth-url");
  let server: Awaited<ReturnType<typeof createPlanetfallServer>> | undefined;
  const sockets: ReturnType<typeof io>[] = [];
  const connect = (url: string, headers: Record<string, string>) => new Promise<ReturnType<typeof io>>((resolve, reject) => {
    const socket = io(url, { auth: { profile: true }, transports: ["websocket"], extraHeaders: headers, reconnection: false, forceNew: true, timeout: 3000 });
    sockets.push(socket);
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", reject);
  });

  try {
    server = await createPlanetfallServer({
      nodeEnv: "production", host: "0.0.0.0", port: 1, clientOrigins: ["https://example.test"],
      offline: { profileFile: join(directory, "profiles.json"), capability },
    });
    const { port, url } = await server.listen();
    expect(port).toBeGreaterThan(1);
    expect(server.server.address()).toMatchObject({ address: "127.0.0.1", port });
    expect(await httpStatus(`${url}/health`, {})).toBe(403);
    expect(await httpStatus(`${url}/socket.io/socket.io.js`, {})).toBe(400); // Engine.IO rejects the request before serving content.
    expect(await httpStatus(`${url}/health`, { ...trusted, host: `localhost:${port}` })).toBe(403);
    expect(await httpStatus(`${url}/api/account/session`, trusted)).toBe(404);
    const health = await fetch(`${url}/health`, { headers: trusted, signal: AbortSignal.timeout(3000) });
    expect(await health.json()).toMatchObject({ ok: true, profileStorage: "file" });

    await expect(connect(url, { origin: trusted.origin })).rejects.toThrow();
    await expect(connect(url, { ...trusted, origin: "https://example.test" })).rejects.toThrow();
    await expect(connect(url, { ...trusted, "x-planetfall-offline": randomBytes(32).toString("hex") })).rejects.toThrow();
    const socket = await connect(url, trusted);
    expect(await socket.timeout(3000).emitWithAck("room:create", { name: "Local pilot" })).toMatchObject({ ok: true });
  } finally {
    for (const socket of sockets) socket.disconnect();
    vi.unstubAllEnvs();
    try { await server?.close(); }
    finally {
      await rm(join(directory, "profiles.json"), { force: true });
      await rm(join(directory, "profiles.json.bak"), { force: true });
      await rmdir(directory);
    }
  }
});
