import {PG_MAP,PG_BALANCE,pgAim,pgCapsuleClear,pgRayBox,type PgMap,type PgPlayer,type PgSpawn,type PgTeam,type Vec3} from "@planetfall/shared";

export interface PgSpawnDanger {position:Vec3;at:number;}
type Body=Pick<PgPlayer,"team"|"hp"|"position">&Partial<Pick<PgPlayer,"crouched">>;
export function pgSpawnOverlaps(feet:Vec3,other:Body):boolean {
  const r=PG_BALANCE.radius, height=other.crouched?PG_BALANCE.crouchHeight:PG_BALANCE.height;
  const gap=Math.max(0,feet.y+2*r-other.position.y-height,other.position.y+2*r-feet.y-PG_BALANCE.height);
  return Math.hypot(feet.x-other.position.x,feet.z-other.position.z,gap)<2*r;
}

function supported(p:Vec3,map:PgMap):boolean {
  return map.solids.some(b=>Math.abs(p.y-b.center.y-b.half.y)<.035 &&
    Math.abs(p.x-b.center.x)<=b.half.x && Math.abs(p.z-b.center.z)<=b.half.z);
}

// Search the same landing only. Never snap a recovery through a gate or across a drop.
function nearby(origin:Vec3,map:PgMap,free:(p:Vec3)=>boolean):Vec3|undefined {
  for(const distance of [1.2,2.4,3.6])for(const [x,z] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    const at=(d:number)=>({x:origin.x+x*d,y:origin.y,z:origin.z+z*d});
    const target=at(distance);
    if(!free(target))continue;
    let clear=true;
    for(let d=.2;d<distance;d+=.2){
      const p=at(d);
      if(!pgCapsuleClear(p,PG_BALANCE.height,map)||!supported(p,map)){clear=false;break;}
    }
    if(clear)return target;
  }
}

export function pgFindSpawn(team:PgTeam,players:Iterable<Body>,danger:readonly PgSpawnDanger[],now:number,
  map:PgMap,preferred?:Vec3,alternates:readonly Vec3[]=[]):PgSpawn|undefined {
  const alive=[...players].filter(p=>p.hp>0);
  const free=(p:Vec3)=>pgCapsuleClear(p,PG_BALANCE.height,map)&&supported(p,map)&&!alive.some(other=>pgSpawnOverlaps(p,other));
  if(preferred){
    const anchor=map.spawns.find(s=>s.team===team);
    const position=free(preferred)?preferred:nearby(preferred,map,free)??alternates.find(free);
    return position&&anchor?{...anchor,position}:undefined;
  }
  const candidates=map.spawns.filter(s=>free(s.position));
  if(!candidates.some(s=>s.team===team)){
    for(const anchor of map.spawns){
      if(anchor.team!==team)continue;
      const position=nearby(anchor.position,map,free);
      if(position)candidates.push({...anchor,position});
    }
  }
  const score=(s:PgSpawn)=>{
    let value=s.team===team?12:0;
    for(const p of alive){
      const dx=p.position.x-s.position.x,dz=p.position.z-s.position.z,d=Math.hypot(dx,dz);
      if(p.team===team){if(d<2)value-=120;continue;}
      value+=Math.min(35,d)*.45;
      if(d<12)value-=(12-d)*12;
      if(d>.001){const direction=pgAim(Math.atan2(-dx,-dz),0),origin={...s.position,y:s.position.y+1.4};
        if(!map.solids.some(b=>{const t=pgRayBox(origin,direction,b);return t!==null&&t<d;}))value-=65;
      }
    }
    for(const death of danger){const age=now-death.at;if(age>=0&&age<8000)value-=Math.max(0,18-Math.hypot(death.position.x-s.position.x,death.position.z-s.position.z))*(1-age/8000)*3;}
    return value;
  };
  let best:PgSpawn|undefined,value=-Infinity;
  for(const candidate of candidates){
    const candidateScore=score(candidate);
    if(candidateScore>value){best=candidate;value=candidateScore;}
  }
  return best;
}

export function pgChooseSpawn(team:PgTeam,players:Iterable<Body>,danger:readonly PgSpawnDanger[],now:number):PgSpawn {
  const spawn=pgFindSpawn(team,players,danger,now,PG_MAP);
  if(!spawn)throw new Error("Nova Block has no free spawn anchors");
  return spawn;
}
