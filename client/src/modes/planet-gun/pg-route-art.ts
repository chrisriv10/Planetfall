import * as THREE from "three";
import {PG_STATION_WINGS,PG_ROUTE_KITS,type PgModeId,type PgSolid} from "@planetfall/shared";
import {PG_DISTRICT_PALETTE as P} from "./pg-district-palette";

type Box=readonly [number,number,number,number,number,number];
export type Finish="shell"|"porcelain"|"frame"|"inset"|"cyan"|"amber";

/** Opaque station equipment follows the collision boxes exactly. The very shallow
 * face fittings imply maintenance access, never new openings or extra cover. */
export function createPgRouteArt(palette?:Record<Finish,THREE.MeshStandardMaterial>){
  const root=new THREE.Group();root.name="pg-route-art";
  const geometry=new THREE.BoxGeometry(1,1,1);
  const material=(color:number,metalness=.25,emissiveIntensity=0)=>new THREE.MeshStandardMaterial({color,roughness:.66,metalness,emissive:color,emissiveIntensity});
  const materials:Record<Finish,THREE.MeshStandardMaterial>=palette??{
    shell:material(P.east),porcelain:material(P.ivory,.12),frame:material(P.trim,.48),
    inset:material(P.runPanel,.36),cyan:material(P.cyan,.3,.45),amber:material(P.amber,.3,.3),
  };
  const meshes:THREE.InstancedMesh[]=[];
  const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
  const build=(name:string,solids:readonly PgSolid[])=>{
    const group=new THREE.Group();group.name=name;
    const permanent=name==="station-wings";
    const batches=new Map<string,{finish:Finish;boxes:Box[];ids:string[]}>();
    const add=(kind:string,finish:Finish,box:Box,id:string)=>{
      const key=kind+"/"+finish;
      let batch=batches.get(key);if(!batch){batch={finish,boxes:[],ids:[]};batches.set(key,batch);}
      batch.boxes.push(box);batch.ids.push(id);
    };
    for(const s of solids){
      const {center:c,half:h}=s,wide=h.x>=h.z,length=2*(wide?h.x:h.z),depth=2*(wide?h.z:h.x),height=h.y*2;
      const cold=/cooler|condenser|exchanger/.test(s.id),freight=/freight|dock/.test(s.id),screen=/vestibule|baffle|screen|entrance/.test(s.id);
      const accent:Finish=freight?"amber":"cyan";
      add("body",screen||cold?"porcelain":"shell",[c.x,c.y,c.z,h.x*2,height,h.z*2],s.id);
      // All face positions are local to the long axis, including rotated returns.
      const face=(side:number,u:number,v:number,w:number,t:number,finish:Finish,layer=0)=>{
        const offset=depth/2+.005+layer*.006;
        add("fittings",finish,wide?[c.x+u,c.y+v,c.z+side*offset,w,t,.008]:[c.x+side*offset,c.y+v,c.z+u,.008,t,w],s.id);
      };
      for(const side of [-1,1]){
        // On narrow-X housings the broad access-panel backing is also the X
        // end face. Reuse that backing instead of stacking a duplicate skin.
        if(permanent&&!wide)add("cover-end-panel:","frame",[c.x+side*(h.x+.011),c.y,c.z,.008,height*.62,length*.97],s.id);
        face(side,0,-height*.43,length*.97,height*.12,"frame");
        face(side,0,height*.43,length*.97,height*.08,"porcelain");
        // Repeated access cassettes scale with the actual body, not authored world coordinates.
        const count=Math.max(1,Math.min(8,Math.ceil(length/(freight?1.45:1.9)))),pitch=length/count;
        for(let i=0;i<count;i++){
          const u=-length/2+(i+.5)*pitch,pw=pitch*.82,ph=height*.62;
          if(!permanent||wide)face(side,u,0,pw,ph,"frame",1);
          face(side,u,0,pw*.91,ph*.9,screen?"shell":"inset",2);
          if(cold){
            for(let rib=0;rib<5;rib++)face(side,u,(rib-2)*ph*.14,pw*.8,ph*.055,"shell",3);
          }else if(freight){
            for(const end of [-1,1])face(side,u+end*pw*.3,0,pw*.07,ph*.9,"porcelain",3);
            face(side,u,-ph*.22,pw*.34,ph*.06,"amber",3);
          }else if(screen){
            face(side,u,0,pw*.035,ph*.85,"porcelain",3);
            face(side,u,-ph*.3,pw*.7,ph*.035,"inset",3);
          }else{
            // Relay / transfer housings: inset readout and latch, no luminous wall wash.
            face(side,u-pw*.2,ph*.16,pw*.3,ph*.21,"frame",3);
            face(side,u-pw*.2,ph*.16,pw*.21,ph*.035,accent,4);
            face(side,u+pw*.29,-ph*.12,pw*.04,ph*.2,"porcelain",3);
          }
        }
        face(side,-length*.35,height*.34,length*.17,Math.min(.035,height*.025),accent,2);
      }
      // Top service seam is a flush marking on the solid's real upper face.
      add("fittings","frame",[c.x,c.y+h.y+.004,c.z,wide?length*.88:depth*.62,.006,wide?depth*.62:length*.88],s.id);
      for(const end of [-1,1]){
        const offset=length/2+.005;
        add(permanent&&wide?"cover-end-panel:":"fittings","frame",wide?[c.x+end*offset,c.y,c.z,.008,height*.78,depth*.72]:[c.x,c.y,c.z+end*offset,depth*.72,height*.78,.008],s.id);
      }
    }
    for(const [key,batch]of batches){
      const mesh=new THREE.InstancedMesh(geometry,materials[batch.finish],batch.boxes.length);
      mesh.name=permanent&&key.startsWith("body/")?key.replace("body/","body-station-"):key;
      mesh.userData.solidIds=batch.ids;
      batch.boxes.forEach((b,i)=>{position.set(b[0],b[1],b[2]);scale.set(b[3],b[4],b[5]);matrix.compose(position,rotation,scale);mesh.setMatrixAt(i,matrix);});
      mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=key.startsWith("body/");mesh.receiveShadow=true;
      mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);meshes.push(mesh);
    }
    root.add(group);return group;
  };
  build("station-wings",PG_STATION_WINGS);
  const kits=new Map<PgModeId,THREE.Group>();
  for(const mode of Object.keys(PG_ROUTE_KITS) as PgModeId[])kits.set(mode,build(mode,PG_ROUTE_KITS[mode]));
  const setMode=(mode:PgModeId)=>{for(const [id,group]of kits)group.visible=id===mode;};
  setMode("deathmatch");
  let disposed=false;
  return {root,setMode,dispose(){if(disposed)return;disposed=true;for(const mesh of meshes)mesh.dispose();geometry.dispose();if(!palette)for(const m of Object.values(materials))m.dispose();root.clear();}};
}
