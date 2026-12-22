import {selectExperimentalFamily,openLobbyConfiguration} from "./select-family";
import { expect, test, type Page } from "@playwright/test";
import { BALANCE, isInsideBrIslandInterior } from "@planetfall/shared";
import { MUSIC_TRACKS } from "../client/src/audio-catalog";

type Point = { x: number; y: number; z: number };
type DebugState = {
  localId: string;
  localPosition: Point;
  cameraForward: Point;
  players: { id: string; planetId: string; surfacePlanetId: string | null; scrap: number; crowns: number; position: Point; velocity: Point }[];
  planets: { id: string; ownerId: string; position: Point; integrity: number; cannonDisabledUntil: number; repairDisabledUntil: number }[];
  scraps: { id: string; planetId: string; position: Point }[];
  launchPads: { planetId: string; position: Point }[];
  cannons: { planetId: string; position: Point }[];
  repairs: { planetId: string; position: Point }[];
  trajectoryMarkerVisible: boolean;
  lobbyAvatarCount: number;
  homeFamily: "planetfall" | "battle-royale";
  homePreview: "planetfall" | "battle-royale" | "loading";
  matchStats: { playerId: string; damageDealt: number; stolenScrap: number; successfulShoves: number; timesShoved: number; sabotagesCompleted: number }[];
  gameMode: "classic" | "chaos" | null;
  activeModifier: string | null;
  rules: { gravity: number; maxIntegrity: number; launchCooldownMs: number; shoveForce: number };
  performance: { fps: number; drawCalls: number; triangles: number; particles: number; projectiles: number };
  mechanics: { speed: number; grounded: boolean; gravityPlanetId: string | null; altitude: number | null; correction: number; grappleTension: number; launchAssist: boolean };
};

const debugState = (page: Page) => page.evaluate(() => (window as unknown as { __PLANETFALL_DEBUG__: () => DebugState }).__PLANETFALL_DEBUG__());
const pointDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const collectBrowserErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  return errors;
};

async function takeControl(page: Page): Promise<void> {
  const hasControl = () => page.evaluate(() => document.pointerLockElement?.id === "game-canvas");
  // Pointer lock is not proof that this page is foreground. Always activate
  // the player being driven before checking its existing lock.
  await page.bringToFront();
  if (await hasControl()) return;
  const canvas = page.locator("#game-canvas");
  await expect(canvas).toBeVisible();
  for (let attempt = 0; attempt < 3; attempt++) {
    const box = await canvas.boundingBox();
    if (!box) throw new Error("game canvas has no clickable bounds");
    // A raw mouse event is still a trusted browser gesture (required by
    // pointer lock), but does not wait indefinitely on Playwright's element
    // actionability loop while the WebGL scene is busy rendering.
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    if (await expect.poll(hasControl, { timeout: 2000 }).toBe(true).then(() => true, () => false)) return;
  }
  throw new Error("game canvas did not acquire pointer lock");
}

async function moveTo(
  page: Page,
  targetFor: (state: DebugState) => Point,
  tolerance = 2.2,
  maxSteps = 75,
  done: (state: DebugState) => boolean = () => false,
): Promise<void> {
  await takeControl(page);
  const settleReleasedInput = async () => {
    await page.waitForTimeout(Math.ceil(1000 / BALANCE.inputRate) + 20);
    // Only precision face-to-face approaches require a stopped pose. Ordinary
    // pad/cannon navigation retains its existing arrival contract and cadence.
    if (tolerance >= 1) return;
    // Releasing W is not the same as stopping: both prediction and authority
    // retain braking momentum. Observe it before declaring a target reached.
    await expect.poll(async () => {
      const state = await debugState(page);
      const velocity = state.players.find(player => player.id === state.localId)!.velocity;
      return Math.max(state.mechanics.speed, Math.hypot(velocity.x, velocity.y, velocity.z));
    }, { timeout: 2000 }).toBeLessThan(.5);
  };
  for (let step = 0; step < maxSteps; step++) {
    if (await page.locator("#results-screen").isVisible()) {
      throw new Error("match reached results before navigation completed");
    }
    const state = await debugState(page);
    if (done(state)) {
      await settleReleasedInput();
      if (done(await debugState(page))) return;
      continue;
    }
    const target = targetFor(state);
    const remaining = pointDistance(state.localPosition, target);
    if (remaining <= tolerance) {
      await settleReleasedInput();
      const stopped = await debugState(page);
      if (done(stopped)) return;
      if (pointDistance(stopped.localPosition, targetFor(stopped)) <= tolerance) return;
      continue;
    }
    const planet = [...state.planets].sort((a, b) => pointDistance(state.localPosition, a.position) - pointDistance(state.localPosition, b.position))[0];
    const turn = (() => {
      const normalize = (point: Point): Point => {
        const magnitude = Math.hypot(point.x, point.y, point.z) || 1;
        return { x: point.x / magnitude, y: point.y / magnitude, z: point.z / magnitude };
      };
      const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
      const outward = normalize({ x: state.localPosition.x - planet.position.x, y: state.localPosition.y - planet.position.y, z: state.localPosition.z - planet.position.z });
      const tangent = (value: Point) => {
        const radial = dot(value, outward);
        return normalize({ x: value.x - outward.x * radial, y: value.y - outward.y * radial, z: value.z - outward.z * radial });
      };
      const current = tangent(state.cameraForward);
      const desired = tangent({ x: target.x - state.localPosition.x, y: target.y - state.localPosition.y, z: target.z - state.localPosition.z });
      const cross = { x: current.y * desired.z - current.z * desired.y, y: current.z * desired.x - current.x * desired.z, z: current.x * desired.y - current.y * desired.x };
      return Math.atan2(dot(outward, cross), Math.max(-1, Math.min(1, dot(current, desired))));
    })();
    await page.evaluate((movementX) => {
      const event = new MouseEvent("mousemove");
      Object.defineProperty(event, "movementX", { value: movementX });
      window.dispatchEvent(event);
    }, -turn / 0.0022);
    await page.keyboard.down("w");
    try {
      // Cover open ground with fewer browser round trips, but keep short
      // corrections near an interaction so the driver does not overshoot it.
      await page.waitForTimeout(remaining > 8 ? 480 : remaining > 3 ? 240 : 110);
    } finally {
      await page.keyboard.up("w");
    }
  }
  const state = await debugState(page);
  throw new Error(`movement did not reach target; remaining distance ${pointDistance(state.localPosition, targetFor(state)).toFixed(2)} from ${JSON.stringify(state.localPosition)} toward ${JSON.stringify(targetFor(state))}`);
}

async function aimAt(page: Page, targetFor: (state: DebugState) => Point, origin: "cannon" | "player" = "cannon"): Promise<void> {
  await takeControl(page);
  for (let attempt = 0; attempt < 12; attempt++) {
    const state = await debugState(page);
    const target = targetFor(state);
    const planet = [...state.planets].sort((a, b) => pointDistance(state.localPosition, a.position) - pointDistance(state.localPosition, b.position))[0];
    const cannon = [...state.cannons].sort((a, b) => pointDistance(state.localPosition, a.position) - pointDistance(state.localPosition, b.position))[0];
    const normalize = (point: Point): Point => {
      const magnitude = Math.hypot(point.x, point.y, point.z) || 1;
      return { x: point.x / magnitude, y: point.y / magnitude, z: point.z / magnitude };
    };
    const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;
    const tangent = (value: Point, outward: Point) => {
      const radial = dot(value, outward);
      return normalize({ x: value.x - outward.x * radial, y: value.y - outward.y * radial, z: value.z - outward.z * radial });
    };
    const outward = normalize({ x: state.localPosition.x - planet.position.x, y: state.localPosition.y - planet.position.y, z: state.localPosition.z - planet.position.z });
    const aimOrigin = origin === "player" ? state.localPosition : cannon.position;
    const desired = normalize({ x: target.x - aimOrigin.x, y: target.y - aimOrigin.y, z: target.z - aimOrigin.z });
    if (dot(normalize(state.cameraForward), desired) > .999) return;
    const currentTangent = tangent(state.cameraForward, outward);
    const desiredTangent = tangent(desired, outward);
    const cross = {
      x: currentTangent.y * desiredTangent.z - currentTangent.z * desiredTangent.y,
      y: currentTangent.z * desiredTangent.x - currentTangent.x * desiredTangent.z,
      z: currentTangent.x * desiredTangent.y - currentTangent.y * desiredTangent.x
    };
    const yaw = Math.atan2(dot(outward, cross), Math.max(-1, Math.min(1, dot(currentTangent, desiredTangent))));
    const currentPitch = Math.asin(Math.max(-1, Math.min(1, dot(normalize(state.cameraForward), outward))));
    const desiredPitch = Math.asin(Math.max(-1, Math.min(1, dot(desired, outward))));
    const yawStep = Math.max(-.55, Math.min(.55, yaw));
    const pitchStep = Math.max(-.3, Math.min(.3, currentPitch - desiredPitch));
    await page.evaluate(({ movementX, movementY }) => {
      const event = new MouseEvent("mousemove");
      Object.defineProperty(event, "movementX", { value: movementX });
      Object.defineProperty(event, "movementY", { value: movementY });
      window.dispatchEvent(event);
    }, { movementX: -yawStep / 0.0022, movementY: pitchStep / 0.0018 });
    // Headless WebGL can render below 20 FPS. Give each synthetic look input one
    // complete frame so repeated corrections do not accumulate into an overshoot.
    await page.waitForTimeout(180);
  }
}

async function fireCannon(page: Page): Promise<void> {
  const canvas = page.locator("#game-canvas");
  await canvas.dispatchEvent("mousedown", { button: 0 });
  await canvas.dispatchEvent("mouseup", { button: 0 });
}

test("settings persist across reloads", async ({ page }) => {
  const browserErrors = collectBrowserErrors(page);
  await page.goto("/play/");
  // Wait for app bootstrap and the initial discrete hiding transition.
  await expect(page.locator("#settings-open")).toBeEnabled();
  await expect(page.getByRole("button", { name: "Settings" })).toHaveCount(1);
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Mouse Sensitivity").fill("1.4");
  await page.getByLabel("Controller Sensitivity").fill("1.3");
  await page.getByLabel("Invert Vertical Look",{exact:true}).check();
  await page.getByLabel("Music").fill("0.45");
  await page.getByLabel("Sound Effects").fill("0.6");
  await page.getByLabel("Camera Shake").selectOption("reduced");
  await page.getByLabel("Quality").selectOption("medium");
  await page.getByRole("button", { name: "Done" }).click();
  await page.reload();
  // Wait for app bootstrap and the initial discrete hiding transition.
  await expect(page.locator("#settings-open")).toBeEnabled();
  await expect(page.getByRole("button", { name: "Settings" })).toHaveCount(1);
  await page.getByRole("button", { name: "Settings" }).click();
  await expect(page.getByLabel("Mouse Sensitivity")).toHaveValue("1.4");
  await expect(page.getByLabel("Controller Sensitivity")).toHaveValue("1.3");
  await expect(page.getByLabel("Invert Vertical Look",{exact:true})).toBeChecked();
  await expect(page.getByLabel("Music")).toHaveValue("0.45");
  await expect(page.getByLabel("Sound Effects")).toHaveValue("0.6");
  await expect(page.getByLabel("Camera Shake")).toHaveValue("reduced");
  await expect(page.getByLabel("Quality")).toHaveValue("medium");
  expect(browserErrors).toEqual([]);
});

test("the home menu previews the Fallbucks shop", async ({ page }) => {
  const browserErrors = collectBrowserErrors(page);
  await page.goto("/play/");
  await page.getByRole("button", { name: "SHOP", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Shop" })).toBeVisible();
  await expect(page.locator("#shop-note")).toContainText("JOIN A ROOM TO EARN AND SPEND FALLBUCKS");
  await expect(page.locator("#shop-grid").getByRole("button", { name: "PLAY TO UNLOCK" }).first()).toBeDisabled();
  await page.getByRole("button", { name: "PLANETS", exact: true }).click();
  const verityCard = page.locator(".shop-item.planet-item").filter({ hasText: "Verity" });
  await expect(verityCard).toContainText("300 FALLBUCKS");
  await expect(verityCard.getByRole("button", { name: "PLAY TO UNLOCK" })).toBeDisabled();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("#home-screen")).toBeVisible();
  expect((await debugState(page)).homePreview).toBe("planetfall");
  await selectExperimentalFamily(page,"battle-royale");
  await expect.poll(async () => (await debugState(page)).homePreview, { timeout: 15_000 }).toBe("battle-royale");
  await page.locator("#family-planetfall").click();
  expect((await debugState(page)).homePreview).toBe("planetfall");
  expect(browserErrors).toEqual([]);
});

test("Battle Royale lobby stays usable while its renderer module loads", async ({ page }) => {
  let releaseModule!: () => void;
  const moduleGate = new Promise<void>((resolve) => { releaseModule = resolve; });
  let moduleRequested = false;
  await page.route("**/src/modes/battle-royale/br-game.ts*", async (route) => {
    moduleRequested = true;
    await moduleGate;
    await route.continue();
  });
  try {
    await page.goto("/play/");
    await page.getByLabel("Name",{exact:true}).fill("Loading Pilot");
    await selectExperimentalFamily(page,"battle-royale");
    await page.locator("#home-screen").getByRole("button", { name: "Create Room", exact: true }).click();
    await expect(page.locator("#br-lobby-screen")).toBeVisible();
    await expect.poll(() => moduleRequested).toBe(true);
    // Deliberately keep the renderer unavailable until these real room/UI
    // assertions succeed. This reproduces the blank-roster loading failure.
    await expect(page.locator("#br-team-list")).toContainText("Loading Pilot");
    await expect(page.locator("#br-lobby-code")).toHaveText(/[A-Z0-9]{6}/);
    await openLobbyConfiguration(page);await page.locator("#br-player-target").selectOption("10");
    await expect(page.locator("#br-lobby-hint")).toContainText("1 / 10 joined");
    await page.locator("#br-ready-button").click();
    await expect(page.locator("#br-team-list")).toContainText("READY");
    await expect(page.locator("#br-start-button")).toBeEnabled();
  } finally {
    releaseModule();
  }
});

test("Battle Royale creates an isolated room and enters the Starliner drop", async ({ page }) => {
  test.setTimeout(180_000);
  const browserErrors = collectBrowserErrors(page);
  await page.goto("/play/");
  // Chromium's CI software renderer is intentionally kept on Low for this
  // gameplay-state test; visual budgets are covered by the dedicated scene test.
  await page.evaluate(() => localStorage.setItem("planetfall:settings:v1", JSON.stringify({ mouseSensitivity: 1, controllerSensitivity: 1, invertY: false, musicVolume: 0, sfxVolume: 0, cameraShake: "off", graphicsQuality: "low" })));
  await page.reload();
  await page.getByLabel("Name",{exact:true}).fill("Star Pilot");
  await selectExperimentalFamily(page,"battle-royale");
  await page.locator("#home-screen").getByRole("button", { name: "Create Room", exact: true }).click();
  await expect(page.locator("#br-lobby-screen")).toBeVisible();
  await expect(page.locator("#br-team-list")).toContainText("Star Pilot");
  await expect(page.locator("#br-player-target")).toHaveValue("40");
  // Keep this lifecycle/camera smoke test lightweight; dedicated scale tests
  // exercise the full forty-participant server and quick-start path.
  await openLobbyConfiguration(page);await page.locator("#br-player-target").selectOption("10");
  await page.locator("#br-ready-button").click();
  await page.locator("#br-start-button").click();
  await expect(page.locator("#br-hud")).toBeVisible();
  await expect(page.locator("#hud")).toBeHidden();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __PLANETFALL_BR_DEBUG__?: () => { phase: string; players: unknown[]; crateCount: number } }).__PLANETFALL_BR_DEBUG__?.().phase), { timeout: 9000 }).toBe("ship");
  await expect(page.locator("#br-storm-copy")).toHaveText("DROP PHASE");
  await expect(page.locator("#br-storm-timer")).toHaveText("—");
  const firstAction = page.locator(".experience-first-action");
  await expect(firstAction).toContainText("jump from the Starliner");
  await expect(firstAction).toBeVisible();
  const state = await page.evaluate(() => (window as unknown as { __PLANETFALL_BR_DEBUG__: () => { players: unknown[]; crateCount: number; world:{shipVisible:boolean;islandObjects:number} } }).__PLANETFALL_BR_DEBUG__());
  expect(state.players).toHaveLength(10);
  expect(state.crateCount).toBeGreaterThanOrEqual(19);
  expect(state.world.shipVisible).toBe(true);
  expect(state.world.islandObjects).toBeGreaterThan(50);
  // Jump while safely inside the actual polygon, before slow software-rendered
  // tactical-map checks can consume the finite ship phase and trigger auto-eject.
  await expect.poll(async () => {
    const player = await page.evaluate(() => (window as unknown as {
      __PLANETFALL_BR_DEBUG__: () => { localPlayer: { position: Point; deployment:string } }
    }).__PLANETFALL_BR_DEBUG__().localPlayer);
    return player.deployment==="attached"&&isInsideBrIslandInterior(player.position,100);
  }, { timeout: 18_000 }).toBe(true);
  await takeControl(page);
  const shipJumpRequests=()=>page.evaluate(()=>(window as unknown as {
    __PLANETFALL_BR_DEBUG__:()=>{input:{shipJumpRequestCount:number}}
  }).__PLANETFALL_BR_DEBUG__().input.shipJumpRequestCount);
  const shipJumpBefore=await shipJumpRequests();
  await page.keyboard.press("Space");
  // On a heavily loaded software renderer the complete 15-second descent can
  // occur between two Playwright polls. Assert the durable request signal,
  // then the authoritative landing, instead of requiring a transient frame.
  await expect.poll(shipJumpRequests).toBeGreaterThan(shipJumpBefore);
  const landedInTime = await expect.poll(() => page.evaluate(() => (window as unknown as { __PLANETFALL_BR_DEBUG__: () => { localPlayer: { deployment: string } } }).__PLANETFALL_BR_DEBUG__().localPlayer.deployment), { timeout: 35_000 }).toBe("grounded").then(() => true, () => false);
  if (!landedInTime) console.log("BR landing timeout", await page.evaluate(() => (window as unknown as { __PLANETFALL_BR_DEBUG__: () => unknown }).__PLANETFALL_BR_DEBUG__()));
  expect(landedInTime).toBe(true);
  const pilot = () => page.evaluate(() => (window as unknown as {
    __PLANETFALL_BR_DEBUG__: () => { localPlayer: { position: Point; velocity: Point; grounded: boolean; alive: boolean; lastInputSequence: number }; input: { jumpInputSequence: number } }
  }).__PLANETFALL_BR_DEBUG__().localPlayer);
  const jumpInputSequence = () => page.evaluate(() => (window as unknown as {
    __PLANETFALL_BR_DEBUG__: () => { input: { jumpInputSequence: number } }
  }).__PLANETFALL_BR_DEBUG__().input.jumpInputSequence);
  await expect.poll(async () => (await pilot()).grounded).toBe(true);
  // A landing snapshot can arrive on a roof edge while the authoritative
  // character controller is still resolving its final support. Wait through
  // one settled interval before issuing the grounded jump below.
  await expect.poll(async () => {
    const state = await pilot();
    return state.grounded && Math.hypot(state.velocity.x, state.velocity.z) < .5;
  }, { timeout: 4_000 }).toBe(true);
  await page.waitForTimeout(500);
  await expect.poll(async () => {
    const state = await pilot();
    return state.grounded && Math.hypot(state.velocity.x, state.velocity.z) < .5;
  }, { timeout: 4_000 }).toBe(true);
  const landed = await pilot();
  expect(landed.alive).toBe(true);
  await expect(firstAction).toContainText("Look for a weapon");

  await page.keyboard.press("m");
  await expect(page.getByRole("img", { name: "Orbital Isle terrain, roads, building footprints and entrances" })).toBeVisible();
  await expect(firstAction).toBeHidden();
  await expect(page.locator("#br-map-canvas .br-map-poi")).toHaveCount(9);
  await page.keyboard.press("m");
  await expect(page.getByRole("img", { name: "Orbital Isle terrain, roads, building footprints and entrances" })).toBeHidden();
  await expect(page.locator("#modifier-reveal")).toBeHidden();
  await expect(page.locator("#modifier-chip")).not.toHaveClass(/visible/);

  // A randomly selected landing can be beneath a valid roof, while software
  // rendering can also skip over the brief visual apex. Persistently verify
  // that the quick press was consumed as a grounded jump and acknowledged by
  // authority; deterministic client/server physics tests cover apex height.
  // Closing the map releases mouse-look. Resume through the real canvas
  // gesture before asserting the next grounded gameplay jump.
  await takeControl(page);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BUTTON");
  const jumpBefore = await jumpInputSequence();
  await page.keyboard.press("Space");
  await expect.poll(jumpInputSequence).toBeGreaterThan(jumpBefore).catch(async(error)=>{
    console.log("BR grounded jump failure",await page.evaluate(()=>{const s=(window as unknown as {__PLANETFALL_BR_DEBUG__:()=>{localPlayer:unknown;input:unknown;renderer:unknown}}).__PLANETFALL_BR_DEBUG__();return {player:s.localPlayer,input:s.input,renderer:s.renderer,pointerLock:document.pointerLockElement?.id,focus:document.activeElement?.tagName};}));
    throw error;
  });
  const jumpSequence = await jumpInputSequence();
  await expect.poll(async () => (await pilot()).lastInputSequence).toBeGreaterThanOrEqual(jumpSequence);
  expect(browserErrors).toEqual([]);
});

test("Battle Royale Solo requires confirmation and respects quick-play settings",async({page})=>{
  test.setTimeout(90_000);
  const started=Date.now();
  const checkpoint=(stage:string)=>console.info(`BR Solo timing: ${stage} ${Date.now()-started}ms`);
  await page.goto("/play/");
  checkpoint("home loaded");
  await page.getByLabel("Name",{exact:true}).fill("Intentional Pilot");
  await selectExperimentalFamily(page,"battle-royale");
  await page.locator("#play-solo").click();
  await expect(page.locator("#br-quick-play")).toBeVisible();
  await expect(page.locator("#br-hud")).toBeHidden();
  // The hidden pre-snapshot HUD must agree with the advertised default so it
  // never flashes a stale ten-player count while a 40-player room is joining.
  await expect(page.locator("#br-players-remaining")).toHaveText("40 PLAYERS");
  await expect(page.locator("#br-teams-remaining")).toHaveText("40 TEAMS");
  await page.locator("#br-quick-cancel").click();
  await expect(page.locator("#br-quick-play")).toBeHidden();
  await expect(page.locator("#home-screen")).toBeVisible();
  await page.locator("#play-solo").click();
  await page.locator("#br-quick-players").selectOption("10");
  await page.locator("#br-quick-difficulty").selectOption("easy");
  await expect(page.locator("#br-quick-players")).toHaveValue("10");
  await expect(page.locator("#br-quick-difficulty")).toHaveValue("easy");
  await page.locator("#br-quick-start").press("Enter");
  checkpoint("quick-start sent");
  // Closing the confirmation must not hand the same keyboard/gamepad gesture
  // to the Planetfall family card underneath it.
  await expect(page.locator("#family-br")).toHaveClass(/selected/);
  await expect(page.locator("#family-planetfall")).not.toHaveClass(/selected/);
  await expect(page.locator("#br-hud")).toBeVisible({timeout:15_000});
  checkpoint("HUD visible");
  expect(await page.locator("#br-players-remaining").textContent()).toBe("10 PLAYERS");
  expect(await page.locator("#br-teams-remaining").textContent()).toBe("10 TEAMS");
  expect(await page.locator("#br-hp-meter").getAttribute("style")).toContain("width: 100%");
  expect(await page.locator("#br-shield-meter").getAttribute("style")).toContain("width: 0%");
  expect(["PREPARING", "DROP PHASE"]).toContain(await page.locator("#br-storm-copy").textContent());
  expect(await page.locator("#br-inventory .br-slot").count()).toBe(5);
  expect(await page.locator("#br-minimap .br-map-art").count()).toBe(1);
  await expect.poll(()=>page.locator("#br-players-remaining").textContent(),{timeout:12_000}).toBe("10 PLAYERS");
  await expect(page.locator("#br-team-hud")).toBeHidden();
  await expect(page.locator("#br-minimap .br-mini-teammate")).toHaveCount(0);
  checkpoint("HUD checks complete");
  // Keyboard activation avoids Chromium's software-rendered pointer action
  // being retried after the modal appears and immediately covers its trigger.
  await page.locator("#br-map-button").press("Enter");
  await expect(page.locator("#br-map-overlay")).toBeVisible();
  checkpoint("map visible");
  await expect(page.locator("#br-map-canvas .br-map-player.teammate")).toHaveCount(0);
  // A static authored SVG must not be removed/redecoded on each live marker
  // refresh. Keep an identity handle across the real responsive-layout checks.
  const mapArt=await page.locator("#br-map-canvas .br-map-art").elementHandle();
  expect(mapArt).not.toBeNull();
  for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 720 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    checkpoint(`viewport ${viewport.width}x${viewport.height} set`);
    await expect(page.locator("#br-map-overlay")).toBeVisible();
    const layout = await page.locator("#br-map-card, .br-map-card").evaluate((card) => {
      const map=card.querySelector<HTMLElement>("#br-map-canvas")!;
      const title=card.querySelector<HTMLElement>("#br-map-title")!;
      const close=card.querySelector<HTMLElement>("#br-map-close")!;
      const cardBounds=card.getBoundingClientRect();
      const bounds = map.getBoundingClientRect();
      return {
        horizontalOffset:Math.abs((bounds.left + bounds.right) / 2 - window.innerWidth / 2),
        cardTop:cardBounds.top,cardBottom:cardBounds.bottom,
        titleTop:title.getBoundingClientRect().top,closeBottom:close.getBoundingClientRect().bottom,
        overflowing:card.scrollHeight>card.clientHeight+1
      };
    });
    expect(layout.horizontalOffset).toBeLessThan(2);
    expect(layout.cardTop).toBeGreaterThanOrEqual(0);
    expect(layout.cardBottom).toBeLessThanOrEqual(viewport.height);
    expect(layout.titleTop).toBeGreaterThanOrEqual(layout.cardTop);
    expect(layout.closeBottom).toBeLessThanOrEqual(layout.cardBottom);
    expect(layout.overflowing).toBe(false);
    checkpoint(`viewport ${viewport.width}x${viewport.height} layout read`);
    expect(await page.locator("#br-map-canvas .br-map-art").evaluate((image,original)=>image===original,mapArt)).toBe(true);
  }
  await mapArt!.dispose();
});

test("the cannon guide marks its predicted planet impact", async ({ page }) => {
  const browserErrors = collectBrowserErrors(page);
  await page.goto("/play/");
  await page.getByLabel("Name",{exact:true}).fill("Nova");
  await page.getByRole("button", { name: "Play Solo" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator(".weapon-panel")).toContainText("CANNON WEAPON");
  const initial = await debugState(page);
  const local = initial.players.find((player) => player.id === initial.localId)!;
  const target = initial.planets.find((planet) => planet.id !== local.planetId)!;
  await moveTo(page, (state) => state.cannons.find((cannon) => cannon.planetId === local.planetId)!.position, 3.7);
  await aimAt(page, () => target.position);
  await expect.poll(async () => (await debugState(page)).trajectoryMarkerVisible).toBe(true);
  const firstAction = page.locator(".experience-first-action");
  await expect(firstAction).toContainText("Aim at a rival planet");
  await fireCannon(page);
  await expect(firstAction).toBeHidden();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("planetfall.player-guide.v1") ?? "{}").firstActions?.planetfall)).toBe(true);
  expect(browserErrors).toEqual([]);
});

test("two players can create, join, ready, and start", async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  const browserErrors = [collectBrowserErrors(host), collectBrowserErrors(guest)];
  await Promise.all([host.goto("/play/"), guest.goto("/play/")]);

  await host.getByLabel("Name",{exact:true}).fill("Nova");
  await expect(host.getByRole("button", { name: "Create Room" })).toBeEnabled();
  await expect(host.getByLabel("Name",{exact:true})).toHaveValue("Nova");
  await host.getByRole("button", { name: "Create Room" }).click();
  await expect(host.locator("#lobby-screen").getByRole("heading", { name: "PLANETFALL", exact: true })).toBeVisible();
  await expect.poll(async () => (await debugState(host)).lobbyAvatarCount).toBe(1);
  await host.getByRole("button", { name: /PLANET PASS/ }).click();
  await expect(host.getByRole("heading", { name: "Planet Pass" })).toBeVisible();
  await expect(host.locator("#pass-track .pass-tier")).toHaveCount(50);
  await host.locator("#pass-close").click();
  await expect(host.locator("#mode-classic")).toHaveClass(/selected/);
  await openLobbyConfiguration(host);await host.locator("#bot-hard").click();
  await expect(host.locator("#bot-hard")).toHaveClass(/selected/);
  const code = (await host.locator("#lobby-code").textContent())!;

  await guest.getByLabel("Name",{exact:true}).fill("Orbit");
  await guest.getByLabel("Room code").fill(code);
  await guest.getByRole("button", { name: "Join Room" }).click();
  await expect(guest.locator("#player-list").getByText("Nova",{exact:true})).toBeVisible();
  await expect(guest.locator("#bot-hard")).toBeDisabled();

  await guest.getByRole("button", { name: "Ready" }).click();
  await host.getByRole("button", { name: "Ready" }).click();
  await expect(host.getByRole("button", { name: "Start" })).toBeEnabled();
  await host.getByRole("button", { name: "Start" }).click();
  await expect(host.locator("#hud")).toBeVisible();
  await expect(guest.locator("#hud")).toBeVisible();
  await expect(host.locator("#leaderboard-list .leader-row")).toHaveCount(2);
  await expect(host.locator("#timer")).toContainText(":", { timeout: 7000 });
  await expect(host.locator("#modifier-chip")).toBeHidden();
  expect((await debugState(host)).gameMode).toBe("classic");
  expect(browserErrors.flat()).toEqual([]);

  await hostContext.close(); await guestContext.close();
});

test("a human can raid, steal, shove, sabotage, and resume cannon play", async ({ browser }) => {
  test.setTimeout(220_000);
  const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const guestContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  const browserErrors = [collectBrowserErrors(host), collectBrowserErrors(guest)];
  await Promise.all([host.goto("/play/"), guest.goto("/play/")]);
  await host.getByLabel("Name",{exact:true}).fill("Chris");
  await host.getByRole("button", { name: "Create Room" }).click();
  await expect(host.locator("#lobby-screen").getByRole("heading", { name: "PLANETFALL", exact: true })).toBeVisible();
  await expect(host.locator("#lobby-code")).not.toHaveText("------");
  const code = (await host.locator("#lobby-code").textContent())!;
  await guest.getByLabel("Name",{exact:true}).fill("Nova");
  await guest.getByLabel("Room code").fill(code);
  await guest.getByRole("button", { name: "Join Room" }).click();
  await expect(guest.getByText("Chris")).toBeVisible();
  await guest.getByRole("button", { name: "Ready" }).click();
  await host.getByRole("button", { name: "Ready" }).click();
  await host.getByRole("button", { name: "Start" }).click();
  await expect(host.locator("#context-prompt")).not.toContainText("Get ready", { timeout: 7000 });

  let hostState = await debugState(host);
  const hostPlayer = hostState.players.find((player) => player.id === hostState.localId)!;
  const guestPlayer = hostState.players.find((player) => player.id !== hostState.localId)!;
  const hostPlanetId = hostPlayer.planetId;
  const guestPlanetId = guestPlayer.planetId;
  await moveTo(host, (state) => state.launchPads.find((pad) => pad.planetId === hostPlanetId)!.position, 1.5);
  await aimAt(host, (state) => state.launchPads.find((pad) => pad.planetId === hostPlanetId)!.position, "player");
  await expect(host.locator("#context-prompt")).toContainText(/LAUNCH/i);
  await host.keyboard.press("e");
  await expect(host.locator("#context-prompt")).toContainText(/LAUNCH TO NOVA/i);
  const outboundLaunchFeed = expect(host.locator("#event-feed")).toContainText("Chris launched to Nova");
  await host.keyboard.press("e");
  await outboundLaunchFeed;
  await expect.poll(async () => (await debugState(host)).players.find((player) => player.id === hostPlayer.id)?.surfacePlanetId, { timeout: 12_000 }).toBe(guestPlanetId);

  hostState = await debugState(host);
  const stolenScrapFeed = expect(host.locator("#event-feed")).toContainText("Chris stole Nova's scrap", { timeout: 75_000 });
  if ((hostState.matchStats.find((stats) => stats.playerId === hostPlayer.id)?.stolenScrap ?? 0) === 0) {
    await moveTo(host, (state) => {
      const scraps = state.scraps.filter((scrap) => scrap.planetId === guestPlanetId);
      return scraps.sort((a, b) => pointDistance(state.localPosition, a.position) - pointDistance(state.localPosition, b.position))[0].position;
    }, 1.45, 75, (state) => (state.matchStats.find((stats) => stats.playerId === hostPlayer.id)?.stolenScrap ?? 0) >= BALANCE.scrapValue);
  }
  await Promise.all([
    expect.poll(async () => (await debugState(host)).matchStats.find((stats) => stats.playerId === hostPlayer.id)?.stolenScrap ?? 0).toBeGreaterThanOrEqual(BALANCE.scrapValue),
    stolenScrapFeed
  ]);

  // Bring the defender to the invader's actual landing/loot position. A detour
  // through a fixed neutral point makes this real-time match expire while the
  // browser drives both avatars across the planet.
  const inShoveRange = (state: DebugState): boolean => {
    const attacker = state.players.find(player => player.id === hostPlayer.id)!;
    const defender = state.players.find(player => player.id === guestPlayer.id)!;
    const target = state.localId === hostPlayer.id ? defender : attacker;
    return attacker.surfacePlanetId === guestPlanetId && defender.surfacePlanetId === guestPlanetId
      && pointDistance(state.localPosition, target.position) < BALANCE.shove.range
      && pointDistance(attacker.position, defender.position) < BALANCE.shove.range;
  };
  for (let approach = 0; approach < 2; approach++) {
    await moveTo(guest, (state) => state.players.find((player) => player.id === hostPlayer.id)!.position, .9, 100, inShoveRange);
    await moveTo(host, (state) => state.players.find((player) => player.id === guestPlayer.id)!.position, .9, 40, inShoveRange);
    const state = await debugState(host);
    const attacker = state.players.find((player) => player.id === hostPlayer.id)!;
    const target = state.players.find((player) => player.id === guestPlayer.id)!;
    if (attacker.surfacePlanetId === guestPlanetId && target.surfacePlanetId === guestPlanetId
      && pointDistance(state.localPosition, target.position) < BALANCE.shove.range) break;
  }
  try {
    await expect.poll(async () => {
      const state = await debugState(host);
      const attacker = state.players.find((player) => player.id === hostPlayer.id)!;
      const target = state.players.find((player) => player.id === guestPlayer.id)!;
      return attacker.surfacePlanetId === guestPlanetId && target.surfacePlanetId === guestPlanetId
        && pointDistance(state.localPosition, target.position) < BALANCE.shove.range;
    }).toBe(true);
  } catch (error) {
    const [attackerView, defenderView] = await Promise.all([debugState(host), debugState(guest)]);
    console.log("Raid approach diagnostics", JSON.stringify({
      attacker: { position: attackerView.localPosition, mechanics: attackerView.mechanics },
      defender: { position: defenderView.localPosition, mechanics: defenderView.mechanics },
      authority: attackerView.players.map(player => ({ id: player.id, position: player.position, velocity: player.velocity, surface: player.surfacePlanetId })),
      expectedSurface: guestPlanetId, range: BALANCE.shove.range
    }));
    throw error;
  }
  for (let aimAttempt = 0; aimAttempt < 3; aimAttempt++) {
    await aimAt(host, (state) => state.players.find((player) => player.id === guestPlayer.id)!.position, "player");
    if (/SHOVE NOVA/i.test(await host.locator("#context-prompt").innerText())) break;
    await moveTo(host, (state) => state.players.find((player) => player.id === guestPlayer.id)!.position, .8, 60, inShoveRange);
  }
  await expect(host.locator("#context-prompt")).toContainText(/SHOVE NOVA/i);
  await host.evaluate(() => {
    const testWindow = window as Window & { __planetfallToastLog?: string[]; __planetfallToastObserver?: MutationObserver };
    testWindow.__planetfallToastObserver?.disconnect();
    testWindow.__planetfallToastLog = [];
    const region = document.querySelector("#toast-region");
    if (!region) return;
    testWindow.__planetfallToastObserver = new MutationObserver(() => {
      for (const toast of region.querySelectorAll(".toast")) {
        const message = toast.textContent?.trim();
        if (message && !testWindow.__planetfallToastLog?.includes(message)) testWindow.__planetfallToastLog?.push(message);
      }
    });
    testWindow.__planetfallToastObserver.observe(region, { childList: true, subtree: true, characterData: true });
  });
  try {
    let successfulShoves = 0;
    for (let attempt = 0; attempt < 5 && successfulShoves < 1; attempt++) {
      // Player colliders prevent reaching the defender's centre. Navigation
      // succeeds only when both views are on the required surface and within
      // the real shove range; the server acceptance/knockback checks below
      // still validate the action itself.
      await moveTo(host, (state) => state.players.find((player) => player.id === guestPlayer.id)!.position, .7, 14, inShoveRange);
      await aimAt(host, (state) => state.players.find((player) => player.id === guestPlayer.id)!.position, "player");
      // The defender continues to settle under prediction/interpolation. Never
      // send a blind retry: the visible prompt is the same client-side range,
      // planet and facing contract a real player receives before interacting.
      const promptReady = await expect(host.locator("#context-prompt")).toContainText(/SHOVE NOVA/i, { timeout: 1200 })
        .then(() => true, () => false);
      if (!promptReady) continue;
      const hostBeforeShove = (await debugState(host)).players.find((player) => player.id === guestPlayer.id)!.position;
      // The feed row and knockback are intentionally short-lived. Observe all
      // three consequences concurrently with server acceptance, while the
      // defender's frame-driven presentation owns the foreground tab.
      await guest.bringToFront();
      // Observe actual frame-driven local motion, not just the shove event's
      // velocity. A software-rendered CDP poll can arrive after the short peak.
      // Gate sampling on the defender's authoritative counter so residual
      // approach movement cannot satisfy the unchanged >4m/s requirement.
      await guest.evaluate(() => {
        const probeWindow = window as Window & {
          __PLANETFALL_DEBUG__: () => DebugState;
          __planetfallShoveMotion?: { peak: number; frames: number; handle: number };
        };
        if (probeWindow.__planetfallShoveMotion) cancelAnimationFrame(probeWindow.__planetfallShoveMotion.handle);
        const baseline = probeWindow.__PLANETFALL_DEBUG__();
        const before = baseline.matchStats.find(stats => stats.playerId === baseline.localId)?.timesShoved ?? 0;
        const probe = { peak: 0, frames: 0, handle: 0 };
        probeWindow.__planetfallShoveMotion = probe;
        const sample = () => {
          const state = probeWindow.__PLANETFALL_DEBUG__();
          if ((state.matchStats.find(stats => stats.playerId === state.localId)?.timesShoved ?? 0) > before) {
            probe.peak = Math.max(probe.peak, state.mechanics.speed);
            probe.frames++;
          }
          probe.handle = requestAnimationFrame(sample);
        };
        probe.handle = requestAnimationFrame(sample);
      });
      const shoveFeedObserved = expect(host.locator("#event-feed"))
        .toContainText("Chris shoved Nova", { timeout: 2500 })
        .then(() => true, () => false);
      const authoritativeMotionObserved = expect.poll(async () => {
        const target = (await debugState(host)).players.find((player) => player.id === guestPlayer.id)!;
        return pointDistance(target.position, hostBeforeShove);
      }, { timeout: 3000 }).toBeGreaterThan(0.6).then(() => true, () => false);
      const presentationMotionObserved = expect.poll(() => guest.evaluate(() =>
        (window as Window & { __planetfallShoveMotion?: { peak: number } }).__planetfallShoveMotion?.peak ?? 0),
      { timeout: 3000 }).toBeGreaterThan(4).then(() => true, () => false);
      await host.keyboard.press("e");
      const [shoveAccepted, feedAccepted, authoritativeMotion, presentationMotion] = await Promise.all([
        expect.poll(async () =>
          (await debugState(host)).matchStats.find((stats) => stats.playerId === hostPlayer.id)?.successfulShoves ?? 0,
        { timeout: 900, intervals: [100, 150, 250] }).toBeGreaterThanOrEqual(1).then(() => 1, () => 0),
        shoveFeedObserved,
        authoritativeMotionObserved,
        presentationMotionObserved
      ]);
      await guest.evaluate(() => {
        const probeWindow = window as Window & { __planetfallShoveMotion?: { handle: number } };
        if (probeWindow.__planetfallShoveMotion) cancelAnimationFrame(probeWindow.__planetfallShoveMotion.handle);
      });
      if (shoveAccepted > 0) {
        expect(feedAccepted).toBe(true);
        expect(authoritativeMotion).toBe(true);
        expect(presentationMotion).toBe(true);
      }
      successfulShoves = shoveAccepted;
    }
    expect(successfulShoves).toBeGreaterThanOrEqual(1);
  } catch (error) {
    const state = await debugState(host);
    const attacker = state.players.find((player) => player.id === hostPlayer.id)!;
    const target = state.players.find((player) => player.id === guestPlayer.id)!;
    const denials = await host.evaluate(() => (window as Window & { __planetfallToastLog?: string[] }).__planetfallToastLog ?? []);
    const successful = state.matchStats.find(stats => stats.playerId === hostPlayer.id)?.successfulShoves ?? 0;
    const presentation = await guest.evaluate(() => (window as Window & { __planetfallShoveMotion?: { peak: number; frames: number } }).__planetfallShoveMotion);
    throw new Error(`shove validation failed: accepted=${successful}; presentation=${JSON.stringify(presentation)}; ${denials.join(" | ") || "no server reason"}; predicted=${pointDistance(state.localPosition, target.position).toFixed(2)} authoritative=${pointDistance(attacker.position, target.position).toFixed(2)} surfaces=${attacker.surfacePlanetId}/${target.surfacePlanetId}`, { cause: error });
  }
  // Facing an in-range defender takes priority over structure interaction.
  // Move Nova back to her cannon through normal input before testing repair
  // sabotage, so a defender beside the station cannot retain shove priority.
  await moveTo(guest, (state) => state.cannons.find((cannon) => cannon.planetId === guestPlanetId)!.position, 3.7);
  await moveTo(host, (state) => state.repairs.find((repair) => repair.planetId === guestPlanetId)!.position, 2.5);
  await expect.poll(async () => {
    const state = await debugState(host);
    const attacker = state.players.find((player) => player.id === hostPlayer.id)!;
    const defender = state.players.find((player) => player.id === guestPlayer.id)!;
    return Math.min(pointDistance(state.localPosition, defender.position), pointDistance(attacker.position, defender.position));
  }).toBeGreaterThan(BALANCE.shove.range + BALANCE.shove.networkRangeTolerance);
  // Proximity can already be satisfied after the shove. Explicitly turn to
  // the station, rather than retaining combat intent toward the defender.
  await aimAt(host, (state) => state.repairs.find((repair) => repair.planetId === guestPlanetId)!.position, "player");
  await expect(host.locator("#context-prompt")).toContainText("JAM REPAIR");
  const repairJamFeed = expect(host.locator("#event-feed")).toContainText("Chris jammed Nova's repair");
  await host.keyboard.down("e");
  await host.waitForTimeout(650);
  await expect(host.locator("#context-progress")).not.toHaveCSS("width", "0px");
  await host.waitForTimeout(850);
  await host.keyboard.up("e");
  await expect.poll(async () => (await debugState(host)).planets.find((planet) => planet.id === guestPlanetId)!.repairDisabledUntil, { timeout: 3000 }).toBeGreaterThan(Date.now());
  await repairJamFeed;
  await expect.poll(async () => (await debugState(host)).matchStats.find((stats) => stats.playerId === hostPlayer.id)?.stolenScrap ?? 0, { timeout: 3000 }).toBeGreaterThanOrEqual(5);
  // The shove retry loop above permits more than one successful shove while a
  // snapshot is in flight. Require the action outcome, not exactly one retry.
  await expect.poll(async () => (await debugState(host)).matchStats.find((stats) => stats.playerId === hostPlayer.id)?.successfulShoves ?? 0).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await debugState(host)).matchStats.find((stats) => stats.playerId === hostPlayer.id)?.sabotagesCompleted).toBe(1);

  await moveTo(host, (state) => state.launchPads.find((pad) => pad.planetId === guestPlanetId)!.position, 1.5);
  // Returning from combat must turn intent toward the pad, not leave a nearby
  // defender selected for shove. Preserve the real launch prompt/range checks.
  await aimAt(host, (state) => state.launchPads.find((pad) => pad.planetId === guestPlanetId)!.position, "player");
  await expect(host.locator("#context-prompt")).toContainText(/LAUNCH/i);
  await host.keyboard.press("e");
  await expect(host.locator("#context-prompt")).toContainText(/LAUNCH TO CHRIS/i);
  const returnLaunchFeed = expect(host.locator("#event-feed")).toContainText("Chris launched to Chris");
  await host.keyboard.press("e");
  // Separate server acceptance from arrival so a rejected return launch does
  // not surface only as a destination timeout twelve seconds later.
  await returnLaunchFeed;
  await expect.poll(async () => (await debugState(host)).players.find((player) => player.id === hostPlayer.id)?.surfacePlanetId, { timeout: 12_000 }).toBe(hostPlanetId);

  await moveTo(guest, (state) => state.cannons.find((cannon) => cannon.planetId === guestPlanetId)!.position, 3.7);
  await aimAt(guest, (state) => state.planets.find((planet) => planet.id === hostPlanetId)!.position);
  const scrapBeforeFire = (await debugState(guest)).players.find((player) => player.id === guestPlayer.id)!.scrap;
  const firstHitFeed = expect(host.locator("#event-feed")).toContainText("Nova hit Chris", { timeout: 5000 });
  await fireCannon(guest);
  // Feed entries expire after 6.2 seconds. Observe the first hit as it happens,
  // not after the second-shot navigation/retry sequence (which can outlast it).
  await Promise.all([
    expect.poll(async () => (await debugState(guest)).players.find((player) => player.id === guestPlayer.id)!.scrap, { timeout: 3000 }).toBeLessThan(scrapBeforeFire),
    expect.poll(async () => (await debugState(host)).planets.find((planet) => planet.id === hostPlanetId)!.integrity, { timeout: 5000 }).toBeLessThan(100),
    firstHitFeed
  ]);
  await guest.waitForTimeout(BALANCE.weapons.rocket.cooldownMs + 100);
  const scrapAfterFirst = (await debugState(guest)).players.find((player) => player.id === guestPlayer.id)!.scrap;
  for (let attempt = 0; attempt < 3; attempt++) {
    await moveTo(guest, (state) => state.cannons.find((cannon) => cannon.planetId === guestPlanetId)!.position, 3.35, 30);
    await aimAt(guest, (state) => state.planets.find((planet) => planet.id === hostPlanetId)!.position);
    await fireCannon(guest);
    await guest.waitForTimeout(350);
    const currentScrap = (await debugState(guest)).players.find((player) => player.id === guestPlayer.id)!.scrap;
    if (currentScrap < scrapAfterFirst) break;
    await guest.waitForTimeout(BALANCE.weapons.rocket.cooldownMs);
  }
  await expect.poll(async () => (await debugState(guest)).players.find((player) => player.id === guestPlayer.id)!.scrap, { timeout: 3000 }).toBeLessThan(scrapAfterFirst);
  await expect.poll(async () => (await debugState(host)).matchStats.find((stats) => stats.playerId === guestPlayer.id)?.damageDealt ?? 0, { timeout: 5000 }).toBeGreaterThanOrEqual(BALANCE.weapons.rocket.damage * 2);

  // The test server deliberately gives this traversal-heavy match 165s.
  // Fast successful raids can finish their actions with more than 55s left;
  // results must not be expected before the actual match clock expires.
  // Keep the existing results deadline and the overall 220s test budget.
  await expect.poll(async () => {
    if (await host.locator("#results-screen").isVisible()) return 0;
    const clock = (await host.locator("#timer").textContent())?.trim() ?? "";
    const match = /^(\d+):(\d{2})$/.exec(clock);
    return match ? Number(match[1]) * 60 + Number(match[2]) : Number.POSITIVE_INFINITY;
  }, { timeout: 110_000 }).toBeLessThanOrEqual(45);
  await expect(host.locator("#results-screen")).toBeVisible({ timeout: 55_000 });
  await expect(guest.locator("#results-screen")).toBeVisible();
  await expect(host.locator("#results-standings .standing")).toHaveCount(2);
  await expect(host.locator("#results-awards")).toContainText("MENACE");
  await expect(host.locator("#results-awards")).toContainText("SPACE THIEF");
  await expect(host.locator("#progression-reward")).toContainText("XP");
  await expect(host.locator("#winner-copy .result-crowns")).toContainText("♛ 1");
  const winnerPage = (await host.locator("#results-title").textContent())?.includes("You win") ? host : guest;
  await expect(winnerPage.locator("#fallbucks-reward")).toContainText("+100 FALLBUCKS");
  await winnerPage.getByRole("button", { name: "Shop" }).click();
  const solarCard = winnerPage.locator(".shop-item").filter({ hasText: "Solar Gold" });
  await solarCard.getByRole("button", { name: "BUY" }).click();
  await expect(solarCard.getByRole("button", { name: "EQUIP" })).toBeVisible();
  await solarCard.getByRole("button", { name: "EQUIP" }).click();
  await expect(solarCard.getByRole("button", { name: "EQUIPPED" })).toBeVisible();
  await winnerPage.getByRole("button", { name: "Done" }).click();
  await guest.locator("#rematch-button").click();
  await host.locator("#rematch-button").click();
  await expect(host.locator("#lobby-screen")).toBeVisible();
  await expect(host.locator('#player-list .crown-count[title="Session Crowns"]')).toHaveCount(1);
  await expect(host.getByRole("button", { name: "Start" })).toBeEnabled();
  await expect.poll(async () => (await debugState(host)).matchStats.every((stats) => stats.stolenScrap === 0 && stats.successfulShoves === 0 && stats.sabotagesCompleted === 0)).toBe(true);
  expect(browserErrors.flat()).toEqual([]);

  await hostContext.close();
  await guestContext.close();
});

test("the host can start one clearly revealed Chaos modifier", async ({ browser }) => {
  const hostContext = await browser.newContext();
  const guestContext = await browser.newContext();
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();
  const browserErrors = [collectBrowserErrors(host), collectBrowserErrors(guest)];
  await Promise.all([host.goto("/play/"), guest.goto("/play/")]);
  await host.getByLabel("Name",{exact:true}).fill("Vega");
  await host.getByRole("button", { name: "Create Room" }).click();
  await expect(host.locator("#lobby-code")).not.toHaveText("------");
  const code = (await host.locator("#lobby-code").textContent())!;
  await guest.getByLabel("Name",{exact:true}).fill("Luna");
  await guest.getByLabel("Room code").fill(code);
  await guest.getByRole("button", { name: "Join Room" }).click();
  await expect(guest.locator("#lobby-screen").getByRole("heading", { name: "PLANETFALL", exact: true })).toBeVisible();
  await expect(guest.getByText("Vega")).toBeVisible();
  await host.locator("#mode-chaos").click();
  await expect(host.locator("#mode-chaos")).toHaveClass(/selected/);
  await expect(guest.locator("#mode-chaos")).toBeDisabled();
  await guest.getByRole("button", { name: "Ready" }).click();
  await host.getByRole("button", { name: "Ready" }).click();
  await host.getByRole("button", { name: "Start" }).click();
  await expect(host.locator("#modifier-reveal")).toHaveClass(/visible/);
  await expect(host.locator("#modifier-reveal")).toBeVisible();
  await expect(host.locator("#modifier-chip")).toBeVisible();
  const state = await debugState(host);
  expect(state.gameMode).toBe("chaos");
  expect(state.activeModifier).not.toBeNull();
  await expect(host.locator("#modifier-chip")).toContainText(/LOW GRAVITY|SCRAP RUSH|FRAGILE WORLDS|LAUNCH PARTY|SUPER SHOVE/);
  await expect(host.locator("#timer")).toContainText(":", { timeout: 7000 });
  expect(browserErrors.flat()).toEqual([]);
  await hostContext.close(); await guestContext.close();
});

test("six participants remain readable and within the visual budget", async ({ page }) => {
  const browserErrors = collectBrowserErrors(page);
  await page.goto("/play/");
  await page.getByLabel("Name",{exact:true}).fill("Clarity");
  await page.getByRole("button", { name: "Create Room" }).click();
  for (let index = 0; index < 5; index++) await page.getByRole("button", { name: "+ Add Bot" }).click();
  await expect(page.locator("#player-list .player-row")).toHaveCount(6);
  await page.locator("#mode-chaos").click();
  await page.getByRole("button", { name: "Ready" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#leaderboard-list .bot-badge")).toHaveCount(5);
  await expect(page.locator("#timer")).toContainText(":", { timeout: 7000 });
  await page.waitForTimeout(1000);
  const state = await debugState(page);
  expect(state.players).toHaveLength(6);
  expect(state.planets).toHaveLength(6);
  expect(state.activeModifier).not.toBeNull();
  expect(state.performance.fps).toBeGreaterThan(0);
  expect(state.performance.drawCalls).toBeLessThan(500);
  expect(state.performance.particles).toBeLessThanOrEqual(180);
  expect(browserErrors).toEqual([]);
});

test("solo quick play starts with three clearly marked bots", async ({ page }) => {
  const browserErrors = collectBrowserErrors(page);
  const musicResponse = page.waitForResponse((response) => response.url().endsWith(MUSIC_TRACKS.menu.url));
  await page.goto("/play/");
  expect((await musicResponse).ok()).toBe(true);
  await page.getByLabel("Name",{exact:true}).fill("Chris");
  await page.getByRole("button", { name: "Play Solo" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  await expect(page.locator("#leaderboard-list .bot-badge")).toHaveCount(3);
  await expect(page.locator("#countdown")).toContainText(/[123]|GO!/, { timeout: 4000 });
  await expect(page.locator("#timer")).toContainText(":", { timeout: 7000 });
  const metrics = (await debugState(page)).performance;
  expect(metrics.fps).toBeGreaterThan(0);
  expect(metrics.drawCalls).toBeLessThan(500);
  expect(metrics.particles).toBeLessThanOrEqual(180);
  expect(browserErrors).toEqual([]);
});
