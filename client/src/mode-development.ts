import type {GameFamily} from "@planetfall/shared";
export interface ModeDevelopment {warning:boolean;name:string;maturity:1|2|3|4|5;stage:string;summary:string;}
/** Editorial maturity indicators, maintained manually; these are not completion measurements. */
export const MODE_DEVELOPMENT:Record<GameFamily,ModeDevelopment>={
  planetfall:{warning:false,name:"Planetfall",maturity:5,stage:"Established",summary:"Tiny planets. Big chaos."},
  "battle-royale":{warning:true,name:"PlanetRoyale",maturity:4,stage:"Late Alpha",summary:"Orbital Isle is open. Expect changes to loot, balance, and performance."},
  "planet-run":{warning:true,name:"PlanetRun",maturity:3,stage:"Alpha",summary:"All six courses are open. Obstacles and tournament rules may change."},
  "planet-gun":{warning:true,name:"PlanetGun",maturity:1,stage:"Prototype",summary:"You can play all five modes now. Expect changes to maps, weapons, and rules."},
};
