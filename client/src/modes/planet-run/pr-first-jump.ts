import type {PrSnapshot,PrSnapshotPlayer} from "@planetfall/shared";

type Pilot=Pick<PrSnapshotPlayer,"status"|"lastInputSequence"|"grounded"|"velocity"|"id">;
type Race=Pick<PrSnapshot,"phase"|"serverTime"|"roundStartedAt"|"roundIndex">;

/** One short non-modal lesson. Never infer a jump from falling, a launch pad
 * or a replayed snapshot. Only locally attempted, acknowledged input counts. */
export class PrFirstJump {
 private started:number|null=null;
 private attempt:{sequence:number;at:number}|null=null;
 private key="";
 private successUntil=0;
 private now=0;
 reset(){this.started=null;this.attempt=null;this.key="";this.successUntil=0;this.now=0;}
 input(sequence:number){
  if(this.started!==null&&!this.successUntil)this.attempt={sequence,at:this.now};
 }
 get cue():"run-jump"|"run-success"|null{
  if(this.successUntil>this.now)return "run-success";
  return this.started!==null?"run-jump":null;
 }
 update(race:Race,player:Pilot|undefined,eligible:boolean):boolean{
  if(!player||player.status!=="active"||race.phase!=="running"){this.reset();return false;}
  const key=player.id+":"+race.roundIndex+":"+race.roundStartedAt;
  if(key!==this.key){this.reset();this.key=key;}
  if(this.now>race.serverTime)return false;
  this.now=race.serverTime;
  if(!eligible||this.successUntil){this.started=null;return false;}
  this.started??=this.now;
  if(this.attempt&&player.lastInputSequence>=this.attempt.sequence&&this.now-this.attempt.at<850&&!player.grounded&&player.velocity.y>2){
   this.successUntil=this.now+1350;this.started=null;return true;
  }
  if(this.now-this.started>=8500){this.started=null;return true;}
  return false;
 }
}
