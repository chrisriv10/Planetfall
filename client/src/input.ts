import {sampleTouch} from "./touch-pad";
import { BindingState } from "./binding-state";
import { bindingTokenLabel, getBindingTokens, textInputOwnsBindings, type BindingAction, type BindingContext, type BindingSettings } from "./input-bindings";
import { bindingSettings, type BindingSettingsStore } from "./binding-settings";

export type InputMethod = "keyboard" | "gamepad";
export type InputAction = "jump" | "burst" | "crouch" | "interact" | "switchWeapon" | "repair" | "fire" | "grapple" | "emote" | "leaderboard" | "map" | "inventory" | "ping" | "cancel" | "nextTarget" | "previousTarget" | "pause" | "confirm";

export type ButtonState = { held: boolean; pressed: boolean; released: boolean };

export interface InputFrame {
  method: InputMethod;
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  jump: ButtonState;
  burst: ButtonState;
  crouch: ButtonState;
  interact: ButtonState;
  switchWeapon: ButtonState;
  repair: ButtonState;
  fire: ButtonState;
  grapple: ButtonState;
  emote: ButtonState;
  leaderboard: ButtonState;
  map: ButtonState;
  inventory: ButtonState;
  ping: ButtonState;
  cancel: ButtonState;
  nextTarget: ButtonState;
  previousTarget: ButtonState;
  pause: ButtonState;
  confirm: ButtonState;
  menuX: -1 | 0 | 1;
  menuY: -1 | 0 | 1;
  directSlot: number | null;
}

export function radialDeadzone(x: number, y: number, deadzone: number): { x: number; y: number; magnitude: number } {
  const magnitude = Math.min(1, Math.hypot(x, y));
  if (magnitude <= deadzone) return { x: 0, y: 0, magnitude: 0 };
  const scaled = (magnitude - deadzone) / (1 - deadzone);
  return { x: x / magnitude * scaled, y: y / magnitude * scaled, magnitude: scaled };
}

export function responseCurve(value: number, exponent = 1.55): number {
  return Math.sign(value) * Math.pow(Math.abs(value), exponent);
}

export function curveStick(x: number, y: number, exponent = 1.55): { x: number; y: number } {
  const magnitude = Math.hypot(x, y);
  if (magnitude === 0) return { x: 0, y: 0 };
  const curvedMagnitude = Math.pow(Math.min(1, magnitude), exponent);
  return { x: x / magnitude * curvedMagnitude, y: y / magnitude * curvedMagnitude };
}

export class EdgeTracker<T extends string> {
  private previous = new Set<T>();

  forget(action: T): void { this.previous.delete(action); }

  update(active: Iterable<T>): { held: Set<T>; pressed: Set<T>; released: Set<T> } {
    const held = new Set(active);
    const pressed = new Set([...held].filter((action) => !this.previous.has(action)));
    const released = new Set([...this.previous].filter((action) => !held.has(action)));
    this.previous = held;
    return { held, pressed, released };
  }
}

const bindingToInput: Partial<Record<BindingAction, InputAction>> = {
  jump: "jump", sprint: "burst", crouch: "crouch", interact: "interact", switchWeapon: "switchWeapon", repair: "repair", reload: "repair", fire: "fire", aim: "grapple", emote: "emote", scoreboard: "leaderboard", map: "map", inventory: "inventory", ping: "ping", pause: "cancel", nextTarget: "nextTarget", previousTarget: "previousTarget"
};
const inputToBinding: Partial<Record<InputAction, BindingAction>> = {
  jump: "jump", burst: "sprint", crouch: "crouch", interact: "interact", switchWeapon: "switchWeapon", repair: "repair", fire: "fire", grapple: "aim", emote: "emote", leaderboard: "scoreboard", map: "map", inventory: "inventory", ping: "ping", cancel: "pause", pause: "pause", nextTarget: "nextTarget", previousTarget: "previousTarget"
};

const gamepadButtonMap: Partial<Record<number, InputAction>> = {
  0: "jump",
  1: "burst",
  2: "interact",
  3: "switchWeapon",
  4: "previousTarget",
  5: "repair",
  6: "grapple",
  7: "fire",
  8: "leaderboard",
  9: "pause",
  10: "burst",
  11: "crouch"
};

const emptyButton = (): ButtonState => ({ held: false, pressed: false, released: false });

export function nativeControlOwnsKeyboardCode(code: string, target: EventTarget | null): boolean {
  if (code !== "Enter") return false;
  const element = target as { tagName?: string; isContentEditable?: boolean } | null;
  const tag = element?.tagName?.toUpperCase();
  return element?.isContentEditable === true || tag === "BUTTON" || tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA" || tag === "A";
}

export class GameInput {
  method: InputMethod = "keyboard";
  onMethodChange?: (method: InputMethod) => void;
  private methodListeners = new Set<(method: InputMethod) => void>();
  private keys = new Set<string>();
  private readonly bindings: BindingState;
  private gameplayBlocked = false;
  private mouseLookX = 0;
  private mouseLookY = 0;
  private keyboardEdges = new EdgeTracker<InputAction>();
  private gamepadEdges = new EdgeTracker<InputAction>();
  private pendingPressed = new Set<InputAction>();
  private pendingReleased = new Set<InputAction>();
  private consumedKeyboardActions = new Set<InputAction>();
  private lastMethodChange = 0;
  private previousMenuX = 0;
  private previousMenuY = 0;
  private triggerFireHeld = false;
  private triggerGrappleHeld = false;
  private pendingDirectSlot: number | null = null;

  constructor(private readonly canvas: HTMLCanvasElement, store: BindingSettingsStore = bindingSettings) {
    this.bindings = new BindingState("planetfall", store.get());
    store.subscribe(settings => this.setBindingSettings(settings));
    addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.isComposing || textInputOwnsBindings(event.target) || nativeControlOwnsKeyboardCode(event.code, event.target)) return;
      if (event.altKey || event.metaKey || event.code === "Tab" && (event.ctrlKey || event.shiftKey)) return;
      const policy = { capturedGameplay: !this.gameplayBlocked && typeof document !== "undefined" && document.pointerLockElement === this.canvas };
      if (!event.ctrlKey && ["Escape", "Enter", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.code)) {
        this.keys.add(event.code);
        const action = event.code === "Escape" ? "cancel" : event.code === "Enter" ? "confirm" : null;
        if (action && !event.repeat) this.pendingPressed.add(action);
        if (event.code.startsWith("Arrow")&&!this.gameplayBlocked) event.preventDefault();
      }
      if (this.bindings.ownsKeyboardEvent(event, policy)) event.preventDefault();
      this.bindings.keyDown(event, policy);
      if (!event.repeat) this.markMethod("keyboard");
    });
    addEventListener("keyup", (event) => {
      this.keys.delete(event.code);
      this.bindings.keyUp(event);
      const action = event.code === "Escape" ? "cancel" : event.code === "Enter" ? "confirm" : null;
      if (action && this.consumedKeyboardActions.delete(action)) {
        this.pendingPressed.delete(action);
        this.pendingReleased.delete(action);
        this.keyboardEdges.forget(action);
      } else if (action) this.pendingReleased.add(action);
    });
    addEventListener("mousemove", (event) => {
      if (this.gameplayBlocked || document.pointerLockElement !== this.canvas) {
        if (Math.abs(event.movementX) + Math.abs(event.movementY) > 4) this.markMethod("keyboard");
        return;
      }
      this.mouseLookX += event.movementX;
      this.mouseLookY += event.movementY;
      if (Math.abs(event.movementX) + Math.abs(event.movementY) > 2) this.markMethod("keyboard");
    });
    this.canvas.addEventListener("mousedown", (event) => {
      if (!event.defaultPrevented && !event.altKey && !event.metaKey && !this.gameplayBlocked && document.pointerLockElement === this.canvas) {
        if (this.bindings.mouseDown(event.button).length) event.preventDefault();
      }
      this.markMethod("keyboard");
    });
    addEventListener("mouseup", (event) => {
      this.bindings.mouseUp(event.button);
    });
    this.canvas.addEventListener("wheel", (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || this.gameplayBlocked || document.pointerLockElement !== this.canvas) return;
      if (this.bindings.wheel(event.deltaY).length) event.preventDefault();
      this.markMethod("keyboard");
    }, { passive: false });
    addEventListener("blur", () => this.clearHeldInputs());
    if (typeof document !== "undefined") {
      // The browser can deliver input for the locked canvas before the queued
      // acquisition event. Only a loss of ownership invalidates that input.
      document.addEventListener("pointerlockchange", () => {
        if (document.pointerLockElement !== this.canvas) this.clearHeldInputs();
      });
      document.addEventListener("compositionstart", () => this.clearHeldInputs());
      document.addEventListener("focusin", event => { if (textInputOwnsBindings(event.target)) this.clearHeldInputs(); });
    }
    addEventListener("gamepaddisconnected", () => {
      this.triggerFireHeld = false;
      this.triggerGrappleHeld = false;
      if (this.method === "gamepad") this.markMethod("keyboard", true);
    });
  }

  /** A synchronous UI handler already owns this press; suppress it through release. */
  consumeKeyboardAction(action: InputAction): void {
    const binding = action === "repair" && this.bindings.getContext() === "battle-royale" ? "reload" : inputToBinding[action];
    if (binding) this.bindings.consume(binding);
    this.consumedKeyboardActions.add(action);
    this.pendingPressed.delete(action);
    this.pendingReleased.delete(action);
  }

  setBindingContext(context: BindingContext): void { if (context !== this.bindings.getContext()) { this.bindings.setContext(context); this.clearHeldInputs(); } }
  getBindingContext(): BindingContext { return this.bindings.getContext(); }
  setBindingSettings(settings: BindingSettings): void { this.bindings.setSettings(settings); }
  /** Gameplay capture gate; fixed menu Escape/arrows/Enter remain accessible. */
  setGameplayBlocked(blocked: boolean): void { if (blocked !== this.gameplayBlocked) { this.gameplayBlocked = blocked; this.bindings.setBlocked(blocked); this.clearHeldInputs(); } }
  clearHeldInputs(): void {
    this.bindings.clear(); this.keys.clear(); this.pendingPressed.clear(); this.pendingReleased.clear(); this.consumedKeyboardActions.clear();
    this.mouseLookX = 0; this.mouseLookY = 0; this.pendingDirectSlot = null; this.previousMenuX = 0; this.previousMenuY = 0;
  }

  sample(): InputFrame {
    const keyboardActive = new Set<InputAction>();
    for (const code of this.keys) {
      const action = code === "Escape" ? "cancel" : code === "Enter" ? "confirm" : null;
      if (action) keyboardActive.add(action);
    }
    const keyboard = this.keyboardEdges.update(keyboardActive);
    const bound = this.bindings.sample();
    const touch=this.gameplayBlocked?null:sampleTouch(this.bindings.getContext()==="battle-royale"?"battle-royale":"planetfall");
    if(touch)for(const kind of ["held","pressed","released"] as const)for(const action of touch[kind])bound[kind].add(action);
    for (const kind of ["held", "pressed", "released"] as const) for (const action of bound[kind]) {
      const mapped = bindingToInput[action];
      if (mapped) keyboard[kind].add(mapped);
      if (kind === "pressed" && /^slot[1-5]$/.test(action)) this.pendingDirectSlot = Number(action.slice(-1)) - 1;
    }

    const gamepad = this.pollGamepad();
    if (this.gameplayBlocked) gamepad.actions = new Set([...gamepad.actions].filter(action => ["cancel", "confirm", "pause"].includes(action)));
    const padEdges = this.gamepadEdges.update(gamepad.actions);
    const held = new Set<InputAction>([...keyboard.held, ...padEdges.held]);
    const pressed = new Set<InputAction>([...keyboard.pressed, ...padEdges.pressed, ...this.pendingPressed]);
    const released = new Set<InputAction>([...keyboard.released, ...padEdges.released, ...this.pendingReleased].filter((action) => !held.has(action)));
    for (const action of this.consumedKeyboardActions) {
      // Keep independent controller input intact while consuming the keyboard edge.
      if (!padEdges.held.has(action)) held.delete(action);
      if (!padEdges.pressed.has(action)) pressed.delete(action);
      if (!padEdges.released.has(action)) released.delete(action);
      if (!keyboardActive.has(action)) this.consumedKeyboardActions.delete(action);
    }
    const keyboardMoveX = Number(bound.held.has("moveRight")) - Number(bound.held.has("moveLeft"));
    const keyboardMoveY = Number(bound.held.has("moveForward")) - Number(bound.held.has("moveBackward"));
    const usePadMove = !this.gameplayBlocked && this.method === "gamepad" && gamepad.move.magnitude > 0;
    const button = (action: InputAction): ButtonState => ({ held: held.has(action), pressed: pressed.has(action), released: released.has(action) });
    const menuXRaw = gamepad.menuX || Number(this.keys.has("ArrowRight")) - Number(this.keys.has("ArrowLeft"));
    const menuYRaw = gamepad.menuY || Number(this.keys.has("ArrowDown")) - Number(this.keys.has("ArrowUp"));
    const menuX = menuXRaw !== 0 && this.previousMenuX === 0 ? Math.sign(menuXRaw) as -1 | 1 : 0;
    const menuY = menuYRaw !== 0 && this.previousMenuY === 0 ? Math.sign(menuYRaw) as -1 | 1 : 0;
    this.previousMenuX = menuXRaw;
    this.previousMenuY = menuYRaw;

    const frame: InputFrame = {
      method: this.method,
      moveX: usePadMove ? gamepad.move.x : touch?.x||keyboardMoveX,
      moveY: usePadMove ? -gamepad.move.y : -(touch?.y??0)||keyboardMoveY,
      lookX: this.mouseLookX + (touch?.dx??0) + (this.gameplayBlocked ? 0 : gamepad.look.x),
      lookY: this.mouseLookY + (touch?.dy??0) + (this.gameplayBlocked ? 0 : gamepad.look.y),
      jump: button("jump"), burst: button("burst"), crouch: button("crouch"), interact: button("interact"), switchWeapon: button("switchWeapon"),
      repair: button("repair"), fire: button("fire"), grapple: button("grapple"), emote: button("emote"), leaderboard: button("leaderboard"), cancel: button("cancel"),
      map: button("map"), inventory:button("inventory"), ping: button("ping"),
      nextTarget: button("nextTarget"), previousTarget: button("previousTarget"), pause: button("pause"), confirm: button("confirm"),
      menuX, menuY,
      directSlot: this.pendingDirectSlot
    };
    this.mouseLookX = 0;
    this.mouseLookY = 0;
    this.pendingPressed.clear();
    this.pendingReleased.clear();
    this.pendingDirectSlot = null;
    return frame;
  }

  vibrate(duration: number, strongMagnitude: number, weakMagnitude = strongMagnitude * 0.55): void {
    if (this.method !== "gamepad") return;
    const gamepad = navigator.getGamepads?.().find((pad) => pad?.connected && pad.mapping === "standard");
    const actuator = gamepad?.vibrationActuator as GamepadHapticActuator & { playEffect?: (type: string, params: Record<string, number>) => Promise<unknown> } | undefined;
    if (!actuator?.playEffect) return;
    void actuator.playEffect("dual-rumble", {
      duration,
      startDelay: 0,
      strongMagnitude: Math.min(1, Math.max(0, strongMagnitude)),
      weakMagnitude: Math.min(1, Math.max(0, weakMagnitude))
    }).catch(() => undefined);
  }

  subscribeMethodChange(listener: (method: InputMethod) => void): () => void {
    this.methodListeners.add(listener);
    return () => this.methodListeners.delete(listener);
  }

  private pollGamepad(): { actions: Set<InputAction>; move: ReturnType<typeof radialDeadzone>; look: { x: number; y: number }; menuX: -1 | 0 | 1; menuY: -1 | 0 | 1 } {
    const pad = navigator.getGamepads?.().find((entry) => entry?.connected && entry.mapping === "standard");
    if (!pad) {
      this.triggerFireHeld = false;
      this.triggerGrappleHeld = false;
      return { actions: new Set(), move: { x: 0, y: 0, magnitude: 0 }, look: { x: 0, y: 0 }, menuX: 0, menuY: 0 };
    }
    const move = radialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.14);
    const rawLook = radialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.12);
    const look = curveStick(rawLook.x, rawLook.y);
    const actions = new Set<InputAction>();
    for (const [indexText, action] of Object.entries(gamepadButtonMap)) if (action && pad.buttons[Number(indexText)]?.pressed) actions.add(action);
    if (pad.buttons[0]?.pressed) actions.add("confirm");
    if (pad.buttons[1]?.pressed) actions.add("cancel");
    if (pad.buttons[5]?.pressed) actions.add("nextTarget");
    if (pad.buttons[12]?.pressed) actions.add("emote");
    if (pad.buttons[13]?.pressed) actions.add("map");
    if (pad.buttons[14]?.pressed) actions.add("ping");
    const grappleValue = pad.buttons[6]?.value ?? 0;
    const fireValue = pad.buttons[7]?.value ?? 0;
    this.triggerGrappleHeld = this.triggerGrappleHeld ? grappleValue > 0.35 : grappleValue > 0.55;
    this.triggerFireHeld = this.triggerFireHeld ? fireValue > 0.35 : fireValue > 0.55;
    if (this.triggerGrappleHeld) actions.add("grapple"); else actions.delete("grapple");
    if (this.triggerFireHeld) actions.add("fire"); else actions.delete("fire");
    const dpadX = Number(pad.buttons[15]?.pressed) - Number(pad.buttons[14]?.pressed);
    const dpadY = Number(pad.buttons[13]?.pressed) - Number(pad.buttons[12]?.pressed);
    const menuX = Math.abs(move.x) > .62 ? Math.sign(move.x) as -1 | 1 : dpadX ? Math.sign(dpadX) as -1 | 1 : 0;
    const menuY = Math.abs(move.y) > .62 ? Math.sign(move.y) as -1 | 1 : dpadY ? Math.sign(dpadY) as -1 | 1 : 0;
    const active = actions.size > 0 || move.magnitude > .18 || Math.hypot(look.x, look.y) > .12 || dpadX !== 0 || dpadY !== 0;
    if (active) this.markMethod("gamepad");
    return { actions, move, look, menuX, menuY };
  }

  private markMethod(method: InputMethod, force = false): void {
    const now = performance.now();
    if (method === this.method || (!force && now - this.lastMethodChange < 220)) return;
    this.method = method;
    this.lastMethodChange = now;
    this.onMethodChange?.(method);
    for (const listener of this.methodListeners) listener(method);
  }
}

export function inputLabel(action: "move" | "jump" | "burst" | "interact" | "switchWeapon" | "repair" | "fire" | "grapple" | "emote" | "cancel" | "nextTarget" | "previousTarget", method: InputMethod, context: BindingContext = "planetfall", settings: BindingSettings = bindingSettings.get()): string {
  const gamepad: Record<string, string> = {
    move: "LS", jump: "A", burst: "B", interact: "X", switchWeapon: "Y", repair: "RB", fire: "RT", grapple: "LT", emote: "D↑", cancel: "B", nextTarget: "RB", previousTarget: "LB"
  };
  if (method === "gamepad") return gamepad[action];
  if (action === "move") {
    const tokens = (["moveForward", "moveLeft", "moveBackward", "moveRight"] as const).map(direction => getBindingTokens(settings, context, direction)[0]);
    return tokens.join("") === "KeyWKeyAKeySKeyD" ? "WASD" : tokens.map(token => token ? bindingTokenLabel(token) : "—").join(" ");
  }
  const binding = action === "repair" && context === "battle-royale" ? "reload" : inputToBinding[action];
  const token = binding && getBindingTokens(settings, context, binding)[0];
  return token ? bindingTokenLabel(token) : "UNBOUND";
}
