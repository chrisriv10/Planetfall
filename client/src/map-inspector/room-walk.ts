import { blocks, roomPlan } from "./room-layout";

export type Floor = ReturnType<typeof roomPlan>;
export function studyFloor(id:string) {
  const first = roomPlan(id);
  return [first, ...Array.from({length:first.levels-1},(_,i)=>roomPlan(id,i+1))];
}

// Walkable slice at the pilot's feet. The original stair run is the support
// plane, with the new treads, rails and bearings built around that same axis.
export function walkHeight(floors:Floor[],x:number,z:number,previousY:number):number|null{
  const {bounds:b,radius:r,stairs}=floors[0];
  if(Math.abs(x-b.x)>b.w/2-r || Math.abs(z-b.z)>b.d/2-r)return null;
  let floor=floors[0];
  for(const level of floors)if(level.y<=previousY+.45)floor=level;
  if(floor.walls.some(p=>blocks(p,x,z,r))||floor.items.some(p=>blocks(p,x,z,r)))return null;
  for(const [i,flight] of stairs.entries()){
    const angle=flight.rotation!.x,half=flight.size.z*Math.cos(angle)/2;
    const dx=Math.abs(x-flight.position.x), dz=z-flight.position.z;
    const width=flight.size.x/2, height=flight.position.y-dz*Math.tan(angle)+.18;
    if(Math.abs(dz)>half+r||dx>width+.51+r)continue;
    const top=floors[i+1].y;
    if(Math.abs(dz)<half-.26 && Math.abs(dx-width-.45)<r+.05 &&
       previousY>=top-.25 && previousY<=top+1.18)return null;
    if(previousY>top+.55)continue;
    if(Math.abs(dx-width-.1)<.16+r && Math.abs(Math.abs(dz)-half/2)<.21+r &&
       previousY<height+.2)return null;
    if(Math.abs(dz)>half)continue;
    if(Math.abs(dx-width-.1)<r+.1 && previousY+2>height-.25 && previousY<height+1.3)return null;
    if(dx>=width)continue;
    if(Math.abs(previousY-height)<.55)return Math.max(floors[i].y,Math.min(top,height));
    if(height>=previousY+2.4)continue;
    if(previousY>height+.55 && i+1<stairs.length)continue;
    return null;
  }
  return Math.abs(previousY-floor.y)<.55?floor.y:null;
}

export function walkStart(floors:Floor[],level=0) {
  const {bounds:b,y}=floors[level];
  for(let step=0;step<Math.max(b.w,b.d);step++){
    for(let i=-step;i<=step;i++)for(let j=-step;j<=step;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==step)continue;
      const x=b.x+i*.5,z=b.z+j*.5;
      if(walkHeight(floors,x,z,y)===y)return {x,y,z};
    }
  }
  throw Error("No open space in "+floors[level].id);
}
