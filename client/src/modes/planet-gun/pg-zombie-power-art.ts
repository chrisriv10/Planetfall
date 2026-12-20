import * as THREE from "three";
import {createPgMachineReadout,createPgMachineShell} from "./pg-zombie-tonic-art";

/** The power interaction has no cover volume. This is a flush service hatch,
 * never a freestanding cabinet or a new obstacle in the running lane. */
type PowerSignSupport={position:{x:number;y:number;z:number};yaw:number;bodyHalf:{x:number;y:number;z:number}};
export function createPgZombiePowerArt(position:{x:number;y:number;z:number},support?:PowerSignSupport) {
  const root=new THREE.Group();root.name="pg-zombie-power-hatch";root.position.copy(position);
  const box=new THREE.BoxGeometry(1,1,1);
  const frame=new THREE.MeshStandardMaterial({color:0x9bb6c9,metalness:.32,roughness:.61});
  const inset=new THREE.MeshStandardMaterial({color:0x17263c,metalness:.16,roughness:.72});
  const signal=new THREE.MeshBasicMaterial({color:0xa38bff,toneMapped:false});
  // Existing sidewalk/joint overlays reach .029m. Keep the service plate above
  // that finish, without turning this non-colliding interaction into a plinth.
  const hatch=new THREE.Group();hatch.name="power-hatch-surface";hatch.position.y=.032;root.add(hatch);
  const shell=createPgMachineShell(hatch),part=shell.part;
  const plate=new THREE.Shape();
  plate.moveTo(-.41,-.5);plate.lineTo(.41,-.5);plate.lineTo(.5,-.39);plate.lineTo(.5,.39);
  plate.lineTo(.41,.5);plate.lineTo(-.41,.5);plate.lineTo(-.5,.39);plate.lineTo(-.5,-.39);plate.closePath();
  const lid=new THREE.ExtrudeGeometry(plate,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateX(-Math.PI/2);
  part(lid,frame,0,.006,0,1.64,.012,1.32);
  part(lid,inset,0,.014,0,1.53,.004,1.21);
  // Opposed hinge blocks hold a pair of split doors. The same state colour
  // runs from the rack down its feed and into the lock on the actual hatch.
  for(const side of[-1,1]){
    part(lid,frame,side*.45,.018,0,.50,.004,1.09);
    part(lid,inset,side*.44,.021,0,.363,.002,.356);
    part(box,signal,side*.44,.023,0,.292,.002,.085);
    for(const end of[-1,1])part(box,inset,side*.692,.021,end*.343,.099,.008,.226);
  }
  const flash=new THREE.Shape();
  flash.moveTo(.07,.5);flash.lineTo(-.46,-.056);flash.lineTo(-.095,-.056);
  flash.lineTo(-.23,-.5);flash.lineTo(.46,.095);flash.lineTo(.056,.095);flash.lineTo(.24,.5);flash.closePath();
  const symbolGeometry=new THREE.ShapeGeometry(flash);
  const symbol=new THREE.Mesh(symbolGeometry,signal);
  symbol.name="power-hatch-lock";symbol.scale.set(.29,.365,1);symbol.rotation.x=-Math.PI/2;symbol.position.y=.024;
  if(support){
    const end=support.position.z-position.z-support.bodyHalf.x*.762;
    const x=support.position.x-position.x+support.bodyHalf.z*.96+.003;
    if(end>.66){
      part(box,frame,x,.005,(end+.66)/2,.17,.009,end-.66);
      part(box,inset,x,.011,(end+.66)/2,.117,.004,end-.66);
      part(box,signal,x,.014,(end+.66)/2,.038,.002,end-.66);
    }
  }
  shell.build();
  hatch.add(symbol);
  const readout=createPgMachineReadout("POWER",0x9de6ff);
  readout.mesh.name="power-hatch-readout";
  readout.mesh.rotation.set(-Math.PI/2,0,0);readout.mesh.position.set(0,.025,-.376);readout.mesh.scale.set(1.12,.288,1);hatch.add(readout.mesh);
  // Repeat the same atlas towards the reverse approach, not a second canvas.
  const reverse=readout.mesh.clone();reverse.name="power-hatch-readout-reverse";
  reverse.rotation.set(-Math.PI/2,0,Math.PI);reverse.position.z=.376;hatch.add(reverse);
  if(support){
    // Borrow the genuine rack's blank rear panel: no freestanding sign or false
    // cover. Its existing front weapon and purchase label remain unobstructed.
    const mount=new THREE.Group();mount.name="power-hatch-wall-guide";
    mount.position.set(support.position.x-position.x,support.position.y-position.y,support.position.z-position.z);
    mount.rotation.y=support.yaw;root.add(mount);
    const guide=readout.mesh.clone();guide.name="power-hatch-wall-readout";
    guide.rotation.set(0,0,0);guide.position.set(-.173,support.bodyHalf.y*1.48,support.bodyHalf.z*.96+.005);
    guide.scale.set(support.bodyHalf.x*1.25,.373,1);mount.add(guide);
    const badge=symbol.clone();badge.rotation.x=0;badge.position.copy(guide.position);badge.position.x=.627;
    badge.scale.set(.265,.357,1);mount.add(badge);
    const feed=new THREE.Mesh(box,signal);feed.scale.set(.036,support.bodyHalf.y*1.25,.005);
    feed.position.set(support.bodyHalf.x*.762,feed.scale.y/2,support.bodyHalf.z*.96+.003);mount.add(feed);
  }
  let disposed=false,previous:boolean|undefined;
  const update=(powered:boolean)=>{
    if(disposed||powered===previous)return;
    previous=powered;root.userData.powered=powered;
    signal.color.setHex(powered?0x71e9ff:0xa38bff);
    readout.write(powered?"FLOOR HATCH / ONLINE":"FLOOR HATCH / OFFLINE");
    reverse.userData.status=readout.mesh.userData.status;
  };
  update(false);
  return {root,update,dispose(){
    if(disposed)return;disposed=true;shell.dispose();readout.dispose();
    box.dispose();lid.dispose();symbolGeometry.dispose();frame.dispose();inset.dispose();signal.dispose();root.removeFromParent();root.clear();
  }};
}
