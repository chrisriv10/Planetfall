import {furnitureHulls} from "../interior-kit.js";
import type {BrStructure,BrMapBlock} from "./map.js";
import {BR_BALANCE} from "./balance.js";
import {rect,piece,touches,type Spec,type Rect,type Furniture} from "../interior-kit.js";
const booths:Spec[]=[['sofa',0,-1.76],['table',0,0],['seat',-1.02,1.72,2],['seat',1.02,1.72,2]];
const meeting:Spec[]=[['dining',0,0],['stool',0,-1.46],['stool',0,1.46],['stool',-1.94,0],['stool',1.94,0]];
const repair:Spec[]=[['workbench',0,-1],['cart',1.12,1.22,1],['stool',-.72,.38]];
const cultivation:Spec[]=[['hydro',0,-1.86],['hydro',0,1.86,2]];
const apartments:Spec[]=[['bed',-.74,0],['table',1.54,-.74,1]];
const rooms: Record<string,Spec[]> = {
  'comet-hotel-1': [
    ['desk',-102.5,-236.4,1],['stool',-104.25,-236.8],['planter',-102.35,-233.2],
    ['sofa',-99.7,-245],['table',-99.7,-243.12],['seat',-102.15,-242.8,1],
    ['seat',-97.25,-242.8,-1],['planter',-97.12,-245.04],
    ['dining',-101,-228.2],['stool',-103,-228.2],['stool',-99,-228.2],
  ],
  'void-anchor': [
    ['kiosk',-97,256.7],['rack',-102.9,257.65,1],
    ['kiosk',-85,269.6,2],['rack',-90.4,270,1],
    ['sofa',-100,271.8,2],['table',-100,269.9],['seat',-102.4,270,1],['seat',-97.6,270,-1],
    ['planter',-102.6,272],['planter',-97.4,272],['kiosk',-114.5,256.7],
  ],
  'thruster-foundry': [
    ['press',347,-64],['workbench',347,-59.8,2],['cart',350.5,-63,1],
    ['press',336,-64],['workbench',336,-59.8,2],['cart',332.5,-63,1],
    ['workbench',345.8,-74],['cart',349,-74,1],['locker',360.5,-68,3],
    ['press',328,-76,1],['workbench',328,-69,1],
  ],
  'horizon-homes-1':[
    ['sofa',-279.6,-20],['table',-279.6,-18.2],['seat',-282.1,-18,1],['planter',-277,-20],
    ['dining',-281.5,-13,1],['stool',-281.5,-14.95],['stool',-281.5,-11.05],
    ['bed',-281,-6.8,2],['planter',-278.8,-6.6],
  ],
};
export function buildBrRoom(s:BrStructure,level:number,source:readonly BrMapBlock[],loot:readonly {structureId?:string;position:{x:number;y:number;z:number}}[]){
  const id=s.id;
  const bounds=rect(s.position.x,s.position.z,s.size.x,s.size.z);
  const {x,z,w,d}=bounds;
  const y=s.position.y+(level?level*s.size.y/s.floors+.175:.36);
  const radius=BR_BALANCE.playerRadius;
  const stairs=source.filter(b=>b.id.startsWith(id+'-stairs-'));
  const reserved:Rect[]=[],walls:Rect[]=[],items:Furniture[]=[];
  {
    for(const b of source){
      if(!b.id.startsWith(id+'-') || b.position.y+b.size.y/2<=y+.02 || b.position.y-b.size.y/2>=y+2.35 || b.rotation)continue;
      walls.push(rect(b.position.x,b.position.z,b.size.x,b.size.z));
    }
    for(const r of stairs) reserved.push(rect(r.position.x,r.position.z,r.size.x+2.2,d));
    for(const socket of loot)if(socket.structureId===id&&Math.abs(socket.position.y-y)<1)reserved.push(rect(socket.position.x,socket.position.z,1.65,1.65));
    // Leave a through aisle from the door and a cross aisle to the stair.
    reserved.push(['east','west'].includes(s.entrance)?rect(x,z,w,2.05):rect(x,z,2.3,d));
  }
  const place=(specs:Spec[],authored=false)=>{
    const group=specs.map(piece);
    if(group.some(p=>Math.abs(p.x-x)+p.w/2>w/2-1.22||Math.abs(p.z-z)+p.d/2>d/2-1.22||
      walls.some(b=>touches(p,b,.17))||reserved.some(b=>touches(p,b,.05)&&!(authored&&b.w===w))||
      items.some(b=>touches(p,b,authored?.06:1.45))))return false;
    items.push(...group);return true;
  };
  if(level===1 && id==="thruster-foundry") {
    // Incoming assemblies from the landing, inspection across the middle,
    // then two service benches facing the same work aisle.
    const overhaul:Spec[]=[
      ["press",345,-77,1],["cart",348.2,-75.4,1],["locker",345,-81.6,2],
      ["workbench",345,-64,2],["workbench",339.8,-64,2],["cart",342.3,-66,1],
      ["lab",332,-76],["stool",331,-74.35],["locker",328,-77,1],
      ["press",332,-63,2],["cart",335,-64],
    ];
    for(const item of overhaul)place([item],true);
  } else if(!level && rooms[id]) {
    for(const spec of rooms[id])place([spec],true);
  }else {
    // Place related furniture as a unit. Never fill leftover points with single props.
    const cafe=/cafe|canteen|food-court/.test(id);
    const program:Spec[][]=id==='thruster-foundry'?[repair,[['lab',0,0],['stool',0,1.65]],repair]:
      s.archetype==='hotel'&&!level?[[['desk',0,0],['stool',0,-1.7]],booths]:
      ['apartment','hotel'].includes(s.archetype)?[apartments,booths,meeting]:
      s.archetype==='greenhouse'?[cultivation,cultivation,[['lab',0,0]]]:
      cafe?[meeting,booths,meeting]:['mall','shop'].includes(s.archetype)?[[['kiosk',0,0]],[['rack',0,0],['rack',0,3]],booths]:
      ['lab','academy'].includes(s.archetype)?[[['lab',0,0],['stool',0,1.6]],meeting]:
      ['office','transit'].includes(s.archetype)?[meeting,booths]:
      ['industrial','hangar','warehouse','tower'].includes(s.archetype)?[[['press',0,0]],repair,[['locker',0,0],['cart',0,2]]]:[repair,[['locker',0,0],['cart',0,2]]];
    for(const cluster of program) {
      let fitted=false;
      // Use the reading bay west of the partition. The central aisle leads diagonally to the stairs.
      if(id==="north-civic-archive" && !level && cluster===booths){
        place(booths.map(([kind,dx,dz,turn=0])=>[kind,x-8-dx,z+6-dz,turn+2]));
        continue;
      }
      for(const side of [-1,1])for(const col of [-.21,.21,0,-.32,.32]){
        if(fitted)break;
        for(const row of [.25,.285,.205]){
          const a=side===1?2:0;
          if(place(cluster.map(([k,dx,dz,t=0])=>[k,x+w*col-side*dx,z+side*d*row-side*dz,t+a]))){fitted=true;break;}
        }
      }
    }
  }
  if(!items.length) {
    for(const side of [-1,1]) if(place([[s.archetype==="utility"?"cart":"dining",x-w*.26,z+side*d*.24,1]]))break;
  }
  return {id,bounds,y,radius,stairs,items,walls,reserved,levels:s.floors};
}

export function brRoomSolids(floor:ReturnType<typeof buildBrRoom>,districtId:string,level:number) {
  const result:BrMapBlock[]=[];
  const solid=(name:string,box:Pick<BrMapBlock,"position"|"size"|"rotation">)=>result.push({
    ...box,kind:"wall",color:"#344762",districtId,id:"installed/"+floor.id+"/"+level+"/"+name,
  });
  for(const [i,item] of floor.items.entries()){
    furnitureHulls(item,floor.y).forEach((box,k)=>solid(item.kind+"-"+i+"-"+k,box));
  }
  const stair=floor.stairs[level];
  if(!stair)return result;
  const {position:p,size,rotation}=stair,angle=rotation!.x;
  const cos=Math.cos(angle),run=size.z*cos, rise=size.z*Math.sin(angle);
  const toe=Math.min(run/2,(p.y+size.y/(2*cos)-floor.y)*run/rise);
  const length=toe+run/2,mid=toe-length/2,upper=p.y+rise/2+.175;
  for(const side of [-1,1]){
    const x=p.x+side*(size.x/2+.10);
    // The ramp remains the continuous support plane. Cap the inclined
    // handrail at its two shoes, leaving the landings open to a turn.
    solid("rail"+side,{position:{x,y:p.y-mid*rise/run+.61,z:p.z+mid},
      size:{x:.22,y:1.59*cos,z:length/cos-.45},rotation});
    solid("guard"+side,{position:{x:x+side*.35,y:upper+.59,z:p.z},
      size:{x:.10,y:1.18,z:run-.52}});
    for(const z of [-run/4,run/4]){
      const cap=p.y-z*rise/run-.22;
      const foot=level?p.y-z*rise/run-rise+.248:floor.y;
      if(cap>foot)solid("bearing"+side+"-"+z,{position:{x,y:(foot+cap)/2,z:p.z+z},size:{x:.27,y:cap-foot,z:.30}});
    }
  }
  return result;
}
