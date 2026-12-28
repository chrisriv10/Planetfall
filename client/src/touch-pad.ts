import type {GameFamily,PgModeId} from "@planetfall/shared";
import type {BindingAction} from "./input-bindings";
import {TouchState} from "./touch-state";
import "./touch-pad.css";

const input=new TouchState();
let sensitivity=1;
let current:GameFamily|null=null;
export const isTouchPlaying=()=>current!==null;
export function sampleTouch(family:GameFamily){if(family!==current)return null;const f=input.sample();f.dx*=sensitivity;f.dy*=sensitivity;return f;}
type Control=[BindingAction,string];
export type TouchScene={family:GameFamily;mode?:PgModeId;state:"spectator"|"play"|"scout"|"drop"|"vehicle"};
export function touchControls({family,mode,state}:TouchScene):[Control[],Control[]]{
 const main:Control[]=[],extra:Control[]=[["pause","Pause"]];
 if(state==="spectator")main.push(["previousTarget","Prev"],["nextTarget","Next"]);
 else if(state==="scout")main.push(["drone","Exit"]);
 else if(family==="planet-run")main.push(["jump","Jump"],["dive","Dive"]);
 else if(state==="drop")main.push(["jump","Deploy"]);
 else if(state==="vehicle")main.push(["interact","Exit"],["jump","Rise"],["crouch","Lower"]);
 else{
  main.push(["fire","Fire"],["aim",family==="planetfall"?"Hook":"Aim"],["jump","Jump"],["interact","Use"],family==="planetfall"?["repair","Repair"]:["reload","Reload"],["sprint",family==="planetfall"?"Burst":"Sprint"]);
  extra.push([family==="battle-royale"?"slot1":"switchWeapon",family==="battle-royale"?"Slot 1":"Swap"]);
  if(mode==="planetwatch")extra.push(["ability1","Skill 1"],["ability2","Skill 2"],["ultimate","Ult"],["technique","Tech"]);
  if(mode==="planetsiege")extra.push(["ability1","Gadget"],["ability2","Panel"],["drone","Drone"],["reinforce","Brace"]);
  if(mode==="planetstrike")extra.push(["ability1","Smoke"],["ability2","Flash"],["ultimate","Util"],["drop","Drop"]);
  if(family==="battle-royale")extra.push(["slot2","Slot 2"],["slot3","Slot 3"],["inventory","Bag"]);
  if(family==="planet-gun"&&mode&&mode!=="deathmatch"&&mode!=="planetzombies")extra.push(["buyMenu",mode==="planetwatch"?"Hero":"Kit"]);
 }
 if(family==="battle-royale")extra.push(["map","Map"]);
 if(family==="planet-gun")extra.push(["scoreboard","Score"]);
 return [main,extra];
}
export function installTouchPad(canvas:HTMLCanvasElement,action:(key:BindingAction)=>void){
 const root=document.createElement("div");root.id="touch-pad";root.hidden=true;
 const stick=document.createElement("div"),knob=document.createElement("i");stick.className="touch-stick";stick.append(knob);
 const rows=["touch-actions","touch-utilities"].map(name=>{const row=document.createElement("div");row.className=name;return row;});
 root.append(stick,...rows);document.body.append(root);
 let touch=matchMedia("(pointer: coarse)").matches,key="",scene:TouchScene|null=null;
 let scale=1;
 const reset=()=>{input.reset();knob.style.transform="";root.querySelectorAll(".held").forEach(el=>el.classList.remove("held"));};
 function show(next:TouchScene|null){
  scene=next;
  const id=next&&touch?[next.family,next.mode,next.state].join("/"):"";
  if(id===key)return;
  key=id;reset();buttons.clear();root.hidden=!id;current=id&&next?next.family:null;
  canvas.classList.toggle("touch-look",!!id);document.body.classList.toggle("touch-playing",!!id);
  if(!id||!next)return;
  if(document.pointerLockElement)document.exitPointerLock();
  root.dataset.family=next.family;stick.hidden=next.state==="spectator";
  touchControls(next).forEach((controls,index)=>{
   rows[index].replaceChildren(...controls.map(([name,text])=>{
    const button=document.createElement("button");button.type="button";button.textContent=text;
    button.dataset.touchAction=name;return button;
   }));
  });
 }
 const point=(e:PointerEvent)=>({x:e.clientX,y:e.clientY});
 const buttons=new Map<number,HTMLElement>();
 let geometry={x:0,y:0,radius:1};
 function move(e:PointerEvent){
  if(!current||e.pointerType!=="touch")return;
  input.move(e.pointerId,point(e),geometry);
  if(e.target===stick)knob.style.transform="translate("+input.x*geometry.radius/scale+"px,"+input.y*geometry.radius/scale+"px)";
 }
 function end(e:PointerEvent){
  if(e.pointerType!=="touch")return;
  const role=input.end(e.pointerId,e.type!=="pointerup");
  if(role==="stick")knob.style.transform="";
  const el=buttons.get(e.pointerId);buttons.delete(e.pointerId);el?.classList.remove("held");
 }
 addEventListener("pointerdown",event=>{
  if(event.pointerType==="mouse"&&touch){touch=false;show(scene);}
  if(event.pointerType==="touch"&&!touch){touch=true;show(scene);}
 },true);
 for(const el of [canvas,root] as HTMLElement[]){
  el.addEventListener("pointerdown",e=>{
   if(!current||e.pointerType!=="touch"||!(e.target instanceof HTMLElement))return;
   const target=e.target,role=target===stick?"stick":target===canvas?"look":target.dataset.touchAction as BindingAction;
   if(!role)return;e.preventDefault();
   if(role==="pause"||role==="scoreboard"||role==="buyMenu"){action(role);return;}
   if(!input.start(e.pointerId,role,point(e)))return;
   target.setPointerCapture(e.pointerId);
   if(role==="stick"){
    const rect=stick.getBoundingClientRect();geometry={x:rect.left+rect.width/2,y:rect.top+rect.height/2,radius:rect.width*.34};move(e);
   }else if(role!=="look"){target.classList.add("held");buttons.set(e.pointerId,target);}
  });
  el.addEventListener("pointermove",move);
  for(const event of ["pointerup","pointercancel","lostpointercapture"] as const)el.addEventListener(event,end);
  el.addEventListener("contextmenu",e=>{if(current)e.preventDefault();});
 }
 canvas.addEventListener("click",e=>{if(current){e.stopImmediatePropagation();e.preventDefault();}},true);
 const clear=()=>{reset();buttons.clear();};
 for(const event of ["blur","resize","pagehide"])addEventListener(event,clear);
 document.addEventListener("visibilitychange",clear);
 const controls=document.getElementById("settings-overlay")?.querySelector(".settings-card");
 if(navigator.maxTouchPoints&&controls){
  for(const [name,caption]of [["size","Touch controls size"],["look","Touch look speed"]]){
   const label=document.createElement("label"),range=document.createElement("input");
   range.type="range";range.min=name==="size"?"0.8":"0.4";range.max=name==="size"?"1.15":"2";range.step="0.05";range.value="1";
   const key="planetfall:touch:"+name;
   try{range.value=localStorage.getItem(key)??"1";}catch{}
   const apply=()=>{if(name==="size"){scale=Number(range.value);root.style.setProperty("--touch-scale",range.value);}else sensitivity=Number(range.value);};
   apply();range.oninput=()=>{apply();try{localStorage.setItem(key,range.value);}catch{}};
   label.append(caption,range);controls.insertBefore(label,controls.querySelector("#settings-close"));
  }
 }
 function watchTimers(pilot:import("@planetfall/shared").PgModePilot,now:number){
  if(current!=="planet-gun")return;
  for(const [name,caption,at] of [["ability1","Skill 1",pilot.cooldowns[0]],["ability2","Skill 2",pilot.cooldowns[1]],["technique","Tech",pilot.techniqueUntil??0],["ultimate","Ult",0]] as const){
   const button=root.querySelector<HTMLButtonElement>('[data-touch-action="'+name+'"]');
   if(!button)continue;
   const text=name==="ultimate"&&pilot.ultimate<100?Math.floor(pilot.ultimate)+"%":at>now?Math.ceil((at-now)/1000)+"s":caption;
   if(button.textContent!==text)button.textContent=text;
   button.setAttribute("aria-label",text===caption?caption:caption+" "+text);
  }
 }
 return {show,clear,watchTimers,get sensitivity(){return sensitivity;}};
}
