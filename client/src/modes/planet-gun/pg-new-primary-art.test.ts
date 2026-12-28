import {expect,it,vi} from "vitest";
import * as THREE from "three";
import {createPgPreviewModels} from "./pg-kit-preview";
import {createPgViewmodel} from "./pg-viewmodel";

const specs=[{id:"tandem",sight:.32,muzzle:-1.48,part:"tandem-fork-receiver"},{id:"manta",sight:.29,muzzle:-1.16,part:"manta-sweeper-cheek"},{id:"anchor",sight:.33,muzzle:-1.56,part:"anchor-feed-drum"}] as const;

it("preserves open sight rays, distinct receiver silhouettes and centered muzzle anchors",()=>{
 const models=createPgPreviewModels();
 try{for(const spec of specs){
  const {root}=models.get(spec.id);root.updateMatrixWorld(true);
  expect(root.getObjectByName(spec.part)).toBeDefined();
  expect(root.userData.muzzle.toArray()).toEqual([0,.02,spec.muzzle]);
  expect(root.getObjectByName(`${spec.id}-trigger-grip`)!.position.z).toBe(-.25);
  for(const x of[-.025,0,.025]){
   const hits=new THREE.Raycaster(new THREE.Vector3(x,spec.sight,1),new THREE.Vector3(0,0,-1)).intersectObject(root,true).filter(hit=>{
    for(let o:THREE.Object3D|null=hit.object;o;o=o.parent)if(!o.visible)return false;
    return true;
   });
   expect(hits.map(h=>h.object.name),spec.id).toEqual([]);
  }
  const size=new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  expect(size.length()).toBeLessThan(3);
 }
 const manta=models.get("manta").root.getObjectByName("manta-sweeper-cheek")!;
 expect(manta.rotation.y).not.toBe(0);
 const drum=models.get("anchor").root.getObjectByName("anchor-feed-drum") as THREE.Mesh;
 expect(drum.geometry).toBeInstanceOf(THREE.CylinderGeometry);
 expect(drum.parent!.name).toBe("pg-anchor-power-cell");
 }finally{models.dispose();}
});

it("constructs each first-person model with finite animated reload and muzzle transforms",()=>{
 const vm=createPgViewmodel();let time=0;
 try{for(const {id} of specs){
  for(let i=0;i<100;i++)vm.update({weapon:id,ads:1,recoil:0,reload:0,speed:0,mode:"ground",time:time+=16});
  const muzzle=new THREE.Vector3();expect(vm.getMuzzle(muzzle)).toBe(true);expect(muzzle.z).toBeLessThan(0);
  const cell=vm.root.getObjectByName(`pg-${id}-power-cell`)!;
  const rest=cell.position.clone();
  vm.update({weapon:id,ads:0,recoil:0,reload:.45,speed:0,mode:"ground",time:time+=16});
  expect(cell.position.distanceTo(rest)).toBeGreaterThan(.2);
  vm.update({weapon:id,ads:0,recoil:0,reload:1,speed:0,mode:"ground",time:time+=16});
  expect(cell.position.distanceTo(rest)).toBeLessThan(.001);
  vm.root.traverse(o=>expect([...o.position.toArray(),...o.scale.toArray()].every(Number.isFinite),o.name).toBe(true));
 }}finally{vm.dispose();}
});

it("reuses owned drum buffers and disposes them once after cached preview use",()=>{
 const models=createPgPreviewModels(),root=models.get("anchor").root;
 const drum=root.getObjectByName("anchor-feed-drum") as THREE.Mesh;
 const cap=root.getObjectByName("anchor-drum-cap") as THREE.Mesh;
 expect(cap.geometry).toBe(drum.geometry);
 const dispose=vi.spyOn(drum.geometry,"dispose");
 expect(models.get("anchor").root).toBe(root);
 models.dispose();models.dispose();expect(dispose).toHaveBeenCalledTimes(1);
});
