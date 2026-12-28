import * as THREE from "three";
import {PG_MAP,PG_BALANCE,pgRayBox,type PgSnapshot,type PgSolid,type PgModePilot,type Vec3} from "@planetfall/shared";

type Pilot=Pick<PgSnapshot["players"][number],"id"|"team"|"hp"|"name"|"position"|"crouched">;
export function pgFriendlyNameOpacity(p:Pick<Pilot,"id"|"team"|"hp">,me:Pick<Pilot,"id"|"team"|"hp">,distance:number,occluded:boolean):number{
 if(p.id===me.id||p.team!==me.team||p.hp<=0||me.hp<=0||occluded||!Number.isFinite(distance)||distance>=30)return 0;
 return distance<=15?1:1-(distance-15)/15*.8;
}
export function pgNameOccluded(eye:Vec3,target:Vec3,solids:readonly PgSolid[]=PG_MAP.solids,direction:Vec3={x:0,y:0,z:0}):boolean{
 const dx=target.x-eye.x,dy=target.y-eye.y,dz=target.z-eye.z,distance=Math.hypot(dx,dy,dz);if(distance<.01)return false;
 direction.x=dx/distance;direction.y=dy/distance;direction.z=dz/distance;
 for(const s of solids){const hit=pgRayBox(eye,direction,s);if(hit!==null&&hit<distance-.12)return true;}return false;
}
type WatchNames={pilots:Record<string,PgModePilot>;showEnemies:boolean};
/** Five friendly labels normally, eleven sight-gated labels in Watch. Textures redraw only on displayed changes. */
export function createPgFriendlyNames(solids:readonly PgSolid[]=PG_MAP.solids){
 const root=new THREE.Group();root.name="pg-friendly-nameplates";
 const labels=new Map<string,{name:string;team:Pilot["team"];watch:boolean;hp:number;maxHp:number;context:CanvasRenderingContext2D;sprite:THREE.Sprite;texture:THREE.CanvasTexture;width:number;blocked:boolean;checkAt:number}>();
 const projected=new THREE.Vector3(),sightTarget=new THREE.Vector3(),direction=new THREE.Vector3(),rectangles=new Float32Array(11*4);let visible=0;
 const remove=(id:string)=>{const item=labels.get(id);if(!item)return;item.sprite.removeFromParent();item.sprite.material.dispose();item.texture.dispose();labels.delete(id);};
 return {root,
  update(players:readonly Pilot[],me:Pilot,camera:THREE.PerspectiveCamera,time:number,viewportHeight:number,positionFor?:(id:string)=>Vec3|undefined,isVisible?:(from:Vec3,to:Vec3)=>boolean,watch?:WatchNames){
   visible=0;
   for(const [id]of labels)if(!players.some(p=>p.id===id&&(p.team===me.team||watch?.showEnemies===true)&&p.hp>0&&(!watch||watch.pilots[p.id]?.life==="alive")))remove(id);
   for(const p of players){
    const enemy=p.team!==me.team;
    if(p.id===me.id||(enemy&&watch?.showEnemies!==true)||p.hp<=0||(watch&&watch.pilots[p.id]?.life!=="alive"))continue;
    let label=labels.get(p.id);if(label&&(label.name!==p.name||label.watch!==!!watch||label.team!==p.team)){remove(p.id);label=undefined;}
    if(!label){
     if(labels.size>=(watch?11:5))continue;
     const canvas=document.createElement("canvas"),context=canvas.getContext("2d");if(!context)continue;
     context.font="700 28px Arial";const width=watch?256:Math.ceil(context.measureText(p.name).width)+30;canvas.width=width;canvas.height=watch?82:62;
     context.fillStyle="rgba(5,13,33,.85)";context.beginPath();context.roundRect(1,1,width-2,42,8);context.fill();context.strokeStyle="#80eaff";context.lineWidth=2;context.stroke();
     context.font="700 28px Arial";context.fillStyle="#f5fbff";context.textAlign="center";context.fillText(p.name,width/2,31);
     context.fillStyle="#80eaff";context.beginPath();context.moveTo(width/2-6,48);context.lineTo(width/2+6,48);context.lineTo(width/2,56);context.fill();
     const texture=new THREE.CanvasTexture(canvas),material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,toneMapped:false});texture.colorSpace=THREE.SRGBColorSpace;
     const sprite=new THREE.Sprite(material);sprite.name=(enemy?"opponent-":"friendly-")+p.id;sprite.userData.cameraCollision=false;root.add(sprite);label={name:p.name,team:p.team,watch:!!watch,hp:-1,maxHp:-1,context,sprite,texture,width,blocked:false,checkAt:0};labels.set(p.id,label);
    }
    const renderedPosition=positionFor?.(p.id),pos=renderedPosition??p.position;label.sprite.position.set(pos.x,pos.y+(p.crouched?1.95:2.3),pos.z);
    const distance=camera.position.distanceTo(label.sprite.position);
    if(watch||time>=label.checkAt){sightTarget.set(pos.x,pos.y-(renderedPosition?(p.crouched?.04:.25):0)+(p.crouched?PG_BALANCE.crouchEye:PG_BALANCE.eye),pos.z);const smokeClear=isVisible?.(camera.position,sightTarget);label.blocked=pgNameOccluded(camera.position,sightTarget,solids,direction)||smokeClear===false||(enemy&&smokeClear!==true);label.checkAt=time+100;}
    let opacity=enemy?(me.hp<=0||label.blocked||!Number.isFinite(distance)||distance>=30?0:distance<=15?1:1-(distance-15)/15*.8):pgFriendlyNameOpacity(p,me,distance,label.blocked);
    projected.copy(label.sprite.position).project(camera);
    // No friendly text over the aiming point or behind the camera.
    const reticleOverlap=Math.abs(projected.x)*camera.aspect*viewportHeight/2<label.width*.25+12&&Math.abs(projected.y)*viewportHeight/2<(watch?32:27);
    if(projected.z< -1||projected.z>1||Math.abs(projected.x)>1.1||Math.abs(projected.y)>1.1||reticleOverlap)opacity=0;
    const screenX=projected.x*camera.aspect*viewportHeight/2,screenY=projected.y*viewportHeight/2;
    if(watch&&opacity){for(let i=0;i<visible;i++){const r=i*4;if(Math.abs(screenX-rectangles[r])<(label.width*.25+rectangles[r+2]+4)&&Math.abs(screenY-rectangles[r+1])<45){opacity=0;break;}}}
    label.sprite.visible=opacity>0;label.sprite.material.opacity=opacity;if(!opacity)continue;
    if(watch){
     const r=visible*4;rectangles[r]=screenX;rectangles[r+1]=screenY;rectangles[r+2]=label.width*.25;
     const maxHp=Math.max(1,Math.round(watch.pilots[p.id].maxHp)),hp=Math.max(0,Math.min(maxHp,Math.ceil(p.hp)));
     if(label.hp!==hp||label.maxHp!==maxHp){
      const c=label.context,w=label.width,color=enemy?"#ff947e":"#80eaff";c.clearRect(0,0,w,82);
      c.fillStyle="rgba(5,13,33,.9)";c.beginPath();c.roundRect(1,1,w-2,70,8);c.fill();c.strokeStyle=color;c.lineWidth=2;c.stroke();
      c.font="700 24px Arial";c.fillStyle=color;c.textAlign="left";c.fillText(p.team==="solar"?"☀":"◆",12,29);
      c.fillStyle="#f5fbff";c.fillText(p.name,43,29,w-55);
      c.fillStyle="#25354b";c.fillRect(13,43,134,12);c.fillStyle=color;c.fillRect(13,43,134*hp/maxHp,12);
      c.font="700 18px Arial";c.textAlign="right";c.fillStyle="#f5fbff";c.fillText(`${hp}/${maxHp}`,w-12,56);
      c.fillStyle=color;c.beginPath();c.moveTo(w/2-5,74);c.lineTo(w/2+5,74);c.lineTo(w/2,81);c.fill();
      label.hp=hp;label.maxHp=maxHp;label.texture.needsUpdate=true;
     }
    }
    visible++;
    const pixelScale=2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*distance/Math.max(1,viewportHeight),size=distance<15?1:1-(distance-15)/15*.15;
    label.sprite.scale.set(label.width*.5*pixelScale*size,(watch?41:31)*pixelScale*size,1);
   }
  },stats:()=>({allocated:labels.size,visible}),clear(){for(const [id]of labels)remove(id);},dispose(){for(const [id]of labels)remove(id);root.removeFromParent();}
 };
}
