import * as THREE from "three";
import {mergeGeometries} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {PG_WEAPONS,type PgWeaponId} from "@planetfall/shared";
import type {GraphicsQuality} from "../../settings";
import {createPgPreviewModels} from "./pg-kit-preview";
import {createPgMachineReadout,createPgMachineShell} from "./pg-zombie-tonic-art";

type Point={x:number;y:number;z:number};
export interface PgWallBuySite {id:string;weaponId:PgWeaponId;price:number;position:Point;yaw:number;bodyHalf:Point}

// Four clipped corners give the rails and the broad cabinet the same folded
// profile. Reuse the extrusion across every fixed shell and finish.
function rackProfile(){
  const outline=new THREE.Shape();
  outline.moveTo(-.41,-.5);outline.lineTo(.41,-.5);
  outline.lineTo(.5,-.41);outline.lineTo(.5,.41);
  outline.lineTo(.41,.5);outline.lineTo(-.41,.5);
  outline.lineTo(-.5,.41);outline.lineTo(-.5,-.41);
  outline.closePath();
  return new THREE.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
}

/** Permanent display racks. Positions and dimensions are consumed in installation-local space. */
export function createPgZombieWallBuyArt(sites:readonly PgWallBuySite[]) {
  const root=new THREE.Group();root.name="pg-zombie-wall-buys";
  const models=createPgPreviewModels(),box=new THREE.BoxGeometry(),panel=rackProfile(),baked:THREE.BufferGeometry[]=[];
  const alloy=new THREE.MeshStandardMaterial({color:0xc1d7dc,metalness:.28,roughness:.55,emissive:0x24334d});
  const backing=new THREE.MeshStandardMaterial({
    color:0x57788c, roughness:.88, emissive:0x22384a, emissiveIntensity:.18,
  });
  const bezel=new THREE.MeshStandardMaterial({color:0x172734,roughness:.72});
  const active=new THREE.MeshBasicMaterial({color:0x7ae0d7}),warm=new THREE.Color(0x7ae0d7),standby=new THREE.Color(0x66797e);
  const templates=new Map<PgWeaponId,{group:THREE.Group;size:THREE.Vector3}>();
  function getWeapon(id:PgWeaponId){
    const cached=templates.get(id);if(cached)return cached;
    const model=models.get(id);model.modules.setModules([]);model.root.updateMatrixWorld(true);
    // These six weapons never articulate. Batch their actual visible parts by original
    // finish so display racks retain model geometry, optics and materials at low draw cost.
    const batches=new Map<THREE.Material,THREE.BufferGeometry[]>();
    model.root.traverseVisible(part=>{
      if(!(part instanceof THREE.Mesh))return;
      const geometry=part.geometry.index?part.geometry.toNonIndexed():part.geometry.clone();
      geometry.applyMatrix4(part.matrixWorld);geometry.rotateY(-Math.PI/2);
      for(const attr of Object.keys(geometry.attributes))if(attr!=="position"&&attr!=="normal")geometry.deleteAttribute(attr);
      const list=batches.get(part.material)??[];list.push(geometry);batches.set(part.material,list);
    });
    const group=new THREE.Group();group.name=model.root.name;
    const bounds=new THREE.Box3();
    for(const [material,parts] of batches){
      const geometry=mergeGeometries(parts)!;parts.forEach(g=>g.dispose());geometry.computeBoundingBox();
      bounds.union(geometry.boundingBox!);baked.push(geometry);group.add(new THREE.Mesh(geometry,material));
    }
    const center=bounds.getCenter(new THREE.Vector3());
    group.children.forEach(part=>part.position.copy(center).negate());
    const result={group,size:bounds.getSize(new THREE.Vector3())};templates.set(id,result);return result;
  }
  const racks=sites.slice(0,6).map(site=>{
    const rack=new THREE.Group();rack.name=site.id;rack.position.copy(site.position);rack.rotation.y=site.yaw;root.add(rack);
    const body=new THREE.Group();body.name="fixed-body-group";rack.add(body);
    const {x,y,z}=site.bodyHalf,shell=createPgMachineShell(body),part=shell.part;
    // A real floor shoe supports two full-depth castings. The display recess
    // sits towards the front and the rear houses the station power bus.
    part(box,bezel,0,y*.09,0,x*1.97,y*.18,z*1.94);
    part(panel,backing,0,y*1.035,z*.645,x*1.83,y*1.88,z*.41);
    part(box,bezel,0,y*1.21,z*.44,x*1.71,y*1.23,z*.04);
    part(box,alloy,0,y*1.89,z*.12,x*1.77,y*.197,z*1.57);
    part(box,bezel,0,y*1.82,-z*.686,x*1.49,y*.126,z*.11);
    part(box,active,0,y*1.83,-z*.75,x*1.31,y*.039,z*.038);
    for(const side of [-1,1]){
      part(box,alloy,side*x*.90,y*.996,0,x*.17,y*1.77,z*1.84);
      part(panel,backing,side*x*.984,y*.99,0,x*.026,y*1.42,z*1.37);
      part(box,bezel,side*x*.91,y*.318,0,x*.17,y*.42,z*1.95);
      part(box,bezel,side*x*.906,y*1.366,-z*.92,x*.094,y*.65,z*.076);
      part(box,alloy,side*x*.43,y*.83,-z*.1,x*.086,y*.13,z*1.2);
      part(box,bezel,side*x*.43,y*.90,-z*.65,x*.12,y*.18,z*.15);
    }
    part(box,bezel,0,y*.365,-z*.18,x*1.80,y*.46,z*1.35);
    part(box,bezel,0,y*1.48,z*.897,x*1.68,y*.468,z*.122);
    if(site.id!=="rack-nova"){
      part(panel,backing,0,y*1.48,z*.96,x*1.53,y*.343,z*.034);
      part(box,active,0,y*1.48,z*.98,x*.62,y*.05,z*.021);
    }
    part(box,bezel,0,y*.721,z*.892,x*1.4,y*.87,z*.104);
    for(const side of[-1,1]){
      part(panel,backing,side*x*.33,y*.728,z*.945,x*.604,y*.746,z*.058);
      for(let i=0;i<3;i++)part(box,alloy,side*x*.33,y*(.562+.164*i),z*.976,x*.456,y*.055,z*.033);
    }
    shell.build();
    const label=createPgMachineReadout(PG_WEAPONS[site.weaponId].name,0x81e9dc);
    label.write(`WALL BUY  /  ${site.price} POINTS`);
    label.mesh.position.set(0,y*.365,-z*.874);label.mesh.scale.set(x*1.54,y*.344,1);body.add(label.mesh);
    const {group,size}=getWeapon(site.weaponId),display=group.clone(true);
    const scale=Math.min(x*1.65/size.x,y*.90/size.y,z*1.32/size.z);
    display.scale.setScalar(scale);display.position.set(0,y*1.24,-z*.27);rack.add(display);
    return {shell,label};
  });
  let disposed=false;
  return {root,
    update(powered:boolean,time:number,quality:GraphicsQuality,reducedMotion:boolean){
      if(disposed)return;
      // One status bus serves all racks. Motion is a mild brightness shift, never a flash.
      active.color.copy(powered?warm:standby);
      if(powered&&!reducedMotion&&quality!=="low"&&Number.isFinite(time))active.color.multiplyScalar(.96+.04*Math.cos(time*.0012));
    },
    dispose(){
      if(disposed)return;disposed=true;root.removeFromParent();root.clear();
      for(const {shell,label} of racks){shell.dispose();label.dispose();}
      baked.forEach(g=>g.dispose());templates.clear();models.dispose();
      box.dispose();panel.dispose();alloy.dispose();backing.dispose();bezel.dispose();active.dispose();
    }
  };
}
