import { BR_INTERIORS, BR_STRUCTURES, BR_BALANCE, type Vec3, type InteriorRect } from "@planetfall/shared";

type Floor = typeof BR_INTERIORS[number][number];
type Point = Pick<Vec3,"x"|"z">;
const clearance=BR_BALANCE.playerRadius+.055;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const rooms=BR_INTERIORS.map(floors=>{
  const s=BR_STRUCTURES.find(s=>s.id===floors[0].id)!;
  const dx=s.entrance==="east"?1:s.entrance==="west"?-1:0;
  const dz=s.entrance==="north"?1:s.entrance==="south"?-1:0;
  const door={x:s.position.x+dx*(s.size.x/2+1.25),z:s.position.z+dz*(s.size.z/2+1.25),y:floors[0].y};
  return {s,floors,door};
});
function contains({s}:typeof rooms[number],p:Vec3){
  return Math.abs(p.x-s.position.x)<=s.size.x/2 && Math.abs(p.z-s.position.z)<=s.size.z/2 &&
    p.y>=s.position.y-.5 && p.y<s.position.y+s.size.y-.1;
}

// Clip a swept pilot against the footprints. Corners are inset from the
// walkable side, so diagonals cannot cut through a chair or bearing.
function clear(boxes:InteriorRect[],a:Point,b:Point){
  for(const r of boxes){
    let near=0,far=1;
    for(const axis of ["x","z"] as const){
      const delta=b[axis]-a[axis],half=(axis==="x"?r.w:r.d)/2+clearance;
      const center=r[axis]-a[axis];
      if(Math.abs(delta)<1e-6){if(Math.abs(center)>=half){far=-1;break;}continue;}
      const lo=(center-half)/delta,hi=(center+half)/delta;
      near=Math.max(near,Math.min(lo,hi));far=Math.min(far,Math.max(lo,hi));
      if(near>far)break;
    }
    if(near<=far)return false;
  }
  return true;
}

function graph(f:Floor,level:number){
  const boxes:InteriorRect[]=[...f.walls,...f.items];
  for(const [i,r] of f.stairs.entries()){
    const half=r.size.z*Math.cos(r.rotation!.x)/2;
    const x=r.position.x,z=r.position.z,w=r.size.x;
    if(level===i+1)boxes.push({x,z,w:w+1,d:half*2-.52});
    if(level!==i)continue;
    // Keep the high end open underneath for east-facing entrances.
    const blocked=Math.min(half*2,2.15/Math.tan(r.rotation!.x));
    boxes.push({x,z:z+half-blocked/2,w:w+.45,d:blocked});
    for(const side of [-1,1])for(const end of [-1,1])
      boxes.push({x:x+side*(w/2+.1),z:z+end*half/2,w:.32,d:.42});
  }
  const points:Point[]=[],b=f.bounds;
  for(const r of boxes)for(const i of [-1,1])for(const j of [-1,1]){
    const p={x:r.x+i*(r.w/2+clearance+.12),z:r.z+j*(r.d/2+clearance+.12)};
    if(Math.abs(p.x-b.x)>b.w/2-.75||Math.abs(p.z-b.z)>b.d/2-.75||!clear(boxes,p,p))continue;
    points.push(p);
  }
  const edges=points.map(()=>[] as {to:number;cost:number}[]);
  for(let i=0;i<points.length;i++)for(let j=0;j<i;j++)if(clear(boxes,points[i],points[j])){
    const cost=distance(points[i],points[j]);
    edges[i].push({to:j,cost});edges[j].push({to:i,cost});
  }
  return {points,boxes,edges};
}
const cache=new WeakMap<Floor, ReturnType<typeof graph>>();
export function brAisleStep(f:Floor,level:number,start:Vec3,goal:Vec3):Vec3|null{
  let g=cache.get(f);
  if(!g){g=graph(f,level);cache.set(f,g);}
  const {points,edges}=g;
  // A Rapier contact can lie a few centimetres inside the planner's
  // clearance margin. Permit a step away from that face, never through it.
  const boxes=clear(g.boxes,start,start)?g.boxes:g.boxes.map(box=>{
    if(clear([box],start,start))return box;
    const dx=Math.abs(start.x-box.x)-box.w/2,dz=Math.abs(start.z-box.z)-box.d/2;
    return dx>dz?{...box,w:box.w-2*(clearance-dx+.001)}:{...box,d:box.d-2*(clearance-dz+.001)};
  });
  // Loot may sit under the low end of a flight or alongside a guard.
  // Approach within actual pickup reach without routing into the barrier.
  if(!clear(boxes,goal,goal)){
    let nearest:Vec3|undefined,best=Infinity;
    for(const radius of [.4,.8,1.2,1.6,2,2.35]){
      for(let i=0;i<16;i++){
        const angle=i*Math.PI/8,p={x:goal.x+radius*Math.cos(angle),y:f.y,z:goal.z+radius*Math.sin(angle)};
        const d=distance(start,p);
        if(d<best&&clear(boxes,p,p)){nearest=p;best=d;}
      }
      if(nearest)break;
    }
    if(!nearest)return null;
    goal=nearest;
  }
  if(clear(boxes,start,goal))return goal;
  const costs=points.map(p=>clear(boxes,p,goal)?distance(p,goal):Infinity);
  const done=new Uint8Array(points.length);
  let best=Infinity,next:Point|undefined;
  for(;;){
    let k=-1;
    for(let i=0;i<points.length;i++)if(!done[i]&&costs[i]<best&&(k<0||costs[i]<costs[k]))k=i;
    if(k<0)break;
    done[k]=1;
    const total=costs[k]+distance(start,points[k]);
    if(total<best&&clear(boxes,start,points[k])){best=total;next=points[k];}
    for(const edge of edges[k])costs[edge.to]=Math.min(costs[edge.to],costs[k]+edge.cost);
  }
  return next?{...next,y:f.y}:null;
}

/** Use the street network outdoors, then enter via the door. Upper rooms
 * connect only through their corresponding centreline and two landings. */
export function brInteriorWaypoint(start:Vec3,target:Vec3):Vec3|null{
  const inside=rooms.find(r=>contains(r,start));
  const room=inside??rooms.find(r=>contains(r,target)&&distance(r.door,start)<4);
  if(!room)return null;
  const {floors,door}=room;
  if(!inside&&distance(start,door)>1.5)return door;
  const goal=contains(room,target)?target:door;
  let level=0,wanted=0;
  for(const [i,f] of floors.entries()){
    if(start.y>=f.y-.25)level=i;
    if(goal.y>=f.y-.25)wanted=i;
  }
  for(const [i,r] of floors[0].stairs.entries()){
    const half=r.size.z*Math.cos(r.rotation!.x)/2;
    const x=r.position.x, dz=start.z-r.position.z;
    const onFlight=Math.abs(start.x-x)<r.size.x/2 && dz >= -half-(wanted > i ? .43 : .22) && dz <= half+(wanted > i ? .22 : .54) &&
      Math.abs(start.y-r.position.y+Math.max(-half,Math.min(half,dz))*Math.tan(r.rotation!.x))<.65;
    if(!onFlight&&!(level===i&&wanted>i)&&!(level===i+1&&wanted<=i))continue;
    const up=wanted>i;
    const landing=(lower:boolean)=>({x,z:r.position.z+(lower?1:-1)*(half+.61),y:floors[lower?i:i+1].y});
    if(onFlight||distance(start,landing(up))<.45)return landing(!up);
    return brAisleStep(floors[level],level,start,landing(up));
  }
  return brAisleStep(floors[level],level,start,goal);
}
