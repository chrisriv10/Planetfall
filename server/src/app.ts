import http from "node:http";
import { timingSafeEqual } from "node:crypto";
import cors from "cors";
import express from "express";
import { Server } from "socket.io";
import RAPIER from "@dimforge/rapier3d-compat";
import {isAbsolute,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {PlayerProfiles} from "./player-profiles.js";
import {ProfileDatabase} from "./profile-database.js";
import {PilotSocial} from "./pilot-social.js";
import type { ClientToServerEvents, ServerToClientEvents } from "@planetfall/shared";
import {installAccounts} from "./accounts.js";
import type {AccountProvider} from "./account-provider.js";
import type {ProfileDatabaseConnection} from "./profile-database.js";
import { RoomManager } from "./room-manager.js";

export interface ServerOptions {
  port?: number;
  host?: string;
  nodeEnv?: string;
  clientOrigins?: string[];
  /** Tests may use an isolated file; undefined test servers stay in memory. */
  profileFile?: string;
  profileDatabaseUrl?:string;
  testAccounts?:{provider:AccountProvider;connection:ProfileDatabaseConnection;origin:string};
  /** Set only by the trusted desktop runtime, never the hosted entry point. */
  offline?: { profileFile: string; capability: string };
}

const OFFLINE_ORIGIN = "planetfall://offline";

export async function createPlanetfallServer(options: ServerOptions = {}) {
  const offline = options.offline;
  if (offline && (!isAbsolute(offline.profileFile) || !/^[a-f0-9]{64}$/.test(offline.capability) || options.testAccounts)) {
    throw new Error("Invalid offline runtime configuration");
  }
  const offlineToken = offline && Buffer.from(offline.capability);
  await RAPIER.init();
  const port = offline ? 0 : options.port ?? Number(process.env.PORT ?? 3000);
  const host = offline ? "127.0.0.1" : options.host ?? "0.0.0.0";
  const isProduction = Boolean(offline) || (options.nodeEnv ?? process.env.NODE_ENV) === "production";
  const configuredOrigins = offline ? [OFFLINE_ORIGIN] : options.clientOrigins ?? (process.env.CLIENT_ORIGIN ?? "").split(",").map((v) => v.trim()).filter(Boolean);
  const localOrigins = ["http://localhost:5173", "http://127.0.0.1:5173"];
  const allowedOrigins = isProduction ? configuredOrigins : [...new Set([...configuredOrigins, ...localOrigins])];
  const originAllowed = (origin?: string) => !origin || allowedOrigins.includes(origin);

  const app = express();
  app.disable("x-powered-by");
  const server = http.createServer(app);
  const offlineRequestAllowed = (request: http.IncomingMessage): boolean => {
    const address = server.address();
    const capability = request.headers["x-planetfall-offline"];
    if (!offlineToken || !address || typeof address === "string" || request.socket.remoteAddress !== host ||
        request.headers.host !== `${host}:${address.port}` || request.headers.origin !== OFFLINE_ORIGIN ||
        typeof capability !== "string") return false;
    const provided = Buffer.from(capability);
    return provided.length === offlineToken.length && timingSafeEqual(provided, offlineToken);
  };
  if (offline) {
    app.use((request, response, next) => {
      if (!offlineRequestAllowed(request)) return response.sendStatus(403);
      if (request.method !== "GET" || request.path !== "/health") return response.sendStatus(404);
      next();
    });
  }
  app.use(cors({ origin: (origin, callback) => callback(originAllowed(origin) ? null : new Error("Origin not allowed"), true) }));
  // Browser APIs use plain JSON; reject encoded bodies before creating a decoder.
  app.use(express.json({ limit: "16kb", inflate: false }));
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
    ...(offline ? { serveClient: false } : { cors: { origin: allowedOrigins, methods: ["GET", "POST"] } }),
    allowRequest: (request, callback) => callback(null, originAllowed(request.headers.origin)),
    transports: offline ? ["websocket"] : ["websocket", "polling"], pingInterval: 10000, pingTimeout: 20000, maxHttpBufferSize: 32_000
  });
  if (offline) {
    // Engine.IO owns its endpoint, including upgrades, before Express sees it.
    io.engine.use((request: http.IncomingMessage, _response: http.ServerResponse, next: (error?: Error) => void) => next(
      offlineRequestAllowed(request) ? undefined : new Error("Offline runtime access denied"),
    ));
  }
  const testEnvironment=(options.nodeEnv??process.env.NODE_ENV)==="test";
  const profileFile=offline?.profileFile??options.profileFile??(testEnvironment?undefined:process.env.PLANETFALL_DATA_DIR?resolve(process.env.PLANETFALL_DATA_DIR,"player-profiles.json"):fileURLToPath(new URL("../data/player-profiles.json",import.meta.url)));
  const databaseUrl=offline?undefined:options.profileDatabaseUrl??(!testEnvironment?process.env.DATABASE_URL:undefined);
  if(options.testAccounts&&(!testEnvironment||process.env.NODE_ENV==="production"))throw new Error("Test accounts require test mode");
  const baseUrl = offline || testEnvironment ? undefined : process.env.NEON_AUTH_BASE_URL;
  const cookieSecret = offline ? undefined : process.env.NEON_AUTH_COOKIE_SECRET;
  const gatewaySecret = offline || options.testAccounts ? undefined : process.env.PLANETFALL_ACCOUNT_GATEWAY_SECRET;
  const accountOrigin = offline ? undefined : options.testAccounts?.origin ?? process.env.PLANETFALL_ACCOUNT_ORIGIN;
  let provider = options.testAccounts?.provider;
  if(baseUrl) {
    const upstream = new URL(baseUrl);
    if(upstream.protocol!=="https:"||upstream.username||upstream.password||upstream.search||upstream.hash||
      !accountOrigin||new URL(accountOrigin).origin!==accountOrigin||!allowedOrigins.includes(accountOrigin)||
      accountOrigin.startsWith("http:")&&!localOrigins.includes(accountOrigin)||
      !cookieSecret||cookieSecret.length<32||!databaseUrl||
      isProduction&&(!accountOrigin.startsWith("https://")||!gatewaySecret||gatewaySecret.length<32))
      throw new Error("Incomplete account configuration");
    const {createNeonAccountProvider}=await import("./account-provider.js");
    provider=createNeonAccountProvider(upstream.href.replace(/\/$/,""),cookieSecret,accountOrigin);
  }
  const persisted=options.testAccounts?await ProfileDatabase.open(options.testAccounts.connection):
    databaseUrl?await ProfileDatabase.connect(databaseUrl):undefined;
  let profiles:PlayerProfiles;
  let claimed:string[];
  try{
    profiles=offline ? PlayerProfiles.offline(offline.profileFile) : new PlayerProfiles(persisted?undefined:profileFile,persisted?.document,persisted?.database);
    claimed=await persisted?.database.accountKeys()??[];
  }catch(error){await persisted?.database.close().catch(()=>{});throw error;}
  const manager = new RoomManager(io,profiles,!isProduction&&process.env.PLANETFALL_PR_REVIEW==="1", Boolean(offline));
  let stopAccounts:(()=>void)|undefined;
  try {
    for(const key of claimed)profiles.holdGuest(key);
    if(provider&&accountOrigin&&persisted) {
      if(options.testAccounts&&!isProduction&&process.env.PLANETFALL_LOCAL_SOCIAL==="1"&&(host==="127.0.0.1"||host==="localhost"||host==="::1")){
        manager.localSocial=new PilotSocial(options.testAccounts.connection);
      }
      stopAccounts=installAccounts({app,io,manager,profiles,database:persisted.database,provider,origin:accountOrigin,gatewaySecret});
    } else {
      app.post("/api/account/session",(_request,response)=>response.set("Cache-Control","private, no-store").json({state:"disabled"}));
      io.use((socket,next)=>{
        if (socket.handshake.auth?.accountTicket !== undefined) return next(new Error("Planetfall accounts unavailable"));
        if (offline && socket.handshake.auth?.profile !== true) return next(new Error("Offline gameplay requires a local profile"));
        next();
      });
    }
  } catch(error) {
    await profiles.close();
    throw error;
  }
  // Storage mode is safe to expose for release checks; never expose paths,
  // connection strings, profile tokens or balances through health responses.
  const profileStorage=persisted?"postgresql":profileFile?"file":"memory";
  app.get("/health", (_request, response) => response.json({ ok: true, rooms: manager.rooms.size, uptime: process.uptime(), profileStorage }));
  app.use((error: unknown, request: express.Request, response: express.Response, next: express.NextFunction) => {
    if (error instanceof Error && error.message === "Origin not allowed") return response.status(403).json({ error: "Origin not allowed" });
    if(request.path.startsWith("/api/account/"))return response.status(400).set("Cache-Control","private, no-store").end();
    next(error);
  });
  io.use((socket,next)=>{
    if(!profiles.usesDatabase){next();return;}
    void manager.prepareProfile(socket).then(()=>next(),()=>next(new Error("Couldn't load your profile. Reconnect and try again.")));
  });
  io.on("connection", (socket) => {
    if (offline && io.sockets.sockets.size > 1) { socket.disconnect(true); return; }
    manager.bind(socket);
    if (offline && profiles.recoveredOfflineSave) {
      socket.emit("server:error", { message: "The local save was damaged. Planetfall restored the last verified backup." });
    }
  });

  return {
    app, io, manager, server,
    async listen(): Promise<{ port: number; url: string }> {
      manager.start();
      await new Promise<void>((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => { server.off("error", reject); resolve(); });
      });
      const address = server.address();
      const activePort = typeof address === "object" && address ? address.port : port;
      return { port: activePort, url: `http://127.0.0.1:${activePort}` };
    },
    async close(): Promise<void> {
      stopAccounts?.();
      manager.stop();
      io.disconnectSockets(true);
      try {
        await profiles.close();
      } finally {
        await new Promise<void>((resolve) => io.close(() => resolve()));
      }
    }
  };
}
