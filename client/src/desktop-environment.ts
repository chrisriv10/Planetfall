/** A data-only capability flag from the sandboxed Electron preload. It only
 * disables unsupported account UI; it grants no privileges or identity. */
export function isDesktopGuest(environment:unknown=globalThis):boolean {
  if(!environment||typeof environment!=="object")return false;
  const flag=(environment as {planetfallDesktop?:{platform?:unknown;guestOnly?:unknown}}).planetfallDesktop;
  return flag?.platform==="win32"&&flag.guestOnly===true;
}

export function isOfflineGame(origin = globalThis.location?.origin): boolean {
  return origin === "planetfall://offline";
}

export async function readOfflineServerUrl(): Promise<string> {
  const response = await fetch("/runtime.json", {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Local runtime configuration is unavailable");
  const { serverUrl } = await response.json() as { serverUrl?: unknown };
  if (typeof serverUrl !== "string") throw new Error("Local runtime endpoint is missing");
  const url = new URL(serverUrl);
  if (url.origin !== serverUrl || url.protocol !== "http:" || url.hostname !== "127.0.0.1" || !url.port) {
    throw new Error("Invalid local runtime endpoint");
  }
  return serverUrl;
}
