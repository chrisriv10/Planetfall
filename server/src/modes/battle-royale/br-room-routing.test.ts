import { BattleRoyaleRoom } from "./br-room.js";
import {it,expect} from "vitest";
import {BR_INTERIORS,BR_STRUCTURES,BR_LOOT_SOCKETS,BR_BALANCE,interiorRectsTouch,stepBrMovement,type Vec3,type BrMotionState} from "@planetfall/shared";
import {brAisleStep,brInteriorWaypoint} from "./br-room-routing.js";
import {BrPhysicsWorld} from "./br-physics.js";

it("routes every occupied storey from the door or landing to loot and the next flight",()=>{
  let flights=0;
  for(const floors of BR_INTERIORS){
    const f=floors[0],s=BR_STRUCTURES.find(b=>b.id===f.id)!,p=s.position;
    const door={x:p.x+(s.entrance==="east"?1:s.entrance==="west"?-1:0)*(s.size.x/2+1.25),
      z:p.z+(s.entrance==="north"?1:s.entrance==="south"?-1:0)*(s.size.z/2+1.25),y:f.y+.035};
    for(const [i,fl] of floors.entries()){
      expect(fl.items.length,s.id).toBeGreaterThan(0);
      fl.items.forEach((a,j)=>{
        expect([...fl.walls,...fl.items.slice(j+1)].some(b=>interiorRectsTouch(a,b)),s.id).toBe(false);
      });
      const r=f.stairs[i-1];
      const start=r?{x:r.position.x,y:fl.y,z:r.position.z-r.size.z*Math.cos(r.rotation!.x)*.5-.61}:door;
      function check(target:Vec3,reach:number){
        let here:Vec3|null=start;
        for(let n=0;n<24&&here;n++){
          if(Math.hypot(here.x-target.x,here.z-target.z)<reach)return;
          here=brAisleStep(fl,i,here,target);
        }
        throw Error(s.id+" level "+i+" cannot reach "+JSON.stringify(target));
      }
      for(const socket of BR_LOOT_SOCKETS.filter(b=>b.structureId===s.id&&Math.abs(b.position.y-fl.y)<1))
        check(socket.position,BR_BALANCE.pickupRange-.1);
      const up=f.stairs[i];
      if(up){flights++;check({x:up.position.x,y:fl.y,z:up.position.z+up.size.z*Math.cos(up.rotation!.x)*.5+.61},.05);}
    }
  }
  expect(flights).toBe(65);
});

it.each(["comet-hotel-1","void-anchor","thruster-foundry","horizon-homes-1"])("steers a grounded pilot from %s entry up to the gallery and out again",id=>{
  const s=BR_STRUCTURES.find(b=>b.id===id)!,p=s.position;
  const door={x:p.x+(s.entrance==="east"?s.size.x/2+1.25:0),
    z:p.z-(s.entrance==="south"?s.size.z/2+1.25:0),y:p.y+.035};
  const physics=new BrPhysicsWorld();
  try{
    let motion:BrMotionState={position:door,velocity:{x:0,y:0,z:0},yaw:0,grounded:true,crouched:false,deployment:"grounded",downed:false,lastJumpSignal:false,lastCrouchSignal:false,slideEndsAt:0,traversalCooldownUntil:0};
    const target=BR_LOOT_SOCKETS.find(l=>l.id===id+"-upper-loot")!.position;
    for(const goal of [target,door]){
      let next=goal;
      for(let tick=0;tick<1800;tick++){
        const a=motion.position;
        if(Math.hypot(a.x-goal.x,a.z-goal.z,a.y-goal.y)<.85)break;
        if(tick%5===0)next=brInteriorWaypoint(a,goal)??goal;
        const dx=next.x-a.x,dz=next.z-a.z;
        const input={moveX:0,moveY:Math.min(.72,Math.hypot(dx,dz)/2),yaw:Math.atan2(dx,-dz),jump:false,sprint:false,crouch:false};
        motion=stepBrMovement(motion,input,1/30,1000+tick*1000/30,(p,d,o)=>physics.move("pilot",p,d,o.jumping,o.crouched));
      }
      const a=motion.position;
      expect(Math.hypot(a.x-goal.x,a.z-goal.z,a.y-goal.y),JSON.stringify({id,a,next,goal})).toBeLessThan(.85);
    }
  }finally{physics.dispose();}
});

it.each(["comet-hotel-1","void-anchor","thruster-foundry","horizon-homes-1"])("an active room bot reaches the upper loot inside %s at normal reaction cadence",id=>{
  const io={to:()=>({emit:()=>{}})} as unknown as ConstructorParameters<typeof BattleRoyaleRoom>[1];
  const room=new BattleRoyaleRoom("WALK",io,178);
  try{
    const socket={id:"guest",data:{},join(){}} as unknown as Parameters<typeof room.join>[0];
    const joined=room.join(socket,"Crew");
    if(!joined.ok)throw Error(joined.error);
    room.configure(joined.playerId,{teamMode:"solo",targetPlayers:10,fillBots:true,botDifficulty:"normal"});
    room.setReady(joined.playerId,true);
    expect(room.start(joined.playerId,1000)).toBe(true);
    const bot=[...room.players.values()].find(p=>p.isBot)!;
    // Keep one real bot and a distant opponent. A single loot choice prevents
    // random drops on another floor from changing the test's destination.
    for(const player of room.players.values())if(player!==bot&&player.isBot)room.players.delete(player.id);
    const s=BR_STRUCTURES.find(s=>s.id===id)!,goal=BR_LOOT_SOCKETS.find(b=>b.id===id+"-upper-loot")!.position;
    bot.position={x:s.position.x+(s.entrance==="east"?s.size.x/2-1.2:0),z:s.position.z-(s.entrance==="south"?s.size.z/2-1.2:0),y:s.position.y+.395};
    bot.deployment="grounded";bot.grounded=true;bot.nextBotDecisionAt=1100;
    room.phase="combat";room.loot.clear();room.crates.clear();
    room.loot.set("target",{id:"target",position:goal,itemId:"pulse-rifle",count:1,rarity:"rare",magazine:10});
    const other=room.players.get(joined.playerId)!;
    other.position={x:12,y:.4,z:2};other.deployment="grounded";other.grounded=true;
    for(let i=0;i<1200&&room.loot.has("target");i++)room.update(1/30,1000+i*1000/30);
    expect(bot.position.y).toBeCloseTo(goal.y-.37,1);
    expect(room.loot.has("target")).toBe(false);
    expect(bot.inventory.some(item=>item?.itemId==="pulse-rifle")).toBe(true);
  }finally{room.dispose();}
});
