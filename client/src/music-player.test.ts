import {afterEach, beforeEach, expect, it, vi} from "vitest";
import {GameAudio, musicSceneForScreen} from "./audio";
import {MUSIC_TRACKS} from "./audio-catalog";
import {FakeAudio, FakeAudioContext, installAudioFakes} from "./audio-test-fakes";

const track = (id: keyof typeof MUSIC_TRACKS) => FakeAudio.instances.find(t => t.src === MUSIC_TRACKS[id].url)!;
const playing = () => FakeAudio.instances.filter(t => !t.paused).map(t => t.src);
const settle = () => vi.advanceTimersByTimeAsync(300);
let audio:GameAudio;

beforeEach(async () => {
  vi.useFakeTimers();
  installAudioFakes();
  audio = new GameAudio();
  audio.unlock();
  await vi.advanceTimersByTimeAsync(1000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("retires the previous song even if the next play request never settles",async()=>{
  const race=track("planet-run");
  const play=vi.spyOn(race,"play").mockImplementation(()=>new Promise<void>(()=>{}));
  audio.setMusicScene("planet-run");
  await vi.advanceTimersByTimeAsync(2000);
  expect(track("menu").paused).toBe(true);
  audio.unlock();
  expect(play).toHaveBeenCalledTimes(1);
});

it("does not strand menu music when the browser rejects the new track",async()=>{
  vi.spyOn(track("planet-run"),"play").mockRejectedValueOnce(new Error("play denied"));
  audio.setMusicScene("planet-run");
  await vi.advanceTimersByTimeAsync(2000);
  expect(playing()).toEqual([]);
  audio.unlock();
  await settle();
  expect(playing()).toEqual([MUSIC_TRACKS["planet-run"].url]);
});

it("keeps one playhead even during rapid switches across game families",async()=>{
  for(const scene of ["planet-run","planet-gun","game","battle-royale","planet-run","menu"] as const){
    audio.setMusicScene(scene);
    expect(playing().length).toBeLessThanOrEqual(1);
    await vi.advanceTimersByTimeAsync(50);
    expect(playing().length).toBeLessThanOrEqual(1);
  }
  await settle();
  expect(playing()).toEqual([MUSIC_TRACKS.menu.url]);
});

function delayNextPlay(element:FakeAudio) {
  let finish!:()=>void;
  vi.spyOn(element,"play").mockImplementationOnce(()=>new Promise<void>(resolve=>{
    finish=()=>{element.paused=false;resolve();};
  }));
  return async()=>{finish();await Promise.resolve();};
}

it("cancels late playback without pausing a newer request for the same song",async()=>{
  const race=track("planet-run");
  const stale=delayNextPlay(race);
  audio.setMusicScene("planet-run");
  await settle();
  audio.setMusicScene("menu");
  await settle();
  await stale();
  expect(playing()).toEqual([MUSIC_TRACKS.menu.url]);

  const older=delayNextPlay(race);
  audio.setMusicScene("planet-run");
  await settle();
  audio.setMusicScene("planet-gun");
  audio.setMusicScene("planet-run");
  await settle();
  await older();
  expect(playing()).toEqual([race.src]);
  expect(race.volume).toBeGreaterThan(0);
});

it("does not revive muted or backgrounded playback and restores the user's level",async()=>{
  audio.setVolumes(.37,.6);
  const menu=track("menu"), level=menu.volume;
  expect(level).toBeCloseTo(MUSIC_TRACKS.menu.gain*.37);
  const finish=delayNextPlay(track("planet-run"));
  audio.setMusicScene("planet-run");
  await settle();
  audio.setVolumes(0,.6);
  await finish();
  audio.unlock();
  expect(playing()).toEqual([]);
  audio.setMusicSuspended(true);
  audio.setMusicScene("menu");
  audio.setVolumes(.37,.6);
  await settle();
  expect(playing()).toEqual([]);
  audio.setMusicSuspended(false);
  audio.setMusicSuspended(false);
  await settle();
  expect(menu.plays).toBe(2);
  expect(menu.volume).toBeCloseTo(level);
  expect(playing()).toEqual([menu.src]);
});

it("waits for the result and ignores repeated stage and screen updates",async()=>{
  audio.setMusicScene(musicSceneForScreen("prLobby"));
  audio.setMusicScene(musicSceneForScreen("prHud"));
  await settle();
  for(const stage of ["preview","countdown","racing","qualified","next","spectating","final"] as const){
    audio.setRunStage(stage);
    audio.setMusicScene("planet-run");
    audio.unlock();
    await settle();
  }
  audio.setMusicScene(musicSceneForScreen("prResults"));
  await settle();
  expect(track("planet-run").plays).toBe(1);
  expect(playing()).toEqual([track("planet-run").src]);
  audio.setRunStage("victory");
  audio.setRunStage("victory");
  await settle();
  expect(playing()).toEqual([track("game").src]);
  audio.setMusicScene("menu");
  await settle();
  expect(playing()).toEqual([track("menu").src]);
});

it("releases every route exactly once and invalidates pending requests on teardown",async()=>{
  const ctx=FakeAudioContext.instances[0], close=vi.fn();
  Object.assign(ctx,{close});
  const media=FakeAudio.instances.map(el=>Object.assign(el,{removeAttribute:vi.fn(),load:vi.fn()}));
  const finish=delayNextPlay(track("planet-run"));
  audio.setMusicScene("planet-run");
  await settle();
  audio.dispose();
  audio.dispose();
  await finish();
  audio.unlock();
  audio.setMusicScene("game");
  await settle();
  expect(playing()).toEqual([]);
  expect(audio.debugState().musicElements).toBe(0);
  expect(close).toHaveBeenCalledTimes(1);
  expect(ctx.createMediaElementSource).toHaveBeenCalledTimes(media.length);
  for(const {value} of ctx.createMediaElementSource.mock.results)expect(value.disconnect).toHaveBeenCalledTimes(1);
  for(const el of media){
    expect(el.removeAttribute).toHaveBeenCalledWith("src");
    expect(el.load).toHaveBeenCalledTimes(1);
  }
});
