import type { BrStructure } from "@planetfall/shared";
import { buildFacadeParts, type FacadePart } from "./br-facades";

/** Reference-view restoration only. Other districts keep their existing
 * palette. The renderer can batch these authored colors without creating
 * lights or assigning luminous materials to broad painted wall surfaces. */
export function brRestoredFacadeLedColor(structure: BrStructure): string | undefined {
  if (structure.id === "central-heights-3") return "#65c9ff";
  if (structure.id === "comet-hotel-1") return "#ee7ac4";
  // Original LEDs used the district color, not the darker individual paint.
  if (["nova-market", "nova-studio", "nova-tower-a", "nova-tower-b"].includes(structure.id)) return "#ff6bba";
  return undefined;
}

export function buildBrEntranceLeds(structure:BrStructure):FacadePart[]{
  if (!structure.enterable || !["hotel","shop","transit","mall"].includes(structure.archetype)) return [];
  const face=structure.entrance,ns=face==="north"||face==="south",sign=face==="north"||face==="east"?1:-1;
  const depth=(ns?structure.size.z:structure.size.x)/2+.763;
  // The original hotel photograph uses low vertical lenses centered at 1.8m.
  // Keep the existing outward mounting face clear of the jamb, while restoring
  // that photographed height and slim proportion instead of raising the lamp
  // toward the canopy. Other frontages retain their established placement.
  const referenceHotel=structure.id==="comet-hotel-1";
  const lensWidth=referenceHotel?.08:.104;
  // Short lenses mounted on the outward face of the existing doorway jambs.
  return [-1,1].map(side=>({face,finish:"accent",
    position:{x:structure.position.x+(ns?side*2.47:sign*depth),y:referenceHotel?1.8:2.55,
      z:structure.position.z+(ns?sign*depth:side*2.47)},
    scale:{x:ns?lensWidth:.025,y:referenceHotel?1.4:1.45,z:ns?.025:lensWidth}}));
}

/** Four recessed cornice LEDs; avoid display glazing and doorway signage by
 * leaving entrance-center and corner sections open. One existing box batch
 * per district, no lights or collision. */
export function buildBrFacadeLeds(structure:BrStructure):FacadePart[]{
  if(["crash-fuselage","thruster-foundry"].includes(structure.id)||structure.archetype==="greenhouse")return [];
  const facade=buildFacadeParts(structure),parts:FacadePart[]=[];
  for(const face of ["north","south","east","west"] as const){
    const ns=face==="north"||face==="south",sign=face==="north"||face==="east"?1:-1;
    const span=ns?structure.size.x:structure.size.z,normal=ns?structure.size.z:structure.size.x;
    const top=Math.max(.7,...facade.filter(p=>p.face===face&&(p.finish==="glass"||p.finish==="lit")).map(p=>p.position.y+p.scale.y/2));
    const y=(top+structure.size.y-.28)/2;
    if(structure.size.y-.28-top<.2||span<10)continue;
    for(const side of [-1,1]){
      const inner=structure.enterable&&structure.entrance===face?5:1;
      const outer=span/2-2.7,width=outer-inner;if(width<.4)continue;
      const along=side*(inner+outer)/2;
      parts.push({face,finish:"accent",position:{x:structure.position.x+(ns?along:sign*(normal/2+.76)),
        y,z:structure.position.z+(ns?sign*(normal/2+.76):along)},
        scale:{x:ns?width:.06,y:.06,z:ns?.06:width}});
    }
  }
  return parts;
}
