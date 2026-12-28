import {afterEach,expect,it,vi} from "vitest";
import {GameAudio} from "./audio";
import {AUDIO_CUES,MUSIC_TRACKS} from "./audio-catalog";
import {RaceAudio} from "./music-stages";
import {FakeAudio,installAudioFakes} from "./audio-test-fakes";

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();vi.restoreAllMocks();});

it("plays each race milestone once across rematches, stale frames and a reconnect",()=>{
 const race=new RaceAudio();
 for(let i=0;i<2;i++){
  race.reset();
  const me={id:"local",checkpoint:0,status:"active" as const};
  const s={roundIndex:0,roundId:"cargo-cyclone" as const,phase:"intro" as const,serverTime:1,phaseEndsAt:3002,winnerId:null};
  expect(race.next(s,me)?.stage).toBe("preview");
  const count={...s,phase:"countdown" as const,serverTime:2};
  expect(race.next(count,me)?.cue).toBe("countdown");
  expect(race.next({...count,serverTime:3},me)?.cue).toBeUndefined();
  const run={...s,phase:"running" as const,serverTime:3002};
  expect(race.next(run,me)).toEqual({stage:"racing",cue:"go"});
  expect(race.next(count,me)).toBeNull();
  expect(race.next({...run,serverTime:4000},{...me,checkpoint:1})?.cue).toBe("checkpoint");
  const qualified={...me,status:"qualified" as const};
  expect(race.next({...run,serverTime:5000},qualified)).toEqual({stage:"qualified",cue:"qualify"});
  expect(race.next({...run,serverTime:5010},qualified)?.cue).toBeUndefined();
  expect(race.next({...s,roundIndex:1,serverTime:6000},me)?.stage).toBe("next");
  const final={...run,roundIndex:1,roundId:"shatterdeck" as const,serverTime:7000};
  expect(race.next(final,me)?.stage).toBe("final");
  if(i)expect(race.next({...final,serverTime:7100},{...me,status:"eliminated"})).toEqual({stage:"spectating",cue:"eliminate"});
  const end={...final,winnerId:i?"rival":"local",phase:"results" as const,serverTime:8000};
  expect(race.next(end,me)).toEqual({stage:i?"eliminated":"victory",won:!i});
  expect(race.next({...end,serverTime:8001},me)?.won).toBeUndefined();
  race.reset();
  expect(race.next(end,me)?.won).toBeUndefined();
 }
 const cue=(name:string)=>AUDIO_CUES[name]!.layers[0]!.pool[0]!.sample;
 expect(new Set(["pr.go","pr.qualify","match.win"].map(cue)).size).toBe(3);
});

it("retains a single playhead across stage changes, honors mute and cancels outgoing scenes",async()=>{
 vi.useFakeTimers();installAudioFakes();
 const audio=new GameAudio();audio.unlock();
 audio.setMusicScene("planet-run");
 const run=FakeAudio.instances.find(t=>t.src===MUSIC_TRACKS["planet-run"].url)!;
 for(const stage of ["countdown","racing","qualified","next","final","victory"] as const){
   audio.setRunStage(stage);audio.unlock();await vi.advanceTimersByTimeAsync(700);
   expect(run.plays).toBe(1);expect(run.volume).toBeGreaterThan(0);
 }
 audio.setVolumes(0,0);
 audio.setMusicScene("battle-royale");audio.setRoyaleStage("closing");
 audio.setMusicScene("planet-run");audio.setMusicScene("menu");
 await vi.advanceTimersByTimeAsync(1500);
 expect(FakeAudio.instances.every(t=>t.volume===0)).toBe(true);
 expect(run.paused).toBe(true);
 audio.setVolumes(1,1);audio.unlock();await vi.advanceTimersByTimeAsync(1000);
 expect(FakeAudio.instances.filter(t=>!t.paused).map(t=>t.src)).toEqual([MUSIC_TRACKS.menu.url]);
});
