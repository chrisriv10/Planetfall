import * as THREE from "three";
import {describe,it,expect,vi} from "vitest";
import {PG_PRIMARY_WEAPONS} from "@planetfall/shared";
import {createPgZombieForgeArt,type PgZombieForgeView} from "./pg-zombie-forge-art";
import {PG_PREVIEW_MODELS} from "./pg-kit-preview";

const site={position:{x:0,y:0,z:0},yaw:0};
const idle:PgZombieForgeView={availability:"ready",phase:"idle",weaponId:"pulse",ownerName:null,tier:0,startedAt:null,completesAt:null,price:900};
const processing:PgZombieForgeView={...idle,phase:"processing",tier:1,ownerName:"Pilot",startedAt:1000,completesAt:3000};

describe("Overcharge Forge presentation",()=>{
  it("updates the readout and existing lights when only availability changes",()=>{
    const art=createPgZombieForgeArt(site),sign=art.root.getObjectByName("machine-readout")!;
    const light=(art.root.getObjectByName("forge-energy-flow") as THREE.Mesh).material as THREE.MeshBasicMaterial;
    const count=art.root.getObjectByName("fixed-body-group")!.children.length;
    for(const [availability,text,color] of [["off","OFFLINE",0x243443],["standby","STANDBY",0x756b45],["ready","READY / NEXT OC I",0x88f7d9],["max","MAX OVERCHARGE",0xb6a2e2]] as const){
      art.update({...idle,availability},0,"low",true);
      expect(sign.userData.status).toContain(text);expect(light.color.getHex()).toBe(color);
      expect(art.root.getObjectByName("fixed-body-group")!.children.length).toBe(count);
    }
    art.update({...processing,availability:"standby"},1200,"high",false);
    expect(sign.userData.status).toContain("CHARGING");expect(light.color.getHex()).toBe(0xf195e5);
    art.update({...processing,phase:"complete",availability:"standby"},4000,"high",false);
    expect(light.color.getHex()).toBe(0x88f7d9);art.dispose();
  });
  it("keeps both ends of the status line exposed from both front approaches",()=>{
    const art=createPgZombieForgeArt(site),sign=art.root.getObjectByName("machine-readout")!;
    const ray=new THREE.Raycaster(),target=new THREE.Vector3(),direction=new THREE.Vector3();
    for(const view of [
      {...idle,availability:"off" as const},{...idle,availability:"standby" as const},
      idle,processing,{...processing,phase:"complete" as const}
    ]){
      art.update(view,1500,"medium",false);art.root.updateMatrixWorld(true);
      for(const x of [-2.4,0,2.4])for(const eyeY of [1.6,1.8]){
        const eye=new THREE.Vector3(x,eyeY,-2.4);
        for(const u of [-.46,0,.46]){
          target.set(u,-.30,0);sign.localToWorld(target);
          ray.set(eye,direction.subVectors(target,eye).normalize());
          expect(ray.intersectObject(art.root,true)[0]?.object,view.phase+" / "+view.availability).toBe(sign);
        }
      }
    }
    art.dispose();
  });
  it("fits the complete fixed body and faces its supplied front",()=>{
    const art=createPgZombieForgeArt(site);expect(art.root.visible).toBe(false);
    art.update(idle,0,"low",true);
    const body=art.root.getObjectByName("fixed-body-group")!,bounds=new THREE.Box3().setFromObject(body);
    expect(bounds.min.x).toBeGreaterThanOrEqual(-1.1);expect(bounds.max.x).toBeLessThanOrEqual(1.1);
    expect(bounds.min.y).toBeGreaterThanOrEqual(-1e-6);expect(bounds.max.y).toBeLessThanOrEqual(1.9);
    expect(bounds.min.z).toBeGreaterThanOrEqual(-.65);expect(bounds.max.z).toBeLessThanOrEqual(.65);
    expect(body.children.length).toBeLessThan(12);
    const triangles=body.children.filter(node=>node instanceof THREE.InstancedMesh)
      .reduce((sum,mesh)=>sum+mesh.count*(mesh.geometry.index?.count??mesh.geometry.getAttribute("position").count)/3,0);
    expect(triangles).toBeLessThan(8000);
    const sign=body.getObjectByName("machine-readout")!;
    expect(sign.getWorldDirection(new THREE.Vector3()).z).toBeLessThan(-.99);
    expect(sign.userData.status).toContain("NEXT OC I  /  900 PTS");art.dispose();
  });
  it("clamps one canonical weapon, caches every primary identity and follows supplied phase even past its deadline",()=>{
    const art=createPgZombieForgeArt(site),stage=art.root.getObjectByName("forge-weapon-cradle")!,sign=art.root.getObjectByName("machine-readout")!;
    const models=new Set<THREE.Object3D>();
    for(let pass=0;pass<2;pass++)for(const weaponId of PG_PRIMARY_WEAPONS) {
      art.update({...processing,weaponId},5000,"high",false);
      expect(stage.children).toHaveLength(1);models.add(stage.children[0]);
      expect(stage.getObjectByName(PG_PREVIEW_MODELS[weaponId]?'br-weapon-'+PG_PREVIEW_MODELS[weaponId]:'pg-weapon-'+weaponId)).toBeDefined();
      expect(sign.userData.status).toContain("CHARGING OC I / Pilot");
    }
    expect(models.size).toBe(PG_PRIMARY_WEAPONS.length);art.update({...processing,phase:"complete",tier:3},6000,"high",false);
    expect(sign.userData.status).toContain("Pulse Rifle  /  OC III");
    art.update(null,6100,"low",true);expect(art.root.visible).toBe(false);expect(stage.children).toHaveLength(0);
    art.dispose();
  });
  it("keeps reduced/low poses static and disposes the model and batches once",()=>{
    const art=createPgZombieForgeArt(site),stage=art.root.getObjectByName("forge-weapon-cradle")!,flow=art.root.getObjectByName("forge-energy-flow")!;
    for(const [quality,reduced] of [["high",true],["low",false]] as const) {
      art.update(processing,1000,quality,reduced);const pos=stage.position.clone(),x=flow.position.x;
      art.update(processing,2500,quality,reduced);expect(stage.position.equals(pos)).toBe(true);expect(flow.position.x).toBe(x);
    }
    art.update(processing,1000,"medium",false);const x=flow.position.x;art.update(processing,2500,"medium",false);expect(flow.position.x).toBeGreaterThan(x);
    const model=stage.getObjectByName("br-weapon-pulse-rifle")!,mesh=model.children.find(child=>child instanceof THREE.Mesh) as THREE.Mesh;
    const batch=art.root.getObjectByName("fixed-body-group")!.children.find(child=>child instanceof THREE.InstancedMesh) as THREE.InstancedMesh;
    const release=vi.spyOn(mesh.geometry,"dispose"),releaseBatch=vi.spyOn(batch,"dispose");
    art.dispose();art.dispose();expect(release).toHaveBeenCalledOnce();expect(releaseBatch).toHaveBeenCalledOnce();
  });
});
