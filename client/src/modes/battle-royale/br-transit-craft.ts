import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {createStarliner} from "./br-presentation";

/** Flatten the existing Starliner once for distant scenery. Temporary source
 * resources are released after their geometry and material colors are baked. */
export function bakeTransitCraft(x:number,y:number,z:number,yaw:number):THREE.BufferGeometry[] {
  const ship=createStarliner();
  ship.position.set(x,y,z);
  ship.rotation.y=yaw;
  ship.updateMatrixWorld(true);
  const baked:THREE.BufferGeometry[]=[];
  const sourceResources=new Set<THREE.BufferGeometry|THREE.Material>();
  ship.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    sourceResources.add(object.geometry);
    for(const material of materials)sourceResources.add(material);
    // Keep distant traffic free of the drop ship’s long boost trails.
    if(object.userData.engineTrail)return;
    const geometry=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone();
    geometry.applyMatrix4(object.matrixWorld);
    const position=geometry.getAttribute("position"),normal=geometry.getAttribute("normal");
    const colors=new Float32Array(position.count*3);
    const groups=geometry.groups.length?geometry.groups:[{start:0,count:position.count,materialIndex:0}];
    for(const group of groups){
      const material=materials[Array.isArray(object.material)?group.materialIndex??0:0] as THREE.MeshStandardMaterial|THREE.MeshBasicMaterial;
      for(let i=group.start;i<group.start+group.count;i++){
        const light=material instanceof THREE.MeshBasicMaterial?1:.48+.52*Math.max(0,-normal.getX(i)*.48+normal.getY(i)*.8+normal.getZ(i)*.36);
        colors[i*3]=material.color.r*light;
        colors[i*3+1]=material.color.g*light;
        colors[i*3+2]=material.color.b*light;
      }
    }
    geometry.clearGroups();
    geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
    if(!geometry.hasAttribute("uv"))geometry.setAttribute("uv",new THREE.Float32BufferAttribute(position.count*2,2));
    const indices=Array.from({length:position.count},(_,i)=>i);
    // The canonical port wing uses a mirrored object transform. Baking that
    // transform requires matching winding so the wing retains its outer face.
    if(object.matrixWorld.determinant()<0)for(let i=0;i<indices.length;i+=3){indices[i+1]=i+2;indices[i+2]=i+1;}
    geometry.setIndex(indices);
    baked.push(geometry);
  });
  for(const resource of sourceResources)resource.dispose();
  ship.clear();
  return baked;
}

/** One passenger ship in a high holding orbit beyond the playable rim.
 * Its pivot uses the same rotation clock as the colony's existing machinery. */
export function createBrTransitOrbit(){
  const pivot = new THREE.Group();
  pivot.name = "south-terminal-orbit";
  pivot.userData.rotationSpeed = .000055;
  pivot.userData.rotationOffset = -.66;
  const parts = bakeTransitCraft(0,0,0,Math.PI/2);
  const hull = mergeGeometries(parts,false);
  for(const part of parts)part.dispose();
  const paint = new THREE.MeshBasicMaterial({vertexColors:true});
  const craft = new THREE.Mesh(hull,paint);
  craft.position.set(0,185,-930);
  craft.name = "colony-passenger-liner";
  pivot.add(craft);
  return {pivot,dispose(){
    pivot.removeFromParent();
    hull.dispose();
    paint.dispose();
  }};
}
