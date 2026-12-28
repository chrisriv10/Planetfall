import type {PgSolid,PgNavNode} from "./types.js";
import type {Vec3} from "../index.js";

// Coordinates are the outside faces in metres. The same solids feed shots,
// collision, rendering, spectator cameras and the room-specific path graph.
export const PG_CONCOURSE:PgSolid[]=[];
const point=(x:number,y:number,z:number):Vec3=>({x,y,z});
function span(id:string,kind:PgSolid["kind"],x1:number,x2:number,z1:number,z2:number,bottom:number,top:number){
 PG_CONCOURSE.push({id:"colony/"+id,kind,center:point((x1+x2)/2,(bottom+top)/2,(z1+z2)/2),
  half:point(Math.abs(x2-x1)/2,(top-bottom)/2,Math.abs(z2-z1)/2),mantle:kind==="floor"||kind==="stair"||top-bottom<=1.25});
}
const slab=(id:string,x:number,X:number,z:number,Z:number,y:number)=>span(id,"floor",x,X,z,Z,y-.36,y);
const wall=(id:string,x:number,X:number,z:number,Z:number,h:number)=>span(id,"habitat",x,X,z,Z,0,h);
const paths:Vec3[][]=[];

// Exchange upper concourse. Two open stair flights approach from opposite
// courts. A half-level change ties each end into the older 3.5 m galleries.
slab("west-bridge",-20,-12,-2,2,4.25);
slab("east-bridge",12,24,-1,3,4.25);
// The old south habitat lintel takes the west landing. The east span
// bears on the west edge of the observatory wall and its upper gallery.
span("habitat-bearing","structure",-20,-16,-1.38,-.62,3.2,3.89);
span("observatory-bearing","structure",18.62,19.38,2.6,3,0,3.89);
span("observatory-cap","structure",18.62,20,3,8,3.2,3.5);
slab("west-head",-9.55,-6.45,4,5,4.25);
for(const [side,x,edge,dir] of [["west",-8,5,1],["east",9,-2,-1]] as const){
 // Stay beyond the next riser’s support radius on descent as well as ascent.
 const path:Vec3[]=[point(x,0,edge+dir*9.2)];
 for(let i=0;i<11;i++){
  const top=(i+1)*4.25/11,z=edge+dir*(11-i)*.7;
  span(side+"-flight-"+i,"stair",x-1.55,x+1.55,z,z-dir*.7,0,top);
  path.push(point(x,top,z-dir*.22));
 }
 path.push(point(x,4.25,edge-dir*.65),point(x,4.25,1));
 paths.push(path);
}
for(const [side,x,start,end,dir] of [["west",-18,-2,-9,-1],["east",22,3,11,1]] as const){
 slab(side+"-threshold",x-2,x+2,start,start+dir*.9,3.875);
 slab(side+"-link",x-2,x+2,start+dir*.9,end,3.5);
 paths.push([point(x,4.25,1),point(x,4.25,start-dir*.6),point(x,3.875,start+dir*.45),
  point(x,3.5,start+dir*1.6),point(x,3.5,end),point(x,3.5,end+dir*1.3)]);
}
paths.push([-18,-13,-8,-4,0,4,9,15,22].map(x=>point(x,4.25,1)));
paths.push([point(-18,3.5,-10.3),point(-22,3.5,-11.8),point(-26,3.5,-11.8),point(-26,3.5,-13)]);
paths.push([point(22,3.5,12.3),point(24,3.5,16),point(24,3.5,20),point(28,3.5,20)]);
// Break the roof-length angle without closing the two-way crossing.
// The clock house is carried by the crossover, leaving the control disc below open.
for(const sign of [-1,1]){
 const name=sign<0?"west":"east";
 const z=sign<0?-2:4;
 span("exchange-"+name,"structure",sign*4.5,sign*3.35,z,z-sign*2.22,4.25,8.25);
 span("sill-"+name,"structure",sign*7.6,sign*5.1,z,z+sign*(-.32),4.25,5.22);
 span("bridge-"+name+"-edge","structure",sign*16,sign*12.1,sign<0?1.66:-1,sign<0?2:-.66,4.25,5.3);
}
slab("exchange-crown",-4.65,4.65,-2.12,4.12,8.61);
span("exchange-beacon","structure",-1.1,1.1,-.1,2.1,8.61,12.5);

// Arrival halls: a protected path through the courtyard at ground level
// and a short gallery overlooking both ground exits. The tree grows through
// an open light well. The rail lanes remain exposed alternatives.
for(const side of [-1,1]){
 const id=side===1?"arrivals":"dispatch";
 const x=(n:number)=>n*side,z=x;
 const hall=(key:string,a:number,b:number,c:number,d:number,h=2.84)=>wall(id+"-"+key,x(a),x(b),z(c),z(d),h);
 hall("outer",-34.5,-34,17,21.7);
 hall("return",-34.5,-34,25.7,30.8);
 hall("screen",-34,-28,30.3,30.8);
 hall("back",-24,-21.8,30.3,30.8);
 hall("inside",-22.3,-21.8,25.5,30.3);
 hall("arrival",-25,-21.8,16.4,16.9);
 hall("desk",-31,-27.5,25.1,26.1,1.15);
 slab(id+"-gallery",x(-34.5),x(-21.8),z(26.2),z(30.8),3.2);
 slab(id+"-concourse",x(-34.5),x(-29.5),z(22),z(26.2),3.2);
 hall("column",-30,-29.5,22,22.5);
 span(id+"-parapet","structure",x(-34),x(-30),z(22),z(22.32),3.2,4.25);
 span(id+"-balcony","structure",x(-28.6),x(-25.9),z(26.2),z(26.55),3.2,4.16);
 const route=[point(x(-24.5),0,z(19.85))];
 for(let i=0;i<8;i++){
  const t=20.6+i*.7;
  span(id+"-stair-"+i,"stair",x(-26),x(-23),z(t),z(t+.7),0,(i+1)*.4);
  route.push(point(x(-24.5),(i+1)*.4,z(t+.22)));
 }
 route.push(point(x(-24.5),3.2,z(28.4)),point(x(-32),3.2,z(28.4)),point(x(-32),3.2,z(23.5)));
 paths.push(route);
 // Outbound tram stops occupy the opposite spawn corners. Side openings
 // preserve the choice between a fast exposed rail and a sheltered cut.
 if(side===-1){
  wall("observatory-platform",20.5,26,31.5,32,2.84);
  wall("observatory-pier",26.6,27.1,27.6,28.3,2.84);
  slab("observatory-tram",20.5,27.1,27.6,32,3.2);
  continue;
 }
 // Leave the full three-metre Rampart envelope clear on the north lane at z=-34.
 hall("tram-back",-33,-23,-31.6,-31.1);
 hall("tram-end",-33,-32.5,-31.1,-28.8);
 hall("tram-window",-30,-25.8,-24.6,-24.1);
 hall("tram-pier",-23.55,-23,-28,-24.1);
 slab(id+"-tram",x(-33),x(-23),z(-31.6),z(-24.1),3.2);
}

// Exact, reversible walks across floors and treads. Share the existing
// gallery nodes so bots can cross the station without dropping to the court.
export const PG_CONCOURSE_WALKS:readonly Vec3[][]=paths;
export const PG_CONCOURSE_ENTRIES=paths.map(p=>p[0]).filter(p=>p.y===0);
export function connectConcourse(nodes:PgNavNode[]){
 function get(p:Vec3){
  const found=nodes.find(n=>Math.hypot(n.position.x-p.x,n.position.z-p.z,n.position.y-p.y)<.01);
  if(found)return found;
  const n:PgNavNode={id:nodes.length,position:p,links:[]};nodes.push(n);return n;
 }
 for(const path of paths)for(let i=1;i<path.length;i++){
  const a=get(path[i-1]),b=get(path[i]);
  if(a.id===b.id||a.links.some(l=>l.to===b.id))continue;
  a.links.push({to:b.id,kind:"walk"});b.links.push({to:a.id,kind:"walk"});
 }
}
