import type {PgModeId} from "./modes.js";
import type {PgSolid} from "./types.js";

// Dimensions in metres. Each unit is one contiguous, opaque body, never a
// decorative skin over an open lane. Presentation consumes these same boxes.
const unit=(id:string,x:number,z:number,width:number,depth:number,height:number):PgSolid=>({
 id:"station/"+id,kind:"utility",center:{x,y:height/2,z},
 half:{x:width/2,y:height/2,z:depth/2},mantle:height<=1.4,
});

// Offset return bays interrupt rail-to-rail shots. The outer and inner ends
// leave both x = ±40 foot lanes continuous and alternate so a pilot crossing between the three exits has to change lanes.
export const PG_STATION_WINGS:PgSolid[]=[
 unit("west-lock",-43.15,-5.6,4.1,1.6,2.55),
 unit("west-lock-return",-41.9,-3.4,1.6,2.8,1.15),
 unit("west-freight",-37.05,8,4.3,2.4,2.15),
 unit("west-freight-return",-35.7,11,1.6,3.6,1.2),
 unit("east-lock",43.15,20,4.1,1.6,2.55),
 unit("east-lock-return",41.9,17.8,1.6,2.8,1.15),
 unit("east-freight",37.05,-11.4,4.3,2.4,2.15),
 unit("east-freight-return",35.7,-14.4,1.6,3.6,1.2),
 // Preserve both continuous polar transit lanes at z = ±34.
];

// Per-round structure is immutable. No panel hit points, reconstruction or
// individual network transforms for permanent architecture.
export const PG_ROUTE_KITS:Record<PgModeId,PgSolid[]>={
 deathmatch:[
  // Paired raised fire positions break the diagonal from either tram exit.
  unit("freight-west",-19,13.2,5.6,1.6,1.15),
  unit("freight-east",19,-13.2,5.6,1.6,1.15),
  unit("freight-west-wall",-16.8,10.9,1.2,3,2.9),
  unit("freight-east-wall",16.8,-10.9,1.2,3,2.9),
 ],
 planetstrike:[
  // A retake can wrap the loading dock or challenge through its cargo lane.
  unit("a-dock",-31,3,4.2,1.5,2.3),unit("a-dock-return",-32.35,5.45,1.5,3.4,1.25),
  unit("a-transfer",-11,-12,1.5,6,2.35),
  unit("b-transfer",14,11,1.5,7,2.35),
  unit("b-dock",31,32,5.5,1.5,2.3),unit("b-dock-return",29,30,1.5,2.5,1.25),
  unit("rotation-counter",7,-15,5,1.8,1.25),
  unit("b-staging",26,-7,5.2,1.1,2.4),unit("a-staging",-32.25,13.8,3.5,1.1,2.4),
 ],
 planetsiege:[
  // Split the exposed court sides of the two compounds into paired doglegs.
  unit("west-vestibule",-12,-16.5,1,8,3.2),unit("west-baffle",-10,-8,1,5,3.2),
  unit("west-vestibule-return",-13.75,-20,2.5,1,3.2),
  unit("west-door-screen",-22,3,6,1,2.3),
  unit("east-vestibule",31,0,1,5,3.2),unit("east-baffle",26.8,2,5,1,3.2),
  unit("east-door-screen",15,14,1,6,2.3),
  unit("east-entrance",38,12,1,6,2.3),
  unit("west-screen",-30,-23,6,1,2.55),unit("east-screen",23,29,4,1,2.55),
 ],
 planetwatch:[
  // Tall approach screens with low forward firing rests. Keep the disc clear.
  unit("relay-west",-14,-4,1.6,5,2.4),unit("relay-west-rest",-12, -2.3,2.4,1.6,1.1),
  unit("relay-east",14,5,1.6,5,2.4),unit("relay-east-rest",12,3.3,2.4,1.6,1.1),
  unit("relay-reserve",1,14,5,1.4,2.25),
  unit("relay-north",4.4,-10,4.5,1.4,1.2),
  unit("relay-west-landing",-19,5,1.35,5.2,1.22),unit("relay-east-landing",19,-8,1.35,5.2,1.22),
 ],
 planetzombies:[
  // A circuit around the cold store and power workshop, with openings at
  // both ends for the infected. Keep machine purchase lines unobstructed.
  unit("cooler",-32,5,1.6,4.6,2.25),
  unit("cooler-return",-30,6.5,2.4,1.6,1.25),
  unit("power-shield",-12,10,1.6,6,2.35),
  unit("condenser",-23,18,6,1.6,2.3),
  unit("exchanger",17,-15,1.45,6,2.2),unit("exchanger-return",19.45,-17.25,3.45,1.5,1.2),
 ],
};
