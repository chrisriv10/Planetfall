import { BR_GREENWAY_TREES, BR_LANDFORM_TREES, type Vec3 } from "@planetfall/shared";
import type { GraphicsQuality } from "../../settings";

export interface BrGreenwayPart {
  geometry:"box"|"cylinder"|"octahedron";
  finish:"canopy"|"soil"|"sidewalk"|"grass";
  position:Vec3; scale:Vec3; rotationY:number;
  rotationZ?:number;
  color?:number;
}

const foliage = {
  violet: { colors:[0x8d83cc,0xb59edb,0x777bbb], crown:[.86,.29,.77], leaf:[.62,.17,.5], lift:.76 },
  cyan: { colors:[0x408e82,0x72c4ac,0x4faaa2], crown:[.86,.20,.83], leaf:[.71,.14,.61], lift:.81 },
  mint: { colors:[0x65994e,0xa3bd63,0x63a56f], crown:[.67,.30,.66], leaf:[.61,.22,.54], lift:.72 },
} as const;
/** Crowns and flush planting insets use authoritative tree placements. Real
 * trunk solids render separately at every quality. No relocation or scatter,
 * lights, texture ownership, physics, animation, or per-tree draw calls. */
export function buildBrConnectiveGreens(quality:GraphicsQuality):BrGreenwayPart[]{
  const parts:BrGreenwayPart[]=[];
  for(const [index,tree] of [...BR_GREENWAY_TREES,...BR_LANDFORM_TREES].entries()){
    const {position:p,height:h,radius:r}=tree,yaw=(index%5)*.47;
    const plant=foliage[tree.color];
    const [x,y,z]=plant.crown;
    parts.push({geometry:"octahedron",finish:"canopy",color:plant.colors[0],
      position:{...p,y:p.y+h*plant.lift},scale:{x:r*x,y:h*y,z:r*z},rotationY:yaw});
    if(quality!=="low"){
      const [leafX,leafY,leafZ]=plant.leaf;
      for(const side of [-1,1]) parts.push({
        geometry:"octahedron",finish:"canopy",color:plant.colors[side===-1?1:2],
        position:{x:p.x+Math.cos(yaw)*r*.29*side,y:p.y+h*(plant.lift+side*.095),z:p.z+Math.sin(yaw)*r*.29*side},
        scale:{x:r*leafX,y:h*leafY,z:r*leafZ},rotationY:yaw+side*.55,rotationZ:side*.26,
      });
    }
    if(tree.id.startsWith("landform-"))continue;
    // A continuous inset rim ties the trunk to its planted pocket. The former
    // disconnected straight border pieces read as loose rails beside the tree.
    parts.push({geometry:"cylinder",finish:tree.color==="mint"?"grass":"sidewalk",
      position:{...p,y:p.y+.008},scale:{x:r*.66,y:.012,z:r*.6},rotationY:yaw});
    parts.push({geometry:"cylinder",finish:"soil",position:{...p,y:p.y+.018},
      scale:{x:r*.59,y:.008,z:r*.53},rotationY:yaw});
    // Groundcover occupies one side of the same soil inset. Its sub-centimeter
    // profile reads as a planted finish while preserving the existing route.
    parts.push({geometry:"cylinder",finish:"grass",
      position:{x:p.x+Math.cos(yaw)*r*.26,y:p.y+.025,z:p.z+Math.sin(yaw)*r*.26},
      scale:{x:r*.27,y:.006,z:r*.24},rotationY:yaw});
  }
  return parts;
}
