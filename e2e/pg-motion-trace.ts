import {writeFile} from "node:fs/promises";
import {expect,type TestInfo} from "@playwright/test";

type Position={x:number;z:number};
type Sample=
 | {kind:"frame";dt:number;at:number;position:Position;owner:string;lifeId:number}
 | {kind:"sent";at:number;sequence:number;moveX:number;moveZ:number;yaw:number}
 | {kind:"replay";at:number;serverTime:number;ack:number;delta:Position};

export async function attachMovementTrace(trace:Sample[],info:TestInfo){
 const frames:number[]=[],spacing:number[]=[];
 let reverse=0,forwardFrames=0,lastSend=-1,lastAck=-1,previousServerTime=0;
 let direction:number|null=null,previous:Extract<Sample,{kind:"frame"}>|undefined;
 for(const sample of trace){
  if(sample.kind==="sent"){
   expect(sample.sequence).toBeGreaterThan(lastSend);
   lastSend=sample.sequence;
   direction=sample.moveZ<0&&sample.moveX===0?sample.yaw:null;
   if(direction===null)previous=undefined;
  }else if(sample.kind==="replay"){
   expect(sample.ack).toBeGreaterThanOrEqual(lastAck);
   lastAck=sample.ack;
   if(previousServerTime)spacing.push(sample.serverTime-previousServerTime);
   previousServerTime=sample.serverTime;
  }else if(sample.owner==="local"){
   if(sample.dt>0)frames.push(sample.dt);
   if(direction===null)continue;
   if(previous?.lifeId===sample.lifeId){
    const dx=sample.position.x-previous.position.x,dz=sample.position.z-previous.position.z;
    reverse=Math.max(reverse,dx*Math.sin(direction)+dz*Math.cos(direction));
    forwardFrames++;
   }
   previous=sample;
  }
 }
 frames.sort((a,b)=>a-b);
 const summary={lastSend,lastAck,forwardFrames,maxReverseM:reverse,frameP95:frames[Math.floor(.95*frames.length)],frameP99:frames[Math.floor(.99*frames.length)],longFrames:frames.filter(v=>v>50).length,maxSnapshotSpacingMs:Math.max(...spacing)};
 await writeFile(info.outputPath("motion-trace.json"),JSON.stringify({summary,trace}));
 await info.attach("movement-trace",{body:JSON.stringify({summary,trace}),contentType:"application/json"});
 console.log("Motion trace",JSON.stringify(summary));
 expect(forwardFrames).toBeGreaterThan(0);
 expect(lastAck).toBeGreaterThan(0);
 expect(lastAck).toBeLessThanOrEqual(lastSend);
}
