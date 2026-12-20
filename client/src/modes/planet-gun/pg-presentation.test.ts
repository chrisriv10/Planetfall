import {describe,it,expect} from "vitest";
import * as THREE from "three";
import {PG_MAP,PG_INTERIORS,pgCreateGun,type PgWeaponId,type PgSnapshotPlayer} from "@planetfall/shared";
import {PgWorldRenderer} from "./pg-world";
import {createPgViewmodel} from "./pg-viewmodel";
import {createPgPilotPresentation} from "./pg-pilot-presentation";
import {createAstronautVisual} from "../../astronaut";
import {PgHomePreview} from "./pg-home-preview";
import {buildFurniture} from "../../interiors/installed-furniture";

// Read actual visible triangles, not mesh bounds or invisible collision proxies.
function renderedTriangles(root:THREE.Object3D):THREE.Triangle[]{
  root.updateWorldMatrix(true,true);
  const triangles:THREE.Triangle[]=[];
  root.traverseVisible(object=>{
    if(!(object instanceof THREE.Mesh))return;
    expect([object.material].flat().every(material=>material.visible&&material.opacity>0)).toBe(true);
    const geometry=object.geometry,positions=geometry.getAttribute("position"),index=geometry.index;
    const count=index?index.count:positions.count;
    const start=geometry.drawRange.start,end=Math.min(count,start+geometry.drawRange.count);
    for(let instance=0;instance<(object instanceof THREE.InstancedMesh?object.count:1);instance++){
      const transform=object.matrixWorld.clone();
      if(object instanceof THREE.InstancedMesh){const local=new THREE.Matrix4();object.getMatrixAt(instance,local);transform.multiply(local);}
      for(let i=start;i+2<end;i+=3){
        const point=(offset:number)=>new THREE.Vector3().fromBufferAttribute(positions,index?index.getX(offset):offset).applyMatrix4(transform);
        triangles.push(new THREE.Triangle(point(i),point(i+1),point(i+2)));
      }
    }
  });
  return triangles;
}
const triangleKey=(triangle:THREE.Triangle)=>[triangle.a,triangle.b,triangle.c].flatMap(point=>point.toArray()).join(",");

describe("PlanetGun presentation",()=>{
  it("renders exact authoritative volumes, including non-overlapping rail body/cap partitions",()=>{
    const world=new PgWorldRenderer(),actual:number[][]=[],caps:number[][]=[],matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
    world.root.traverse(o=>{if(o instanceof THREE.InstancedMesh&&(o.name.startsWith("body-")||o.name.startsWith("barrier-coping:")))for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);(o.name.startsWith("body-")?actual:caps).push([...position.toArray(),...scale.toArray()]);}});
    const installed=PG_MAP.solids.filter(s=>s.id.startsWith("installed/"));
    // Habitat 13 + workshop 6 + service 1 + utility 4 physical hulls.
    expect(installed).toHaveLength(24);
    expect(actual).toHaveLength(PG_MAP.solids.length-installed.length-1);expect(caps).toHaveLength(PG_MAP.solids.filter(s=>s.kind==="rail").length);
    const close=(a:number,b:number)=>Math.abs(a-b)<.00001;
    for(const s of PG_MAP.solids){
      if(s.id.startsWith("installed/"))continue;
      if(s.id==="center-relay-canopy"){
        const housing=world.root.getObjectByName("pg-relay-canopy-housing");expect(housing).toBeDefined();
        const triangles=renderedTriangles(housing!),bounds=new THREE.Box3().setFromPoints(triangles.flatMap(t=>[t.a,t.b,t.c]));
        for(const axis of ["x","y","z"] as const){
          expect(bounds.min[axis]).toBeCloseTo(s.center[axis]-s.half[axis],5);
          expect(bounds.max[axis]).toBeCloseTo(s.center[axis]+s.half[axis],5);
        }
        const top=s.center.y+s.half.y,deck=triangles.filter(t=>[t.a,t.b,t.c].every(p=>close(p.y,top)));
        expect(deck).toHaveLength(2);
        expect(deck.reduce((area,t)=>area+t.getArea(),0)).toBeCloseTo(s.half.x*s.half.z*4,5);
        continue;
      }
      const expected=[s.center.x,s.center.y,s.center.z,s.half.x*2,s.half.y*2,s.half.z*2];
      if(s.kind!=="rail"){expect(actual.some(a=>a.every((v,i)=>close(v,expected[i]))),s.id).toBe(true);continue;}
      const footprint=(a:number[])=>[0,2,3,5].every(i=>close(a[i],expected[i])),body=actual.find(footprint),cap=caps.find(footprint);
      expect(body,s.id).toBeDefined();expect(cap,s.id).toBeDefined();
      expect(body![1]-body![4]/2).toBeCloseTo(s.center.y-s.half.y,5);
      expect(cap![1]+cap![4]/2).toBeCloseTo(s.center.y+s.half.y,5);
      expect(body![1]+body![4]/2).toBeCloseTo(cap![1]-cap![4]/2,5);
      expect(body![4]+cap![4]).toBeCloseTo(s.half.y*2,5);
      expect(body![4]).toBeGreaterThan(0);expect(cap![4]).toBeGreaterThan(0);
    }
    const furniture=world.root.getObjectByName("Installed furniture");
    expect(furniture).toBeDefined();
    const rendered=renderedTriangles(furniture!),remaining=new Map<string,number>();
    for(const triangle of rendered){const key=triangleKey(triangle);remaining.set(key,(remaining.get(key)??0)+1);}
    const paired=new Set<string>();
    for(const room of PG_INTERIORS)for(const [i,item] of room.items.entries()){
      const reference=buildFurniture([{...item,y:room.y}],true);
      try{
        const triangles=renderedTriangles(reference);
        expect(triangles.length).toBeGreaterThan(0);
        // Every detailed asset triangle must appear exactly once at its authored
        // world position in the merged renderer. No approximate bounding proxies.
        for(const triangle of triangles){const key=triangleKey(triangle),count=remaining.get(key)??0;expect(count,`${room.id}/${item.kind}-${i}`).toBeGreaterThan(0);remaining.set(key,count-1);}
        const hulls=installed.filter(s=>s.id.startsWith(`installed/${room.id}/${item.kind}-${i}-`));
        expect(hulls.length).toBeGreaterThan(0);
        for(const hull of hulls){
          const center=new THREE.Vector3(hull.center.x,hull.center.y,hull.center.z),half=new THREE.Vector3(hull.half.x,hull.half.y,hull.half.z);
          const bounds=new THREE.Box3(center.clone().sub(half),center.clone().add(half));
          expect(triangles.some(triangle=>bounds.intersectsTriangle(triangle)),hull.id).toBe(true);
          paired.add(hull.id);
        }
      }finally{
        const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
        reference.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);for(const material of [object.material].flat())materials.add(material);}});
        for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();
      }
    }
    expect(paired.size).toBe(installed.length);
    expect([...remaining.values()].every(count=>count===0)).toBe(true);
    world.dispose();
  });
  it("quality removes detail without changing core surfaces, and resource disposal is repeatable",()=>{
    const world=new PgWorldRenderer();
    const count=()=>{let n=0;world.root.traverseVisible(o=>{if(o instanceof THREE.Mesh)n++;});return n;};
    world.setQuality("high");const high=count();world.setQuality("low");expect(count()).toBeLessThan(high);
    world.root.traverse(o=>{if(o.name.startsWith("body-")||o.name.startsWith("barrier-coping:"))expect(o.visible).toBe(true);});
    world.update(1000);world.dispose();world.dispose();expect(world.root.children).toHaveLength(0);
  });
  it("switches canonical weapons and centers settled ADS without touching shot state",()=>{
    const vm=createPgViewmodel();
    for(const weapon of ["pulse","nova","photon","quasar","rail","comet"]as PgWeaponId[]){
      for(let i=1;i<90;i++)vm.update({weapon,ads:1,recoil:0,reload:0,speed:0,mode:"ground",time:i*16});
      const rig=vm.root.children[0];expect(Math.abs(rig.position.x)).toBeLessThan(.001);
      expect(rig.children.filter(o=>o.name.startsWith("br-weapon-")&&o.visible)).toHaveLength(1);
      expect(rig.getObjectByName("support-forearm")).toBeDefined();expect(rig.getObjectByName("trigger-forearm")).toBeDefined();
    }
    vm.dispose();vm.dispose();expect(vm.root.children).toHaveLength(0);
  });
  it("remote weapon points along the canonical pilot's positive Z facing and shares safe ownership",()=>{
    const rig=createAstronautVisual({identityColor:"#fff",suitAccent:"#aaa",isBot:false}),other=createAstronautVisual({identityColor:"#fff",suitAccent:"#aaa",isBot:false});
    const art=createPgPilotPresentation(rig),second=createPgPilotPresentation(other);
    const state={guns:[pgCreateGun("pulse"),pgCreateGun("comet")],slot:0,hp:100,pitch:0} as unknown as PgSnapshotPlayer;
    art.update(state,0);second.update(state,0);
    const held=rig.upperBody.getObjectByName("planet-gun-held-weapon")!;
    expect(new THREE.Vector3(0,0,-1).applyQuaternion(held.quaternion).z).toBeGreaterThan(.99);
    const posture=rig.group.getObjectByName("planet-gun-pilot-posture")!;
    art.update({...state,hp:0,deadAt:10},360);expect(held.visible).toBe(false);expect(posture.rotation.z).toBeGreaterThan(.9);
    art.update({...state,hp:100},2700);expect(held.visible).toBe(true);expect(posture.rotation.z).toBe(0);expect(posture.position.y).toBe(0);
    art.update({...state,mode:"slide"},2800);const slidePitch=posture.rotation.x;expect(slidePitch).toBeGreaterThan(0);
    art.update({...state,mode:"slide"},2816);expect(posture.rotation.x).toBe(slidePitch);
    art.update({...state,mode:"wall-run",yaw:0,wallNormal:{x:1,y:0,z:0}},2900);const lean=posture.rotation.z;
    art.update({...state,mode:"wall-run",yaw:0,wallNormal:{x:-1,y:0,z:0}},2916);expect(posture.rotation.z).toBeCloseTo(-lean);
    art.update({...state,grounded:false,jumpHeld:true,ion:50},3000);expect(posture.rotation.x).toBeGreaterThan(0);
    art.update({...state,grounded:true,mode:"ground",adsSince:2999},3016);expect(posture.position.z).toBeGreaterThan(0);
    art.update({...state,grounded:true,mode:"ground",adsSince:0},3032);expect(posture.rotation.toArray().slice(0,3)).toEqual([0,0,0]);expect(posture.position.toArray()).toEqual([0,0,0]);
    art.dispose();second.update({...state,guns:[pgCreateGun("rail"),pgCreateGun("comet")]},20);second.dispose();
    expect(rig.upperBody.getObjectByName("planet-gun-held-weapon")).toBeUndefined();
    expect(rig.upperBody.parent).toBe(rig.group);
    for(const astronaut of[rig,other])astronaut.group.traverse(o=>{if(o instanceof THREE.Mesh){o.geometry.dispose();for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();}});
  });
  it("home arena stays finite through aspect changes and disposes",()=>{
    const preview=new PgHomePreview();for(const aspect of[.6,1,1.78,2.4]){
      const camera=new THREE.PerspectiveCamera(58,aspect,.1,500);camera.position.set(20,10,32);camera.lookAt(0,0,-4);camera.updateMatrixWorld(true);
      preview.update(2,camera,{viewportWidth:768*aspect,viewportHeight:768,left:0,top:0,width:768*aspect,height:768});expect(preview.root.position.toArray().every(Number.isFinite)).toBe(true);expect(preview.root.scale.x).toBeGreaterThan(0);
    }preview.dispose();expect(preview.root.children).toHaveLength(0);
  });
});
