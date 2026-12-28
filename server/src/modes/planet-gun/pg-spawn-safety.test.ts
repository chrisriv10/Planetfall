import {describe,expect,it} from "vitest";
import type {Socket,Server} from "socket.io";
import {PG_BALANCE as B,PG_MAP,pgCapsuleClear,type PgConfiguration,type PgModeId,type PgPlayer} from "@planetfall/shared";
import {PlanetGunRoom} from "./pg-room.js";
import {pgFindSpawn,pgSpawnOverlaps} from "./pg-spawns.js";

function match(mode:PgModeId,count:PgConfiguration["targetPlayers"],bots:boolean){
  const room=new PlanetGunRoom("SPAWNS",{to:()=>({emit(){}})} as unknown as Server);
  for(let i=0;i<(bots?1:count);i++){
    const join=room.join({id:"socket"+i,join(){},data:{}} as unknown as Socket,"Pilot"+i);
    if(!join.ok)throw Error(join.error);
    if(!i)room.configure(join.playerId,{mode,targetPlayers:count,fillBots:bots});
    room.setReady(join.playerId,true);
  }
  expect(room.start(room.hostId,1000)).toBe(true);
  expect(room.players.size).toBe(count);
  return room;
}

function verify(room:PlanetGunRoom){
  const players=[...room.players.values()];
  const map=room["world"].map;
  for(const [i,p] of players.entries()){
    expect(p.hp).toBeGreaterThan(0);
    expect(pgCapsuleClear(p.position,B.height,map)).toBe(true);
    for(const other of players.slice(i+1)){
      const a=p.position,b=other.position;
      const gap=Math.max(0,Math.abs(a.y-b.y)-B.height+2*B.radius);
      expect(Math.hypot(a.x-b.x,a.z-b.z,gap)).toBeGreaterThanOrEqual(2*B.radius);
    }
  }
}

describe("PlanetGun spawn reservations",()=>{
  for(const mode of ["deathmatch","planetstrike","planetwatch","planetsiege","planetzombies"] as const){
    for(const size of mode==="planetzombies"?[1,2,3,4] as const:[4,8,12] as const)for(const bots of [true,false]){
      it(`${mode} ${size} ${bots?"with bots":"human roster"} starts clear`,()=>{
        const room=match(mode,size,bots);
        expect(room.phase).toBe("countdown");
        verify(room);
        room.update(0,1001+B.countdownMs);
        expect(room.phase).toBe("playing");
        verify(room);
      });
    }
  }
  it("reserves simultaneous respawns and refuses occupied explicit positions",()=>{
    const room=match("deathmatch",12,true);
    const now=1001+B.countdownMs;
    room.update(0,now);
    const [host,...others]=room.players.values();
    for(const p of others){p.hp=0;p.respawnAt=now;}
    room.update(1/B.tickRate,now+17);
    verify(room);
    room["respawn"](others[0],now+20,undefined,{...host.position});
    verify(room);
  });
  it("uses live collision and refuses a sealed deck",()=>{
    const origin=PG_MAP.spawns[0].position;
    const map={...PG_MAP,solids:[...PG_MAP.solids,{...PG_MAP.solids[0],center:{x:0,y:1,z:0},half:{x:46,y:1,z:38}}]};
    expect(pgFindSpawn("solar",[],[],1,map,origin)).toBeUndefined();
    expect(pgFindSpawn("solar",[],[],1,map)).toBeUndefined();
  });
  it("respects capsule end caps, crouching and vertical separation",()=>{
    const body:Pick<PgPlayer,"position"|"team"|"hp"|"crouched">={position:{x:0,y:0,z:0},team:"solar",hp:100,crouched:false};
    const feet={x:0,y:B.crouchHeight+.05,z:0};
    expect(pgSpawnOverlaps(feet,body)).toBe(true);
    expect(pgSpawnOverlaps(feet,{...body,crouched:true})).toBe(false);
    expect(pgSpawnOverlaps({...feet,y:B.height+.01},body)).toBe(false);
  });
});
