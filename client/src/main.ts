import {createSocialPanel} from "./social-panel";
import {RaceAudio,royaleStage} from "./music-stages";
import {installTouchPad,isTouchPlaying,type TouchScene} from "./touch-pad";
import type {PgShowcaseLayerView} from "./modes/planet-gun/pg-character-showcase-layer";
import {createControlsSettingsController} from "./controls-settings-controller";
import {getBindingTokens,bindingTokenLabel,keyboardBindingToken,textInputOwnsBindings,type BindingAction,type BindingContext} from "./input-bindings";
import {bindingSettings} from "./binding-settings";
import {createPgSiegeFeedController} from "./modes/planet-gun/pg-siege-feed-controller";
import {createPgStrikeBuyController} from "./modes/planet-gun/pg-strike-buy-controller";
import {createPgCharacterSelectionController} from "./modes/planet-gun/pg-character-selection-controller";
import {pgReadCharacterPreference,pgSaveCharacterPreference} from "./modes/planet-gun/pg-mode-preferences";
import {createPgModeUi,type PgModeUiAction} from "./modes/planet-gun/pg-mode-ui-art";
import {createLobbyRosterRow} from "./lobby-roster-art";
import {mountLobbyLayout} from "./lobby-layout";
import type {LobbyAvatarMember} from "./lobby-avatar-stage";
import {createPgUi} from "./modes/planet-gun/pg-ui";
import {createPgSidePreference} from "./modes/planet-gun/pg-side-preference";
import {createPgKitEditor} from "./modes/planet-gun/pg-kit-editor";
import {createDevCanvasRecording} from "./dev-canvas-recording";
import {PG_BALANCE,type PgRoomView,type PgSnapshot,type PgModeActionResult} from "@planetfall/shared";
import {MODE_DEVELOPMENT} from "./mode-development";
import {applyModeBranding} from "./mode-branding";
import {createPlayerGuide} from "./player-guide";
import {createExperienceView} from "./experience-view";
import {buildRoomInvite,readRoomInvite} from "./room-invites";
import {CAREER_ACHIEVEMENTS} from "@planetfall/shared";
import {createModeWarningArt} from "./mode-warning-art";
import { createPrUi } from "./modes/planet-run/pr-ui";
import {PrFirstJump} from "./modes/planet-run/pr-first-jump";
import type { PrRoomView, PrSnapshot } from "@planetfall/shared";
import "./style.css";
import "./shop-expanded.css";
import {applyIdentityCosmeticPresentation} from "./identity-cosmetic-presentation";
import "./home-family.css";
import "./mode-warning.css";
import "./br-squad-hud.css";
import "./ui-foundation.css";
import "./lobby-layout.css";
import "./modes/planet-gun/pg-mode-hud-presentation.css";
import "./experience-view.css";
import { brItemName, brItemDescription, BR_RARITIES } from "@planetfall/shared";
import { mouseButtonIcon } from "./mouse-button-icon";
import { cosmeticCompatible,cosmeticFamilies,sessionXpRequired,BALANCE, BR_BALANCE, BR_HEALS, BR_MAP, BR_POIS, BR_SECONDARY_LOCATIONS, BR_WEAPONS, CHAOS_COPY, PLANET_PASS_REWARDS, SESSION_PROGRESSION, SHOP_CATALOG, WEAPON_COPY, WEAPON_ORDER, brPickupDisposition, isBrWeapon, type BotDifficulty, type BrCrateState, type BrItemId, type BrJoinResult, type BrLootState, type BrMatchResult, type BrPlayerState, type BrRoomView, type BrTeamMode, type ChaosModifier, type CosmeticCategory, type EmoteType, type GameFamily, type GameMode, type JoinResult, type MatchCalloutType, type MatchEvent, type MatchResult, type RoomView, type WeaponType } from "@planetfall/shared";
import { createGameSocket,getGuestProfile } from "./network";
import { isOfflineGame, readOfflineServerUrl } from "./desktop-environment";
import {AccountClient} from "./account-client";
import {createGlobalLeaderboardController} from "./global-leaderboard-controller";
import {createHomePresence} from "./home-presence";
import {PG_MODE_PREFERENCE_KEY} from "./account-preference-sync";
import { inputLabel, type InputMethod } from "./input";
import { SETTINGS_STORAGE_KEY, parseStoredSettings, type UserSettings } from "./settings";
import { AutoQualityController } from "./auto-quality";
import { musicSceneForScreen } from "./audio";
import { brStormReadout } from "./modes/battle-royale/br-feedback";
import { updateBrMinimapArt } from "./modes/battle-royale/br-map-art";
import { updateBrTacticalMap } from "./modes/battle-royale/br-tactical-map";
import { brPresentedTeammates, brTeammateStatus } from "./modes/battle-royale/br-team-presentation";
import { brItemIconSvg, type BrItemArtId } from "./modes/battle-royale/br-item-art";
import { createShopCosmeticPreview, mountShopCosmeticPreviews } from "./shop-cosmetic-preview";
import { brContextPromptFor } from "./modes/battle-royale/br-interaction-presentation";
import {installUiMotion,dismissUiNotice} from "./ui-motion";

installUiMotion();

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const offlineGame = isOfflineGame();
const offlineServerUrl = offlineGame ? await readOfflineServerUrl().catch((error: unknown) => {
  byId("connection-pill").querySelector("span")!.textContent = "Couldn't start the local game. Try again from the desktop menu.";
  throw error;
}) : undefined;
if (offlineGame) document.body.dataset.offlineGame = "true";
const canvas = byId<HTMLCanvasElement>("game-canvas");
const prUi = createPrUi();
const pgUi=createPgUi();
const pgModeUi=createPgModeUi(document);pgUi.lobby.querySelector("#pg-config")!.before(pgModeUi.root);pgUi.hud.append(pgModeUi.hudRoot);let pgActionSequence=0;let pgPreferenceApplied="";let pgPilotReviewSignature="";
const pgStartingSide=createPgSidePreference(document,async side=>{
 if(currentFamily!=="planet-gun"||pgRoom?.phase!=="lobby")return {ok:false,error:"Join a PlanetStrike lobby first."};
 return socket.timeout(5000).emitWithAck("pg:room:side",{side});
},message=>toast(message));
pgModeUi.root.querySelector(".pg-mode-summary")!.after(pgStartingSide.root);
async function sendPgModeAction(intent:PgModeUiAction):Promise<PgModeActionResult>{
 const me=pgRoom?.phase==="lobby"?pgRoom.players.find(p=>p.id===playerId):pendingPgSnapshot?.players.find(p=>p.id===playerId);
 if(!me)return {ok:false,error:"No current pilot."};
 const resolved=intent.kind==="ability"&&!intent.targetId&&!intent.position?pgGame?.resolveModeAbility(intent.slot)??intent:intent,generation=membershipGeneration;
 let result:PgModeActionResult;
 try{result=await socket.timeout(5000).emitWithAck("pg:mode:action",{...resolved,sequence:++pgActionSequence,lifeId:me.lifeId});}
 catch{result={ok:false,error:"The action was not confirmed. Try again."};}
 if(generation!==membershipGeneration)return {ok:false,error:"The room changed."};
 if(!result.ok&&result.error)toast(result.error);
 else if(result.ok&&resolved.kind==="select"){
  const mode=pgRoom?.configuration.mode??"deathmatch",side=pgRoom?.phase==="lobby"?(me.team==="solar"?"attack":"defend"):pendingPgSnapshot?.mode?.pilots[playerId]?.side??(me.team==="solar"?"attack":"defend");
  pgSaveCharacterPreference(account.preferences.storage,mode,side,{characterId:resolved.characterId,...(resolved.loadout?{loadout:resolved.loadout}:{})});
 }
 return result;
}

pgModeUi.onAction=sendPgModeAction;pgModeUi.onConfigure=mode=>{account.preferences.storage.setItem(PG_MODE_PREFERENCE_KEY,mode);socket.emit("pg:room:configure",{mode});};pgModeUi.onMenuChange=open=>{captureUi(open||Boolean(activeOverlay()));};
const modeWarning=createModeWarningArt();
const compactNotice=matchMedia("(max-width: 820px)");
function placeModeNotice(){
  if(compactNotice.matches)document.getElementById("home-intro")!.after(modeWarning.root);
  else document.getElementById("home-screen")!.append(modeWarning.root);
}
compactNotice.addEventListener("change",placeModeNotice);
placeModeNotice();
const screens = {
  pgLobby:pgUi.lobby,pgHud:pgUi.hud,pgResults:pgUi.results,
  prLobby:prUi.lobby, prHud:prUi.hud, prResults:prUi.results,
  home: byId("home-screen"), lobby: byId("lobby-screen"), hud: byId("hud"), results: byId("results-screen"),
  brLobby: byId("br-lobby-screen"), brHud: byId("br-hud"), brResults: byId("br-results-screen")
};
function setPgShowcase(view:PgShowcaseLayerView|null,stage:HTMLElement|null):void{
 game.setCharacterShowcase(null,null);pgGame?.setCharacterShowcase(null,null);
 if(view&&stage){if(currentScreen==="pgLobby")game.setCharacterShowcase(view,stage);else if(currentScreen==="pgHud")pgGame?.setCharacterShowcase(view,stage);}
}
const pgCharacterSelection=createPgCharacterSelectionController(document,{
 context:()=>!leaving&&currentFamily==="planet-gun"&&pgRoom&&(currentScreen==="pgLobby"||currentScreen==="pgHud")?{room:pgRoom,snapshot:pendingPgSnapshot,localId:playerId,screen:screens[currentScreen]}:null,
 capture:()=>captureUi(Boolean(activeOverlay())),
 showcase:setPgShowcase,
 confirm:sendPgModeAction
});byId("ui").append(pgCharacterSelection.root);
pgModeUi.onCharacterSelection=()=>void pgCharacterSelection.open();
const pgStrikeBuy=createPgStrikeBuyController(document,{
 context:()=>!leaving&&currentFamily==="planet-gun"&&currentScreen==="pgHud"&&pendingPgSnapshot?{snapshot:pendingPgSnapshot,localId:playerId,screen:screens.pgHud}:null,
 capture:()=>captureUi(Boolean(activeOverlay())),showcase:setPgShowcase,buy:id=>sendPgModeAction({kind:"buy",itemId:id})
});byId("ui").append(pgStrikeBuy.root);
const pgSiegeFeed=createPgSiegeFeedController(document,{
 context:()=>!leaving&&currentFamily==="planet-gun"&&currentScreen==="pgHud"&&pendingPgSnapshot?{snapshot:pendingPgSnapshot,localId:playerId}:null,
 capture:()=>captureUi(Boolean(activeOverlay())),select:cameraId=>sendPgModeAction({kind:"camera",cameraId})
});byId("ui").append(pgSiegeFeed.root);
function togglePgModeMenu():void{
 if(pendingPgSnapshot?.mode?.id==="planetstrike"){if(pgStrikeBuy.visible)pgStrikeBuy.close();else pgStrikeBuy.open();}
 else pgModeUi.setMenuOpen(!pgModeUi.menuOpen);
}
const lobbyLayouts={
 "planetfall":mountLobbyLayout(screens.lobby,"Planetfall",[".lobby-options"],"leave-lobby"),
 "battle-royale":mountLobbyLayout(screens.brLobby,"PlanetRoyale",[".br-options-grid",".lobby-options"],"br-leave-lobby"),
 "planet-run":mountLobbyLayout(screens.prLobby,"PlanetRun",["#pr-host-controls"],"pr-leave-lobby"),
 "planet-gun":mountLobbyLayout(screens.pgLobby,"PlanetGun",["#pg-config"],"pg-leave-lobby")
};
function syncLobbyPresentation(family:GameFamily,members:readonly (LobbyAvatarMember&{ownedCosmetics:readonly string[]})[],hostId:string):void{
 const local=members.find(p=>p.id===playerId);lobbyLayouts[family].setMember(local,hostId);
 game.setLobbyMembers(members,playerId,lobbyLayouts[family].panel);
}
const nameInput = byId<HTMLInputElement>("player-name");
const codeInput = byId<HTMLInputElement>("room-code");
const createButton = byId<HTMLButtonElement>("create-room");
const soloButton = byId<HTMLButtonElement>("play-solo");
const joinButton = byId<HTMLButtonElement>("join-room");
const addBotButton = byId<HTMLButtonElement>("add-bot");
const readyButton = byId<HTMLButtonElement>("ready-button");
const startButton = byId<HTMLButtonElement>("start-button");
const copyButton = byId<HTMLButtonElement>("copy-code");
const playerList = byId("player-list");
const connectionPill = byId("connection-pill");
const contextPrompt = byId("context-prompt");
const contextCopy = byId("context-copy");
const contextProgress = byId<HTMLElement>("context-progress");
const brContextPrompt = byId<HTMLElement>("br-context");
const brContextCopy = byId("br-context-copy");
const brContextProgress = byId<HTMLElement>("br-context-progress");
const trajectoryLabel = byId("trajectory");
const countdown = byId("countdown");
const eventFeed = byId("event-feed");
const matchHint = byId("match-hint");
const edgeRegion = byId("edge-indicators");
const modeClassicButton = byId<HTMLButtonElement>("mode-classic");
const modeChaosButton = byId<HTMLButtonElement>("mode-chaos");
const modifierChip = byId("modifier-chip");
const modifierReveal = byId("modifier-reveal");
const settingsOpenButton = byId<HTMLButtonElement>("settings-open");
const settingsOverlay = byId<HTMLElement>("settings-overlay");
const settingsCloseButton = byId<HTMLButtonElement>("settings-close");
const controlsSettings=createControlsSettingsController(document,settingsOverlay);
settingsCloseButton.dataset.bindingIgnore="true";settingsCloseButton.before(controlsSettings.root);
bindingSettings.subscribe(()=>renderInputUi(document.body.dataset.input==="gamepad"?"gamepad":"keyboard"));
const pauseOverlay = byId<HTMLElement>("pause-overlay");
const pauseButton = byId<HTMLButtonElement>("pause-button");
const resumeButton = byId<HTMLButtonElement>("resume-button");
const pauseSettingsButton = byId<HTMLButtonElement>("pause-settings");
const pauseLeaveButton = byId<HTMLButtonElement>("pause-leave");
const controlHelp = byId("control-help");
const pauseControls = byId("pause-controls");
const homeControls = byId("home-controls");
const mouseSensitivity = byId<HTMLInputElement>("mouse-sensitivity");
const controllerSensitivity = byId<HTMLInputElement>("controller-sensitivity");
const invertY = byId<HTMLInputElement>("invert-y");
const musicVolume = byId<HTMLInputElement>("music-volume");
const sfxVolume = byId<HTMLInputElement>("sfx-volume");
const cameraShake = byId<HTMLSelectElement>("camera-shake");
const graphicsQuality = byId<HTMLSelectElement>("graphics-quality");
const botDifficultyButtons: Record<BotDifficulty, HTMLButtonElement> = {
  easy: byId("bot-easy"), normal: byId("bot-normal"), hard: byId("bot-hard")
};
const shopOverlay = byId<HTMLElement>("shop-overlay");
const shopGrid = byId("shop-grid");
const shopOwnership = byId<HTMLSelectElement>("shop-ownership");
const shopEmpty = byId("shop-empty");
shopOwnership.addEventListener("change", renderShop);
const shopCategories = byId("shop-categories");
const shopProfile=document.createElement("div");shopProfile.className="shop-profile-identity";shopCategories.before(shopProfile);
const shopFamilies=document.createElement("nav");shopFamilies.id="shop-families";shopFamilies.className="shop-categories";shopFamilies.setAttribute("aria-label","Cosmetic game family");shopCategories.before(shopFamilies);
const shopNote = byId<HTMLElement>("shop-note");
const shopHomeButton = byId<HTMLButtonElement>("shop-home");
const passOverlay = byId<HTMLElement>("pass-overlay");
const passChapters=document.createElement("nav");passChapters.className="pass-chapters shop-categories";passChapters.setAttribute("aria-label","Planet Pass chapters");byId("pass-track").before(passChapters);
for(let chapter=0;chapter<5;chapter++){const button=document.createElement("button");button.type="button";button.textContent=`${chapter*10+1}–${chapter*10+10}`;button.addEventListener("click",()=>byId("pass-track").querySelector<HTMLElement>(`[data-level="${chapter*10+1}"]`)?.scrollIntoView({block:"nearest",inline:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));passChapters.append(button);}
const leaderboard = byId<HTMLElement>("match-leaderboard");
const leaderboardList = byId("leaderboard-list");
const majorCallout = byId("major-callout");
const warpTransition = byId("warp-transition");
const emoteWheel = byId<HTMLElement>("emote-wheel");
const familyPlanetfallButton = byId<HTMLButtonElement>("family-planetfall");
const familyBrButton = byId<HTMLButtonElement>("family-br");
const brReadyButton = byId<HTMLButtonElement>("br-ready-button");
const brStartButton = byId<HTMLButtonElement>("br-start-button");
const brPlayerTarget = byId<HTMLSelectElement>("br-player-target");
const brFillBots = byId<HTMLInputElement>("br-fill-bots");
const brTeamList = byId("br-team-list");
const brMapOverlay = byId<HTMLElement>("br-map-overlay");
const brInventoryOverlay = byId<HTMLElement>("br-inventory-overlay");
const brQuickPlay = byId<HTMLElement>("br-quick-play");
const brQuickPlayers = byId<HTMLSelectElement>("br-quick-players");
const brQuickDifficulty = byId<HTMLSelectElement>("br-quick-difficulty");
const brQuickStart = byId<HTMLButtonElement>("br-quick-start");
const brQuickCancel = byId<HTMLButtonElement>("br-quick-cancel");
let shopCategory: CosmeticCategory = "suit";
let shopFamilyFilter:GameFamily|"all"="all";
const cosmeticFamilyLabels:Record<GameFamily,string>={planetfall:"PLANETFALL","battle-royale":"PLANETROYALE","planet-run":"PLANETRUN","planet-gun":"PLANETGUN"};
let releaseShopPreviews = () => {};
let releasePassPreviews = () => {};
createButton.disabled = true; soloButton.disabled = true; joinButton.disabled = true; settingsOpenButton.disabled = true; shopHomeButton.disabled = true;
nameInput.value = nameInput.value || localStorage.getItem("planetfall:name") || "";

const prefersReducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let settings = parseStoredSettings(localStorage.getItem(SETTINGS_STORAGE_KEY), prefersReducedMotion);
const settledResults = new Map<string, GameFamily>();

const account = new AccountClient({
  leaveRoom,
  clearRoom:()=>{
    settledResults.clear();
    if(currentCode||joining)clearMembership();
    else {releaseShopPreviews();releasePassPreviews();}
    shopProfile.replaceChildren();
    shopGrid.replaceChildren();
    byId("shop-balance").textContent="0";
    byId("pass-track").replaceChildren();
    for(const id of ["pass-level","lobby-level","br-lobby-level"])byId(id).textContent="LEVEL 1";
    byId("pass-xp-copy").textContent=`0 / ${sessionXpRequired(1)} XP`;
    byId("pass-xp-meter").style.width="0%";
  },
  render:()=>{
    byId("account-home-status").textContent=account.signedIn?"Signed in":"Guest";
    if(!shopOverlay.hidden)renderShop();
    if(!passOverlay.hidden)renderPass();
  },
  applyPreferences:applyAccountPreferences,
  guestControls:()=>readPortableControls(settings),
  cosmeticName:()=>{const id=getGuestProfile()?.equippedCosmetics.suit;return id?SHOP_CATALOG.find(item=>item.id===id)?.name??"Standard suit":undefined;},
  overlay:open=>{
    if(open)document.exitPointerLock?.();
    settingsOverlay.inert=open;
    captureUi(Boolean(activeOverlay()));
    if(open)focusFirst(account.panel.root);
  },
  notify:toast,
});
const socket = createGameSocket(()=>account.credentials(), offlineServerUrl);
account.attach(socket);
const globalLeaderboard=createGlobalLeaderboardController(socket,open=>captureUi(open||Boolean(activeOverlay())));
const social=createSocialPanel(socket,{
  capture:open=>captureUi(open||Boolean(activeOverlay())),
  canOpen:()=>!activeOverlay()&&!offlineGame,
  join:(code,family)=>{codeInput.value=code;joinOrCreate("join",family);}
});
const homePresence=offlineGame ? null : createHomePresence(socket,byId("home-online-count"));
homePresence?.setVisible(true);
byId("ui").append(globalLeaderboard.root);
const globalLeaderboardButton=byId("leaderboard-home");
globalLeaderboardButton.addEventListener("click",()=>{
  if(!offlineGame&&currentScreen==="home"&&!activeOverlay())globalLeaderboard.open(nameInput.value,globalLeaderboardButton);
});
byId("ui").append(account.panel.root);
let pgKitFocus:HTMLElement|null=null;
const pgKits=createPgKitEditor({
  storage:account.preferences.storage,
  getFinish:()=>pgRoom?.players.find(player=>player.id===playerId)?.equippedCosmetics["weapon-skin"]??getGuestProfile()?.equippedCosmetics["weapon-skin"],
  onApply:loadout=>{socket.emit("pg:loadout",loadout);pgUi.renderKit(loadout);},
  onOpen:()=>{document.exitPointerLock?.();captureUi(true);},
  onClose:()=>{captureUi(Boolean(activeOverlay()));if(pgKitFocus?.isConnected)pgKitFocus.focus();pgKitFocus=null;}
});
byId("ui").append(pgKits.root);
function openPgKits():void{if(currentFamily!=="planet-gun"||(pgRoom?.configuration.mode??"deathmatch")!=="deathmatch")return;pgKitFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;pgKits.open(currentScreen==="pgLobby"?"lobby":"game");}
const { PlanetfallGame } = await import("./game");
const game = new PlanetfallGame(canvas);
const autoQuality = new AutoQualityController({
  maxTextureSize: game.renderer.capabilities.maxTextureSize,
  maxSamples: game.renderer.capabilities.maxSamples,
  devicePixelRatio,
  deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory
}, settings.graphicsQuality);
const runtimeSettings = () => ({ ...settings, graphicsQuality: autoQuality.quality });
game.setSettings(runtimeSettings());

type BrGame = import("./modes/battle-royale/br-game").BattleRoyaleGame;
let pgGame:import("./modes/planet-gun/pg-game").PlanetGunGame|null=null;
let pgRoom:PgRoomView|null=null,pendingPgSnapshot:PgSnapshot|null=null;
let pgLoading:Promise<void>|null=null;
let prGame: import("./modes/planet-run/pr-game").PlanetRunGame|null=null;
let prRoom:PrRoomView|null=null;
let pendingPrSnapshot:PrSnapshot|null=null;
const raceAudio=new RaceAudio();
let prGameLoading:Promise<void>|null=null;
let brGame: BrGame | null = null;
let brGamePromise: Promise<BrGame> | null = null;
let brRoom: BrRoomView | null = null;
let selectedFamily: GameFamily = "planetfall";
let selectedClassicBrandMode: GameMode = "classic";
let selectedPgBrandMode: string | null = null;
let currentFamily: GameFamily = "planetfall";
let pendingBrLoot: BrLootState[] = [];
let pendingBrCrates: BrCrateState[] = [];

let room: RoomView | null = null;
let playerId = "";
let currentCode = "";
let currentName = "";
let joining = false;
let leaving = false;
let membershipGeneration = 0;
let countdownTimer = 0;
let countdownNumber = -1;
let announcedWinner: string | null | undefined;
let hintTimer = 0;
let controlsTimer = 0;
let modifierRevealTimer = 0;
let majorCalloutTimer = 0;
let currentScreen: keyof typeof screens = "home";
let settingsReturn: "pause" | "screen" = "screen";
const indicatorNodes = new Map<string, HTMLElement>();
const leaderboardNodes = new Map<string, HTMLElement>();
let leaderboardExpanded = false;
let lastMinuteCue = 0;
let brInventoryMarkup = "";
let brTeammateMarkup = "";
let lastBrMapRenderAt = 0;
let lastBrHudPlayer: BrPlayerState | null = null;
let lastBrStormStage:BrRoomView["storm"]["stage"]|null=null;
let lastBrStormPhase=-1;
let lastBrOutsideVoid=false;
let nextBrVoidCueAt=0;
let brEventTimer=0;
const brMiniTeammates = new Map<string, HTMLElement>();

await game.init();
const runLesson=new PrFirstJump();
const playerGuide=createPlayerGuide();
let experienceFocus:HTMLElement|null=null;
let quickTimer:ReturnType<typeof setInterval>|undefined;
const experienceView=createExperienceView(document,{
  cancel:()=>void leaveRoom(),
  startBots:()=>void socket.timeout(5000).emitWithAck("quick:bots").then(result=>{if(!result.ok)toast(result.error);},()=>toast("Couldn't start the match. Try again.")),
  replayRun:()=>{runLesson.reset();playerGuide.reset("planet-run");playerGuide.close();},
  closeGuide:()=>playerGuide.close(),dismissHint:()=>playerGuide.dismissHint(),skipGuide:()=>playerGuide.skipFamily(playerGuide.getState().family),
  enableGuide:()=>playerGuide.setEnabled(!playerGuide.getState().enabled),selectGuideFamily:family=>playerGuide.open(family),closeCareer:closeCareer,
}, offlineGame);
byId("ui").append(experienceView.guideRoot,experienceView.careerRoot,experienceView.hintRoot,experienceView.firstActionRoot);
byId("mode-selector").before(experienceView.quickRoot);
let guideWasOpen=false;
let guideState = playerGuide.getState();
let firstActionCaptured = false;
let classicCannonReady = false;
let brGuidePlayer: BrPlayerState | null = null;
let firstActionStage: "run-jump" | "run-success" | "cannon" | "scrap" | BrPlayerState["deployment"] | null = null;
playerGuide.subscribe(state=>{
  guideState = state;
  experienceView.renderGuide(state);
  renderFirstAction();
  if(state.open===guideWasOpen)return;guideWasOpen=state.open;
  if(state.open){experienceFocus=document.activeElement as HTMLElement;document.exitPointerLock?.();captureUi(true);focusFirst(experienceView.guideRoot);}
  else{captureUi(Boolean(activeOverlay()));experienceFocus?.focus();}
});
function renderFirstAction(refresh = false): void {
  let stage: typeof firstActionStage = null;
  if (guideState.enabled && !guideState.open && !firstActionCaptured) {
    if (currentScreen === "hud" && room?.gameMode === "classic" && room.phase === "playing" &&
        !guideState.completed.planetfall && !guideState.firstActions.planetfall && room.players.some(player => player.id === playerId && player.alive)) {
      stage = classicCannonReady ? "cannon" : "scrap";
    } else if (currentScreen === "brHud" && brMapOverlay.hidden && !guideState.completed["battle-royale"] && !guideState.firstActions["battle-royale"] &&
        brGuidePlayer?.alive && !brGuidePlayer.downed) {
      stage = brGuidePlayer.deployment;
    } else if(currentScreen==="prHud"){
      stage=runLesson.cue;
    }
  }
  if (!refresh && firstActionStage === stage) return;
  firstActionStage = stage;
  const method = game.getInputMethod();
  const deploy = () => isTouchPlaying()?"Deploy":inputLabel("jump", method, "battle-royale");
  const pickup = () => isTouchPlaying()?"Use":inputLabel("interact", method, "battle-royale");
  const fire = () => isTouchPlaying()?"Fire":inputLabel("fire", method);
  switch (stage) {
    case "run-success": return experienceView.renderFirstAction("Nice jump!");
    case "run-jump": {
      const key = inputLabel("jump", method, "planet-run");
      return experienceView.renderFirstAction(isTouchPlaying()?"Tap Jump just before the edge.":key==="UNBOUND"?"Set Jump in Settings → Controls.":`Press ${key} just before the edge to jump.`);
    }
    case "scrap": return experienceView.renderFirstAction("Collect Scrap, then stand beside your cannon.");
    case "cannon": {
      const key = fire();
      return experienceView.renderFirstAction(key === "UNBOUND" ? "Assign a Fire control in Settings to use your cannon." :
        `Aim at a rival planet and fire with ${key === "LMB" ? "the left mouse button" : key}.`);
    }
    case "attached": {
      const key = deploy();
      return experienceView.renderFirstAction(key === "UNBOUND" ? "Choose a landing spot. The Starliner will drop you automatically." :
        `Choose a landing spot, then press ${key} to jump from the Starliner.`);
    }
    case "freefall": {
      const key = deploy();
      return experienceView.renderFirstAction(key === "UNBOUND" ? "Steer toward a district. Ion Wings will open automatically." :
        `Press ${key} to open Ion Wings early and glide farther.`);
    }
    case "chute": return experienceView.renderFirstAction("Steer toward a district and look for a building with loot.");
    case "grounded": {
      const key = pickup();
      return experienceView.renderFirstAction(key === "UNBOUND" ? "Assign an Interact control in Settings to pick up loot." :
        `Look for a weapon. Press ${key} when the pickup card appears.`);
    }
    default: return experienceView.renderFirstAction(null);
  }
}
function experienceButton(id:string,text:string,parent:HTMLElement,handler:()=>void){const b=document.createElement("button");b.id=id;b.type="button";b.className="button button-quiet";b.textContent=text;b.addEventListener("click",handler);parent.append(b);return b;}
const homeActions=byId("shop-home").parentElement!;
const resultConfirmations=new Map<HTMLElement,HTMLElement>();
let earnedAchievementNames:string[]=[];
experienceButton("help-home","HOW TO PLAY",homeActions,()=>playerGuide.open(selectedFamily));
experienceButton("career-home","CAREER",homeActions,openCareer);
for(const [family,screen] of [["planetfall",screens.lobby],["battle-royale",screens.brLobby],["planet-run",screens.prLobby],["planet-gun",screens.pgLobby]] as const){
  const nav=screen.querySelector<HTMLElement>(".lobby-hub-nav")!;
  experienceButton(`invite-${family}`,"COPY INVITE LINK",nav,()=>{
    const code=family==="planetfall"?room?.code:family==="battle-royale"?brRoom?.code:family==="planet-run"?prRoom?.code:pgRoom?.code;
    if(!code)return;
    const link=buildRoomInvite(location.origin,family,code);
    void navigator.clipboard.writeText(link).then(()=>toast("Invite link copied."),()=>toast(`Invite link: ${link}`));
  }).hidden = offlineGame;
}
for(const screen of [screens.results,screens.brResults,screens.prResults,screens.pgResults]){
  const actions=screen.querySelector<HTMLElement>(".result-actions,.br-actions,.pr-actions,.pg-actions")??screen.querySelector<HTMLElement>(".results-card,.br-results-card,.pr-panel,.pg-panel")??screen;
  const secondary=screen.querySelector<HTMLElement>(".result-secondary-actions")??actions;
  experienceButton(`career-${screen.id}`,"VIEW CAREER",secondary,openCareer);
  let confirmation=screen.querySelector<HTMLElement>("[data-results-confirmation]");
  if(!confirmation){
    confirmation=document.createElement("p");
    confirmation.className="experience-muted";
    confirmation.setAttribute("role","status");
    actions.before(confirmation);
  }
  resultConfirmations.set(screen,confirmation);
}
function renderResultsConfirmation():void {
  for(const [screen,profileRoom,family]of [[screens.results,room,"planetfall"],[screens.brResults,brRoom,"battle-royale"],[screens.prResults,prRoom,"planet-run"],[screens.pgResults,pgRoom,"planet-gun"]]as const){
    const line=resultConfirmations.get(screen)!;
    let message = "";
    if (profileRoom?.phase === "results") {
      const id = profileRoom.careerSettlementId;
      if (!id) message = family === "planet-run" ? "This run didn't qualify for rewards or Career progress." : "This match didn't count toward Career.";
      else if (settledResults.get(id) !== family) message = socket.connected ? "Waiting for save confirmation…" : "Reconnecting to confirm your progress…";
      else if (family === "planetfall" || family === "planet-run") message = "Progress saved. Match rewards and Career are up to date.";
      else message = `Progress saved.${earnedAchievementNames.length ? ` Unlocked ${earnedAchievementNames.join(", ")}.` : ""}`;
    }
    if (line.textContent !== message) line.textContent = message;
  }
}
socket.on("career:settled",({settlementId,family})=>{settledResults.set(settlementId,family);if(settledResults.size>64)settledResults.delete(settledResults.keys().next().value!);renderResultsConfirmation();});
const findAnotherMatch = experienceButton("find-another-match","Find Another Match",screens.results.querySelector<HTMLElement>(".result-actions")??screens.results,()=>{
  if (!room?.matchmaking) return;
  void leaveRoom().then(left=>{if(left){applyFamilySelection("planetfall");void findQuickMatch();}});
});
screens.results.querySelector(".result-rematch")?.after(findAnotherMatch);
findAnotherMatch.hidden = true;
experienceButton("help-pause","HOW TO PLAY",byId("pause-kits").parentElement!,()=>playerGuide.open(currentFamily));
const quickButton=experienceButton("quick-match","Quick Match",soloButton.parentElement!,()=>void findQuickMatch());
quickButton.className="button button-primary";soloButton.before(quickButton);
soloButton.classList.replace("button-primary","button-secondary");soloButton.innerHTML='<span class="button-icon" aria-hidden="true">▶</span> Play Solo';
if (offlineGame) {
  nameInput.value ||= "Pilot";
  for (const id of ["account-home", "account-settings", "leaderboard-home", "home-presence", "create-room"]) byId(id).hidden = true;
  codeInput.closest<HTMLElement>(".join-row")!.hidden = true;
  for (const element of document.querySelectorAll<HTMLElement>(".mode-room-code")) element.hidden = true;
  for (const id of ["pr-fill", "pg-fill"]) byId(id).closest<HTMLElement>("label")!.hidden = true;
  byId("br-team-mode").parentElement!.hidden = true;
  byId("br-fill-bots").closest<HTMLElement>("label")?.setAttribute("hidden", "");
  experienceButton("pass-home", "PLANET PASS", homeActions, openPass);
  const note = screens.home.querySelector<HTMLElement>(".service-note")!;
  note.hidden=false;
  note.textContent = "Play with bots. Your progress stays on this PC.";
  quickButton.hidden = true;
  soloButton.classList.replace("button-secondary", "button-primary");
}
function openCareer():void {
  const profile=getGuestProfile();if(!profile){toast("Career is unavailable while your profile connects.");return;}
  experienceFocus=document.activeElement as HTMLElement;
  experienceView.renderCareer(profile,nameInput.value.trim()||"Your pilot");experienceView.careerRoot.hidden=false;
  document.exitPointerLock?.();captureUi(true);focusFirst(experienceView.careerRoot);
}
function closeCareer():void {experienceView.careerRoot.hidden=true;captureUi(Boolean(activeOverlay()));experienceFocus?.focus();}
async function findQuickMatch():Promise<void> {
  if(offlineGame||selectedFamily!=="planetfall"||currentScreen!=="home"||joining||leaving||activeOverlay())return;
  const name=nameInput.value.trim();if(!name)return toast("Choose a pilot name first.");
  if(!socket.connected||account.changing)return toast("Still connecting. Try again in a moment.");
  joining=true;quickButton.disabled=true;quickButton.textContent="Finding a match…";
  const generation=membershipGeneration;
  try{
    const result=await socket.timeout(8000).emitWithAck("quick:join",{name});
    if(generation!==membershipGeneration)return;
    if(!result.ok){toast(result.error);return;}
    currentName=name;localStorage.setItem("planetfall:name",name);currentFamily="planetfall";playerId=result.playerId;currentCode=result.room.code;
    sessionStorage.setItem(`planetfall:${currentCode}`,result.sessionToken);game.setLocalId(playerId);applyRoom(result.room);
  }catch{toast("Couldn't start matchmaking. Reconnect and try again.");}
  finally{joining=false;quickButton.disabled=false;quickButton.textContent="Quick Match";}
}
function renderQuickMatch():void {
  const status=currentScreen==="lobby"?room?.matchmaking:undefined;
  experienceView.renderQuick(status?{...status,state:status.humans>=2?"ready":"searching",canStartBots:room?.hostId===playerId}:null);
  if(status&&quickTimer===undefined)quickTimer=setInterval(renderQuickMatch,1000);
  if(!status&&quickTimer!==undefined){clearInterval(quickTimer);quickTimer=undefined;}
}
function syncGuideContext():void {
  const family=currentScreen==="home"?selectedFamily:currentFamily;
  const phase=currentScreen==="home"?"home":family==="planet-gun"?pgRoom?.phase:family==="planet-run"?prRoom?.phase:family==="battle-royale"?brRoom?.phase:room?.phase;
  const inline=phase==="lobby"&&currentScreen!=="home";
  experienceView.hintRoot.classList.toggle("is-inline",inline);
  if(inline)screens[currentScreen].querySelector(".lobby-heading")?.after(experienceView.hintRoot);
  else if(experienceView.hintRoot.parentElement!==byId("ui"))byId("ui").append(experienceView.hintRoot);
  playerGuide.setContext({family,phase:phase??"home",inputMethod:game.getInputMethod(),...(family==="planet-gun"?{submode:pgRoom?.configuration.mode??"deathmatch"}:{})});
}
socket.on("quick:ended",message=>{if(room?.matchmaking){clearMembership();toast(message);}});
let knownAchievements=new Set(Object.keys(getGuestProfile()?.career?.achievements??{}));
socket.on("profile:ready",({profile})=>{knownAchievements=new Set(Object.keys(profile.career?.achievements??{}));});
socket.on("profile:state",profile=>{
  const unlocked:string[]=[];
  for(const id of Object.keys(profile.career?.achievements??{}))if(!knownAchievements.has(id)){knownAchievements.add(id);unlocked.push(CAREER_ACHIEVEMENTS.find(a=>a.id===id)?.name??"New milestone");}
  if(unlocked.length){earnedAchievementNames.push(...unlocked);toast(unlocked.length===1?`Achievement unlocked: ${unlocked[0]}`:`${unlocked.length} achievements unlocked!`);}
  if(!experienceView.careerRoot.hidden)experienceView.renderCareer(profile,nameInput.value.trim()||"Your pilot");
  renderResultsConfirmation();
});
addEventListener("pointerdown", () => game.audio.unlock(), { once: true, capture: true });
addEventListener("keydown", () => game.audio.unlock(), { once: true, capture: true });
if (import.meta.env.DEV) Object.defineProperty(window, "__PLANETFALL_DEBUG__", { value: () => game.debugState(), configurable: true });
showScreen("home");
if (socket.connected) setConnection("online", offlineGame ? "Offline · ready" : "Online");

socket.on("connect", () => {
  setConnection("online", offlineGame ? "Offline · ready" : "Online");
  renderResultsConfirmation();
  if(!joining){createButton.disabled=false;soloButton.disabled=false;joinButton.disabled=false;}
  if (currentCode && playerId) resumeRoom();
});
socket.on("disconnect", () => {
  createButton.disabled=true;soloButton.disabled=true;joinButton.disabled=true;
  setConnection("offline", "Connection lost. Reconnecting…");
  renderResultsConfirmation();
});
socket.io.on("reconnect_attempt", () => setConnection("", offlineGame ? "Reconnecting to the local game…" : "Reconnecting…"));
socket.on("server:error", ({ message }) => toast(message));
socket.on("room:state", (nextRoom) => applyRoom(nextRoom));
socket.on("match:snapshot", (snapshot) => {
  const accepted = game.applySnapshot(snapshot);
  if (accepted && room) {
    room.players = snapshot.players; room.planets = snapshot.planets; room.scraps = snapshot.scraps;
    room.phase = snapshot.phase; room.matchEndsAt = snapshot.matchEndsAt;
    updateHud();
    renderFirstAction();
  }
});
socket.on("match:countdown", ({ startsAt, modifier }) => {
  if (currentFamily !== "planetfall") return;
  runCountdown(startsAt);
  if (modifier) revealModifier(modifier);
});
socket.on("projectile:spawned", (projectile) => {
  game.spawnProjectile(projectile);
  if (currentScreen === "hud" && room?.gameMode === "classic" && projectile.ownerId === playerId && !projectile.fragment) {
    playerGuide.completeFirstAction("planetfall");
  }
});
socket.on("projectile:exploded", (payload) => game.explode(payload));
socket.on("scrap:collected", (payload) => {
  game.collectScrap(payload);
  if (!payload.stolen) return;
  const collector = room?.players.find((player) => player.id === payload.playerId);
  if (payload.playerId === playerId) toast(`STOLEN SCRAP +${payload.value}`);
  else if (payload.ownerId === playerId) toast(`${collector?.name ?? "An intruder"} stole your scrap`);
});
socket.on("player:launched", (payload) => game.launchPlayer(payload));
socket.on("player:landed", (payload) => {
  game.landPlayer(payload);
  const invader = room?.players.find((player) => player.id === payload.playerId);
  if (payload.intruder && payload.ownerId === playerId) toast(`${invader?.name?.toUpperCase() ?? "INTRUDER"} LANDED`);
  else if (payload.intruder && payload.playerId === playerId) toast("Enemy planet reached");
});
socket.on("player:shoved", (payload) => game.shovePlayer(payload));
socket.on("player:bumped", (payload) => game.bumpPlayer(payload));
socket.on("player:emote", (payload) => { game.playEmote(payload); showLobbyEmote(payload.playerId, payload.emote, "planetfall"); });
socket.on("player:tethered", (payload) => game.playerTethered(payload));
socket.on("social:high-five", (payload) => game.playHighFive(payload));
socket.on("structure:sabotaged", (payload) => {
  game.sabotageStructure(payload);
  const label = payload.structure === "cannon" ? "Cannon" : "Repair core";
  if (payload.playerId === playerId) toast(`${label} jammed`);
  else if (payload.ownerId === playerId) toast(`${label.toUpperCase()} JAMMED`);
});
socket.on("structure:sabotage-cancelled", ({ playerId: cancelledId }) => game.cancelSabotage(cancelledId));
socket.on("planet:damaged", ({ planetId, hit, integrity }) => { game.damagePlanet(planetId, hit, integrity); updateHud(); });
socket.on("planet:repaired", (payload) => game.repairPlanet(payload));
socket.on("utility:purchased", (payload) => {
  game.utilityPurchased(payload);
  if (payload.playerId === playerId) toast(payload.utility === "shield" ? "SHIELD ACTIVE" : payload.utility === "overcharge" ? "CANNON OVERCHARGED" : "LAUNCH BOOST READY");
});
socket.on("planet:destroyed", ({ planetId }) => game.destroyPlanet(planetId));
socket.on("match:event", (event) => appendMatchEvent(event));
socket.on("match:stat", (stats) => {
  if (!room) return;
  const index = room.matchStats.findIndex((entry) => entry.playerId === stats.playerId);
  if (index >= 0) room.matchStats[index] = stats;
  else room.matchStats.push(stats);
  renderLeaderboard();
});
socket.on("match:callout", ({ type }) => showMajorCallout(type));
socket.on("match:ended", ({ winnerId, result }) => {
  if(leaving||!room||currentFamily!=="planetfall")return;
  if (room) {
    room.matchResult = result;
    room.winStreak = result.winStreak;
    for (const crown of result.crowns) {
      const player = room.players.find((entry) => entry.id === crown.playerId);
      if (player) player.crowns = crown.crowns;
    }
    for (const reward of result.fallbucks) {
      const player = room.players.find((entry) => entry.id === reward.playerId);
      if (player) player.fallbucks = reward.balance;
    }
    for (const progress of result.progression) {
      const player = room.players.find((entry) => entry.id === progress.playerId);
      if (!player) continue;
      player.sessionLevel = progress.level;
      player.sessionXp = progress.xp;
      player.sessionTotalXp = progress.totalXp;
      player.unlockedPassRewards = [...new Set([...player.unlockedPassRewards, ...progress.rewards.map((reward) => reward.id)])];
      for (const reward of progress.rewards) {
        if (reward.cosmeticId && !player.ownedCosmetics.includes(reward.cosmeticId)) player.ownedCosmetics.push(reward.cosmeticId);
        if (reward.badge) player.lobbyBadge = reward.badge;
      }
    }
  }
  showResults(winnerId, result);
});

socket.on("br:error", ({ message }) => toast(message));
socket.on("br:room:state", (nextRoom) => { void applyBrRoom(nextRoom); });
socket.on("br:match:snapshot", (snapshot) => {
  if (leaving || !brRoom || currentFamily !== "battle-royale") return;
  if (snapshot.localPlayer.id === playerId) {
    game.audio.setRoyaleStage(royaleStage(snapshot));
    brGuidePlayer = snapshot.phase === "ship" || snapshot.phase === "combat" ? snapshot.localPlayer : null;
    // Only the server inventory confirms a weapon. Ammo, healing and failed swaps do not complete the lesson.
    if (brGuidePlayer && !guideState.firstActions["battle-royale"] &&
        brGuidePlayer.inventory.some(item => item && isBrWeapon(item.itemId))) {
      playerGuide.completeFirstAction("battle-royale");
    }
    renderFirstAction();
  }
  brGame?.applySnapshot(snapshot);
});
socket.on("br:match:countdown", () => undefined);
socket.on("br:ship:jumped", (payload) => brGame?.shipJumped(payload));
socket.on("br:loot:spawned", (loot) => { if (brGame) brGame.spawnLoot(loot); else pendingBrLoot.push(...loot); });
socket.on("br:loot:removed", ({ ids }) => brGame?.removeLoot(ids));
socket.on("br:crate:spawned", (crates) => { if (brGame) brGame.spawnCrates(crates); else pendingBrCrates.push(...crates); });
socket.on("br:crate:opened", ({ crateId, drops }) => brGame?.openCrate(crateId, drops));
socket.on("br:weapon:fired", (payload) => brGame?.weaponFired(payload));
socket.on("br:player:damaged", (payload) => brGame?.damaged(payload));
socket.on("br:player:downed", ({ playerId: targetId }) => {appendBrFeed(`${brName(targetId)} was knocked`, "#ffd84d");if(brTeammateEvent(targetId)){showBrEvent("TEAMMATE DOWN","danger");game.audio.callout(true);}});
socket.on("br:player:revived", ({ playerId: targetId, reviverId }) => appendBrFeed(`${brName(reviverId)} revived ${brName(targetId)}`, "#63ef8b"));
socket.on("br:player:eliminated", ({ playerId: targetId, attackerId, weaponId, placement }) => { brGame?.eliminated(targetId,placement); appendBrFeed(`${attackerId ? brName(attackerId) : "THE VOID"} eliminated ${brName(targetId)}${weaponId ? ` with ${BR_WEAPONS[weaponId].name}` : ""}`, "#ff6b8a");if(brTeammateEvent(targetId)){showBrEvent("TEAMMATE ELIMINATED","danger");game.audio.callout(true);} });
socket.on("br:kill-feed", () => undefined);
socket.on("br:ping", ({ playerId: sourceId, position }) => { const source = brRoom?.players.find((player) => player.id === sourceId); brGame?.showPing(source?.name ?? "Pilot", position, source?.color ?? "#70f5ff"); });
socket.on("br:emote", ({ playerId: sourceId, emote, startedAt }) => { brGame?.playEmote(sourceId, emote, startedAt);if(currentScreen==="brLobby")game.playEmote({playerId:sourceId,emote,startedAt,direction:{x:0,y:0,z:1}});showLobbyEmote(sourceId,emote,"battle-royale"); });
socket.on("br:match:ended", (result) => {if(!leaving&&brRoom&&currentFamily==="battle-royale")showBrResults(result);});

game.onInput = (input) => socket.emit("player:input", input);
game.onFire = (weapon, direction) => socket.emit("cannon:fire", { weapon, direction });
game.onRepair = () => socket.emit("repair:buy");
game.onInteract = (interaction) => socket.emit("player:interact", interaction);
game.onWeaponChange = updateWeapon;
game.onEmote = (emote,direction) => {
 if(currentFamily==="planetfall")socket.emit("player:emote",{emote,direction});
 else if(currentFamily==="battle-royale")socket.emit("br:emote",{emote,direction});
 else if(currentFamily==="planet-run")socket.emit("pr:emote",{emote});
};
game.onEmoteMenu = (open, selected) => {
  emoteWheel.hidden = !open;
  byId("emote-name").textContent = selected.toUpperCase();
  emoteWheel.querySelector("kbd")!.textContent = inputLabel("emote", game.getInputMethod());
};
game.onPrompt = (text, aiming, label, kind = "idle", progress = 0) => {
  const cannonReady = kind === "weapon";
  if (classicCannonReady !== cannonReady) {
    classicCannonReady = cannonReady;
    renderFirstAction();
  }
  contextCopy.textContent = text;
  contextPrompt.hidden = !text;
  contextPrompt.dataset.kind = kind;
  contextProgress.style.width = `${text ? Math.round(progress * 100) : 0}%`;
  trajectoryLabel.style.opacity = aiming ? "1" : "0";
  if (label) trajectoryLabel.textContent = label;
};
game.onIndicators = (indicators) => {
  const active = new Set(indicators.map((indicator) => indicator.id));
  for (const [id, node] of indicatorNodes) if (!active.has(id)) { node.remove(); indicatorNodes.delete(id); }
  for (const indicator of indicators) {
    let node = indicatorNodes.get(indicator.id);
    if (!node) {
      node = document.createElement("div"); node.className = "edge-indicator"; node.innerHTML = "<i></i><b></b>";
      edgeRegion.append(node); indicatorNodes.set(indicator.id, node);
    }
    node.classList.toggle("danger", Boolean(indicator.danger));
    node.style.left = `${indicator.x}px`; node.style.top = `${indicator.y}px`;
    node.style.setProperty("--indicator-color", indicator.color);
    node.style.setProperty("--indicator-angle", `${indicator.angle}deg`);
    node.querySelector("b")!.textContent = indicator.label;
  }
};
game.onHint = (id, text) => showHint(id, text);
game.onInputMethod = (method) => renderInputUi(method);
game.onMenuNavigate = (action) => navigateUi(action);
game.onPauseRequest = () => togglePause();
game.onLeaderboard = (expanded) => {
  leaderboardExpanded = expanded;
  leaderboard.classList.toggle("expanded", expanded);
};

settingsOpenButton.addEventListener("click", () => openSettings("screen"));
for(const id of ["account-home","account-settings"])byId(id).addEventListener("click",()=>account.open());
settingsCloseButton.addEventListener("click", closeSettings);
pauseButton.addEventListener("click", () => togglePause(true));
resumeButton.addEventListener("click", closePause);
pauseSettingsButton.addEventListener("click", () => openSettings("pause"));
pauseLeaveButton.addEventListener("click", () => void leaveRoom());
for (const control of [mouseSensitivity, controllerSensitivity, invertY, musicVolume, sfxVolume, cameraShake, graphicsQuality]) {
  control.addEventListener("input", updateSettingsFromUi);
  control.addEventListener("change", updateSettingsFromUi);
}
hydrateSettings();
renderInputUi(game.getInputMethod());

familyPlanetfallButton.addEventListener("click", () => requestFamilySelection("planetfall"));
familyBrButton.addEventListener("click", () => requestFamilySelection("battle-royale"));
byId("family-pg").addEventListener("click",()=>requestFamilySelection("planet-gun"));
byId("family-pr").addEventListener("click",()=>requestFamilySelection("planet-run"));

createButton.addEventListener("click", () => joinOrCreate("create"));
soloButton.addEventListener("click", () => selectedFamily === "battle-royale" ? openBrQuickPlay() : joinOrCreate("solo"));
joinButton.addEventListener("click", () => joinOrCreate("join"));
brQuickStart.addEventListener("click", () => {
  // The confirm control can be activated while gamepad focus is still the
  // active UI method. Restoring focus to the first home card here lets the
  // same Enter/A key-up activate PLANETFALL underneath the closing dialog.
  // Keep focus parked on the disappearing confirmation control and pin the
  // requested family for the synchronous room-create decision.
  closeBrQuickPlay(false);
  joinOrCreate("solo", "battle-royale");
});
brQuickCancel.addEventListener("click", () => closeBrQuickPlay());
codeInput.addEventListener("input", () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6); });
codeInput.addEventListener("keydown", (event) => { if (event.key === "Enter") joinOrCreate("join"); });
nameInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  if (offlineGame) soloButton.click();
  else joinOrCreate(codeInput.value ? "join" : "create");
});
readyButton.addEventListener("click", () => {
  const me = room?.players.find((p) => p.id === playerId);
  if (me) { game.audio.click(); socket.emit("room:ready", { ready: !me.ready }); }
});
startButton.addEventListener("click", () => {
  game.audio.click();
  warpTransition.classList.add("active");
  window.setTimeout(() => warpTransition.classList.remove("active"), 1050);
  window.setTimeout(() => socket.emit("match:start"), 380);
});
addBotButton.addEventListener("click", () => { game.audio.click(); socket.emit("room:bot:add"); });
modeClassicButton.addEventListener("click", () => setGameMode("classic"));
modeChaosButton.addEventListener("click", () => setGameMode("chaos"));
for (const [difficulty, button] of Object.entries(botDifficultyButtons) as [BotDifficulty, HTMLButtonElement][]) {
  button.addEventListener("click", () => {
    if (room?.hostId === playerId && room.phase === "lobby") socket.emit("room:bot:difficulty", { difficulty });
  });
}
byId("shop-lobby").addEventListener("click", openShop);
byId("shop-results").addEventListener("click", openShop);
shopHomeButton.addEventListener("click", openShop);
byId("shop-close").addEventListener("click", closeShop);
byId("pass-lobby").addEventListener("click", openPass);
byId("pass-results").addEventListener("click", openPass);
byId("pass-close").addEventListener("click", closePass);
byId("settings-lobby").addEventListener("click", () => openSettings("screen"));
addEventListener("keydown", (event) => {
  if(social.root.open)return;
  if(event.key==="Enter"&&!textInputOwnsBindings(event.target)&&document.pointerLockElement&&social.enabled()){event.preventDefault();social.open();return;}
  if(event.key==="Escape"&&(!experienceView.guideRoot.hidden||!experienceView.careerRoot.hidden)){
    event.preventDefault();game.consumeUiCancel();if(!experienceView.guideRoot.hidden)playerGuide.close();else closeCareer();return;
  }
  if((!experienceView.guideRoot.hidden||!experienceView.careerRoot.hidden)&&event.key!=="Tab")return;
  if(!globalLeaderboard.root.hidden){
    if(event.key==="Escape"){event.preventDefault();game.consumeUiCancel();globalLeaderboard.close();return;}
    if(event.key!=="Tab"||event.defaultPrevented)return;
  }
  const escape=event.code==="Escape",menuToggle=matchesControlKey(event,"buyMenu"),pause=escape||matchesControlKey(event,"pause");
  if(escape&&!account.panel.root.hidden){event.preventDefault();game.consumeUiCancel();account.close();return;}
  if(!account.panel.root.hidden&&event.key!=="Tab")return;
  if(!escape&&textInputOwnsBindings(event.target))return;
  if(event.repeat&&event.code!=="Tab")return;
  if((escape||menuToggle)&&pgStrikeBuy.visible){event.preventDefault();if(escape)game.consumeUiCancel();pgStrikeBuy.close();return;}
  if((escape||menuToggle)&&pgCharacterSelection.visible){event.preventDefault();if(escape)game.consumeUiCancel();pgCharacterSelection.close();return;}
  if((escape||menuToggle)&&pgModeUi.menuOpen){event.preventDefault();if(escape)game.consumeUiCancel();pgModeUi.setMenuOpen(false);return;}
  if(event.key==="Escape"&&!pgKits.root.hidden){event.preventDefault();if(event.key==="Escape")game.consumeUiCancel();pgKits.close();return;}
  if((escape||matchesControlKey(event,"camera"))&&pgSiegeFeed.visible&&activeOverlay()===pgSiegeFeed.root){event.preventDefault();if(escape)game.consumeUiCancel();pgSiegeFeed.exit();return;}
  if(pause&&(currentFamily==="planet-run"&&currentScreen==="prHud"||currentFamily==="planet-gun"&&currentScreen==="pgHud")){
    event.preventDefault();if(escape)game.consumeUiCancel();togglePause();return;
  }
  if (event.key === "Escape" && !brQuickPlay.hidden) { event.preventDefault();if(event.key==="Escape")game.consumeUiCancel(); closeBrQuickPlay(); return; }
  if(matchesControlKey(event,"scoreboard")&&currentScreen==="pgHud"&&(!activeOverlay()||pgUi.scoreboardVisible)){event.preventDefault();setPgScoreboard(!pgUi.scoreboardVisible);return;}
  if(event.key!=="Tab")return;
  const overlay=activeOverlay();
  if(overlay){
    const focusable=focusableElements(overlay);if(!focusable.length)return;
    event.preventDefault();const current=focusable.indexOf(document.activeElement as HTMLElement);
    const next=event.shiftKey?(current<=0?focusable.length-1:current-1):(current<0||current===focusable.length-1?0:current+1);
    focusable[next].focus();return;
  }
});
copyButton.addEventListener("click", async () => {
  if (!room) return;
  try { await navigator.clipboard.writeText(room.code); toast("Room code copied!"); }
  catch { toast(`Room code: ${room.code}`); }
});
byId("weapon-button").addEventListener("click", () => {
  game.weapon = WEAPON_ORDER[(WEAPON_ORDER.indexOf(game.weapon) + 1) % WEAPON_ORDER.length];
  updateWeapon(game.weapon); game.audio.click();
});
byId("rematch-button").addEventListener("click", () => { socket.emit("match:rematch"); game.audio.click(); });
byId("leave-button").addEventListener("click", () => void leaveRoom());
byId("leave-lobby").addEventListener("click", () => void leaveRoom());
byId("br-leave-lobby").addEventListener("click", () => void leaveRoom());
brReadyButton.addEventListener("click", () => {
  const me = brRoom?.players.find((player) => player.id === playerId); if (me) socket.emit("br:room:ready", { ready: !me.ready });
});
brStartButton.addEventListener("click", () => socket.emit("br:match:start"));
for (const button of byId("br-team-mode").querySelectorAll<HTMLButtonElement>("button[data-team]")) button.addEventListener("click", () => configureBr({ teamMode: button.dataset.team as BrTeamMode }));
brPlayerTarget.addEventListener("change", () => configureBr({ targetPlayers: Number(brPlayerTarget.value) as 10 | 20 | 40 }));
brFillBots.addEventListener("change", () => configureBr({ fillBots: brFillBots.checked }));
for (const button of byId("br-bot-difficulty").querySelectorAll<HTMLButtonElement>("button[data-difficulty]")) button.addEventListener("click", () => configureBr({ botDifficulty: button.dataset.difficulty as BotDifficulty }));
byId("br-copy-code").addEventListener("click", () => copyRoomCode(brRoom?.code));
byId("br-shop-lobby").addEventListener("click", openShop);
byId("br-pass-lobby").addEventListener("click", openPass);
byId("br-settings-lobby").addEventListener("click", () => openSettings("screen"));
byId("br-map-button").addEventListener("click", () => toggleBrMap(true));
byId("br-map-close").addEventListener("click", () => toggleBrMap(false));
byId("br-inventory-close").addEventListener("click", () => toggleBrInventory(false));
byId("br-inventory-panel-slots").addEventListener("click", (event) => {
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>("button[data-slot]");
  if(!button)return;
  const slot=Number(button.dataset.slot);
  if(!Number.isInteger(slot)||slot<0||slot>=5)return;
  if(button.dataset.action==="drop")socket.emit("br:inventory:drop",{slot});
  else socket.emit("br:inventory:select",{slot});
});
byId("br-return-lobby").addEventListener("click", () => socket.emit("br:match:return"));
byId("br-shop-results").addEventListener("click", openShop);
byId("br-leave").addEventListener("click", () => void leaveRoom());
byId("br-elimination-quit").addEventListener("click", () => void leaveRoom());
familyPlanetfallButton.disabled = false; familyBrButton.disabled = false; byId<HTMLButtonElement>("family-pr").disabled=false;byId<HTMLButtonElement>("family-pg").disabled=false;
settingsOpenButton.disabled = false; shopHomeButton.disabled = false;

function requestFamilySelection(family:GameFamily):void {
  if(currentScreen!=="home"||activeOverlay()||joining||leaving)return;
  applyFamilySelection(family);
}
function applyFamilySelection(family: GameFamily): void {
  selectedFamily = family;
  renderHomeBranding();
  if(currentScreen==="home"&&!room&&!brRoom&&!prRoom&&!pgRoom)currentFamily=family;
  game.setHomeFamily(family);
  quickButton.hidden=offlineGame||family!=="planetfall";
  soloButton.classList.toggle("button-primary",offlineGame||family!=="planetfall");soloButton.classList.toggle("button-secondary",!offlineGame&&family==="planetfall");
  familyPlanetfallButton.classList.toggle("selected", family === "planetfall"); familyBrButton.classList.toggle("selected", family === "battle-royale");
  byId("home-intro").textContent = family === "planetfall" ? "Last planet standing wins." : "Drop onto Orbital Isle and outlast the competition.";
  soloButton.innerHTML = '<span class="button-icon" aria-hidden="true">▶</span> Play Solo';
  createButton.textContent = "Create Room";
  byId("family-pr").classList.toggle("selected",family==="planet-run");
  if(family==="planet-run"){
    byId("home-intro").textContent="Make it through the rounds and take the crown.";
  }
  byId("family-pg").classList.toggle("selected",family==="planet-gun");
  if(family==="planet-gun")byId("home-intro").textContent="Fight in Nova Block or take on a survival run.";
  renderInputUi(game.getInputMethod());
}

function renderHomeBranding(): void {
  const status=MODE_DEVELOPMENT[selectedFamily];
  modeWarning.root.hidden=!status.warning;
  modeWarning.title.textContent=status.name+" in development";
  modeWarning.stage.textContent=status.stage.toUpperCase();
  const mode = selectedFamily === "planet-gun" ? selectedPgBrandMode ?? account.preferences.storage.getItem(PG_MODE_PREFERENCE_KEY) ?? "deathmatch"
    : selectedFamily === "planetfall" ? selectedClassicBrandMode : undefined;
  applyModeBranding(screens.home, byId("logo-title"), selectedFamily, mode);
}

function openBrQuickPlay(): void {
  if (joining) return;
  if (!nameInput.value.trim()) return toast("Choose a pilot name first.");
  brQuickPlay.hidden = false;
  game.audio.unlock(); game.audio.click(); focusFirst(brQuickPlay);
}

function closeBrQuickPlay(restoreFocus = true): void {
  if (brQuickPlay.hidden) return;
  brQuickPlay.hidden = true; game.audio.click();
  if (restoreFocus) focusFirst(screens.home);
}

async function copyRoomCode(code?: string): Promise<void> {
  if (!code) return;
  try { await navigator.clipboard.writeText(code); toast("Room code copied!"); } catch { toast(`Room code: ${code}`); }
}

async function leaveRoom(): Promise<boolean> {
  if(leaving||joining)return false;
  if(!currentCode)return true;
  if(!socket.connected){toast("Reconnect before leaving the room.");return false;}
  leaving=true;
  membershipGeneration++;
  captureUi(true);
  try {
    const result=await socket.timeout(5000).emitWithAck("room:leave",{code:currentCode});
    if(!result.ok)throw new Error(result.error);
    clearMembership();
    return true;
  } catch(error) {
    toast(error instanceof Error?error.message:"Could not leave. Please try again.");
    captureUi(Boolean(activeOverlay()));
    return false;
  } finally {leaving=false;}
}

function clearMembership():void {
  experienceView.careerRoot.hidden=true;playerGuide.close();
  pgCharacterSelection.close(false);pgStrikeBuy.close(false);pgSiegeFeed.update();
  membershipGeneration++;
  joining=false;
  const code=currentCode,family=currentFamily;
  sessionStorage.removeItem(family === "planet-gun" ? `planetfall:pg:${code}` : family === "planet-run" ? `planetfall:pr:${code}` : family === "battle-royale" ? `planetfall:br:${code}` : `planetfall:${code}`);
  currentCode = ""; playerId = ""; room = null; brRoom = null; prRoom=null;pendingPrSnapshot=null;runLesson.reset();
  pgGame?.deactivate();pgGame?.reset();pgRoom=null;pendingPgSnapshot=null;setPgScoreboard(false);
  prGame?.deactivate();prGame?.reset();
  pendingBrLoot = []; pendingBrCrates = [];
  brGame?.deactivate(); brGame?.reset(); game.clearRoom();
  for (const overlay of [brQuickPlay, brInventoryOverlay, brMapOverlay, shopOverlay, passOverlay, settingsOverlay, pauseOverlay, emoteWheel]) overlay.hidden = true;
  releaseShopPreviews(); releasePassPreviews();
  for (const timer of [hintTimer, controlsTimer, modifierRevealTimer, majorCalloutTimer, brEventTimer]) clearTimeout(timer);
  clearInterval(countdownTimer); countdownTimer = 0; countdownNumber = -1;
  eventFeed.replaceChildren(); byId("br-kill-feed").replaceChildren();
  byId("br-event-banner").hidden = true; byId("br-void-warning").hidden = true;
  byId("br-elimination-summary").hidden = true; byId("br-altitude").hidden = true;
  for (const node of brMiniTeammates.values()) node.remove(); brMiniTeammates.clear();
  brInventoryMarkup = ""; brTeammateMarkup = ""; lastBrHudPlayer = null;
  lastBrStormStage = null; lastBrStormPhase = -1; lastBrOutsideVoid = false; nextBrVoidCueAt = 0;
  announcedWinner = undefined; lastMinuteCue = 0; leaderboardExpanded = false;
  leaderboard.classList.remove("visible", "expanded"); controlHelp.classList.remove("visible");
  game.audio.setUrgency(0); currentFamily = selectedFamily;
  game.setHomeFamily(selectedFamily); game.setActive(true); game.setMode("home");
  captureUi(Boolean(activeOverlay())); showScreen("home"); focusFirst(activeOverlay()??screens.home);
}


function joinOrCreate(kind: "create" | "join" | "solo", family = selectedFamily): void {
  if (joining || leaving || !socket.connected || (offlineGame && kind !== "solo")) return;
  if(account.changing){toast("Still connecting. Try again in a moment.");return;}
  const name = nameInput.value.trim();
  const code = codeInput.value.trim().toUpperCase();
  // Quick-play room creation is asynchronous. Capture the confirmed choices
  // now instead of reading a hidden/re-focused dialog after the server reply.
  const brQuickConfig = family === "battle-royale" && kind === "solo" ? {
    targetPlayers: Number(brQuickPlayers.value) as 10 | 20 | 40,
    botDifficulty: brQuickDifficulty.value as BotDifficulty
  } : null;
  if (!name) return toast("Choose a pilot name first.");
  if (kind === "join" && code.length !== 6) return toast("Enter the six-character room code.");
  game.audio.unlock(); game.audio.click();
  localStorage.setItem("planetfall:name", name);
  currentName = name;
  joining = true;
  createButton.disabled = true; soloButton.disabled = true; joinButton.disabled = true;
  if(family==="planet-gun"){
    const done=(result:import("@planetfall/shared").PgJoinResult)=>{
      joining=false;createButton.disabled=false;soloButton.disabled=false;joinButton.disabled=false;
      if(!result.ok)return toast(result.error);
      currentFamily="planet-gun";playerId=result.playerId;currentCode=result.room.code;
      sessionStorage.setItem(`planetfall:pg:${currentCode}`,result.sessionToken);applyPgRoom(result.room);if(kind!=="join"){const mode=account.preferences.storage.getItem(PG_MODE_PREFERENCE_KEY);if(mode&&["deathmatch","planetstrike","planetwatch","planetsiege","planetzombies"].includes(mode))socket.emit("pg:room:configure",{mode:mode as import("@planetfall/shared").PgModeId});}
      // A live rejoin preserves the server's current/queued equipment. Sending
      // the saved kit here would queue it again just because the page rejoined.
      if(result.room.phase==="lobby")socket.emit("pg:loadout",pgKits.selected());
      if(kind==="solo"&&!offlineGame)socket.emit("pg:match:quick-start");
    };
    if(kind==="join")socket.emit("pg:room:join",{code,name,sessionToken:sessionStorage.getItem(`planetfall:pg:${code}`)??undefined},done);
    else socket.emit("pg:room:create",{name},done);
    return;
  }
  if(family==="planet-run"){
    const done=(result:import("@planetfall/shared").PrJoinResult)=>{
      joining=false;createButton.disabled=false;soloButton.disabled=false;joinButton.disabled=false;
      if(!result.ok)return toast(result.error);
      currentFamily="planet-run";playerId=result.playerId;currentCode=result.room.code;
      sessionStorage.setItem(`planetfall:pr:${currentCode}`,result.sessionToken);applyPrRoom(result.room);
      if(kind==="solo"&&!offlineGame)socket.emit("pr:match:quick-start");
    };
    if(kind==="join")socket.emit("pr:room:join",{code,name,sessionToken:sessionStorage.getItem(`planetfall:pr:${code}`)??undefined},done);
    else socket.emit("pr:room:create",{name},done);
    return;
  }
  if (family === "battle-royale") {
    const doneBr = (result: BrJoinResult) => {
      joining = false; createButton.disabled = false; soloButton.disabled = false; joinButton.disabled = false;
      if (!result.ok) return toast(result.error);
      currentFamily = "battle-royale"; playerId = result.playerId; currentCode = result.room.code; brRoom = result.room;
      sessionStorage.setItem(`planetfall:br:${currentCode}`, result.sessionToken);
      void applyBrRoom(result.room);
      if (brQuickConfig) socket.emit("br:match:quick-start", brQuickConfig);
    };
    if (kind === "join") socket.emit("br:room:join", { code, name, sessionToken: sessionStorage.getItem(`planetfall:br:${code}`) ?? undefined }, doneBr);
    else socket.emit("br:room:create", { name }, doneBr);
    return;
  }
  const done = (result: JoinResult) => {
    joining = false; createButton.disabled = false; soloButton.disabled = false; joinButton.disabled = false;
    if (!result.ok) return toast(result.error);
    currentFamily = "planetfall"; playerId = result.playerId; currentCode = result.room.code;
    sessionStorage.setItem(`planetfall:${currentCode}`, result.sessionToken);
    game.setLocalId(playerId);
    applyRoom(result.room);
    if (offlineGame) {
      for (let bot = 0; bot < 3; bot++) socket.emit("room:bot:add");
      socket.emit("room:ready", { ready: true });
    }
  };
  if (offlineGame) socket.emit("room:create", { name }, done);
  else if (kind === "solo") socket.emit("room:solo", { name }, done);
  else if (kind === "create") socket.emit("room:create", { name }, done);
  else socket.emit("room:join", { code, name, sessionToken: sessionStorage.getItem(`planetfall:${code}`) ?? undefined }, done);
}

function resumeRoom(): void {
  if (leaving) return;
  const generation = membershipGeneration;
  if(currentFamily==="planet-gun"){
    socket.emit("pg:room:join",{code:currentCode,name:currentName,sessionToken:sessionStorage.getItem(`planetfall:pg:${currentCode}`)??undefined},result=>{
      if(generation!==membershipGeneration||leaving)return;
      if(!result.ok){toast(result.error);currentCode="";playerId="";pgRoom=null;pgGame?.deactivate();pgGame?.reset();game.setActive(true);game.setMode("home");showScreen("home");return;}
      playerId=result.playerId;applyPgRoom(result.room);
    });return;
  }
  if(currentFamily==="planet-run"){
    socket.emit("pr:room:join",{code:currentCode,name:currentName,sessionToken:sessionStorage.getItem(`planetfall:pr:${currentCode}`)??undefined},result=>{
      if(generation!==membershipGeneration||leaving)return;
      if(!result.ok){toast(result.error);currentCode="";playerId="";prRoom=null;prGame?.deactivate();prGame?.reset();game.setActive(true);game.setMode("home");showScreen("home");return;}
      playerId=result.playerId;applyPrRoom(result.room);
    });return;
  }
  if (currentFamily === "battle-royale") {
    const sessionToken = sessionStorage.getItem(`planetfall:br:${currentCode}`) ?? undefined;
    socket.emit("br:room:join", { code: currentCode, name: currentName, sessionToken }, (result) => {
      if (generation !== membershipGeneration || leaving) return;
      if (!result.ok) {
        toast("Room closed.");
        currentCode = ""; playerId = ""; brRoom = null; currentFamily = "planetfall";
        brGame?.deactivate(); brGame?.reset(); showBrMap(false);
        showScreen("home"); game.setActive(true); game.setMode("home");
        return;
      }
      playerId = result.playerId; void applyBrRoom(result.room);
    });
    return;
  }
  const sessionToken = sessionStorage.getItem(`planetfall:${currentCode}`) ?? undefined;
  socket.emit("room:join", { code: currentCode, name: currentName, sessionToken }, (result) => {
    if (generation !== membershipGeneration || leaving) return;
    if (!result.ok) {
      toast("Room closed.");
      currentCode = ""; playerId = ""; room = null; showScreen("home"); game.setMode("home");
      return;
    }
    playerId = result.playerId; game.setLocalId(playerId); applyRoom(result.room);
  });
}

function applyRoom(nextRoom: RoomView): void {
  if (leaving || nextRoom.code !== currentCode || !playerId) return;
  const previousPhase = room?.phase;
  currentFamily = "planetfall";
  brGame?.deactivate();
  showBrMap(false);
  game.setActive(true);
  room = nextRoom;
  game.setRoom(nextRoom);
  if (nextRoom.phase === "lobby") {
    announcedWinner = undefined;
    lastMinuteCue = 0;
    game.audio.setUrgency(0);
    if (previousPhase !== "lobby") { game.resetVisualEffects(); eventFeed.replaceChildren(); }
    showScreen("lobby");game.setHomeFamily("planetfall");syncLobbyPresentation("planetfall",nextRoom.players,nextRoom.hostId);game.setMode("lobby");renderLobby();
    if (!shopOverlay.hidden) renderShop();
    if (!passOverlay.hidden) renderPass();
  } else if (nextRoom.phase === "countdown" || nextRoom.phase === "playing" || nextRoom.phase === "overtime") {
    showScreen("hud"); game.setMode("match"); updateHud();
    if (nextRoom.phase === "countdown" && nextRoom.countdownEndsAt && previousPhase !== "countdown") runCountdown(nextRoom.countdownEndsAt);
  } else if (nextRoom.phase === "results") {
    game.audio.setUrgency(0);
    showResults(nextRoom.winnerId, nextRoom.matchResult);
    if (!shopOverlay.hidden) renderShop();
    if (!passOverlay.hidden) renderPass();
  }
}

async function ensureBrGame(nextRoom: BrRoomView): Promise<BrGame | null> {
  const generation = membershipGeneration;
  const expectedPlayer = playerId;
  if (!brGamePromise) brGamePromise = import("./modes/battle-royale/br-game").then(({ BattleRoyaleGame }) => {
    const instance = new BattleRoyaleGame(canvas, game.renderer, game.getInputController(), game.audio, runtimeSettings());
    instance.onInput = (input) => socket.emit("br:player:input", input);
    instance.onJumpShip = () => socket.emit("br:player:jump");
    instance.onDeploy = () => socket.emit("br:player:deploy");
    instance.onToggleVehicle = () => socket.emit("br:vehicle:toggle");
    instance.onFire = (origin, direction, clientTime) => socket.emit("br:weapon:fire", { origin, direction, clientTime });
    instance.onReload = () => socket.emit("br:weapon:reload");
    instance.onUseItem = () => socket.emit("br:item:use");
    instance.onPickup = (lootId, replaceSlot) => {const rarity=instance.lootRarityFor(lootId),membership=membershipGeneration;socket.emit("br:inventory:pickup", { lootId, replaceSlot }, (result) => {
      if (membership !== membershipGeneration || leaving) return;
      if (result.ok) {game.audio.brLoot();if(rarity==="prototype"||rarity==="singularity"){game.audio.pickup();toast(`${rarity.toUpperCase()} EQUIPMENT ACQUIRED`);}}
      else { game.audio.denied(); toast(result.error ?? "Pickup failed."); }
    });};
    instance.onOpenCrate = (crateId) => socket.emit("br:crate:open", { crateId });
    instance.onSelectSlot = (slot) => socket.emit("br:inventory:select", { slot });
    instance.onRevive = (targetId, active) => socket.emit("br:revive", { targetId, active });
    instance.onSpectateCycle = (direction) => socket.emit("br:spectate:cycle", { direction });
    instance.onPing = (position) => socket.emit("br:ping", { type: "location", position });
    instance.onEmote = (emote, direction) => socket.emit("br:emote", { emote, direction });
    instance.onHud = renderBrHud;
    instance.onInputMethod = renderInputUi;
    instance.onPause = () => togglePause();
    instance.onMap = (visible) => showBrMap(visible);
    instance.onInventory = () => toggleBrInventory(Boolean(brInventoryOverlay.hidden));
    instance.onMenuNavigate = navigateUi;
    brGame = instance;
    if (import.meta.env.DEV) {
      Object.defineProperty(window, "__PLANETFALL_BR_DEBUG__", { value: () => instance.debugState(), configurable: true });
      Object.defineProperty(window, "__PLANETFALL_BR_VIEW__", { value: (poiId: string | null) => instance.setDebugView(poiId), configurable: true });
    }
    return instance;
  });
  const instance = await brGamePromise;
  if (leaving || generation !== membershipGeneration || brRoom !== nextRoom || currentFamily !== "battle-royale" || playerId !== expectedPlayer) return null;
  if(nextRoom.phase==="lobby"){
    // The existing canonical overview supplies the ready-room background.
    // Preparing gameplay assets must not keep a second full world rendering
    // behind lobby controls; countdown takes ownership below.
    instance.deactivate();
    return instance;
  }
  game.setActive(false);
  instance.activate(nextRoom, playerId);
  instance.setUiCaptured(Boolean(activeOverlay()));
  if (pendingBrLoot.length) { instance.spawnLoot(pendingBrLoot); pendingBrLoot = []; }
  if (pendingBrCrates.length) { instance.spawnCrates(pendingBrCrates); pendingBrCrates = []; }
  return instance;
}

async function applyBrRoom(nextRoom: BrRoomView): Promise<void> {
  if (leaving || nextRoom.code !== currentCode || !playerId) return;
  const previousBrPhase = brRoom?.phase;
  brRoom = nextRoom; currentFamily = "battle-royale";
  modifierReveal.classList.remove("visible"); countdown.textContent = ""; leaderboard.classList.remove("visible");
  renderInputUi(brGame?.getInputMethod() ?? game.getInputMethod());
  if (nextRoom.phase === "lobby") {
    if (brGame && previousBrPhase && previousBrPhase !== "lobby") brGame.reset(); pendingBrLoot = []; pendingBrCrates = []; byId("br-kill-feed").replaceChildren(); brInventoryMarkup = ""; brTeammateMarkup = "";lastBrHudPlayer=null;lastBrStormStage=null;lastBrStormPhase=-1;lastBrOutsideVoid=false;nextBrVoidCueAt=0;byId("br-void-warning").hidden=true;byId("br-event-banner").hidden=true;for (const node of brMiniTeammates.values()) node.remove(); brMiniTeammates.clear(); game.setActive(false); showScreen("brLobby");
    brGame?.deactivate();game.setHomeFamily("battle-royale");syncLobbyPresentation("battle-royale",nextRoom.players,nextRoom.hostId);game.setMode("lobby");game.setActive(true);
    // The room is already authoritative. Its code, roster and controls must
    // not wait for a large renderer import/initialization to finish.
    renderBrLobby();
    if (!shopOverlay.hidden) renderShop(); if (!passOverlay.hidden) renderPass();
    const instance = await ensureBrGame(nextRoom);
    instance?.setRoom(nextRoom);
    return;
  }
  if (nextRoom.phase === "results") { const instance = await ensureBrGame(nextRoom); if (!instance) return; instance.setRoom(nextRoom); if (nextRoom.matchResult) showBrResults(nextRoom.matchResult); return; }
  // The BR module is loaded asynchronously. Prime the visible count strip
  // from the authoritative room view before revealing the HUD so a configured
  // 10/20-player quick match never flashes the markup's 40-player default.
  byId("br-players-remaining").textContent = `${nextRoom.playersRemaining} PLAYERS`;
  byId("br-teams-remaining").textContent = `${nextRoom.teamsRemaining} TEAMS`;
  const stormReadout = brStormReadout(nextRoom.phase, nextRoom.storm, Date.now());
  byId("br-storm-copy").textContent = stormReadout.label;
  byId("br-storm-timer").textContent = stormReadout.time;
  const localPlayer = nextRoom.players.find((player) => player.id === playerId);
  if (localPlayer) {
    byId("br-hp").textContent = String(Math.ceil(localPlayer.hp));
    byId("br-shield").textContent = String(Math.ceil(localPlayer.shield));
    byId<HTMLElement>("br-hp-meter").style.width = `${Math.max(0, Math.min(100, localPlayer.hp))}%`;
    byId<HTMLElement>("br-shield-meter").style.width = `${Math.max(0, Math.min(100, localPlayer.shield))}%`;
    brInventoryMarkup = brInventoryMarkupFor(localPlayer);
    byId("br-inventory").innerHTML = brInventoryMarkup;
    const mini = byId("br-minimap");
    const span = 110;
    updateBrMinimapArt(mini, localPlayer.position.x, localPlayer.position.z, span);
    const miniStorm = mini.querySelector<HTMLElement>(".br-mini-storm")!;
    miniStorm.style.left = `${50 + (nextRoom.storm.center.x - localPlayer.position.x) / span * 50}%`;
    miniStorm.style.top = `${50 + (nextRoom.storm.center.z - localPlayer.position.z) / span * 50}%`;
    miniStorm.style.width = miniStorm.style.height = `${nextRoom.storm.radius / span * 100}%`;
  }
  showScreen("brHud");
  const instance = await ensureBrGame(nextRoom); instance?.setRoom(nextRoom);
}

function renderBrLobby(): void {
  if (!brRoom) return;
  byId("br-lobby-code").textContent = brRoom.code;
  const isHost = brRoom.hostId === playerId;
  byId("br-team-mode").querySelectorAll<HTMLButtonElement>("button[data-team]").forEach((button) => { button.classList.toggle("selected", button.dataset.team === brRoom!.teamMode); button.disabled = !isHost; });
  byId("br-bot-difficulty").querySelectorAll<HTMLButtonElement>("button[data-difficulty]").forEach((button) => { button.classList.toggle("selected", button.dataset.difficulty === brRoom!.botDifficulty); button.disabled = !isHost; });
  brPlayerTarget.value = String(brRoom.targetPlayers); brPlayerTarget.disabled = !isHost; brFillBots.checked = brRoom.fillBots; brFillBots.disabled = !isHost;
  brTeamList.replaceChildren(...brRoom.teams.map((team, index) => {
    const card = document.createElement("article"); card.className = "br-team"; card.style.setProperty("--team-color", ["#70f5ff", "#ff6b8a", "#ffd84d", "#9d7bff"][index % 4]);
    const members = team.playerIds.map((id) => brRoom!.players.find((player) => player.id === id)).filter(Boolean);
    const heading=document.createElement("header");heading.innerHTML=`<span>CREW ${index+1}</span><small>${members.length} PILOT${members.length===1?"":"S"}</small>`;card.append(heading);
    for(const player of members){const row=createLobbyRosterRow(document,{...player!,localId:playerId,hostId:brRoom!.hostId});row.classList.add("br-member");card.append(row);}
    return card;
  }));
  const me = brRoom.players.find((player) => player.id === playerId); brReadyButton.textContent = me?.ready ? "Ready ✓" : "Ready"; brStartButton.hidden = !isHost;
  byId("br-lobby-fallbucks").textContent = String(me?.fallbucks ?? 0); byId("br-lobby-level").textContent = `LEVEL ${me?.sessionLevel ?? 1}`;
  brStartButton.disabled = !brRoom.players.filter((player) => !player.isBot && player.connected).every((player) => player.ready);
  byId("br-lobby-hint").textContent = `${brRoom.players.length} / ${brRoom.targetPlayers} joined${brRoom.fillBots ? " · bots fill on start" : ""}`;
}

function configureBr(payload: { teamMode?: BrTeamMode; targetPlayers?: 10 | 20 | 40; fillBots?: boolean; botDifficulty?: BotDifficulty }): void {
  if (brRoom?.hostId === playerId && brRoom.phase === "lobby") socket.emit("br:room:configure", payload);
}

function renderBrHud(state: import("./modes/battle-royale/br-game").BrHudState): void {
  const { player } = state;
  lastBrHudPlayer=player;
  const hud=byId("br-hud");const eliminated=!player.alive&&state.phase==="combat";hud.classList.toggle("eliminated",eliminated);
  const eliminationSummary=byId("br-elimination-summary");eliminationSummary.hidden=!eliminated;
  if(eliminated){
    byId("br-elimination-placement").textContent=`${ordinal(player.placement??Math.min(40,state.playersRemaining+1))} PLACE`;
    byId("br-elimination-kills").textContent=String(player.kills);byId("br-elimination-damage").textContent=String(Math.round(player.damageDealt));byId("br-elimination-revives").textContent=String(player.revives);
    const target=state.spectatorTarget;byId("br-spectating-name").textContent=target?`SPECTATING ${target.name.toUpperCase()} · ${target.kills} ELIMS`:"SPECTATING NEXT PILOT";byId("br-spectating-name").style.color=target?.color??"#70f5ff";
  }
  byId("br-players-remaining").textContent = `${state.playersRemaining} PLAYERS`; byId("br-teams-remaining").textContent = `${state.teamsRemaining} TEAMS`; byId("br-elims").textContent = `${player.kills} ELIMS`;
  byId("br-hp").textContent = String(Math.ceil(player.hp)); byId("br-shield").textContent = String(Math.ceil(player.shield)); byId<HTMLElement>("br-hp-meter").style.width = `${player.hp}%`; byId<HTMLElement>("br-shield-meter").style.width = `${player.shield}%`;
  const stormReadout=brStormReadout(state.phase,state.storm,Date.now());byId("br-storm-timer").textContent=stormReadout.time;byId("br-storm-copy").textContent=stormReadout.label;
  const nowWall=Date.now();
  const outsideVoid=state.phase==="combat"&&player.alive&&Math.hypot(player.position.x-state.storm.center.x,player.position.z-state.storm.center.z)>state.storm.radius;
  const voidWarning=byId("br-void-warning");voidWarning.hidden=!outsideVoid;byId("br-void-damage").textContent=`${state.storm.damagePerSecond} HP / SEC`;
  voidWarning.classList.toggle("urgent",state.storm.damagePerSecond>=5);
  if(outsideVoid&&!lastBrOutsideVoid){showBrEvent("IN THE VOID","danger");game.audio.brVoid(state.storm.damagePerSecond>=5);nextBrVoidCueAt=nowWall+8000;}
  else if(outsideVoid&&nowWall>=nextBrVoidCueAt){game.audio.brVoid(state.storm.damagePerSecond>=5);nextBrVoidCueAt=nowWall+8000;}
  if(state.phase==="combat"&&lastBrStormStage!==null&&state.storm.stage!==lastBrStormStage){if(state.storm.stage==="closing"){showBrEvent(state.storm.phaseIndex>=4?"FINAL VOID CLOSING":"VOID CLOSING",state.storm.phaseIndex>=4?"danger":"storm");game.audio.brEvent(state.storm.phaseIndex>=4?"final":"closing");}else if(state.storm.stage==="waiting"){showBrEvent("SAFE ZONE UPDATED","safe");game.audio.brEvent("safe");}}
  if(state.phase==="combat"&&lastBrStormPhase>=0&&state.storm.phaseIndex>lastBrStormPhase&&state.storm.phaseIndex>=4){showBrEvent("FINAL ZONE","danger");game.audio.brEvent("final");}
  lastBrOutsideVoid=outsideVoid;lastBrStormStage=state.storm.stage;lastBrStormPhase=state.storm.phaseIndex;
  const altitude=byId("br-altitude");altitude.hidden=!state.dropAltitude;
  if(state.dropAltitude){const drop=state.dropAltitude;byId("br-altitude-state").textContent=drop.deployment==="chute"?"ION WINGS":"FREEFALL";byId("br-altitude-value").textContent=`${Math.round(drop.meters)}m`;byId("br-altitude-speed").textContent=`↓ ${Math.round(Math.abs(Math.min(0,drop.verticalSpeed)))} m/s`;byId<HTMLElement>("br-altitude-marker").style.bottom=`${Math.max(2,Math.min(96,drop.meters/Math.max(1,BR_BALANCE.shipHeight)*94))}%`;byId<HTMLElement>("br-altitude-deploy").style.bottom=`${Math.max(2,Math.min(96,BR_BALANCE.autoDeployHeight/Math.max(1,BR_BALANCE.shipHeight)*94))}%`;}
  const autoJump=byId("br-auto-jump");const autoJumpSeconds=brRoom?.ship&&player.deployment==="attached"?Math.ceil((brRoom.ship.autoJumpAt-Date.now())/1000):0;
  autoJump.hidden=autoJumpSeconds<1||autoJumpSeconds>3;if(!autoJump.hidden)autoJump.textContent=`AUTO-JUMP IN ${autoJumpSeconds}`;
  const mini = byId("br-minimap"); const miniStorm = mini.querySelector<HTMLElement>(".br-mini-storm")!; const span = 110; updateBrMinimapArt(mini,player.position.x,player.position.z,span); miniStorm.style.left = `${50 + (state.storm.center.x - player.position.x) / span * 50}%`; miniStorm.style.top = `${50 + (state.storm.center.z - player.position.z) / span * 50}%`; miniStorm.style.width = `${state.storm.radius / span * 100}%`; miniStorm.style.height = miniStorm.style.width;
  const teamMembers = brPresentedTeammates(state.teamMode, player, state.players);
  byId("br-map-legend").textContent=state.teamMode==="solo"?"YOU · SAFE ZONE":"YOU · TEAM · SAFE ZONE";
  const teammates = teamMembers.filter((entry) => entry.alive);
  const activeMiniIds = new Set(teammates.map((entry) => entry.id));
  for (const [id, node] of brMiniTeammates) if (!activeMiniIds.has(id)) { node.remove(); brMiniTeammates.delete(id); }
  for (const teammate of teammates) {
    let node = brMiniTeammates.get(teammate.id);
    if (!node) { node = document.createElement("i"); node.className = "br-mini-teammate"; mini.append(node); brMiniTeammates.set(teammate.id, node); }
    node.style.left = `${Math.max(4, Math.min(96, 50 + (teammate.position.x - player.position.x) / span * 50))}%`;
    node.style.top = `${Math.max(4, Math.min(96, 50 + (teammate.position.z - player.position.z) / span * 50))}%`;
    node.style.setProperty("--mate-color", teammate.color);
  }
  // Pointer capture still happens on a canvas click, but it is a browser
  // implementation detail—not a persistent gameplay objective. Showing it
  // through freefall, landing and combat obscured real interaction prompts.
  // The elimination panel already owns spectator instructions and exit. Keep
  // the transient action strip from duplicating those controls underneath it.
  const contextText=brContextPromptFor({prompt:state.prompt,hasLootTarget:Boolean(state.targetedLoot),eliminated});
  const contextAmount=contextText ? Math.max(state.reloadProgress,state.useProgress,state.reviveProgress) : 0;
  brContextPrompt.dataset.kind="action";brContextCopy.textContent=contextText;brContextPrompt.hidden=!contextText;brContextProgress.style.width=`${contextAmount*100}%`;
  const inventory = byId("br-inventory"); const nextInventoryMarkup = brInventoryMarkupFor(player);
  if (nextInventoryMarkup !== brInventoryMarkup) { brInventoryMarkup = nextInventoryMarkup; inventory.innerHTML = nextInventoryMarkup; }
  renderBrLootCard(state.targetedLoot,player);
  if(!brInventoryOverlay.hidden)renderBrInventoryPanel(player);
  const nextTeammateMarkup = teamMembers.map((mate) => { const status=brTeammateStatus(mate);return `<div class="br-teammate ${status}" style="--mate-color:${mate.color}"><i></i><b>${escapeHtml(mate.name)}</b><span>${status.toUpperCase()}</span><label>HP<em style="--value:${Math.max(0,mate.hp)}%"></em></label><label>SHIELD<em style="--value:${Math.max(0,mate.shield)}%"></em></label></div>`; }).join("");
  if (nextTeammateMarkup !== brTeammateMarkup) { brTeammateMarkup = nextTeammateMarkup; const teamHud=byId("br-team-hud");teamHud.innerHTML=nextTeammateMarkup;teamHud.hidden=state.teamMode==="solo"||teamMembers.length===0; }
  const now = performance.now(); if (!brMapOverlay.hidden && now - lastBrMapRenderAt > 120) { lastBrMapRenderAt = now; renderBrMap(player); }
}

function showBrResults(result: BrMatchResult): void {
  const entering = currentScreen !== "brResults";
  showScreen("brResults"); brRoom && (brRoom.matchResult = result);
  const me = result.players.find((entry) => entry.playerId === playerId); const won = me?.placement === 1;
  if (entering && me) game.audio.result(won);
  byId("br-results-title").textContent = won ? "VICTORY!" : "ELIMINATED"; byId("br-placement").textContent = `${ordinal(me?.placement ?? result.players.length)} PLACE`;
  const stats = [[me?.kills ?? 0, "ELIMINATIONS"], [Math.round(me?.damage ?? 0), "DAMAGE"], [me?.revives ?? 0, "REVIVES"], [`+${me?.xp ?? 0}`, "XP"], [`+${me?.fallbucks ?? 0}`, "FALLBUCKS"]] as const;
  byId("br-results-stats").innerHTML = stats.map(([value, label]) => `<div class="br-result-stat"><b>${value}</b><span>${label}</span></div>`).join("");
  const humans = brRoom?.players.filter((player) => !player.isBot && player.connected).length ?? 1;
  const votes = brRoom?.returnVotes.length ?? 0;
  byId<HTMLButtonElement>("br-return-lobby").textContent = brRoom?.returnVotes.includes(playerId) ? `${votes} / ${humans} READY` : "RETURN TO LOBBY";
  byId<HTMLButtonElement>("br-return-lobby").disabled = Boolean(brRoom?.returnVotes.includes(playerId));
}

function appendBrFeed(message: string, color: string): void { if(currentScreen!=="brHud")return;const row = document.createElement("div"); row.className = "br-feed-row"; row.style.setProperty("--feed-color", color); row.textContent = message; byId("br-kill-feed").prepend(row); while (byId("br-kill-feed").children.length > 4) byId("br-kill-feed").lastElementChild?.remove(); setTimeout(() => row.remove(), 5200); }
function showBrEvent(message:string,tone:"safe"|"storm"|"danger"):void{if(currentScreen!=="brHud")return;const banner=byId("br-event-banner");banner.textContent=message;banner.dataset.tone=tone;banner.hidden=false;banner.classList.remove("visible");void banner.offsetWidth;banner.classList.add("visible");clearTimeout(brEventTimer);brEventTimer=window.setTimeout(()=>{banner.classList.remove("visible");banner.hidden=true;},2400);}
function brName(id: string): string { return brRoom?.players.find((player) => player.id === id)?.name ?? "A pilot"; }
function brTeammateEvent(id:string):boolean{const me=brRoom?.players.find(player=>player.id===playerId),target=brRoom?.players.find(player=>player.id===id);return Boolean(me&&target&&target.id!==me.id&&target.teamId===me.teamId);}
function ordinal(value: number): string { const mod100 = value % 100; return `${value}${mod100 >= 11 && mod100 <= 13 ? "TH" : value % 10 === 1 ? "ST" : value % 10 === 2 ? "ND" : value % 10 === 3 ? "RD" : "TH"}`; }

function brInventoryMarkupFor(player: BrPlayerState): string {
  return player.inventory.map((item, index) => {
    const color = item ? BR_RARITIES[item.rarity].color : "#56617f";
    const name = item ? brItemName(item.itemId) : "EMPTY";
    const ammo = item && isBrWeapon(item.itemId) ? item.itemId === "energy-saber" ? "∞" : item.itemId==="prism-beam"?`${player.weaponStatus?.instanceId===item.instanceId?Math.round(player.weaponStatus.heat):0}% HEAT · ${item.magazine} CELLS`:item.itemId==="vortex-cannon"&&player.weaponStatus?.instanceId===item.instanceId&&player.weaponStatus.chargeStartedAt?`CHARGE ${Math.round((player.weaponStatus.chargeProgress??0)*100)}%`:`${item.magazine} / ${BR_WEAPONS[item.itemId].ammo ? player.ammo[BR_WEAPONS[item.itemId].ammo!] : 0}` : item ? `×${item.count}` : "";
    const art = item ? brItemIconSvg(item.itemId) : '<span class="br-empty-slot" aria-hidden="true">+</span>';
    return `<div class="br-slot${index === player.selectedSlot ? " selected" : ""}" style="--slot-color:${color}"><span class="br-slot-key">${index+1}</span><span class="br-slot-art">${art}</span><b>${name}</b><small>${ammo}</small></div>`;
  }).join("");
}


function brLootArtId(loot:BrLootState):BrItemArtId|null{return loot.itemId??(loot.ammoType?`ammo-${loot.ammoType}`:null);}
function brLootName(loot:BrLootState):string{return loot.itemId?brItemName(loot.itemId):loot.ammoType?`${loot.ammoType.toUpperCase()} CELLS`:"UNKNOWN LOOT";}
function brLootDescription(loot:BrLootState):string{
  if(loot.ammoType)return `AMMO · ×${loot.count}`;
  if(!loot.itemId)return `×${loot.count}`;
  return brItemDescription(loot.itemId,loot.rarity);
}
function renderBrLootCard(loot:BrLootState|null,player:BrPlayerState):void{
  const card=byId("br-loot-card");card.hidden=!loot;if(!loot)return;
  const artId=brLootArtId(loot);const rarity=loot.rarity.toUpperCase();
  card.style.setProperty("--loot-rarity",BR_RARITIES[loot.rarity].color);
  const disposition=brPickupDisposition(player.inventory,player.ammo,loot);
  const action=disposition==="swap"?"SWAP HELD":"PICK UP";
  const binding=mouseButtonIcon(inputLabel("interact",game.getInputMethod(),"battle-royale"));
  card.innerHTML=`<span class="br-loot-art">${artId?brItemIconSvg(artId):""}</span><div><small>${rarity} · ${action}</small><strong>${escapeHtml(brLootName(loot))}</strong><p>${escapeHtml(brLootDescription(loot))}</p></div><kbd>${binding}</kbd>`;
}
let brInventoryPanelMarkup="";
function renderBrInventoryPanel(player:BrPlayerState):void{
  const markup=player.inventory.map((item,index)=>{
    const color=item?BR_RARITIES[item.rarity].color:"#56617f";
    const ammo=item&&isBrWeapon(item.itemId)?item.itemId==="energy-saber"?"No ammo required":`${item.magazine} loaded · ${BR_WEAPONS[item.itemId].ammo?player.ammo[BR_WEAPONS[item.itemId].ammo!]:0} reserve`:item?`${item.count} carried`:"Available slot";
    return `<article class="br-inventory-panel-slot${index===player.selectedSlot?" selected":""}" style="--slot-color:${color}"><span>${item?brItemIconSvg(item.itemId):'<i aria-hidden="true">+</i>'}</span><div><small>SLOT ${index+1}${item?` · ${item.rarity.toUpperCase()}`:""}</small><strong>${item?escapeHtml(brItemName(item.itemId)):"EMPTY"}</strong><p>${ammo}</p></div><button type="button" data-slot="${index}" data-action="equip" ${item?"":"disabled"}>EQUIP</button><button type="button" data-slot="${index}" data-action="drop" ${item?"":"disabled"}>DROP</button></article>`;
  }).join("");
  // Keep buttons attached across movement snapshots so an ordinary press and
  // release can complete. Replace rows only when their displayed data changes.
  if(markup!==brInventoryPanelMarkup){byId("br-inventory-panel-slots").innerHTML=markup;brInventoryPanelMarkup=markup;}
}
function toggleBrInventory(visible:boolean):void{
  if(currentScreen!=="brHud")visible=false;
  if(visible&&!brMapOverlay.hidden)toggleBrMap(false);
  brInventoryOverlay.hidden=!visible;captureUi(visible);game.audio.brEvent("inventory");
  if(visible){if(lastBrHudPlayer)renderBrInventoryPanel(lastBrHudPlayer);focusFirst(brInventoryOverlay);}else focusFirst(screens[currentScreen]);
}

function showBrMap(visible: boolean): void {
  brMapOverlay.hidden = !visible;
  renderFirstAction();
  if (visible) {
    const me = brRoom?.players.find((player) => player.id === playerId);
    if (me) renderBrMap(me);
    focusFirst(brMapOverlay);
  } else focusFirst(screens[currentScreen]);
}
function toggleBrMap(visible: boolean): void { if(visible&&!brInventoryOverlay.hidden)toggleBrInventory(false);brGame?.setMapVisible(visible); showBrMap(visible); }
function renderBrMap(player: BrRoomView["players"][number]): void {
  updateBrTacticalMap(byId("br-map-canvas"),player,brRoom,brRoom?brPresentedTeammates(brRoom.teamMode,player,brRoom.players).filter(entry=>entry.alive):[]);
}

function renderLobby(): void {
  if (!room) return;
  byId("invite-planetfall").hidden=offlineGame||Boolean(room.matchmaking);
  renderQuickMatch();
  syncGuideContext();
  selectedClassicBrandMode = room.gameMode;
  applyModeBranding(screens.lobby, byId("lobby-title"), "planetfall", room.gameMode);
  byId("lobby-code").textContent = room.code;
  playerList.replaceChildren(...room.players.map((player) => {
    const row=createLobbyRosterRow(document,{...player,localId:playerId,hostId:room!.hostId});row.classList.add("player-row");
    const details=document.createElement("small");details.textContent=player.isBot?"BOT":[player.connected?"":"RECONNECTING",player.lobbyBadge].filter(Boolean).join(" · ");if(details.textContent)row.append(details);
    if(player.crowns>0){const crowns=document.createElement("span");crowns.className="crown-count";crowns.title="Session Crowns";crowns.textContent=`♛ ${player.crowns}`;row.append(crowns);}
    if(!player.isBot){const level=document.createElement("span");level.className="crown-count";level.title="Session Level";level.textContent=`LV ${player.sessionLevel}`;row.append(level);}
    if(player.isBot&&room!.hostId===playerId){const remove=document.createElement("button");remove.className="remove-bot";remove.setAttribute("aria-label","Remove "+player.name);remove.textContent="×";row.append(remove);}
    row.querySelector<HTMLButtonElement>(".remove-bot")?.addEventListener("click", () => socket.emit("room:bot:remove", { botId: player.id }));
    return row;
  }));
  const me = room.players.find((p) => p.id === playerId);
  readyButton.textContent = me?.ready ? "Ready ✓" : "Ready";
  startButton.hidden = room.hostId !== playerId;
  addBotButton.hidden = room.hostId !== playerId || room.players.length >= BALANCE.maxPlayers || Boolean(room.matchmaking);
  const waitingForReconnect = room.players.some((player) => !player.connected);
  startButton.toggleAttribute("disabled", waitingForReconnect || room.players.filter((p) => p.connected).length < BALANCE.minPlayers || !room.players.filter((p) => p.connected).every((p) => p.ready));
  byId("lobby-hint").textContent = waitingForReconnect ? "Waiting for player to reconnect" : room.players.length < 2 ? "Waiting for players" : room.hostId === playerId ? "Start when everyone is ready" : "Waiting for host";
  const isHost = room.hostId === playerId;
  modeClassicButton.disabled = !isHost;
  modeChaosButton.disabled = !isHost || Boolean(room.matchmaking);
  modeClassicButton.classList.toggle("selected", room.gameMode === "classic");
  modeChaosButton.classList.toggle("selected", room.gameMode === "chaos");
  document.body.dataset.gameMode = room.gameMode;
  for (const [difficulty, button] of Object.entries(botDifficultyButtons) as [BotDifficulty, HTMLButtonElement][]) {
    button.classList.toggle("selected", room.botDifficulty === difficulty);
    button.disabled = !isHost;
  }
  byId("lobby-fallbucks").textContent = String(me?.fallbucks ?? 0);
  byId("lobby-level").textContent = `LEVEL ${me?.sessionLevel ?? 1}`;
  byId("lobby-emote-hint").querySelector("kbd")!.textContent = inputLabel("emote", game.getInputMethod());
}

function updateHud(): void {
  if (!room) return;
  const me = room.players.find((p) => p.id === playerId);
  const planet = me ? room.planets.find((p) => p.id === me.planetId) : undefined;
  const integrity = Math.round((planet?.integrity ?? 0) / Math.max(1, room.rules.maxIntegrity) * 100);
  byId("health-value").textContent = String(integrity);
  const meter = byId<HTMLElement>("health-meter");
  meter.closest(".health-block")?.classList.toggle("danger", integrity <= 25);
  meter.style.width = `${integrity}%`;
  meter.style.background = integrity <= 25 ? "linear-gradient(90deg,#ff415d,#ff9b4d)" : integrity <= 50 ? "linear-gradient(90deg,#ff9b4d,#ffdc4f)" : "linear-gradient(90deg,#43e899,#70f5ff)";
  byId("scrap-value").textContent = String(me?.scrap ?? 0);
  const modifier = room.activeModifier;
  modifierChip.hidden = !modifier;
  if (modifier) modifierChip.querySelector("span")!.textContent = CHAOS_COPY[modifier].title;
  const remaining = room.phase === "countdown" ? BALANCE.matchMs : Math.max(0, (room.matchEndsAt ?? Date.now()) - Date.now());
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  const timer = byId("timer");
  timer.textContent = room.phase === "overtime" ? `OT ${minutes}:${seconds.toString().padStart(2, "0")}` : `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  const activePlay = room.phase === "playing" || room.phase === "overtime";
  timer.classList.toggle("final-minute", activePlay && remaining <= 60000);
  timer.classList.toggle("final-thirty", activePlay && remaining <= 30000);
  const urgency = activePlay && remaining <= 30000 ? 2 : activePlay && remaining <= 60000 ? 1 : 0;
  if (urgency !== lastMinuteCue) {
    lastMinuteCue = urgency;
    game.audio.setUrgency(urgency);
    if (urgency > 0) showMajorCallout(urgency === 2 ? "final-thirty" : "final-minute");
  }
  renderLeaderboard();
  updateWeapon(game.weapon);
}

function renderLeaderboard(): void {
  if (!room) return;
  const active = new Set(room.players.map((player) => player.id));
  for (const [id, node] of leaderboardNodes) if (!active.has(id)) { node.remove(); leaderboardNodes.delete(id); }
  for (const player of room.players) {
    let node = leaderboardNodes.get(player.id);
    if (!node) {
      node = document.createElement("div");
      node.className = "leader-row";
      node.innerHTML = '<i></i><span class="leader-name"></span><span class="leader-integrity"><b></b><i></i></span><span class="leader-scrap"></span><small class="leader-extra"></small>';
      leaderboardNodes.set(player.id, node);
    }
    const planet = room.planets.find((candidate) => candidate.id === player.planetId);
    const percent = Math.round((planet?.integrity ?? 0) / Math.max(1, room.rules.maxIntegrity) * 100);
    const stats = room.matchStats.find((entry) => entry.playerId === player.id);
    node.style.setProperty("--player-color", player.color);
    node.style.setProperty("--integrity", `${Math.max(0, percent)}%`);
    node.classList.toggle("local", player.id === playerId);
    node.classList.toggle("dead", !player.alive);
    node.classList.toggle("critical", player.alive && percent <= 25);
    node.querySelector(".leader-name")!.innerHTML = `${escapeHtml(player.name)}${player.isBot ? ' <b class="bot-badge">BOT</b>' : ""}`;
    node.querySelector(".leader-integrity b")!.textContent = player.alive ? `${percent}%` : "OUT";
    node.querySelector(".leader-scrap")!.textContent = player.alive ? `◇ ${player.scrap}` : "DESTROYED";
    node.querySelector(".leader-extra")!.textContent = `LV ${player.sessionLevel} · ♛ ${player.crowns} · ${Math.round(stats?.damageDealt ?? 0)} DMG · ${stats?.stolenScrap ?? 0} STOLEN`;
  }
  leaderboardList.replaceChildren(...room.players.map((player) => leaderboardNodes.get(player.id)!));
  leaderboard.classList.toggle("expanded", leaderboardExpanded);
}

function updateWeapon(weapon: WeaponType): void {
  const config = BALANCE.weapons[weapon];
  byId("weapon-name").textContent = WEAPON_COPY[weapon].name;
  byId("weapon-cost").textContent = `${config.cost} scrap`;
  trajectoryLabel.textContent = `${WEAPON_COPY[weapon].name} · ${config.cost} SCRAP`;
  const icon = byId("weapon-button").querySelector("i")!;
  const color = weapon === "rocket" ? "#ff6b8a" : weapon === "asteroid" ? "#b67cff" : weapon === "cluster" ? "#ffdc4f" : "#70f5ff";
  icon.setAttribute("style", `width:${weapon === "rocket" ? 25 : 26}px;height:${weapon === "rocket" ? 10 : 26}px;border-radius:${weapon === "cluster" ? "50%" : "40% 55% 45% 50%"};background:${color};box-shadow:0 0 12px ${color}`);
}

function runCountdown(startsAt: number): void {
  clearInterval(countdownTimer);
  countdownNumber = -1;
  showScreen("hud"); game.setMode("match");
  const tick = () => {
    const remaining = startsAt - Date.now();
    const value = remaining <= 0 ? 0 : Math.max(1, Math.ceil(remaining / 1000));
    countdown.textContent = value === 0 ? "GO!" : String(value);
    if (value !== countdownNumber) { countdownNumber = value; game.audio.countdown(value); }
    if (remaining <= -650) { countdown.textContent = ""; clearInterval(countdownTimer); }
  };
  tick(); countdownTimer = window.setInterval(tick, 80);
}

function revealModifier(modifier: ChaosModifier): void {
  const copy = CHAOS_COPY[modifier];
  modifierReveal.querySelector("b")!.textContent = copy.title;
  modifierReveal.querySelector("span")!.textContent = copy.description;
  modifierReveal.classList.remove("visible");
  void modifierReveal.offsetWidth;
  modifierReveal.classList.add("visible");
  game.audio.chaos();
  clearTimeout(modifierRevealTimer);modifierRevealTimer=window.setTimeout(() => modifierReveal.classList.remove("visible"),2350);
}

function showResults(winnerId: string | null, result: MatchResult | null = room?.matchResult ?? null): void {
  if (!room) return;
  room.winnerId = winnerId; room.phase = "results";
  showScreen("results"); game.setMode("results");
  const winner = room.players.find((p) => p.id === winnerId);
  const isMe = winnerId === playerId;
  if (announcedWinner !== winnerId) {
    game.audio.result(isMe);
    if (result?.progression.some((entry) => entry.playerId === playerId && entry.level > entry.previousLevel)) window.setTimeout(() => game.audio.levelUp(), 480);
    announcedWinner = winnerId;
  }
  byId("results-title").textContent = winner ? isMe ? "You win!" : `${winner.name} wins` : "Draw";
  const crownTotal = result?.crowns.find((entry) => entry.playerId === winnerId)?.crowns ?? winner?.crowns ?? 0;
  const streak = result?.winStreak?.playerId === winnerId && (result.winStreak?.count ?? 0) >= 2 ? ` · ${result.winStreak!.count} WIN STREAK` : "";
  byId("winner-copy").innerHTML = winner
    ? `${winner.isBot ? '<span class="bot-badge">BOT</span> ' : ""}${isMe ? "Your planet survived." : `${escapeHtml(winner.name)} held on.`} <strong class="result-crowns">♛ ${crownTotal}${streak}</strong>`
    : result?.reason==="timer"?"Time expired with tied planet integrity.":result?.reason==="last-standing"?"No planets left.":"The match ended in a draw.";
  const standings = byId("results-standings");
  const awards = byId("results-awards");
  const finalResult = result;
  const finalStats = finalResult?.stats ?? [];
  standings.replaceChildren(...(finalResult?.placements ?? []).map((placement) => {
    const player = room!.players.find((entry) => entry.id === placement.playerId);
    const stats = finalStats.find((entry) => entry.playerId === placement.playerId);
    const row = document.createElement("div"); row.className = "standing";
    row.style.setProperty("--player-color", player?.color ?? "#70f5ff");
    const crowns = finalResult?.crowns.find((entry) => entry.playerId === placement.playerId)?.crowns ?? player?.crowns ?? 0;
    const integrity = Math.round(placement.integrity / Math.max(1, room!.rules.maxIntegrity) * 100);
    row.innerHTML = `<b>#${placement.place}</b><div><div class="standing-name">${escapeHtml(player?.name ?? "Pilot")}${player?.isBot ? ' <span class="bot-badge">BOT</span>' : ""} <span class="standing-crowns">♛ ${crowns}</span></div><div class="standing-stats">${Math.round(stats?.damageDealt ?? 0)} dmg · ${stats?.stolenScrap ?? 0} stolen · ${stats?.successfulShoves ?? 0} shoves</div></div><span class="standing-integrity">${integrity}%</span>`;
    return row;
  }));
  awards.replaceChildren(...(finalResult?.awards ?? []).map((award) => {
    const player = room!.players.find((entry) => entry.id === award.playerId);
    const card = document.createElement("div"); card.className = "award";
    card.innerHTML = `<strong>${escapeHtml(award.title)}</strong><span style="color:${player?.color ?? "#fff"}">${escapeHtml(player?.name ?? "Pilot")}</span><small>${escapeHtml(award.subtitle)}</small>`;
    return card;
  }));
  const reward = finalResult?.fallbucks.find((entry) => entry.playerId === playerId);
  byId("fallbucks-reward").textContent = reward ? `+${reward.reward} FALLBUCKS  ·  ${reward.balance} TOTAL` : "";
  const progress = finalResult?.progression.find((entry) => entry.playerId === playerId);
  const unlocked = progress?.rewards.map((entry) => entry.label).join(" · ") ?? "";
  byId("progression-reward").innerHTML = progress
    ? `<strong>+${progress.xpEarned} XP</strong> · LEVEL ${progress.level}${progress.level > progress.previousLevel ? " · LEVEL UP!" : ""}${unlocked ? `<br><small>${escapeHtml(unlocked)}</small>` : ""}`
    : "";
  const humans = room.players.filter((p) => p.connected && !p.isBot);
  const votes = room.rematchVotes.filter((id) => humans.some((player) => player.id === id)).length;
  const voted = room.rematchVotes.includes(playerId);
  const rematch = byId<HTMLButtonElement>("rematch-button");
  rematch.disabled = voted;
  rematch.textContent = voted ? "Waiting for Pilots" : "Play Again";
  const voteStatus = byId("rematch-count");
  voteStatus.hidden = humans.length < 2;
  voteStatus.textContent = `${votes} of ${humans.length} pilots ready for a rematch`;
  findAnotherMatch.hidden = offlineGame || !room.matchmaking;
}

function openShop(): void {
  const previewing = currentScreen === "home" && !room && !brRoom && !prRoom && !pgRoom;
  const available = currentFamily === "planet-gun" ? pgRoom&&(pgRoom.phase==="lobby"||pgRoom.phase==="results") : currentFamily === "planet-run" ? prRoom&&(prRoom.phase==="lobby"||prRoom.phase==="results") : currentFamily === "battle-royale" ? brRoom && (brRoom.phase === "lobby" || brRoom.phase === "results") : room && (room.phase === "lobby" || room.phase === "results");
  if (!previewing && !available) return;
  game.audio.unlock(); game.audio.click();
  shopOverlay.hidden = false;
  captureUi(true);
  renderShop();
  focusFirst(shopOverlay);
}

function closeShop(): void {
  releaseShopPreviews();
  shopOverlay.hidden = true;
  captureUi(false);
  focusFirst(screens[currentScreen]);
}

function renderShop(): void {
  releaseShopPreviews();
  const member = (currentFamily === "planet-gun" ? pgRoom?.players : currentFamily === "planet-run" ? prRoom?.players : currentFamily === "battle-royale" ? brRoom?.players : room?.players)?.find((player) => player.id === playerId);
  const me=member??getGuestProfile();
  const previewing = !member && (!offlineGame || !me);
  const identityName=document.createElement("strong");identityName.dataset.identityName="";identityName.textContent=`${member?.name??(nameInput.value.trim()||"PILOT")} · LEVEL ${me?.sessionLevel??1}`;shopProfile.replaceChildren(identityName);applyIdentityCosmeticPresentation(shopProfile,me?.equippedCosmetics);
  byId("shop-balance").textContent = String(me?.fallbucks ?? 0);
  shopNote.hidden = !previewing && !offlineGame;
  shopNote.textContent = offlineGame ? "Offline purchases and rewards stay on this device." : "JOIN A ROOM TO EARN AND SPEND FALLBUCKS";
  const categories: { id: CosmeticCategory; label: string }[] = [
    { id: "suit", label: "SUITS" }, { id: "trail", label: "TRAILS" }, { id: "emote", label: "EMOTES" }, { id: "victory", label: "VICTORY" },{id:"planet",label:"PLANETS"},{id:"weapon-skin",label:"WEAPON FINISHES"},{id:"calling-card",label:"CALLING CARDS"},{id:"emblem",label:"EMBLEMS"}
  ];
  shopFamilies.replaceChildren(...(["all","planetfall","battle-royale","planet-run","planet-gun"] as const).map(family=>{const button=document.createElement("button");button.type="button";button.textContent=family==="all"?"ALL":cosmeticFamilyLabels[family];button.classList.toggle("selected",shopFamilyFilter===family);button.setAttribute("aria-pressed",String(shopFamilyFilter===family));button.addEventListener("click",()=>{shopFamilyFilter=family;renderShop();shopFamilies.querySelector<HTMLButtonElement>(".selected")?.focus({preventScroll:true});});return button;}));
  const inventory=SHOP_CATALOG.filter(item=>!item.passLevel&&(shopFamilyFilter==="all"||cosmeticCompatible(item,shopFamilyFilter)));
  const populated=categories.filter(category=>inventory.some(item=>item.category===category.id));
  if (!populated.some(category=>category.id===shopCategory)) shopCategory=populated[0]?.id??"suit";
  shopCategories.replaceChildren(...populated.map(({ id, label }) => {
    const button = document.createElement("button"); button.textContent = label; button.classList.toggle("selected", shopCategory === id); button.setAttribute("aria-pressed",String(shopCategory===id));
    button.addEventListener("click", () => { shopCategory = id; renderShop();shopCategories.querySelector<HTMLButtonElement>(".selected")?.focus({preventScroll:true}); }); return button;
  }));
  const visible = inventory.filter(item => {
    if (item.category !== shopCategory) return false;
    const owns = me?.ownedCosmetics.includes(item.id) ?? false;
    switch (shopOwnership.value) {
      case "owned": return owns;
      case "equipped": return owns && item.category !== "emote" && me?.equippedCosmetics[item.category] === item.id;
      case "available": return !owns && (me?.fallbucks ?? 0) >= item.price;
      case "locked": return !owns && (me?.fallbucks ?? 0) < item.price;
      default: return true;
    }
  });
  shopEmpty.hidden = visible.length > 0;
  shopEmpty.textContent = visible.length ? "" : shopCategory === "emote" && shopOwnership.value === "equipped"
    ? "Owned emotes are ready to use without equipping them."
    : "No matching items in this category. Choose All items to see the full selection.";
  shopGrid.replaceChildren(...visible.map((item) => {
    const card = document.createElement("article"); card.className = "shop-item";
    card.classList.toggle("planet-item", item.category === "planet");
    card.style.setProperty("--item-color", item.color ?? (item.category === "emote" ? "#ff8bd9" : "#70f5ff"));
    const owned = me?.ownedCosmetics.includes(item.id) ?? false;
    const equipped = Boolean(me && item.category !== "emote" && me.equippedCosmetics[item.category] === item.id),compatible=cosmeticCompatible(item,currentFamily);
    card.dataset.cosmeticId=item.id;
    card.innerHTML = `<b>${escapeHtml(item.name)}</b><small>${owned ? "OWNED" : `${item.price} FALLBUCKS`}</small><button>${previewing ? "PLAY TO UNLOCK" : equipped ? "EQUIPPED" : owned ? item.category === "emote" ? "OWNED" : !compatible?"USE IN "+cosmeticFamilies(item).map(family=>cosmeticFamilyLabels[family]).join(" / "):"EQUIP" : "BUY"}</button>`;
    const compatibility=document.createElement("small");compatibility.className="shop-compatibility";compatibility.textContent=cosmeticFamilies(item).map(family=>cosmeticFamilyLabels[family]).join(" · ");card.append(compatibility);
    card.prepend(createShopCosmeticPreview(item));
    const button = card.querySelector("button")!;
    button.disabled = previewing || equipped || (owned && (item.category === "emote"||!compatible)) || (!owned && me!.fallbucks < item.price);
    button.addEventListener("click", () => {
      const done = (result: { ok: boolean; error?: string }) => {
        if (!result.ok) toast(result.error ?? "Shop request failed.");
        else { game.audio.click(); toast(owned ? `${item.name} equipped` : `${item.name} unlocked`); }
      };
      if(currentFamily==="planet-gun")socket.emit(owned?"pg:shop:equip":"pg:shop:buy",{itemId:item.id},done);
      else if(currentFamily==="planet-run") socket.emit(owned?"pr:shop:equip":"pr:shop:buy",{itemId:item.id},done);
      else if (currentFamily === "battle-royale") socket.emit(owned ? "br:shop:equip" : "br:shop:buy", { itemId: item.id }, done);
      else socket.emit(owned ? "shop:equip" : "shop:buy", { itemId: item.id }, done);
    });
    return card;
  }));
  releaseShopPreviews = mountShopCosmeticPreviews(shopGrid);
}

function openPass(): void {
  const available = (offlineGame && currentScreen === "home" && getGuestProfile()) || (
    currentFamily === "planet-gun" ? pgRoom&&(pgRoom.phase==="lobby"||pgRoom.phase==="results") : currentFamily === "planet-run" ? prRoom&&(prRoom.phase==="lobby"||prRoom.phase==="results") : currentFamily === "battle-royale" ? brRoom && (brRoom.phase === "lobby" || brRoom.phase === "results") : room && (room.phase === "lobby" || room.phase === "results")
  );
  if (!available) return;
  game.audio.unlock(); game.audio.click();
  passOverlay.hidden = false;
  captureUi(true);
  renderPass();
  focusFirst(passOverlay);
}

function closePass(): void {
  releasePassPreviews();
  passOverlay.hidden = true;
  captureUi(false);
  focusFirst(screens[currentScreen]);
}

function renderPass(): void {
  releasePassPreviews();
  const me = (currentFamily === "planet-gun" ? pgRoom?.players : currentFamily === "planet-run" ? prRoom?.players : currentFamily === "battle-royale" ? brRoom?.players : room?.players)?.find((player) => player.id === playerId);
  const profile = me??getGuestProfile();
  const level = profile?.sessionLevel ?? 1;
  const xp = profile?.sessionXp ?? 0;
  byId("pass-level").textContent = `LEVEL ${level}`;
  byId("pass-xp-copy").textContent = level >= SESSION_PROGRESSION.maxLevel ? "MAX LEVEL" : `${xp} / ${sessionXpRequired(level)} XP`;
  byId<HTMLElement>("pass-xp-meter").style.width = `${level >= SESSION_PROGRESSION.maxLevel ? 100 : Math.min(100, xp/sessionXpRequired(level)*100)}%`;
  byId("pass-track").replaceChildren(...PLANET_PASS_REWARDS.map((reward) => {
    const tier = document.createElement("article");
    const unlocked = level >= reward.level || Boolean(profile?.unlockedPassRewards.includes(reward.id));
    tier.className = `pass-tier${unlocked ? " unlocked" : ""}${level === reward.level ? " current" : ""}${reward.level%10===0?" milestone":""}`;tier.dataset.level=String(reward.level);
    tier.innerHTML = `<strong>${reward.level}</strong><i></i><span>${escapeHtml(reward.label)}</span><small class="pass-reward-state">${level===reward.level?"CURRENT":unlocked?"UNLOCKED":"LOCKED"}</small>`;
    const cosmetic = reward.cosmeticId ? SHOP_CATALOG.find((item) => item.id === reward.cosmeticId) : undefined;
    tier.style.setProperty("--reward-color", cosmetic?.color ?? "#70f5ff");
    if (cosmetic) tier.querySelector("i")!.replaceWith(createShopCosmeticPreview(cosmetic));
    return tier;
  }));
  releasePassPreviews = mountShopCosmeticPreviews(byId("pass-track"));
}

function hydrateSettings(): void {
  mouseSensitivity.value = String(settings.mouseSensitivity);
  controllerSensitivity.value = String(settings.controllerSensitivity);
  invertY.checked = settings.invertY;
  musicVolume.value = String(settings.musicVolume);
  sfxVolume.value = String(settings.sfxVolume);
  cameraShake.value = settings.cameraShake;
  graphicsQuality.value = settings.graphicsQuality;
  updateSettingOutputs();
}

function readPortableControls(value:UserSettings) {
  const {mouseSensitivity,controllerSensitivity,invertY,cameraShake}=value;
  return {mouseSensitivity,controllerSensitivity,invertY,cameraShake};
}

function applyAccountPreferences():void {
  const device=parseStoredSettings(localStorage.getItem(SETTINGS_STORAGE_KEY),prefersReducedMotion);
  const synced=account.preferences.value;
  settings=synced?{...device,...(synced.controls??readPortableControls(parseStoredSettings(null,prefersReducedMotion)))}:device;
  bindingSettings.reload();
  pgKits.reloadFromStorage();
  hydrateSettings();
  autoQuality.setSelection(settings.graphicsQuality);
  game.setSettings(runtimeSettings());
  brGame?.setSettings(runtimeSettings());prGame?.setSettings(runtimeSettings());pgGame?.setSettings(runtimeSettings());
}

function updateSettingsFromUi(): void {
  settings = parseStoredSettings(JSON.stringify({
    mouseSensitivity: Number(mouseSensitivity.value),
    controllerSensitivity: Number(controllerSensitivity.value),
    invertY: invertY.checked,
    musicVolume: Number(musicVolume.value),
    sfxVolume: Number(sfxVolume.value),
    cameraShake: cameraShake.value,
    graphicsQuality: graphicsQuality.value
  } satisfies Record<keyof UserSettings, unknown>), prefersReducedMotion);
  if(account.preferences.value) {
    const device=parseStoredSettings(localStorage.getItem(SETTINGS_STORAGE_KEY),prefersReducedMotion);
    localStorage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify({...device,graphicsQuality:settings.graphicsQuality,musicVolume:settings.musicVolume,sfxVolume:settings.sfxVolume}));
    account.preferences.update({controls:readPortableControls(settings)});
  } else localStorage.setItem(SETTINGS_STORAGE_KEY,JSON.stringify(settings));
  autoQuality.setSelection(settings.graphicsQuality);
  game.setSettings(runtimeSettings());
  brGame?.setSettings(runtimeSettings());prGame?.setSettings(runtimeSettings());pgGame?.setSettings(runtimeSettings());
  updateSettingOutputs();
}

let qualitySampleAt = performance.now();
let prDiagnosticAt=0;
// A background tab or cached page must not keep its soundtrack playing.
game.audio.setMusicSuspended(document.hidden);
addEventListener("pagehide",event=>{
  if(event.persisted)game.audio.setMusicSuspended(true);
  else game.audio.dispose();
});
addEventListener("pageshow",()=>game.audio.setMusicSuspended(document.hidden));
document.addEventListener("visibilitychange", () => {
  game.audio.setMusicSuspended(document.hidden);
  // RAF can stop completely in a background tab. Reset continuity at the
  // transition itself, including when returning before another hidden RAF.
  qualitySampleAt = performance.now();
  autoQuality.sample(0, false);
});
const touchPad=installTouchPad(canvas,action=>{
  if(action==="pause")togglePause();
  if(action==="scoreboard"&&currentScreen==="pgHud")setPgScoreboard(true);
  if(action==="buyMenu"&&currentScreen==="pgHud")togglePgModeMenu();
});
function touchScene():TouchScene|null{
  if(firstActionCaptured||!socket.connected)return null;
  if(currentScreen==="prHud"&&pendingPrSnapshot?.phase==="running"){
    const me=pendingPrSnapshot.players.find(p=>p.id===playerId);
    return me?{family:"planet-run",state:me.status==="active"?"play":"spectator"}:null;
  }
  if(currentScreen==="pgHud"&&pendingPgSnapshot&&["playing","overtime"].includes(pendingPgSnapshot.phase)){
    const me=pendingPgSnapshot.players.find(p=>p.id===playerId),m=pendingPgSnapshot.mode;
    const scout=m?.id==="planetsiege"&&m.pilots[playerId]?.controllingDrone;
    return me?{family:"planet-gun",mode:m?.id??"deathmatch",state:scout?"scout":me.hp>0?"play":"spectator"}:null;
  }
  if(currentScreen==="brHud"&&brGuidePlayer&&brMapOverlay.hidden){
    return {family:"battle-royale",state:!brGuidePlayer.alive?"spectator":brGuidePlayer.vehicleId?"vehicle":["attached","freefall","chute"].includes(brGuidePlayer.deployment)?"drop":"play"};
  }
  if(currentScreen==="hud"&&room?.phase==="playing")return {family:"planetfall",state:room.players.find(p=>p.id===playerId)?.alive?"play":"spectator"};
  return null;
}
function sampleAutoQuality(now: number): void {
  if(navigator.maxTouchPoints||isTouchPlaying()){
    const prior=isTouchPlaying();
    touchPad.show(touchScene());
    if(prior!==isTouchPlaying())renderFirstAction(true);
  }
  if(import.meta.env.DEV&&prGame&&now-prDiagnosticAt>=500){
    prDiagnosticAt=now;let output=document.getElementById("pr-dev-state");if(!output){output=document.createElement("output");output.id="pr-dev-state";output.hidden=true;document.body.append(output);}output.textContent=JSON.stringify(prGame.debugState());
  }
  const elapsed = now - qualitySampleAt; qualitySampleAt = now;
  const gameplay = !document.hidden && !activeOverlay() && !joining && !leaving &&
    (currentScreen === "hud" && (room?.phase === "playing" || room?.phase === "overtime") ||
     currentScreen === "brHud" && (brRoom?.phase === "ship" || brRoom?.phase === "combat") || currentScreen==="prHud"&&prRoom?.phase==="running" || currentScreen==="pgHud"&&!!pgRoom&&["playing","overtime"].includes(pgRoom.phase));
  if (autoQuality.sample(elapsed, gameplay)) {
    game.setSettings(runtimeSettings()); brGame?.setSettings(runtimeSettings());prGame?.setSettings(runtimeSettings());pgGame?.setSettings(runtimeSettings());
  }
  requestAnimationFrame(sampleAutoQuality);
}
requestAnimationFrame(sampleAutoQuality);

function updateSettingOutputs(): void {
  byId<HTMLOutputElement>("mouse-sensitivity-value").value = `${settings.mouseSensitivity.toFixed(1)}x`;
  byId<HTMLOutputElement>("controller-sensitivity-value").value = `${settings.controllerSensitivity.toFixed(1)}x`;
  byId<HTMLOutputElement>("music-volume-value").value = `${Math.round(settings.musicVolume * 100)}%`;
  byId<HTMLOutputElement>("sfx-volume-value").value = `${Math.round(settings.sfxVolume * 100)}%`;
}

function openSettings(origin: "pause" | "screen"): void {
  const family=currentScreen==="home"?selectedFamily:currentFamily;
  const bindingContext:BindingContext=family==="planet-gun"&&pgRoom?.configuration.mode&&pgRoom.configuration.mode!=="deathmatch"?`planet-gun:${pgRoom.configuration.mode}`:family;
  controlsSettings.setContext(bindingContext);
  settingsReturn = origin;
  if (origin === "pause") pauseOverlay.hidden = true;
  settingsOverlay.hidden = false;
  captureUi(true);
  focusFirst(settingsOverlay);
}

function closeSettings(): void {
  controlsSettings.cancelCapture();
  settingsOverlay.hidden = true;
  if (settingsReturn === "pause") {
    pauseOverlay.hidden = false;
    captureUi(true);
    focusFirst(pauseOverlay);
  } else {
    captureUi(Boolean(activeOverlay()));
    focusFirst(activeOverlay()??screens[currentScreen]);
  }
}

function togglePause(forceOpen = false): void {
  if(!account.panel.root.hidden){account.close();return;}
  const classicActive = room && ["countdown", "playing", "overtime"].includes(room.phase);
  const brActive = brRoom && ["countdown", "ship", "combat"].includes(brRoom.phase);
  if (!(pgRoom&&["countdown","playing","overtime"].includes(pgRoom.phase)) && !classicActive && !brActive && !(prRoom&&prRoom.phase!=="lobby"&&prRoom.phase!=="results")) return;
  if (!settingsOverlay.hidden) return closeSettings();
  if(pgUi.scoreboardVisible){setPgScoreboard(false);return;}
  if (!pauseOverlay.hidden && !forceOpen) return closePause();
  pauseOverlay.hidden = false;
  captureUi(true);
  focusFirst(pauseOverlay);
}

function closePause(): void {
  pauseOverlay.hidden = true;
  captureUi(Boolean(activeOverlay()));
  const gameplay = currentScreen === "hud" && (room?.phase === "playing" || room?.phase === "overtime") || currentScreen === "brHud" && (brRoom?.phase === "ship" || brRoom?.phase === "combat");
  if (gameplay && !isTouchPlaying() && !activeOverlay() && (currentFamily === "battle-royale" ? brGame?.getInputMethod() : game.getInputMethod()) === "keyboard") void canvas.requestPointerLock().catch(() => undefined);
}

function renderInputUi(method: InputMethod): void {
  syncGuideContext();
  renderFirstAction(true);
  document.body.dataset.input = method;
  const battleRoyale = currentScreen === "home" ? selectedFamily === "battle-royale" : currentFamily === "battle-royale";
  const planetRun=currentScreen==="home"?selectedFamily==="planet-run":currentFamily==="planet-run";
  const planetGun=currentScreen==="home"?selectedFamily==="planet-gun":currentFamily==="planet-gun";
  let controls = planetGun ? method==="gamepad"?[["LS","Move"],["RS","Aim"],["A","Jump / Thrust"],["L3","Sprint"],["B","Slide"],["RT","Fire"],["LT","Aim"],["X","Reload"],["Y","Weapons"]]:[["WASD","Move"],["SPACE","Jump / Thrust"],["SHIFT","Sprint"],["CTRL","Slide"],["LMB","Fire"],["RMB","Aim"],["R","Reload"],["1 / 2","Weapons"]] : planetRun ? method==="gamepad"?[["LS","Move"],["RS","Camera"],["A","Jump"],["X","Dive"]]:[["WASD","Move"],["MOUSE","Camera"],["SPACE","Jump"],["SHIFT","Dive"],["Q / E","Spectate"]] : battleRoyale
    ? method === "gamepad"
      ? [["LS", "Move"], ["RS", "Aim"], ["A", "Jump"], ["B", "Sprint"], ["R3", "Slide"], ["X", "Interact"], ["RT", "Fire"], ["RB", "Reload"], ["Y", "Next Slot"], ["D↓", "Map"]]
      : [["WASD", "Move"], ["MOUSE", "Aim"], ["SPACE", "Jump"], ["SHIFT", "Sprint"], ["CTRL", "Slide"], ["E", "Interact"], ["LMB", "Fire"], ["R", "Reload"], ["1–5", "Slots"], ["M", "Map"]]
    : method === "gamepad"
      ? [["LS", "Move"], ["RS", "Camera"], ["A", "Jump"], ["B", "Burst"], ["X", "Interact"], ["LT", "Grapple"], ["RT", "Fire"], ["RB", "Repair"], ["Y", "Cannon Weapon"], ["D↑", "Emote"]]
      : [["WASD", "Move"], ["MOUSE", "Camera"], ["SPACE", "Jump"], ["SHIFT", "Burst"], ["E", "Interact"], ["RMB", "Grapple"], ["LMB", "Fire"], ["R", "Repair"], ["Q", "Cannon Weapon"], ["V", "Emote"]];
  const context:BindingContext=planetGun?(currentScreen==="pgHud"?pgGame?.getBindingContext()??"planet-gun":pgRoom?.configuration.mode&&pgRoom.configuration.mode!=="deathmatch"?`planet-gun:${pgRoom.configuration.mode}`:"planet-gun"):planetRun?"planet-run":battleRoyale?"battle-royale":"planetfall";
  const bound=(action:BindingAction,scope=context)=>{const token=getBindingTokens(bindingSettings.get(),scope,action)[0];return token?bindingTokenLabel(token):"UNBOUND";};
  if(method==="keyboard")controls=controls.map(([key,label])=>{
    const action:Partial<Record<string,BindingAction>>={Jump:"jump","Jump / Thrust":"jump",Sprint:"sprint",Burst:"sprint",Slide:"crouch",Interact:"interact",Fire:"fire",Reload:"reload",Repair:"repair",Grapple:"aim",Emote:"emote",Dive:"dive",Map:"map","Cannon Weapon":"switchWeapon"};
    if(label==="Move")key=inputLabel("move",method,context);
    else if(label==="Aim"&&key!=="MOUSE")key=bound("aim");
    else if(label==="Weapons")key=`${bound("slot1")} / ${bound("slot2")}`;
    else if(label==="Slots")key=(["slot1","slot2","slot3","slot4","slot5"] as const).map(a=>bound(a)).join(" / ");
    else if(label==="Spectate")key=`${bound("previousTarget","planet-run:spectator")} / ${bound("nextTarget","planet-run:spectator")}`;
    else if(action[label])key=bound(action[label]!);
    return [key,label];
  });
  const html = controls.map(([key, label]) => `<span><kbd>${mouseButtonIcon(key)}</kbd>${label}</span>`).join("");
  controlHelp.innerHTML = html;
  pauseControls.innerHTML = html;
  homeControls.innerHTML = controls.filter(([, label]) => (planetRun?["Move","Jump","Dive"]:["Move", "Interact", "Grapple"]).includes(label)).map(([key, label]) => `<span><kbd>${mouseButtonIcon(key)}</kbd> ${label}</span>`).join("");
  byId("weapon-key").textContent = inputLabel("switchWeapon", method);
  byId("leaderboard-key").textContent = method === "gamepad" ? "VIEW" : bound("scoreboard");
  byId("lobby-emote-hint").querySelector("kbd")!.textContent = inputLabel("emote", method);
  byId("br-lobby-emote-hint").querySelector("kbd")!.textContent = inputLabel("emote", method);
}

function showLobbyEmote(sourceId: string, emote: EmoteType, family: GameFamily): void {
  const activeLobby = family === "battle-royale" ? currentScreen === "brLobby" : currentScreen === "lobby";
  if (!activeLobby) return;
  const root = family === "battle-royale" ? brTeamList : playerList;
  const row = root.querySelector<HTMLElement>(`[data-player-id="${CSS.escape(sourceId)}"]`);
  if (!row) return;
  row.querySelector(".lobby-emote-burst")?.remove();
  const badge = document.createElement("strong");
  badge.className = "lobby-emote-burst";
  badge.textContent = ({ wave: "WAVE", laugh: "LAUGH", point: "POINT", panic: "PANIC", taunt: "TAUNT", celebrate: "CELEBRATE", salute:"SALUTE",shuffle:"SHUFFLE",flex:"FLEX" } satisfies Record<EmoteType, string>)[emote];
  row.append(badge);
  row.classList.remove("lobby-emoting");
  void row.offsetWidth;
  row.classList.add("lobby-emoting");
  setTimeout(() => { badge.remove(); row.classList.remove("lobby-emoting"); }, 1450);
}

function captureUi(captured: boolean): void {
  firstActionCaptured = captured;
  renderFirstAction();
  syncBaseInputOwnership(captured);
  game.setUiCaptured(captured);
  brGame?.setUiCaptured(captured);
  prGame?.setUiCaptured(captured);pgGame?.setUiCaptured(captured);
}
function syncBaseInputOwnership(captured=Boolean(activeOverlay())):void{
  const input=game.getInputController();
  input.setBindingContext(currentScreen==="brHud"?"battle-royale":"planetfall");
  input.setGameplayBlocked(captured||currentScreen!=="hud"&&currentScreen!=="brHud");
}
function currentBindingContext():BindingContext{
  if(currentScreen==="pgHud"){
    if(pgGame)return pgGame.getBindingContext();
    const local=pendingPgSnapshot?.players.find(player=>player.id===playerId);
    if(local&&local.hp<=0)return "planet-gun:spectator";
    const mode=pgRoom?.configuration.mode;
    return mode&&mode!=="deathmatch"?`planet-gun:${mode}`:"planet-gun";
  }
  if(currentScreen==="prHud")return prGame?.getBindingContext()??"planet-run";
  return currentScreen==="brHud"?"battle-royale":"planetfall";
}
function matchesControlKey(event:KeyboardEvent,action:BindingAction):boolean{
  const tokens=getBindingTokens(bindingSettings.get(),currentBindingContext(),action);
  const token=keyboardBindingToken(event,{capturedGameplay:document.pointerLockElement===canvas&&!activeOverlay(),boundTokens:tokens});
  return token!==null&&tokens.includes(token);
}

function showFirstMatchControls(): void {
  const key = "planetfall:controls-seen:v1";
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "seen");
  controlHelp.classList.add("visible");
  clearTimeout(controlsTimer);
  controlsTimer = window.setTimeout(() => controlHelp.classList.remove("visible"), 7500);
}

function navigateUi(action: "up" | "down" | "left" | "right" | "confirm" | "back"): void {
  if (action === "back") {
    if(!experienceView.guideRoot.hidden)return playerGuide.close();
    if(!experienceView.careerRoot.hidden)return closeCareer();
    if(pgStrikeBuy.visible){pgStrikeBuy.close();return;}
    if(pgCharacterSelection.visible){pgCharacterSelection.close();return;}
    if(pgUi.scoreboardVisible)return setPgScoreboard(false);
    if (!brInventoryOverlay.hidden) return toggleBrInventory(false);
    if (!brMapOverlay.hidden) return toggleBrMap(false);
    if (!shopOverlay.hidden) return closeShop();
    if (!passOverlay.hidden) return closePass();
    if(!account.panel.root.hidden)return account.close();
    if (!settingsOverlay.hidden) return closeSettings();
    if (!pauseOverlay.hidden) return closePause();
    if(pgSiegeFeed.visible){pgSiegeFeed.exit();return;}
    if (currentScreen === "lobby" || currentScreen === "brLobby" || currentScreen==="prLobby" || currentScreen==="pgLobby") void leaveRoom();
    return;
  }
  const root = activeOverlay()??screens[currentScreen];
  const elements = [...root.querySelectorAll<HTMLElement>("button:not([disabled]):not([hidden]), input[type='range'], input[type='checkbox'], select")]
    .filter((element) => element.offsetParent !== null);
  if (!settingsOpenButton.hidden&&root===screens[currentScreen]) elements.push(settingsOpenButton);
  if (!elements.length) return;
  let index = elements.indexOf(document.activeElement as HTMLElement);
  if (index < 0) index = action === "up" || action === "left" ? 0 : -1;
  if (index < 0 && action === "confirm") index = 0;
  const current = elements[index];
  if ((action === "left" || action === "right") && (current instanceof HTMLInputElement && current.type === "range")) {
    current.stepUp(action === "right" ? 1 : -1); current.dispatchEvent(new Event("input", { bubbles: true })); return;
  }
  if ((action === "left" || action === "right") && current instanceof HTMLSelectElement) {
    current.selectedIndex = Math.max(0, Math.min(current.options.length - 1, current.selectedIndex + (action === "right" ? 1 : -1)));
    current.dispatchEvent(new Event("change", { bubbles: true })); return;
  }
  if (action === "confirm") {
    if (current instanceof HTMLButtonElement || (current instanceof HTMLInputElement && current.type === "checkbox") || current.tagName==="SUMMARY") current.click();
    return;
  }
  const direction = action === "up" || action === "left" ? -1 : 1;
  const next = elements[(index + direction + elements.length) % elements.length];
  document.querySelectorAll(".gamepad-focus").forEach((element) => element.classList.remove("gamepad-focus"));
  next.classList.add("gamepad-focus");
  next.focus({ preventScroll: false });
}

function focusFirst(root: HTMLElement): void {
  document.querySelectorAll(".gamepad-focus").forEach((element) => element.classList.remove("gamepad-focus"));
  const first = focusableElements(root)[0];
  if ((game.getInputMethod() === "gamepad"||root.classList.contains("overlay")||root.classList.contains("experience-overlay")) && first) { first.classList.toggle("gamepad-focus",game.getInputMethod()==="gamepad"); first.focus(); }
}

function focusableElements(root:HTMLElement):HTMLElement[]{return [...root.querySelectorAll<HTMLElement>("button:not([disabled]):not([hidden]), input:not([disabled]):not([hidden]), select:not([disabled]):not([hidden]), summary, [tabindex]:not([tabindex='-1'])")].filter(element=>element.offsetParent!==null);}
function activeOverlay():HTMLElement|null{return social.root.open?social.root:!experienceView.guideRoot.hidden?experienceView.guideRoot:!experienceView.careerRoot.hidden?experienceView.careerRoot:!globalLeaderboard.root.hidden?globalLeaderboard.root:!account.panel.root.hidden?account.panel.root:pgStrikeBuy.visible?pgStrikeBuy.root:pgCharacterSelection.visible?pgCharacterSelection.root:pgModeUi.menuOpen?pgModeUi.hudRoot.querySelector<HTMLElement>(".pg-mode-menu"):!pgKits.root.hidden?pgKits.root:pgUi.scoreboardVisible?byId("pg-scoreboard"):!brQuickPlay.hidden?brQuickPlay:!brInventoryOverlay.hidden?brInventoryOverlay:!brMapOverlay.hidden?brMapOverlay:!shopOverlay.hidden?shopOverlay:!passOverlay.hidden?passOverlay:!settingsOverlay.hidden?settingsOverlay:!pauseOverlay.hidden?pauseOverlay:pgSiegeFeed.visible?pgSiegeFeed.root:null;}

function setGameMode(mode: GameMode): void {
  if (!room || room.hostId !== playerId || room.phase !== "lobby" || room.gameMode === mode) return;
  game.audio.click();
  socket.emit("room:mode", { mode });
}

function showScreen(name: keyof typeof screens): void {
  const previousScreen=currentScreen;
  if(name!==previousScreen)social.root.close();
  social.setScreen(name);
  homePresence?.setVisible(name==="home");
  if(name!=="home")globalLeaderboard.close();
  if(name!==currentScreen){pgCharacterSelection.close(false);pgStrikeBuy.close(false);}
  if(name!==currentScreen)pgKits.close();
  if(name==="home"){
    renderHomeBranding();
    pauseOverlay.hidden=true;settingsOverlay.hidden=true;pgUi.showScoreboard(false);
    captureUi(Boolean(activeOverlay()));
  }
  byId("pause-kits").hidden=name!=="pgHud"||(pgRoom?.configuration.mode??"deathmatch")!=="deathmatch";
  prUi.setVisible(name==="prLobby"?"lobby":name==="prHud"?"hud":name==="prResults"?"results":null);
  if(name==="pgResults"){pauseOverlay.hidden=true;settingsOverlay.hidden=true;pgUi.showScoreboard(false);captureUi(false);}
  const previousFamily=document.body.dataset.gameFamily;
  currentScreen = name;
  if (name !== "hud") classicCannonReady = false;
  if (name !== "brHud") brGuidePlayer = null;
  syncGuideContext();renderQuickMatch();
  renderFirstAction();
  renderResultsConfirmation();
  if(["hud","brHud","prHud","pgHud"].includes(name)&&!["hud","brHud","prHud","pgHud"].includes(previousScreen))earnedAchievementNames=[];
  pgSiegeFeed.update();
  connectionPill.hidden = name === "hud" || name === "brHud" || name==="prHud" || name==="pgHud";
  if (name !== "hud" && name !== "brHud" && name!=="prHud" && name!=="pgHud") {
    document.exitPointerLock?.();
    byId("br-scope-overlay").hidden = true;
  }
  if(name==="prLobby"||name==="home"){
    raceAudio.reset();
    pendingPrSnapshot=null;
  }
  if(name==="brLobby"||name==="brResults")game.audio.setRoyaleStage(name==="brLobby"?"preview":"results");
  game.audio.setMusicScene(musicSceneForScreen(name));
  for (const [key, screen] of Object.entries(screens)) {screen.inert=key!==name;screen.classList.toggle("active", key === name);}
  const brScreen = name === "brLobby" || name === "brHud" || name === "brResults";
  document.body.dataset.gameFamily = name.startsWith("pg") ? "planet-gun" : name.startsWith("pr") ? "planet-run" : brScreen ? "battle-royale" : "planetfall";
  if(previousFamily&&previousFamily!==document.body.dataset.gameFamily)byId("toast-region").replaceChildren();
  if(name!=="hud"){
    contextPrompt.hidden=true;matchHint.classList.remove("visible");majorCallout.classList.remove("visible");modifierReveal.classList.remove("visible");
    countdown.textContent="";clearInterval(countdownTimer);countdownTimer=0;countdownNumber=-1;
  }
  if(name!=="brHud")brContextPrompt.hidden=true;
  if (brScreen) leaderboard.classList.remove("visible");
  settingsOpenButton.hidden = name === "hud" || name === "brHud" || name==="prHud" || name==="pgHud";
  if (name === "hud" || name === "brHud") showFirstMatchControls();
  syncBaseInputOwnership();
}

function setConnection(state: "online" | "offline" | "", text: string): void {
  connectionPill.className = `connection-pill ${state}`; connectionPill.querySelector("span")!.textContent = text;
}

function toast(message: string): void {
  const region=byId("toast-region");const normalized=message.trim();if(!normalized)return;
  const duplicate=[...region.children].find((node)=>node.textContent===normalized);
  if(duplicate)return;
  const element = document.createElement("div"); element.className = "toast"; element.textContent = normalized;
  region.append(element);while(region.children.length>2)region.firstElementChild?.remove();
  setTimeout(() => dismissUiNotice(element), 3200);
}

function showMajorCallout(type: MatchCalloutType | "final-minute" | "final-thirty"): void {
  const copy: Record<typeof type, string> = {
    "first-hit": "FIRST HIT",
    "first-raid": "FIRST RAID",
    "planet-down": "PLANET DOWN",
    "last-two": "LAST TWO",
    overtime: "OVERTIME · REPAIRS OFF · DOUBLE DAMAGE",
    "final-minute": "FINAL MINUTE",
    "final-thirty": "30 SECONDS"
  };
  majorCallout.textContent = copy[type];
  majorCallout.classList.remove("visible");
  void majorCallout.offsetWidth;
  majorCallout.classList.add("visible");
  game.audio.callout(type === "overtime" || type === "planet-down");
  clearTimeout(majorCalloutTimer);majorCalloutTimer=window.setTimeout(() => majorCallout.classList.remove("visible"), type === "final-thirty" ? 1150 : 1500);
}

function appendMatchEvent(event: MatchEvent): void {
  if (!room||currentScreen!=="hud") return;
  const player = (id?: string) => room!.players.find((entry) => entry.id === id);
  const actor = player(event.actorId); const target = player(event.targetId);
  const actorName = actor?.name ?? "A pilot"; const targetName = target?.name ?? "a rival";
  const message = event.type === "launch" ? `${actorName} launched to ${targetName}`
    : event.type === "stolen" ? `${actorName} stole ${targetName}'s scrap`
      : event.type === "shove" ? `${actorName} shoved ${targetName}`
        : event.type === "sabotage" ? `${actorName} jammed ${targetName}'s ${event.structure === "cannon" ? "cannon" : "repair"}`
          : event.type === "damage" ? `${actorName} hit ${targetName} for ${Math.round(event.amount ?? 0)}%`
            : `${actorName} destroyed ${targetName}`;
  const row = document.createElement("div"); row.className = "feed-event"; row.textContent = message;
  row.style.setProperty("--event-color", actor?.color ?? "#70f5ff");
  eventFeed.prepend(row);
  while (eventFeed.children.length > 4) eventFeed.lastElementChild?.remove();
  setTimeout(() => row.classList.add("leaving"), 5600);
  setTimeout(() => row.remove(), 6200);
}

function showHint(id: string, text: string): void {
  if(currentScreen!=="hud")return;
  const key = `planetfall:hint:${id}:v1`;
  if (localStorage.getItem(key)) return;
  localStorage.setItem(key, "seen");
  clearTimeout(hintTimer);
  matchHint.textContent = text;
  matchHint.classList.add("visible");
  hintTimer = window.setTimeout(() => matchHint.classList.remove("visible"), 3600);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]!);
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

setInterval(() => { if (room && (room.phase === "playing" || room.phase === "overtime")) updateHud(); }, 250);

// PlanetRun has a separate room, renderer owner and protocol; the existing
// generic leave path remains the sole membership exit for every family.
function applyPrRoom(next:PrRoomView):void {
  if(currentFamily!=="planet-run"||next.code!==currentCode)return;
  prRoom=next;prUi.render(next,playerId);
  if(next.phase==="lobby"){
    prGame?.deactivate();game.audio.setPrAmbience(null);game.setActive(true);game.setHomeFamily("planet-run");syncLobbyPresentation("planet-run",next.players,next.hostId);game.setMode("lobby");showScreen("prLobby");
  }else {
    game.setActive(false);brGame?.deactivate();
    if(!prGame&&!prGameLoading)prGameLoading=import("./modes/planet-run/pr-game").then(({PlanetRunGame})=>{
      prGame=new PlanetRunGame(game.renderer,canvas,socket,s=>prUi.renderSnapshot(s,playerId),kind=>kind==="jump"?game.audio.jump():game.audio.prCue(kind));prGame.onJumpAttempt=sequence=>runLesson.input(sequence);prGame.setSettings(runtimeSettings());
      if(import.meta.env.DEV)Object.defineProperty(window,"__PLANETFALL_PR_DEBUG__",{value:()=>prGame?.debugState(),configurable:true});
      if(currentFamily==="planet-run"&&prRoom?.phase!=="lobby"){prGame.activate(playerId);if(pendingPrSnapshot)prGame.applySnapshot(pendingPrSnapshot);}
    }).finally(()=>{prGameLoading=null;});
    else prGame?.activate(playerId);
    showScreen(next.phase==="results"?"prResults":"prHud");
  }
}
socket.on("pr:room:state",applyPrRoom);
socket.on("pr:match:snapshot",s=>{
  if(currentFamily!=="planet-run"||leaving||!prRoom||prRoom.code!==currentCode||prRoom.phase==="lobby")return;
  const me=s.players.find(p=>p.id===playerId);
  const mix=raceAudio.next(s,me);
  if(mix){
    game.audio.setRunStage(mix.stage);
    if(mix.cue)game.audio.prCue(mix.cue);
    if(mix.won!==undefined)game.audio.result(mix.won);
    if(s.roundId!==pendingPrSnapshot?.roundId||s.phase!==pendingPrSnapshot?.phase){
      game.audio.setPrAmbience(s.phase==="results"||s.phase==="round-results"?null:s.roundId);
    }
  }
  if(runLesson.update(s,me,guideState.enabled&&!guideState.completed["planet-run"]&&!guideState.open&&!firstActionCaptured))playerGuide.skipFamily("planet-run");
  renderFirstAction();
  pendingPrSnapshot=s;prGame?.applySnapshot(s);});
socket.on("pr:tiles:delta",d=>{if(currentFamily==="planet-run")prGame?.applyTiles(d);});
socket.on("pr:error",p=>toast(p.message));
byId("pr-ready").addEventListener("click",()=>socket.emit("pr:room:ready",{ready:!prRoom?.players.find(p=>p.id===playerId)?.ready}));
byId("pr-start").addEventListener("click",()=>socket.emit("pr:match:start"));
for(const id of ["pr-leave-lobby","pr-leave-game","pr-leave-results"])byId(id).addEventListener("click",()=>void leaveRoom());
byId("pr-return").addEventListener("click",()=>socket.emit("pr:match:return"));
byId("pr-shop").addEventListener("click",openShop);byId("pr-pass").addEventListener("click",openPass);byId("pr-settings").addEventListener("click",()=>openSettings("screen"));
for(const id of ["pr-target","pr-difficulty","pr-fill"])byId(id).addEventListener("change",()=>socket.emit("pr:room:configure",{targetPlayers:Number(byId<HTMLSelectElement>("pr-target").value) as 10|20|30,botDifficulty:byId<HTMLSelectElement>("pr-difficulty").value as BotDifficulty,fillBots:byId<HTMLInputElement>("pr-fill").checked}));

if(import.meta.env.DEV){
  const review=document.createElement("details");review.id="pr-dev-review";const summary=document.createElement("summary");summary.textContent="DEV · ROUND REVIEW (server opt-in required)";review.append(summary);
  const seedField=document.createElement("input");seedField.type="number";seedField.value="42";seedField.setAttribute("aria-label","Review seed");review.append(seedField);
  for(const id of ["cargo-cyclone","solar-sweep","meteor-garden","flux-gardens","capacitor-causeway","shatterdeck"] as const){const b=document.createElement("button");b.textContent=id;b.dataset.round=id;b.addEventListener("click",()=>socket.emit("pr:dev:start",{roundId:id,seed:Number(seedField.value),players:Number(byId<HTMLSelectElement>("pr-target").value) as 10|20|30}));review.append(b);}
  prUi.lobby.querySelector(".pr-lobby-card")?.append(review);
  const cameras=document.createElement("details");cameras.id="pr-dev-cameras";cameras.style.cssText="position:absolute;left:12px;top:110px;max-width:200px;pointer-events:auto;font-size:10px;background:#10233be0";
  const cameraTitle=document.createElement("summary");cameraTitle.textContent="DEV · COURSE VIEWS";cameras.append(cameraTitle);
  for(const view of["player","start","hazard","center","landmark","finish","oblique"]as const){const button=document.createElement("button");button.textContent=view;button.dataset.prView=view;button.addEventListener("click",()=>prGame?.setReviewView(view==="player"?null:view));cameras.append(button);}cameras.append(createDevCanvasRecording(canvas,()=>{const s=prGame?.debugState();return `pr-${s?.roundId}-${s?.players}`;}));prUi.hud.append(cameras);
}

function setPgScoreboard(show:boolean):void{pgUi.showScoreboard(show);captureUi(show||Boolean(activeOverlay()));if(show){byId("pg-scoreboard").scrollTop=0;byId("pg-scoreboard-close").focus({preventScroll:true});}}
function applyPgRoom(next:PgRoomView):void {
 if(currentFamily!=="planet-gun"||next.code!==currentCode)return;pgRoom=next;pgActionSequence=Math.max(pgActionSequence,next.lastActionSequence??0);pgUi.render(next,playerId);pgStartingSide.render(next,playerId);pgModeUi.render(next,playerId,next.phase==="lobby"?null:pendingPgSnapshot?.mode);pgCharacterSelection.update();pgStrikeBuy.update();pgSiegeFeed.update();
 selectedPgBrandMode = next.configuration.mode ?? "deathmatch";
 applyModeBranding(screens.pgLobby, screens.pgLobby.querySelector<HTMLElement>(".lobby-heading h1")!, "planet-gun", selectedPgBrandMode);
 if(next.phase==="lobby"){const me=next.players.find(p=>p.id===playerId),mode=next.configuration.mode??"deathmatch",side=me?.team==="void"?"defend":"attack",signature=`${next.code}:${mode}:${side}`;if(pgPreferenceApplied!==signature){pgPreferenceApplied=signature;const preference=pgReadCharacterPreference(account.preferences.storage,mode,side);if(preference&&!next.selections?.[playerId])sendPgModeAction({kind:"select",...preference});}pgModeUi.setSnapshot(null,playerId);pgGame?.deactivate();game.setActive(true);game.setHomeFamily("planet-gun");syncLobbyPresentation("planet-gun",next.players,next.hostId);game.setMode("lobby");showScreen("pgLobby");}
 else {game.setActive(false);brGame?.deactivate();prGame?.deactivate();
  if(!pgGame&&!pgLoading)pgLoading=import("./modes/planet-gun/pg-game").then(({PlanetGunGame})=>{pgGame=new PlanetGunGame(game.renderer,canvas,socket,s=>{pgUi.renderSnapshot(s,playerId);const observer=s.players.find(p=>p.id===playerId);pgModeUi.setViewPosition(observer?{...observer.position,y:observer.position.y+(observer.crouched?PG_BALANCE.crouchEye:PG_BALANCE.eye)}:null);pgModeUi.setSnapshot(s.mode??null,playerId,s.serverTime,s.players);pgCharacterSelection.update();pgStrikeBuy.update();pgSiegeFeed.update();},(n,head)=>pgUi.hit(n,head),game.audio);pgGame.onCaptureHint=mode=>pgUi.setCaptureHint(mode);pgGame.onInputMethod=renderInputUi;pgGame.onSpectator=name=>pgUi.setSpectator(name);pgGame.onModeAction=sendPgModeAction;pgGame.onModeMenu=togglePgModeMenu;pgGame.onAim=(weapon,ads,spread,optic)=>pgUi.updateAim(weapon,ads,spread,optic);pgGame.onMenuNavigate=navigateUi;pgGame.onPause=()=>togglePause();pgGame.onScoreboard=()=>setPgScoreboard(!pgUi.scoreboardVisible);pgGame.setSettings(runtimeSettings());if(currentFamily==="planet-gun"&&pgRoom?.phase!=="lobby"){pgGame.activate(playerId,pgRoom?.configuration.mode==="planetwatch");if(pendingPgSnapshot)pgGame.applySnapshot(pendingPgSnapshot);}}).finally(()=>pgLoading=null);
  else pgGame?.activate(playerId,next.configuration.mode==="planetwatch");showScreen(next.phase==="results"?"pgResults":"pgHud");
 }
}
socket.on("pg:room:state",applyPgRoom);
socket.on("pg:match:snapshot",s=>{if(currentFamily!=="planet-gun")return;if(pgRoom)for(const state of s.players){const existing=pgRoom.players.find(p=>p.id===state.id);if(existing)Object.assign(existing,state);}pgActionSequence=Math.max(pgActionSequence,s.mode?.controls?.[playerId]?.lastActionSequence??0);pendingPgSnapshot=s;if(import.meta.env.DEV&&s.mode){let pilots=byId("pg-dev-pilots");if(!pilots){pilots=document.createElement("div");pilots.id="pg-dev-pilots";byId("pg-dev-review").append(pilots);}const signature=s.players.map(p=>p.id+":"+s.mode?.pilots[p.id]?.characterId).join("|");if(signature!==pgPilotReviewSignature){pgPilotReviewSignature=signature;pilots.replaceChildren(...s.players.filter(p=>s.mode?.pilots[p.id]?.characterId).map(p=>{const b=document.createElement("button");b.dataset.pgPilot=p.id;b.textContent=s.mode!.pilots[p.id].characterId??p.name;b.addEventListener("click",()=>pgGame?.setReviewPilot(p.id));return b;}));}}
 if(s.mode?.id==="planetwatch"&&s.mode.pilots[playerId])touchPad.watchTimers(s.mode.pilots[playerId],s.serverTime);
 pendingPgSnapshot=s;if(s.phase==="results")pgModeUi.setMenuOpen(false);pgGame?.applySnapshot(s);if(s.phase==="results"&&currentScreen!=="pgResults")showScreen("pgResults");});
socket.on("pg:combat:shot",s=>{if(currentFamily==="planet-gun")pgGame?.applyShot(s);});
socket.on("pg:error",p=>{if(pgRoom?.phase==="lobby"){pgUi.render(pgRoom,playerId);pgStartingSide.render(pgRoom,playerId);}toast(p.message);});
byId("pg-ready").addEventListener("click",()=>socket.emit("pg:room:ready",{ready:!pgRoom?.players.find(p=>p.id===playerId)?.ready}));
byId("pg-start").addEventListener("click",()=>socket.emit("pg:match:start"));
byId("pg-return").addEventListener("click",()=>socket.emit("pg:match:return"));
for(const id of ["pg-leave-lobby","pg-leave-results"])byId(id).addEventListener("click",()=>void leaveRoom());
byId("pg-shop").addEventListener("click",openShop);byId("pg-pass").addEventListener("click",openPass);byId("pg-settings").addEventListener("click",()=>openSettings("screen"));byId("pg-pause").addEventListener("click",()=>togglePause());
for(const id of ["pg-target","pg-limit","pg-difficulty","pg-fill"])byId(id).addEventListener("change",()=>socket.emit("pg:room:configure",{targetPlayers:Number(byId<HTMLSelectElement>("pg-target").value)as 4|8|12,scoreLimit:Number(byId<HTMLSelectElement>("pg-limit").value)as 25|50|75,botDifficulty:byId<HTMLSelectElement>("pg-difficulty").value as BotDifficulty,fillBots:byId<HTMLInputElement>("pg-fill").checked}));
byId("pg-loadout").addEventListener("change",()=>pgKits.selectPrimaryLegacy(byId<HTMLSelectElement>("pg-loadout").value as import("@planetfall/shared").PgLoadout["primary"]));
byId("pg-edit-kits").addEventListener("click",openPgKits);
byId("pause-kits").addEventListener("click",openPgKits);
byId("pg-scoreboard-toggle").addEventListener("click",()=>setPgScoreboard(true));byId("pg-scoreboard-close").addEventListener("click",()=>setPgScoreboard(false));
if(import.meta.env.DEV){Object.defineProperty(window,"__PLANETFALL_PG_DEBUG__",{value:(includeTrace=false)=>pgGame?.debugState(includeTrace),configurable:true});setInterval(()=>{if(!pgGame)return;let output=byId("pg-dev-state");if(!output){output=document.createElement("output");output.id="pg-dev-state";output.hidden=true;document.body.append(output);}output.textContent=JSON.stringify(pgGame.debugState());},500);}

if(import.meta.env.DEV){const review=document.createElement("details");review.id="pg-dev-review";review.style.cssText="position:absolute;top:120px;left:16px;pointer-events:auto;font-size:11px;background:#08162be0;max-width:190px";const title=document.createElement("summary");title.textContent="DEV · MAP REVIEW";review.append(title);for(const name of ["player","overhead","solar","void","center","left","right","upper","wallRun","westInterior","eastInterior","serviceInterior","habitatSuite","oblique","orbit","crowd3","crowd6"]as const){const b=document.createElement("button");b.textContent=name;b.dataset.pgView=name;b.addEventListener("click",()=>pgGame?.setReviewView(name==="player"?null:name));review.append(b);}for(const enabled of [false,true]){const b=document.createElement("button");b.textContent=enabled?"Batched pilots":"Original pilots";b.dataset.pgBatching=String(enabled);b.addEventListener("click",()=>pgGame?.setPilotBatching(enabled));review.append(b);}review.append(createDevCanvasRecording(canvas,()=>`pg-${pgGame?.debugState().players}`));pgUi.hud.append(review);}

bindingSettings.useStorage(account.preferences.storage);
// The offline launcher can observe page load before the renderer finishes initializing.
if (offlineGame) document.body.dataset.offlineConnecting = 'true';
account.start();
const invited=offlineGame ? null : readRoomInvite(location.href);
if(invited){
  if(invited.ok){applyFamilySelection(invited.invite.family);codeInput.value=invited.invite.code;toast("Invite ready. Enter your name, then select Join Room.");}
  else toast(invited.error);
}

// A downloaded document alone is not a usable menu. Leave retry accessible
// if the module failed to initialize or the screen stylesheet never arrived.
const startup = document.getElementById("game-startup");
if (startup && getComputedStyle(document.documentElement).getPropertyValue("--planetfall-ui").trim() === "ready") {
  document.body.dataset.appReady = "true";
  startup.remove();
}
