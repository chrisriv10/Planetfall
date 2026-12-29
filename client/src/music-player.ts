import { MUSIC_TRACKS } from "./audio-catalog";

export type MusicTrack = keyof typeof MUSIC_TRACKS;
const FADE_MS = 90;

type Route = {
  source: MediaElementAudioSourceNode;
  filter: BiquadFilterNode;
  envelope: GainNode;
};

/** One transport for the whole application. A media element can have only one
 * Web Audio source, so keep a bounded pool and release it on application exit. */
export class MusicPlayer {
  private readonly elements = new Map<MusicTrack, HTMLAudioElement>();
  private readonly routes = new Map<HTMLAudioElement, Route>();
  private context?: AudioContext;
  private selected: MusicTrack = "menu";
  private pending?: HTMLAudioElement;
  private outgoing?: HTMLAudioElement;
  private deadline?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private suspended = false;
  private volume = 0;
  private cutoff = 20000;

  constructor() {
    for (const [id, track] of Object.entries(MUSIC_TRACKS)) {
      const element = new Audio(track.url);
      element.preload = "metadata";
      element.loop = true;
      element.volume = 0;
      this.elements.set(id as MusicTrack, element);
    }
  }

  get size() { return this.elements.size; }
  private get active() { return this.elements.get(this.selected)!; }

  attach(context: AudioContext, output: AudioNode): void {
    if (this.context) return;
    this.context = context;
    for (const element of this.elements.values()) {
      const source = context.createMediaElementSource(element);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = .5;
      const envelope = context.createGain();
      envelope.gain.value = 0;
      source.connect(filter).connect(envelope).connect(output);
      this.routes.set(element, { source, filter, envelope });
    }
    this.filter(false);
  }

  select(id: MusicTrack, volume: number, cutoff: number): void {
    const changed = this.selected !== id;
    const previous = this.active;
    if (changed) {
      this.finishFade();
      ++this.generation;
      if (this.pending || previous.paused || this.suspended || !volume) {
        this.stop(previous);
      } else {
        // Run the fade on the audio clock even if loading the course blocks JS.
        // Never depend on the incoming play() promise for outgoing cleanup.
        this.outgoing = previous;
        this.ramp(previous, 0);
        // Never leave two playheads running during a slow renderer load.
        this.deadline = setTimeout(() => {
          this.finishFade();
          this.ensurePlaying();
        }, FADE_MS);
      }
      this.pending = undefined;
      this.selected = id;
    }
    const filterChanged = changed || cutoff !== this.cutoff;
    this.cutoff = cutoff;
    if (filterChanged) this.filter(!changed);
    const wasMuted = !this.volume;
    this.volume = volume;
    if (!volume) {
      if (!wasMuted) this.silence();
      return;
    }
    if (!this.suspended) this.active.volume = volume;
    if (changed || wasMuted) this.ensurePlaying();
  }

  /** Idempotent even on browsers where paused stays true during startup. */
  ensurePlaying(): void {
    if (!this.context || this.suspended || !this.volume || this.pending || this.outgoing) return;
    const element = this.active;
    if (!element.paused) return;
    const generation = ++this.generation;
    this.pending = element;
    element.volume = this.volume;
    this.ramp(element, 0, false);
    void element.play().then(() => {
      if (generation !== this.generation) {
        // An old promise may settle after A -> B -> A. The new A owns its route.
        if (this.suspended || !this.volume || (element !== this.active && element !== this.outgoing)) this.stop(element);
        return;
      }
      this.pending = undefined;
      this.ramp(element, 1);
    }, () => {
      if (generation !== this.generation) return;
      this.pending = undefined;
      this.stop(element);
      // A later user gesture can retry a browser-blocked start.
    });
  }

  setSuspended(value: boolean): void {
    if (value === this.suspended) return;
    this.suspended = value;
    if (value) this.silence();
    else this.ensurePlaying();
  }

  private filter(smooth: boolean): void {
    const route = this.routes.get(this.active);
    if (route && this.context) this.schedule(route.filter.frequency, this.cutoff, smooth ? .42 : 0);
  }

  private ramp(element: HTMLAudioElement, target: number, smooth = true): void {
    const route = this.routes.get(element);
    if (route) this.schedule(route.envelope.gain, target, smooth ? FADE_MS / 1000 : 0);
  }

  private schedule(param: AudioParam, value: number, duration: number): void {
    const now = this.context!.currentTime;
    const current = param.value;
    param.cancelScheduledValues(now);
    param.setValueAtTime(duration ? current : value, now);
    if (duration) param.linearRampToValueAtTime(value, now + duration);
  }

  private stop(element: HTMLAudioElement): void {
    this.ramp(element, 0, false);
    element.volume = 0;
    element.pause(); // also aborts a pending play() without losing the playhead
  }

  private finishFade(): void {
    if (this.deadline !== undefined) clearTimeout(this.deadline);
    this.deadline = undefined;
    if (this.outgoing) this.stop(this.outgoing);
    this.outgoing = undefined;
  }

  private silence(): void {
    ++this.generation;
    this.pending = undefined;
    this.finishFade();
    this.stop(this.active);
  }

  dispose(): void {
    if (!this.elements.size) return;
    this.silence();
    this.suspended = true;
    for (const element of this.elements.values()) {
      const route = this.routes.get(element);
      route?.source.disconnect();
      route?.filter.disconnect();
      route?.envelope.disconnect();
      element.removeAttribute("src");
      element.load();
    }
    this.routes.clear();
    this.elements.clear();
    this.context = undefined;
  }
}
