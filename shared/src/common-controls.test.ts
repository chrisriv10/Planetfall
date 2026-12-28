import {describe,it,expect} from "vitest";
import {emptyBindingSettings,getBindingTokens,parseBindingSettings,resetBinding,setBinding,type BindingChange} from "./input-bindings.js";
const ok=(change:BindingChange)=>{if(!change.ok)throw Error(change.reason);return change.settings;};
describe("common controls",()=>{
 it("inherits both slots, respects a local override and returns to the common pair",()=>{
  const shared=ok(setBinding(emptyBindingSettings(),"common","jump",["KeyJ","Space"]));
  const scoped=ok(setBinding(shared,"planet-run","jump",["KeyP"]));
  const loaded=parseBindingSettings(JSON.stringify(scoped));
  expect(getBindingTokens(loaded,"planet-run","jump")).toEqual(["KeyP"]);
  expect(getBindingTokens(loaded,"planet-gun:planetwatch","jump")).toEqual(["KeyJ","Space"]);
  expect(getBindingTokens(ok(resetBinding(loaded,"planet-run","jump")),"planet-run","jump")).toEqual(["KeyJ","Space"]);
  expect(getBindingTokens(loaded,"planet-run:spectator","jump")).toEqual([]);
 });
 it("rejects clashes with mode-only controls and permits unrelated local overrides",()=>{
  expect(setBinding(emptyBindingSettings(),"common","jump",["KeyX"]).ok).toBe(false);
  const local=ok(setBinding(emptyBindingSettings(),"planet-run","dive",["KeyJ"]));
  expect(setBinding(local,"common","jump",["KeyJ"]).ok).toBe(false);
  expect(setBinding(local,"planet-gun","jump",["KeyJ"]).ok).toBe(true);
 });
});