import type {BrSnapshot,PrSnapshot} from "@planetfall/shared";
import type {PrAudioCue} from "./audio-catalog";

// The stage owns the mix, never a second player or a second copy of a track.
// Tuple: relative volume, low-pass frequency in Hz.
export const stages={
  run:{preview:[.61,7500],countdown:[.38,3500],racing:[.92,18000],qualified:[.42,5200],
    spectating:[.34,4300],next:[.53,8600],final:[1,20000],victory:[.32,12000],eliminated:[.21,2700]},
  royale:{preview:[.72,8400],explore:[.54,5200],closing:[.79,8600],endgame:[1,13500],results:[.38,4200]},
} as const;
export type RunStage=keyof typeof stages.run;
export type RoyaleStage=keyof typeof stages.royale;

export function royaleStage(s:Pick<BrSnapshot,"phase"|"storm">):RoyaleStage{
 if(s.phase==="results")return "results";
 if(s.phase!=="combat")return "preview";
 if(s.storm.damagePerSecond>=5||s.storm.stage==="finished")return "endgame";
 return s.storm.stage==="closing"?"closing":"explore";
}

type RunSample=Pick<PrSnapshot,"roundIndex"|"roundId"|"phase"|"phaseEndsAt"|"serverTime"|"winnerId">;
type Runner=Pick<PrSnapshot["players"][number],"id"|"status"|"checkpoint">;
export class RaceAudio {
 private previous?:{at:number;course:number;phase:RunSample["phase"];status?:Runner["status"];checkpoint:number;countdown:number};
 reset(){this.previous=undefined;}
 next(s:RunSample,me:Runner|undefined):{stage:RunStage;cue?:PrAudioCue;won?:boolean}|null{
  const prev=this.previous;
  if(prev&&prev.at>=s.serverTime)return null;
  const countdown=Math.max(0,Math.ceil((s.phaseEndsAt-s.serverTime)/1000));
  this.previous={at:s.serverTime,course:s.roundIndex,phase:s.phase,status:me?.status,checkpoint:me?.checkpoint??0,countdown};
  const same=prev?.course===s.roundIndex;
  if(s.phase==="results"){
   const won=!!me&&me.id===s.winnerId;
   return {stage:won?"victory":"eliminated",...(prev&&prev.phase!=="results"?{won}:{})};
  }
  if(s.phase==="countdown")return {stage:"countdown",cue:countdown>0&&(!same||prev.phase!=="countdown"||prev.countdown!==countdown)?"countdown":undefined};
  if(s.phase==="intro"||s.phase==="lobby")return {stage:s.roundIndex>0?"next":"preview"};
  const out=me?.status==="eliminated",through=me?.status==="qualified";
  const stage=s.phase==="round-results"?"next":through?"qualified":out||!me?"spectating":s.roundId==="shatterdeck"?"final":"racing";
  let cue:PrAudioCue|undefined;
  if(same&&prev.status==="active"&&(out||through))cue=through?"qualify":"eliminate";
  else if(same&&prev.phase==="countdown"&&s.phase==="running")cue="go";
  else if(same&&s.phase==="running"&&me&&me.checkpoint>prev.checkpoint)cue="checkpoint";
  return {stage,cue};
 }
}
