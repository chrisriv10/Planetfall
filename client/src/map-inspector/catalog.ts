import {
  BALANCE, BR_POIS, BR_SECONDARY_LOCATIONS, PG_MAP, PG_MODES, PG_MODE_IDS, PG_OBJECTIVES,
  PG_REVIEW_VIEWS, PG_SIEGE_CAMERAS, PG_ZOMBIE_BARRICADE_SITES, PG_ZOMBIE_FORGE_SITE,
  PG_ZOMBIE_TONIC_SOCKETS, PG_ZOMBIE_WALL_BUYS, PG_ZOMBIE_ARSENAL_SITE, PR_ROUNDS,
  launchPadNormal, type Vec3,
} from "@planetfall/shared";
import { BR_REVIEW_CAMERAS } from "../modes/battle-royale/br-review-cameras";
import { PR_REVIEW_NAMES, prReviewCamera, prIntroCamera } from "../modes/planet-run/pr-review";

export type Point = readonly [number, number, number];
export const point = ({ x, y, z }: Vec3): Point => [x, y, z];
export const vec = ([x, y, z]: Point): Vec3 => ({ x, y, z });
export const add = (a: Point, b: Point): Point => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const families = {PF:"Planetfall",BR:"PlanetRoyale",PR:"PlanetRun",PG:"PlanetGun"} as const;
export type Family = keyof typeof families;
export interface Environment {
  key: string;
  family: Family;
  map: string;
  mode: string;
  submode: string;
  seed: number | null;
  fov: number;
  sourceModules: string[];
}
export interface View {
  id: string;
  environment: string;
  location: string;
  position: Point;
  focus: Point;
  scenario?: number;
  up?: Point;
  fov?: number;
}
const environment = (family: Family, map: string, mode: string, submode: string, fov: number, sourceModules: string[], seed: number | null = null): Environment =>
  ({ key: family + "/" + mode, family, map, mode, submode, seed, fov, sourceModules });
export const environments = [
  ...["Classic","Chaos"].map(name => environment("PF","Planetfall Arena",name.toLowerCase(),name,58,["client/src/game.ts","client/src/classic-biome-surface.ts","client/src/classic-environment-art.ts","server/src/game-room.ts","shared/src/index.ts"])),
  ...["Solo","Duo","Squad"].map(name => environment("BR","Orbital Isle",name.toLowerCase(),name,66,[
    "client/src/modes/battle-royale/br-world.ts","client/src/modes/battle-royale/br-building-architecture.ts",
    "client/src/modes/battle-royale/br-facades.ts","client/src/modes/battle-royale/br-colony-art.ts",
    "client/src/modes/battle-royale/br-south-terminal-dressing.ts","client/src/modes/battle-royale/br-landform-finish.ts",
    "shared/src/battle-royale/map.ts","shared/src/battle-royale/orbital-isle-authored.ts",
  ])),
  ...PR_ROUNDS.map(round => environment("PR",round.name,round.id,round.category,65,["client/src/modes/planet-run/pr-world.ts","shared/src/planet-run/rounds.ts","shared/src/planet-run/obstacles.ts"],42)),
  ...PG_MODE_IDS.map(mode => environment("PG",PG_MAP.name,mode,PG_MODES[mode].name,78,[
    "client/src/modes/planet-gun/pg-world.ts","client/src/modes/planet-gun/pg-neighborhood-architecture.ts",
    "client/src/modes/planet-gun/pg-orbital-environment.ts","client/src/modes/planet-gun/pg-mode-art.ts",
    ...(mode==="planetzombies"?["client/src/modes/planet-gun/pg-zombie-forge-art.ts","client/src/modes/planet-gun/pg-zombie-tonic-art.ts"]:[]),
    "shared/src/planet-gun/map.ts","shared/src/planet-gun/modes.ts",
  ])),
];

const id = (family: Family, n: number) => family + "-" + String(n).padStart(3,"0");
const view = (family: Family, n: number, mode: string, location: string, position: Point, focus: Point, options: Partial<Pick<View,"scenario"|"up"|"fov">> = {}): View =>
  ({id:id(family,n),environment:family+"/"+mode,location,position,focus,...options});
const title = (value: string) => value.replace(/[A-Z]/g,l=>" "+l).trim().replaceAll("-"," ").replace(/\b\w/g,l=>l.toUpperCase());
export const planetPalettes = ["Garden","Desert","Ice","Volcanic","Spore","Cosmic"];
export const planetId = (i: number) => "planet_inspector_" + (i+1);
export function planetCenter(i: number): Point {
  const angle = i / planetPalettes.length * Math.PI * 2;
  return [Math.cos(angle)*BALANCE.arenaRadius,0,Math.sin(angle)*BALANCE.arenaRadius];
}

// Published IDs are permanent. Preserve this order and append new slots within each reserved range.
const pfViews: View[] = [
  view("PF",1,"classic","Arena overview",[63,65,78],[0,0,0]),
  view("PF",2,"classic","Arena cross-section",[-62,14,57],[0,0,0]),
];
for (const [i, palette] of planetPalettes.entries()) {
  const center = planetCenter(i);
  const outward = point(launchPadNormal({position:vec(center)}));
  const tangent: Point = [-outward[2],0,outward[0]];
  const padFocus = add(center,[outward[0]*8.6,outward[1]*8.6,outward[2]*8.6]);
  pfViews.push(
    view("PF",3+i*4,"classic",palette+" planet overview",add(center,[16,14,17]),center,{fov:46}),
    view("PF",4+i*4,"classic",palette+" cannon and spawn",add(center,[4,10.2,6]),add(center,[0,9.6,0])),
    view("PF",5+i*4,"classic",palette+" repair station",add(center,[10,4,-5]),add(center,[8.8,0,0]),{up:[1,0,0]}),
    view("PF",6+i*4,"classic",palette+" launch pad",add(padFocus,[outward[0]*1.8+tangent[0]*5.5,2,outward[2]*1.8+tangent[2]*5.5]),padFocus,{up:outward}),
  );
}
pfViews.push(
  view("PF",27,"chaos","Fragile Worlds arena",[57,45,-58],[0,0,0],{scenario:1}),
  view("PF",28,"chaos","Fragile Worlds surface",add(planetCenter(2),[-14,9,10]),planetCenter(2),{scenario:1,fov:44}),
);

const brCameraIds = [
  "aerial","zero-plaza","nova-street","nova-storefront","nova-east-block","nova-roof",
  "mall-interior","mall-directory","mall-ramp","mall-ceiling","hotel-lounge","hotel-service-wall",
  "housing-lounge","hotel-stairs","hotel-landing","helios-interior","crash-exterior","crash-interior",
  "foundry-interior","foundry-roof","roadside-south","roadside-nova","west-neighborhood-link",
  "west-transit-avenue","west-junction-frontage","north-garden-promenade","north-skywalk","solar-rim-grade",
  "solar-service-street","south-ring-frontage","south-rim-loop","central-civic-junction","central-frontage",
  "hotel-frontage","academy-dorms-frontage","west-overlook-frontage","south-central-grid","south-exchange",
  "zero-coolant-avenue","connective-academy","east-checkpoint-deck","academy-commons-grade",
  "east-checkpoint-grade","south-terminal-grade","south-terminal-apron","south-terminal-skimmer",
  "south-shipworks-grade","maintenance-south","south-transfer-bridge","south-transfer-approach",
  "transfer-yard-street","civic-frontage-street","nova-north-landing","east-outer-approach",
  "civic-feeder-bend","nova-office-threshold","deck-transition","sector-field","edge-south","transit-court",
] as const;
const brViews = brCameraIds.map((key,i) => {
  const camera = BR_REVIEW_CAMERAS[key];
  if (key === "hotel-service-wall") {
    return view("BR", i + 1, "solo", "Hotel service wall", [-97.5, 2.18, -241.3], [-105.5, 2.45, -242.2]);
  }
  return view("BR",i+1,"solo",title(key),camera.position,camera.focus);
});
brViews.push(
  view("BR",61,"solo","Island northeast panorama",[475,425,460],[0,0,0]),
  view("BR",62,"solo","Island southwest panorama",[-475,360,-465],[0,0,0]),
  view("BR",63,"solo","Underside engines and perimeter",[310,-115,-525],[0,-22,0]),
  view("BR",64,"solo","East Rim grove rise",[469,4.5,-134],[454,4.2,-110]),
  view("BR",65,"solo","South Engine Garden embankment",[283,3.6,-387],[258,5.5,-365]),
  view("BR",66,"solo","West Overlook grove across the path",[-435,4.2,82],[-460,3.8,70]),
  view("BR",67,"solo","Hotel lounge from stair approach",[-96.7,2.1,-232.6],[-103.5,2.4,-240.1]),
  view("BR",68,"solo","Mall ceiling and ramp from the atrium",[-101,2.5,253],[-88,4.8,264]),
);
const districtIds = [
  "zero-point","nova-plaza","dockyard-7","helios-reactor","astra-academy","void-mall","orbital-farms","crash-site","thruster-works",
  "central-heights","relay-market","comet-hotel","horizon-homes","academy-dorms","west-overlook","signal-station","salvage-row",
  "emergency-depot","south-terminal","cargo-spur","dock-service","engine-gate","east-checkpoint","helios-relay","orbital-overlook",
  "farm-service","solar-field","north-gardens","mall-annex","academy-commons","west-park","coolant-plant","central-security",
  "east-rim","north-civic","south-shipworks","east-freight","northwest-housing","west-salvage","west-rim","transit-court",
  "south-exchange","farm-transfer","solar-service","ring-service","west-junction","transfer-yard","civic-frontage","nova-landing",
];
for (const [i, key] of districtIds.entries()) {
  const district = [...BR_POIS,...BR_SECONDARY_LOCATIONS].find(candidate => candidate.id === key);
  if (!district) continue;
  const focus = add(point(district.position),[0,5,0]);
  const bearing = Math.hypot(focus[0],focus[2]) || 1;
  const camera = add(focus,[focus[0]/bearing*39+19,26,focus[2]/bearing*39+22]);
  brViews.push(view("BR",81+i,"solo",title(district.name.toLowerCase())+" district",camera,focus,{fov:59}));
}

const roundIds = ["cargo-cyclone","solar-sweep","meteor-garden","flux-gardens","capacitor-causeway","shatterdeck"];
const prViews = PR_ROUNDS.flatMap(round => {
  const start = roundIds.indexOf(round.id)*20+1;
  const make = (offset:number, name:string, position:Point, focus:Point, fov?:number) => view("PR",start+offset,round.id,name,position,focus,{fov});
  const shots = PR_REVIEW_NAMES.map((preset,i) => {
    const camera = prReviewCamera(round,preset);
    return make(i,title(preset)+" view",camera.position,camera.target);
  });
  const intro = prIntroCamera(round,0.5);
  shots.push(make(6,"Approach from orbit",intro.position,intro.target));
  if (round.tiles.length) {
    const levels = [...new Set(round.tiles.map(tile=>tile.center.y))].sort((a,b)=>b-a);
    levels.forEach((height,i) => {
      const tiles=round.tiles.filter(tile=>tile.center.y===height);
      const radius=Math.max(...tiles.map(tile=>Math.hypot(tile.center.x,tile.center.z)));
      shots.push(make(7+i*2,"Deck "+(i+1)+" player-height edge",[radius+3,height+1.8,3],[0,height,0]));
      shots.push(make(8+i*2,"Deck "+(i+1)+" tile pattern",[-radius*.75,height+5,-radius*.75],[0,height,0]));
    });
    const low=levels.at(-1)!;
    shots.push(make(17,"Arena edge and pylons",[-27,low+5,17],[0,low+2,0]));
    shots.push(make(18,"Under deck structure",[24,low-9,-18],[0,low+2,0]));
  } else {
    const nodes = round.category==="race" ? round.waypoints : round.platforms.map(p=>p.center);
    for(let i=0;i<4;i++){
      const target=point(nodes[Math.floor((nodes.length-1)*i/3)]);
      shots.push(make(7+i,"Course section "+(i+1),add(target,[i%2?10:-10,2.2,7]),target));
    }
    for(let i=0;i<4;i++){
      const obstacle=round.obstacles[Math.round((round.obstacles.length-1)*i/3)];
      const target=point(obstacle.center);
      shots.push(make(11+i,title(obstacle.id),add(target,[obstacle.half.x+5,3.6,obstacle.half.z+5]),target,54));
    }
    const spawn=point(round.spawns[0]);
    shots.push(make(15,"Starting platform at player height",add(spawn,[0,1.65,0]),add(spawn,[0,1,-20])));
  }
  return shots;
});

const pgPresetIds = ["overhead","solar","void","center","left","right","upper","wallRun","westInterior","eastInterior","serviceInterior","habitatSuite","oblique","orbit"] as const;
const pgViews = pgPresetIds.map((key,i) => view("PG",i+1,"deathmatch",title(key),point(PG_REVIEW_VIEWS[key].position),point(PG_REVIEW_VIEWS[key].target)));
pgViews.push(
  view("PG",15,"deathmatch","South fence and service approach",[-7,1.65,-35],[15,2,-36]),
  view("PG",16,"deathmatch","North perimeter",[-24,2,34],[10,2,34]),
  view("PG",17,"deathmatch","Eastern skyline",[51,11,34],[16,3,8]),
);
const objective = (n:number,mode:string,name:string,p:Vec3,offset:Point,scenario=0) =>
  view("PG",n,mode,name,add(point(p),offset),add(point(p),[0,.65,0]),{scenario,fov:65});
PG_OBJECTIVES.strike.forEach((p,i)=>pgViews.push(objective(21+i,"planetstrike","Charge site "+p.id,p.position,[i?-4:4,2.35,5])));
PG_OBJECTIVES.relay.forEach((p,i)=>pgViews.push(objective(25+i,"planetwatch","Control Relay "+(i+1),p.position,[i===2?-4:4,2.2,4],i)));
PG_OBJECTIVES.uplink.forEach((p,i)=>pgViews.push(objective(30+i,"planetsiege","Uplink "+(i+1),p.position,[i?-5:5,2.4,3],i)));
PG_SIEGE_CAMERAS.forEach((camera,i)=>pgViews.push(view("PG",32+i,"planetsiege",camera.name+" security camera",point(camera.position),point(camera.target),{scenario:i})));
pgViews.push(
  view("PG",41,"planetzombies","Power switch",[-12.75,1.85,5.1],add(point(PG_OBJECTIVES.power),[0,.3,0]),{fov:56}),
  view("PG",42,"planetzombies","Overcharge Forge",[-19.85,1.7,8.25],add(point(PG_ZOMBIE_FORGE_SITE.position),[0,1,0]),{fov:53}),
  view("PG",43,"planetzombies","Anomaly Arsenal",[-20,1.65,-5.9],add(point(PG_ZOMBIE_ARSENAL_SITE.position),[0,1.05,0]),{fov:53}),
);
PG_ZOMBIE_BARRICADE_SITES.forEach((site,i)=>pgViews.push(view("PG",44+i,"planetzombies",site.name+" barricade",add(point(site.interaction),[0,1.65,0]),add(point(site.position),[0,1.1,0]))));
PG_ZOMBIE_TONIC_SOCKETS.forEach((site,i)=>pgViews.push(objective(48+i,"planetzombies","Tonic · "+title(site.solid.id.replace("installation-","")),site.interaction,[1.8,2.1,2.5],1)));
PG_ZOMBIE_WALL_BUYS.forEach((site,i)=>{
  const name="Wall weapon · "+title(site.id);
  if(site.id==="rack-pulse"||site.id==="rack-rail"){
    const focus=add(point(site.position),[0,1.15,0]);
    pgViews.push(view("PG",54+i,"planetzombies",name,add(point(site.interaction),[-.55,1.65,-2.3]),focus,{scenario:1,fov:54}));
  } else {
    pgViews.push(objective(54+i,"planetzombies",name,site.interaction,[1,2,2.5],1));
  }
});

export const survey = [...pfViews,...brViews,...prViews,...pgViews];
export function viewsFor(env: Environment): View[] {
  if (env.family==="BR") return brViews;
  if (env.family==="PG") return [...pgViews.filter(v=>v.environment===env.key),...pgViews.filter(v=>v.environment==="PG/deathmatch" && env.mode!=="deathmatch")];
  if (env.key==="PF/chaos") return [...pfViews.filter(v=>v.environment===env.key),...pfViews.filter(v=>v.environment==="PF/classic")];
  return survey.filter(v=>v.environment===env.key);
}
