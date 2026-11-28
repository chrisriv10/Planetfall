import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type PlayerProgress, PlayerProfiles } from "./player-profiles.js";

const directories: string[] = [];
function fixture() {
  const directory = mkdtempSync(join(tmpdir(), "planetfall-offline-profile-"));
  directories.push(directory);
  const file = join(directory, "profiles.json");
  const store = PlayerProfiles.offline(file);
  const identity = store.open(undefined);
  return { file, store, identity, player: bind(store, identity.key) };
}
function bind(store: PlayerProfiles, key: string) {
  const player = store.view(key);
  store.bind(player, key);
  return player;
}
function match(store: PlayerProfiles, player: PlayerProgress, id: string) {
  player.sessionTotalXp += 120;
  player.fallbucks += 100;
  player.crowns += 1;
  return store.capture([player], { id, family: "planetfall", career: [{ player, won: true, repairs: 5 }] });
}
function envelope(file: string) {
  return JSON.parse(readFileSync(file, "utf8"));
}
function writeDocument(file: string, save: ReturnType<typeof envelope>) {
  save.sha256 = createHash("sha256").update(JSON.stringify(save.document)).digest("hex");
  writeFileSync(file, JSON.stringify(save));
}
afterEach(() => {
  vi.restoreAllMocks();
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("isolated offline progression", () => {
  it("keeps identity and balances separate while switching back and forth", async () => {
    const { file, store, identity, player } = fixture();
    const online = new PlayerProfiles();
    const guest = await online.connectGuest(undefined);
    match(store, player, randomUUID());
    expect(identity.token).toMatch(/^offline-[a-f0-9]{64}$/);
    expect(guest.token).toMatch(/^[a-f0-9]{64}$/);
    expect(await online.lookupGuest(identity.token)).toBeUndefined();
    expect(await store.lookupGuest(guest.token)).toBeUndefined();
    expect(online.ownsBearer(identity.key, identity.token)).toBe(false);
    expect(store.ownsBearer(guest.key, guest.token)).toBe(false);
    expect((await online.connectGuest(identity.token)).key).not.toBe(identity.key);
    expect((await store.connectGuest(guest.token)).key).not.toBe(guest.key);
    expect(await online.connectGuest(guest.token)).toEqual(guest);
    expect(online.hasProgress(guest.key)).toBe(false);
    const restarted = PlayerProfiles.offline(file);
    expect(await restarted.connectGuest(identity.token)).toEqual(identity);
    expect(restarted.view(identity.key)).toEqual(player);
    for (const path of [file, file + ".bak"]) expect(readFileSync(path, "utf8")).not.toContain(identity.token);
  });

  it("commits XP, pass rewards, economy, Career and achievements once per match across restarts", async () => {
    const { file, store, identity, player } = fixture();
    const id = randomUUID();
    const receipts = match(store, player, id);
    expect(receipts.get(player)?.map(r => r.id)).toEqual(["bucks-50"]);
    const first = store.view(identity.key);
    expect(first).toMatchObject({
      sessionTotalXp: 120, sessionLevel: 2, sessionXp: 20, fallbucks: 150, crowns: 1,
      career: { families: { planetfall: { completions: 1, wins: 1, repairs: 5 } },
        achievements: { "world-defender": expect.any(String), "first-win": expect.any(String) } },
    });
    expect(match(store, player, id).get(player)).toEqual([]);
    expect(store.capture([player]).get(player)).toEqual([]);
    expect(player).toEqual(first);
    await store.close();
    const next = PlayerProfiles.offline(file), pilot = bind(next, identity.key);
    match(next, pilot, id);
    expect(pilot).toEqual(first);
    match(next, pilot, randomUUID());
    expect(pilot.career!.families.planetfall).toMatchObject({ completions: 2, wins: 2, repairs: 10 });
    expect(pilot.sessionTotalXp).toBe(240);
    expect(pilot.crowns).toBe(2);
    expect(pilot.career!.achievements["world-defender"]).toBe(first.career!.achievements["world-defender"]);
    expect(envelope(file).document.careerReceipts).toHaveLength(2);
    expect(PlayerProfiles.offline(file).view(identity.key)).toEqual(pilot);
  });

  it("takes the eligible bound representative once and retains unrelated pending earnings", () => {
    const { store, identity, player } = fixture(), other = bind(store, identity.key), independent = bind(store, identity.key);
    const id = randomUUID();
    for (const p of [player, other]) p.fallbucks += 100;
    independent.fallbucks += 20;
    const settlement = { id, family: "planetfall" as const, career: [{ player: other, won: false }] };
    store.capture([player, other], settlement);
    expect(player).toMatchObject({ fallbucks: 120, career: { families: { planetfall: { completions: 1, wins: 0 } } } });
    for (const p of [player, other]) p.fallbucks += 100;
    independent.fallbucks += 10;
    store.capture([player, other], settlement);
    expect(player.fallbucks).toBe(130);
    expect(player).toEqual(other);
    expect(other).toEqual(independent);
  });

  it("persists server-priced purchases and equipment, and rolls a failed purchase back", async () => {
    const { file, store, identity, player } = fixture();
    match(store, player, randomUUID());
    const buy = (phase: string) => store.shop(identity.key, true, "buy", "solar-gold", "planetfall", () => phase);
    expect((await buy("playing")).ok).toBe(false);
    mkdirSync(file + ".tmp");
    await expect(buy("lobby")).rejects.toThrow();
    expect(store.view(identity.key)).toEqual(player);
    expect(PlayerProfiles.offline(file).view(identity.key)).toEqual(player);
    expect(player.ownedCosmetics).not.toContain("solar-gold");
    rmdirSync(file + ".tmp");
    expect(await buy("lobby")).toEqual({ ok: true });
    expect((await buy("lobby")).ok).toBe(false);
    expect(await store.shop(identity.key, true, "equip", "solar-gold", "planetfall", () => "results")).toEqual({ ok: true });
    expect(player).toMatchObject({ fallbucks: 50, ownedCosmetics: ["solar-gold"], equippedCosmetics: { suit: "solar-gold" } });
    expect(PlayerProfiles.offline(file).view(identity.key)).toEqual(player);
  });

  it("confirms a failed save only after the full transaction is retried", () => {
    const { file, store, identity, player } = fixture(), id = randomUUID();
    store.onSaveFailure = vi.fn();
    store.onChange = vi.fn();
    store.onCareerSettled = vi.fn();
    vi.spyOn(console, "error").mockImplementation(() => {});
    mkdirSync(file + ".tmp");
    expect(match(store, player, id).get(player)).toEqual([]);
    expect(store.onSaveFailure).toHaveBeenCalledWith(identity.key);
    expect(store.onChange).not.toHaveBeenCalled();
    expect(store.onCareerSettled).not.toHaveBeenCalled();
    expect(PlayerProfiles.offline(file).hasProgress(identity.key)).toBe(false);
    rmdirSync(file + ".tmp");
    store.retry(Date.now());
    expect(store.onCareerSettled).toHaveBeenCalledExactlyOnceWith(identity.key, "planetfall", id);
    expect(store.onChange).toHaveBeenCalledExactlyOnceWith(identity.key, player);
    const restarted = PlayerProfiles.offline(file), pilot = bind(restarted, identity.key);
    match(restarted, pilot, id);
    expect(pilot).toEqual(player);
    expect(pilot.crowns).toBe(1);
  });
});

describe("offline save recovery", () => {
  it.each(["truncated", "checksum", "invalid-profile", "missing"])("recovers a %s primary from the previous commit", failure => {
    const { file, store, identity, player } = fixture();
    match(store, player, randomUUID());
    const previous = store.view(identity.key);
    match(store, player, randomUUID());
    if (failure === "missing") rmSync(file);
    else if (failure === "truncated") writeFileSync(file, "{");
    else {
      const save = envelope(file);
      save.document.profiles[identity.key].fallbucks = -5;
      if (failure === "checksum") writeFileSync(file, JSON.stringify(save));
      else writeDocument(file, save);
    }
    const damaged = failure === "missing" ? undefined : readFileSync(file, "utf8");
    const restored = PlayerProfiles.offline(file);
    expect(restored.recoveredOfflineSave).toBe(true);
    expect(restored.view(identity.key)).toEqual(previous);
    expect(PlayerProfiles.offline(file).view(identity.key)).toEqual(previous);
    if (damaged !== undefined) {
      const copy = readdirSync(dirname(file)).find(name => name.startsWith("profiles.json.corrupt-"));
      expect(readFileSync(join(dirname(file), copy!), "utf8")).toBe(damaged);
    }
  });

  it("preserves both files when recovery is impossible or a newer format is present", () => {
    const { file } = fixture();
    const backup = readFileSync(file + ".bak", "utf8");
    const future = JSON.stringify({ ...envelope(file), version: 2 });
    writeFileSync(file, future);
    expect(() => PlayerProfiles.offline(file)).toThrow(/unsupported/i);
    expect(readFileSync(file, "utf8")).toBe(future);
    expect(readFileSync(file + ".bak", "utf8")).toBe(backup);
    writeFileSync(file, "{broken");
    writeFileSync(file + ".bak", "{also broken");
    expect(() => PlayerProfiles.offline(file)).toThrow(/no valid/i);
    expect(readFileSync(file, "utf8")).toBe("{broken");
    expect(readFileSync(file + ".bak", "utf8")).toBe("{also broken");
  });

  it("reconciles missing tier claims from an older catalog and saves the repair once", async () => {
    const { file, identity } = fixture();
    const save = envelope(file), profile = save.document.profiles[identity.key];
    profile.sessionTotalXp = 120;
    profile.ownedCosmetics = ["retired-item"];
    delete profile.equippedCosmetics.emblem;
    writeDocument(file, save);
    const migrated = PlayerProfiles.offline(file);
    expect(migrated.view(identity.key)).toMatchObject({
      sessionLevel: 2, sessionXp: 20, fallbucks: 50, ownedCosmetics: ["retired-item"],
      unlockedPassRewards: ["default", "bucks-50"], equippedCosmetics: { emblem: "default" },
    });
    await migrated.close();
    expect(PlayerProfiles.offline(file).view(identity.key)).toEqual(migrated.view(identity.key));
  });

  it.each(["before", "after"])("survives forced termination %s primary replacement", boundary => {
    const { file, store, identity } = fixture();
    const id = randomUUID(), before = store.view(identity.key);
    const script = fileURLToPath(new URL("../test/offline-profile-interruption.ts", import.meta.url));
    const child = spawnSync(process.execPath, ["--import", "tsx", script, file, identity.token, id, boundary], {
      encoding: "utf8", timeout: 20000, windowsHide: true,
    });
    expect(child.error).toBeUndefined();
    expect(child.stdout, child.stderr).toBe("reached interruption boundary");
    expect(child.status).not.toBe(0);
    const restarted = PlayerProfiles.offline(file), returned = restarted.open(identity.token);
    expect(returned).toEqual(identity);
    const pilot = bind(restarted, identity.key);
    if (boundary === "before") expect(pilot).toEqual(before);
    else expect(pilot).toMatchObject({ crowns: 1, fallbucks: 150, sessionTotalXp: 120, career: { families: { planetfall: { wins: 1 } } } });
    match(restarted, pilot, id);
    expect(pilot).toMatchObject({ crowns: 1, fallbucks: 150, sessionTotalXp: 120, career: { families: { planetfall: { completions: 1, wins: 1 } } } });
    expect(envelope(file).document.careerReceipts).toHaveLength(1);
  }, 25000);
});
