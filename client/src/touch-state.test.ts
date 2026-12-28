import {describe,it,expect} from "vitest";
import {TouchState} from "./touch-state";

const point={x:10,y:20},stick={...point,radius:32};
describe("multi-touch ownership",()=>{
 it("keeps look, bounded analog motion and jump independent",()=>{
  const t=new TouchState();t.start(1,"stick",point);t.start(2,"look",point);t.start(3,"jump",point);
  expect(t.start(4,"stick",point)).toBe(false);
  t.move(1,{x:10,y:-99},stick);t.move(2,{x:24,y:28},stick);
  expect(t.sample()).toMatchObject({x:0,y:-1,dx:14,dy:8,held:new Set(["jump"]),pressed:new Set(["jump"])});
  t.end(1);expect(t.sample()).toMatchObject({y:0,dx:0,dy:0,held:new Set(["jump"])});
  t.end(3);expect(t.sample().released.has("jump")).toBe(true);
 });
 it("does not lose quick taps or carry cancelled fire through overlays",()=>{
  const t=new TouchState();t.start(1,"jump",point);t.end(1);expect(t.sample().pressed.has("jump")).toBe(true);
  t.start(2,"fire",point);t.end(2,true);expect(t.sample().pressed.size).toBe(0);
  t.start(3,"fire",point);t.start(4,"look",point);t.move(4,{x:24,y:9},stick);t.reset();
  expect(t.sample()).toMatchObject({dx:0,dy:0,held:new Set(),pressed:new Set()});
 });
});