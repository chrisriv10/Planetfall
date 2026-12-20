import { BR_MAP_BLOCKS, type BrMapBlock, type BrStructure, type Vec3 } from "@planetfall/shared";

export type ReactorInteriorFinish = "frame" | "panel" | "energy" | "warning";
export interface ReactorInteriorPart { finish: ReactorInteriorFinish; position: Vec3; scale: Vec3 }
export interface ReactorInteriorBounds { readonly min:Readonly<Vec3>; readonly max:Readonly<Vec3> }

/** Visual-only control hardware supported by Helios Core's literal back wall.
 * A whole bay is omitted if existing dressing or authoritative stairs block it.
 * The source structure must retain world Y; output/forbidden use local Y. */
export function buildReactorInterior(structure: BrStructure, forbidden:readonly ReactorInteriorBounds[]=[], blocks:readonly BrMapBlock[]=BR_MAP_BLOCKS): ReactorInteriorPart[] {
  if (structure.id !== "helios-core" || structure.districtId !== "helios-reactor" || !structure.enterable) return [];
  const wall=blocks.find(b=>b.id===`${structure.id}-back`&&b.kind==="wall"&&!b.rotation);
  if(!wall)return [];
  const wallFace=wall.position.z-wall.size.z/2;
  const center=structure.position.x-9.2;
  const candidate:ReactorInteriorPart[]=[];
  const add=(finish:ReactorInteriorFinish,x:number,y:number,width:number,height:number,depth:number,offset:number)=>
    candidate.push({finish,position:{x:center+x,y,z:wallFace-offset},scale:{x:width,y:height,z:depth}});

  // Two pressure cartridges flank a compact process display. The casing and
  // manifolds share the old 23-piece wall bay and stay behind its outer face.
  add("frame",0,8.72,6.56,.18,.18,.102);
  add("frame",0,5.38,6.56,.18,.18,.102);
  for(const side of [-1,1])add("frame",side*3.208,7.05,.144,3.52,.18,.102);
  add("panel",0,7.05,6.12,2.92,.11,.057);
  for(const side of [-1,1]) {
    const x=side*2.02;
    add("frame",x,7.04,1.04,2.48,.14,.102);
    add("panel",x,7.04,.7,1.93,.025,.18);
    add("energy",x,7.04,.12,1.52,.035,.2);
    for(const y of [6.03,8.05])add("warning",x,y,1.12,.18,.035,.2);
  }
  add("frame",0,7.13,1.66,1.55,.14,.102);
  add("energy",0,7.48,1.24,.48,.035,.2);
  add("panel",-.2,6.98,.82,.09,.035,.2);
  add("panel",.19,6.71,.82,.09,.035,.2);
  for(const side of [-1,1]) {
    add("frame",side*3.55,9.45,.28,2.25,.12,.062);
    add("panel",side*3.55,9.45,.09,1.88,.025,.135);
  }
  const bounds=(p:ReactorInteriorPart):ReactorInteriorBounds=>({min:{x:p.position.x-p.scale.x/2,y:p.position.y-p.scale.y/2,z:p.position.z-p.scale.z/2},max:{x:p.position.x+p.scale.x/2,y:p.position.y+p.scale.y/2,z:p.position.z+p.scale.z/2}});
  const overlap=(a:ReactorInteriorBounds,b:ReactorInteriorBounds)=> (["x","y","z"] as const).every(k=>a.max[k]>b.min[k]-.08&&a.min[k]<b.max[k]+.08);
  const stairs=blocks.filter(b=>b.id.startsWith(`${structure.id}-stairs-`)).map(b=>{
    const angle=b.rotation?.x??0,c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    return bounds({finish:"frame",position:{...b.position,y:b.position.y-structure.position.y},scale:{x:b.size.x,y:c*b.size.y+s*b.size.z,z:s*b.size.y+c*b.size.z}});
  });
  if(candidate.some(p=>{const b=bounds(p);return b.min.x<wall.position.x-wall.size.x/2||b.max.x>wall.position.x+wall.size.x/2||
    b.min.y<wall.position.y-structure.position.y-wall.size.y/2||b.max.y>wall.position.y-structure.position.y+wall.size.y/2||
    [...stairs,...forbidden].some(obstacle=>overlap(b,obstacle));}))return [];
  return candidate;
}
