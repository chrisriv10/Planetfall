import {it,expect} from "vitest";
import {PG_MAP} from "@planetfall/shared";
import {addExchangeArt} from "./pg-exchange-art";

it("keeps exchange architecture mounted on the authoritative surfaces",()=>{
 const ids=new Set<string>(),batches=new Set<string>();
 const bad:string[]=[];
 for(const s of PG_MAP.solids.filter(body=>body.id.startsWith("colony/"))){
  addExchangeArt(s,(key,finish,box)=>{
   const [x,y,z,w,h,d]=box;
   const excess=Math.max(Math.abs(x-s.center.x)+w/2-s.half.x,
    Math.abs(y-s.center.y)+h/2-s.half.y,Math.abs(z-s.center.z)+d/2-s.half.z);
   if(ids.has(key)||!box.every(Number.isFinite)||Math.min(w,h,d)<=0||excess>.09||excess<=0)bad.push(key);
   ids.add(key);batches.add(finish);
  });
 }
 expect(bad).toEqual([]);
 expect([...ids].some(key=>key.startsWith("colony/exchange-beacon/"))).toBe(true);
 expect(batches.size).toBeLessThanOrEqual(6);
});
