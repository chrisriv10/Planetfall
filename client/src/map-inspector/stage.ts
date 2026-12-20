import * as THREE from "three";
import {
  BALANCE, BR_BASE_DECK_CELLS, BR_LANDFORMS, BR_MAP_BLOCKS, PG_MAP, PG_SIEGE_CAMERAS, PG_ZOMBIE_ARSENAL_SITE, PG_ZOMBIE_BARRICADE_SITES,
  PG_ZOMBIE_DOORS, PG_ZOMBIE_FORGE_SITE, PG_ZOMBIE_QUARANTINE_WINGS, PG_ZOMBIE_TONIC_SOCKETS,
  PG_ZOMBIE_WALL_BUYS, PR_BALANCE, prRound, prPlatformCenter, prObstacleCenter, prObstacleTransform,
  type PgModeSnapshot, type PgSolid, type PlanetState, type PrRoundId,
} from "@planetfall/shared";
import { PlanetfallGame } from "../game";
import { BrWorldRenderer } from "../modes/battle-royale/br-world";
import { BR_COLONY_LIGHT } from "../modes/battle-royale/br-colony-art";
import { createBrBackdrop } from "../modes/battle-royale/br-presentation";
import { PrWorldRenderer } from "../modes/planet-run/pr-world";
import { PgWorldRenderer } from "../modes/planet-gun/pg-world";
import { createPgModeArt } from "../modes/planet-gun/pg-mode-art";
import { point, planetCenter, planetId, planetPalettes, vec, type Environment, type Point } from "./catalog";

export interface Collider {
  id: string;
  position: Point;
  size: Point;
  rotation?: Point;
  shape?: "sphere" | "hexagon";
  triangles?: {vertices: Float32Array; indices: Uint32Array};
  source: string;
}
export interface Stage {
  scene: THREE.Scene;
  root: THREE.Group;
  overlays: THREE.Group;
  update(camera: THREE.PerspectiveCamera, scenario: number): void;
  prepareCameraHistory?(positions: readonly Point[]): void;
  colliders(scenario: number): Collider[];
  shadowType: THREE.ShadowMapType;
  defaultShadows: boolean;
  exposure: number;
  dispose(): void;
}
const BR_SOURCE = "shared/src/battle-royale/map.ts";
const PG_SOURCE = "shared/src/planet-gun/map.ts";
const PR_SOURCE = "shared/src/planet-run/rounds.ts";
const PF_SOURCE = "shared/src/index.ts";
const double = ([x,y,z]:Point):Point => [x*2,y*2,z*2];

export function disposeTree(root: THREE.Object3D) {
  const disposal = new Set<{dispose(): void}>();
  root.traverse(object => {
    if (object instanceof THREE.InstancedMesh) disposal.add(object);
    if ("geometry" in object && object.geometry instanceof THREE.BufferGeometry) disposal.add(object.geometry);
    if (!("material" in object)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!(material instanceof THREE.Material)) continue;
      disposal.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) disposal.add(value);
    }
  });
  for (const resource of disposal) resource.dispose();
  root.removeFromParent();
  root.clear();
}

function light(scene: THREE.Scene, color: number, intensity: number, position: Point) {
  const lamp = new THREE.DirectionalLight(color,intensity);
  lamp.position.fromArray(position);
  scene.add(lamp);
  return lamp;
}
function shadows(sun: THREE.DirectionalLight, size: number, spread: number, near: number, far: number, bias: number) {
  sun.castShadow = true;
  sun.shadow.mapSize.set(size,size);
  Object.assign(sun.shadow.camera,{left:-spread,right:spread,top:spread,bottom:-spread,near,far});
  sun.shadow.bias=bias;
  sun.shadow.camera.updateProjectionMatrix();
}
function pgSnapshot(mode: string, scenario: number): PgModeSnapshot | null {
  const empty = { revision:0,panels:[] };
  const scores = {solar:0,void:0};
  const base = {collision:empty,effects:[],pilots:{},round:1,subphase:"active",deadline:0};
  switch (mode) {
    case "planetstrike": return {...base,id:mode,attackTeam:"solar",roundScores:scores,charge:{carrierId:null,position:null,site:null,detonatesAt:0},drops:[]};
    case "planetwatch": return {...base,id:mode,roundScores:scores,intel:[],control:{owner:null,capture:scores,progress:scores,contested:false,point:scenario%3}};
    case "planetsiege": return {...base,id:mode,attackTeam:"solar",roundScores:scores,capture:0,site:scenario%2,intel:[],drones:[],
      cameras:PG_SIEGE_CAMERAS.map(camera=>({id:camera.id,hp:35,maxHp:35,disabled:false,disabledUntil:0}))};
    case "planetzombies": {
      const installations = [PG_ZOMBIE_ARSENAL_SITE,PG_ZOMBIE_FORGE_SITE,...PG_ZOMBIE_TONIC_SOCKETS,...PG_ZOMBIE_WALL_BUYS,
        ...PG_ZOMBIE_BARRICADE_SITES.flatMap(site=>site.posts)];
      const doors = scenario ? [] : [...PG_ZOMBIE_DOORS,...PG_ZOMBIE_QUARANTINE_WINGS.map(solid=>({id:solid.id,solid}))];
      const fixed = [...installations.map(x=>({id:x.solid.id,solid:x.solid})),...doors];
      const panel = ({id,solid}:{id:string;solid:PgSolid},hp:number,reinforced:boolean) =>
        ({id,solid,hp,maxHp:hp,reinforced,active:true,revision:0});
      const panels = [...PG_ZOMBIE_BARRICADE_SITES.flatMap(site=>site.boards).map(board=>panel(board,100,false)),
        ...fixed.map(p=>panel(p,1_000_000,true))];
      return {...base,id:mode,subphase:"wave",collision:{revision:scenario+1,panels},wave:1,remaining:0,queued:0,
        zombies:[],power:scenario===1,unlocked:[],reason:null,
        arsenal:{phase:"idle",ownerId:null,weaponId:null,revealAt:null,expiresAt:null},
        forge:{phase:"idle",ownerId:null,weaponId:null,targetTier:null,startedAt:null,completesAt:null}};
    }
    default: return null;
  }
}
const solid = (source:string,s:PgSolid):Collider => ({id:s.id,position:point(s.center),size:double(point(s.half)),source});

export function buildStage(env: Environment, installed = true): Stage {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const overlays = new THREE.Group();
  root.name=env.map;
  scene.add(root,overlays);
  let update: Stage["update"] = () => {};
  let prepareCameraHistory: Stage["prepareCameraHistory"];
  let colliders: Stage["colliders"] = () => [];
  let cleanup = () => {};
  let shadowType: THREE.ShadowMapType = THREE.PCFShadowMap;
  let defaultShadows = false;
  let exposure = 1.12;

  if (env.family==="PF") {
    scene.background=new THREE.Color(0x07091e);
    scene.fog=new THREE.FogExp2(0x07091e,.0035);
    PlanetfallGame.populateSpace(scene,[]);
    const damageStages = env.mode==="chaos" ? [0,1] as const : [0] as const;
    const versions = damageStages.map(damageStage=>{
      const group = new THREE.Group();
      group.visible=damageStage===0;
      root.add(group);
      for (const [i,name] of planetPalettes.entries()) {
        const state:PlanetState = {
          id:planetId(i),ownerId:"inspector_"+(i+1),position:vec(planetCenter(i)),
          integrity:100,alive:true,palette:i,damageStage,cannonDisabledUntil:0,repairDisabledUntil:0,
          cannonSabotageImmuneUntil:0,repairSabotageImmuneUntil:0,shieldUntil:0,shieldCooldownUntil:0,
        };
        const visual=PlanetfallGame.createPlanetVisual(state);
        visual.group.name=name+" Planet";
        visual.group.userData.mapId=state.id;
        visual.group.userData.generationKey=state.id+":"+state.palette;
        visual.group.userData.source="client/src/game.ts · PlanetfallGame.createPlanetVisual";
        visual.shell.name="Terrain shell";
        visual.cannon.name="Cannon";
        visual.repair.name="Repair station";
        visual.launchPad.name="Launch pad";
        visual.props.name="Biome props";
        // In-world gameplay prompts are optional in the inspection HUD.
        Object.values(visual.structureLabels).forEach(label=>label.userData.inspectorHud=true);
        group.add(visual.group);
      }
      return group;
    });
    update=(_camera,scenario)=>{versions.forEach((group,i)=>group.visible=i===(scenario===1&&versions.length>1?1:0));};
    colliders=()=>planetPalettes.map((_,i)=>({id:planetId(i),position:planetCenter(i),size:[BALANCE.planetRadius*2,BALANCE.planetRadius*2,BALANCE.planetRadius*2],shape:"sphere",source:PF_SOURCE}));
  } else if (env.family==="BR") {
    const world=new BrWorldRenderer("high",true,false,installed);
    world.setQuality("high");
    const backdrop=createBrBackdrop();
    backdrop.userData.source="client/src/modes/battle-royale/br-presentation.ts · createBrBackdrop";
    world.root.userData.source="client/src/modes/battle-royale/br-world.ts · BrWorldRenderer";
    root.add(backdrop,world.root);
    scene.background=new THREE.Color(0x020612);
    scene.fog=new THREE.FogExp2(0x0a1930,.00046);
    scene.add(new THREE.HemisphereLight(BR_COLONY_LIGHT.sky,BR_COLONY_LIGHT.bounce,BR_COLONY_LIGHT.hemisphere));
    const sun=light(scene,BR_COLONY_LIGHT.sunColor,BR_COLONY_LIGHT.sun,[-230,330,155]);
    scene.add(sun.target);
    shadows(sun,1536,105,25,430,-.00018);
    light(scene,BR_COLONY_LIGHT.rimColor,BR_COLONY_LIGHT.rim,[310,100,-260]);
    exposure=1.08;
    defaultShadows=true;
    update=camera=>{
      world.update(camera,1200);
      if(camera.position.y<150){
        sun.target.position.set(camera.position.x,0,camera.position.z);
        sun.position.set(camera.position.x-105,190,camera.position.z+82);
      } else {
        sun.target.position.set(0,0,0);
        sun.position.set(-230,330,155);
      }
    };
    const reviewCamera=new THREE.PerspectiveCamera();
    prepareCameraHistory=positions=>{
      for(const position of positions) {
        reviewCamera.position.fromArray(position);
        world.update(reviewCamera,1200);
      }
    };
    const blocks=BR_MAP_BLOCKS.map(b=>({id:b.id,position:point(b.position),size:point(b.size),rotation:b.rotation&&point(b.rotation),source:BR_SOURCE}));
    const deck=BR_BASE_DECK_CELLS.map((cell,i):Collider=>({
      id:"",position:[(cell.minX+cell.maxX)/2,cell.height-10,(cell.minZ+cell.maxZ)/2],
      size:[cell.maxX-cell.minX,20,cell.maxZ-cell.minZ],
      source:"shared/src/battle-royale/orbital-isle-elevation.ts · BR_BASE_DECK_CELLS["+i+"]",
    }));
    const landforms=BR_LANDFORMS.map((land):Collider=>({
      id:land.id,position:[0,0,0],size:[1,1,1],triangles:land,
      source:"shared/src/battle-royale/orbital-isle-landforms.ts",
    }));
    const bounds=[...blocks,...deck,...landforms];
    colliders=()=>bounds;
    cleanup=()=>{world.dispose();world.root.removeFromParent();sun.shadow.dispose();};
  } else if (env.family==="PR") {
    const round=prRound(env.mode as PrRoundId);
    const world=new PrWorldRenderer(round);
    world.root.userData.source="client/src/modes/planet-run/pr-world.ts · PrWorldRenderer";
    world.setQuality("high");
    const seed=env.seed ?? 42;
    scene.background=new THREE.Color(0x10243c);
    scene.fog=new THREE.Fog(0x10243c,100,280);
    scene.add(new THREE.HemisphereLight(0xe7faff,0x595175,2.5));
    light(scene,0xfff0d5,2.6,[30,70,25]);
    root.add(world.root);
    const tiles = new Map<number,number>();
    const sampleTime=(scenario:number)=>scenario||1200;
    update=(_camera,scenario)=>{
      const time=sampleTime(scenario);
      world.update(time,seed,tiles);
      world.setPhase("running",0,time);
    };
    colliders=scenario=>{
      const time=sampleTime(scenario);
      return [
        ...round.platforms.map(p=>({id:p.id,position:point(prPlatformCenter(p,time)),size:double(point(p.half)),source:PR_SOURCE})),
        ...round.obstacles.flatMap(o=>{
          const state=prObstacleTransform(o,time,seed);
          return state.active || o.kind==="boost" ? [{id:o.id,position:point(prObstacleCenter(o,time,seed)),size:double(point(o.half)),rotation:[0,-state.yaw,0] as Point,source:PR_SOURCE}] : [];
        }),
        ...round.tiles.map(t=>({id:"tile-"+t.id,position:point(t.center),size:[PR_BALANCE.tileRadius*2,.3,PR_BALANCE.tileRadius*2] as Point,shape:"hexagon" as const,source:"shared/src/planet-run/shatterdeck-layout.ts"})),
      ];
    };
    cleanup=()=>world.dispose();
  } else {
    const world=new PgWorldRenderer(installed);
    const art=createPgModeArt();
    world.root.userData.source="client/src/modes/planet-gun/pg-world.ts · PgWorldRenderer";
    art.group.userData.source="client/src/modes/planet-gun/pg-mode-art.ts · createPgModeArt";
    world.setQuality("high");
    root.add(world.root,art.group);
    scene.background=new THREE.Color(0x101c32);
    scene.fog=new THREE.Fog(0x101c32,100,230);
    scene.add(new THREE.HemisphereLight(0xb8d7ef,0x526574,1.7));
    const sun=light(scene,0xcbe4ff,2.5,[-35,55,20]);
    shadows(sun,1024,64,10,150,-.0003);
    sun.shadow.normalBias=.035;
    light(scene,0xffd8ad,.5,[30,18,-25]);
    // Three.js maps the game's legacy PCFSoftShadowMap setting to PCFShadowMap.
    defaultShadows=true;
    let last=-1;
    let snapshot:PgModeSnapshot|null=null;
    update=(_camera,scenario)=>{
      if(last===scenario) return;
      last=scenario;
      snapshot=pgSnapshot(env.mode,scenario);
      art.update(snapshot,"",1200,"high");
      world.update(1200);
    };
    const solids=PG_MAP.solids.map(s=>solid(PG_SOURCE,s));
    colliders=()=>[...solids,...(snapshot?.collision.panels??[]).filter(p=>p.active).map(p=>solid("shared/src/planet-gun/modes.ts",p.solid))];
    cleanup=()=>{art.dispose();world.dispose();world.root.removeFromParent();sun.shadow.dispose();};
  }

  return {scene,root,overlays,update,prepareCameraHistory,colliders,shadowType,defaultShadows,exposure,dispose(){cleanup();disposeTree(scene);}};
}
