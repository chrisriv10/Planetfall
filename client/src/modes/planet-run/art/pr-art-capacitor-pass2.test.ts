import {expect,it} from "vitest";
import * as THREE from "three";
import {PR_ROUNDS} from "@planetfall/shared";
import {createPrCapacitorArt} from "./pr-art-capacitor";

it("keeps connected capacitor service architecture outside the playable deck on Low",()=>{
 const round=PR_ROUNDS.find(r=>r.id==="capacitor-causeway")!,root=new THREE.Group();
 const platforms=new Map<string,THREE.Group>(),obstacles=new Map<string,THREE.Group>();
 for(const p of round.platforms){const g=new THREE.Group();g.position.copy(p.center);root.add(g);platforms.set(p.id,g);}
 for(const o of round.obstacles){const g=new THREE.Group();g.position.copy(o.center);root.add(g);obstacles.set(o.id,g);}
 const art=createPrCapacitorArt({round,root,platforms,obstacles,surfaces:new Map(),hazardVolumes:new Map()});
 art.setQuality("low");art.update(9000,17,new Map());root.updateMatrixWorld(true);
 const seen=new Set<string>();const m=new THREE.Matrix4(),bounds=new THREE.Box3();
 root.traverse(node=>{
  if(!(node instanceof THREE.InstancedMesh))return;
  node.geometry.computeBoundingBox();
  for(let i=0;i<node.count;i++){
   const feature=node.userData.features[i];
   if(!["bank-ceramic-bushing","bank-terminal-bridge","bank-service-spine","bank-return-conduit","bank-return-elbow"].includes(feature.name))continue;
   seen.add(feature.name);expect(node.visible).toBe(true);
   node.getMatrixAt(i,m);m.premultiply(node.matrixWorld);bounds.copy(node.geometry.boundingBox!).applyMatrix4(m);
   expect(Math.max(bounds.min.x,-bounds.max.x)).toBeGreaterThan(20);
  }
 });
 expect(seen.size).toBe(5);
 art.dispose();
});
