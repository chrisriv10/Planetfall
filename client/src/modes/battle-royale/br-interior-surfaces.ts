import { BR_MAP_BLOCKS, type BrStructure, type Vec3 } from "@planetfall/shared";

export type InteriorSurfacePart = { position: Vec3; scale: Vec3; rotationX?: number; finish: "seam" | "trim" };

/** Inlays follow actual slabs and inclines, including split upper floors.
 * Never paint a continuous floor across the authoritative stair opening. */
export function buildInteriorSurfaces(structure: BrStructure): InteriorSurfacePart[] {
  if(!structure.enterable)return [];
  const detailedFloors=["mall","shop","academy","apartment","hotel"].includes(structure.archetype);
  const parts:InteriorSurfacePart[]=[];
  const blocks=BR_MAP_BLOCKS.filter(b=>b.id.startsWith(`${structure.id}-`));
  for(const block of blocks) {
    // Mall floors use an integrated concourse field rather than a second
    // layer of fine trim over the slab color fields.
    if(detailedFloors && structure.archetype!=="mall" && block.kind==="platform" && !block.id.endsWith("-roof")) {
      const {x,z}=block.position, y=block.position.y+block.size.y/2+.012;
      const width=block.size.x-1.6, depth=block.size.z-1.6;
      if(width<1||depth<1)continue;
      for(const side of [-1,1]) {
        parts.push({finish:"trim",position:{x:x+side*width/2,y,z},scale:{x:.055,y:.012,z:depth}});
        parts.push({finish:"trim",position:{x,y,z:z+side*depth/2},scale:{x:width,y:.012,z:.055}});
      }
      // Long expansion joints, not a high-contrast checkerboard texture.
      for(let offset=-width/2+6;offset<width/2-1;offset+=6)
        parts.push({finish:"seam",position:{x:x+offset,y,z},scale:{x:.048,y:.012,z:depth}});
    }
    if(block.kind==="ramp" && block.id.includes("-stairs-")) {
      const angle=block.rotation?.x??0, normalOffset=block.size.y/2+.016;
      const add=(lx:number,lz:number,sx:number,sz:number)=>parts.push({finish:"trim" as const,
        position:{x:block.position.x+lx,y:block.position.y+normalOffset*Math.cos(angle)-lz*Math.sin(angle),z:block.position.z+normalOffset*Math.sin(angle)+lz*Math.cos(angle)},
        scale:{x:sx,y:.018,z:sz},rotationX:angle});
      // Ground slabs bury part of the inclined face. Stop both lines and
      // cross strips together, before their lower corners break the floor.
      const level=Number(block.id.split("-stairs-").pop());
      const slab=blocks.find(b=>b.id===(level===1 ? structure.id+"-floor" : structure.id+"-deck-"+(level-1)+"-landing"));
      if(!slab || angle<=0)continue;
      const floor=slab.position.y+slab.size.y/2;
      const start=-block.size.z/2+.125;
      const end=Math.min(-start,(block.position.y+(normalOffset-.009)*Math.cos(angle)-floor-.045)/Math.sin(angle));
      if(end<=start)continue;
      for(const side of [-1,1])add(side*(block.size.x/2-.18),(start+end)/2,.09,end-start);
      for(let distance=-block.size.z/2+.7;distance<Math.min(end-.03,block.size.z/2-.5);distance+=1.35)
        add(0,distance,block.size.x-.45,.06);
    }
  }
  return parts;
}
