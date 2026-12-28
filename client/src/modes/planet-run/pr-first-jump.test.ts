import {describe,it,expect} from "vitest";
import {PrFirstJump} from "./pr-first-jump";
import {createPlayerGuide} from "../../player-guide";
const race={phase:"running" as const,roundIndex:0,roundStartedAt:100,serverTime:101};
const pilot={id:"human",status:"active" as const,grounded:true,velocity:{x:0,y:0,z:0},lastInputSequence:0};
const jumping={...pilot,grounded:false,velocity:{x:0,y:7,z:0},lastInputSequence:3};
describe("PlanetRun jump coaching",()=>{
 it("requires a local attempt and authoritative takeoff, then yields for future rounds and relaunch",()=>{
  const lesson=new PrFirstJump(),data=new Map<string,string>();
  const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
  const guide=createPlayerGuide({storage});
  expect(lesson.update(race,pilot,true)).toBe(false);expect(lesson.cue).toBe("run-jump");
  expect(lesson.update(race,jumping,true)).toBe(false);
  lesson.input(3);
  expect(lesson.update(race,{...jumping,lastInputSequence:2},true)).toBe(false);
  expect(lesson.update(race,{...pilot,lastInputSequence:3},true)).toBe(false);
  expect(lesson.update({...race,serverTime:220},jumping,true)).toBe(true);
  guide.skipFamily("planet-run");
  lesson.update({...race,serverTime:240},jumping,false);expect(lesson.cue).toBe("run-success");
  lesson.update({...race,serverTime:1700},pilot,false);expect(lesson.cue).toBeNull();
  const reloaded=createPlayerGuide({storage});expect(reloaded.getState().completed["planet-run"]).toBe(true);
  reloaded.reset("planet-run");expect(reloaded.getState().completed["planet-run"]).toBe(false);
 });
 it("does not credit stale attempts, nonplayers or reconnects, and times out without intercepting input",()=>{
  const lesson=new PrFirstJump();
  lesson.update(race,pilot,true);lesson.input(1);
  expect(lesson.update({...race,roundIndex:1},jumping,true)).toBe(false);
  lesson.update(race,{...pilot,status:"qualified"},true);expect(lesson.cue).toBeNull();
  lesson.update(race,pilot,true);lesson.input(1);lesson.reset();
  expect(lesson.update(race,jumping,true)).toBe(false);
  expect(lesson.update({...race,serverTime:9000},pilot,true)).toBe(true);expect(lesson.cue).toBeNull();
 });
});