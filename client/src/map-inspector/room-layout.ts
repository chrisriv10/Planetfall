import { BR_INTERIORS, PG_INTERIORS } from "@planetfall/shared";
const rooms = new Map([...BR_INTERIORS,...PG_INTERIORS.map(room=>[room])].map(floors=>[floors[0].id,floors]));
export const studyIds=[...rooms.keys()];
export function roomPlan(id:string,level=0){
  const floor=rooms.get(id)?.[level];
  if(!floor)throw Error("Unknown room or level");
  return floor;
}
export {interiorBlocksPoint as blocks,interiorRectsTouch as touches} from "@planetfall/shared";
