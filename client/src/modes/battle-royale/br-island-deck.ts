import * as THREE from "three";
import { BR_ISLAND_OUTLINE, brBaseDeckPolygons, brTriangulateDeckPolygon } from "@planetfall/shared";

/** Preserve the bevel, perimeter and underside, but leave the playable top
 * entirely to the elevation-aware deck below. The extrusion grows downwards
 * after rotation, so its local -Z cap would seal every sunken court at Y=0. */
export function buildBrIslandHull(): THREE.BufferGeometry {
  const shape=new THREE.Shape(BR_ISLAND_OUTLINE.map(([x,z])=>new THREE.Vector2(x,z)));
  shape.closePath();
  const hull=new THREE.ExtrudeGeometry(shape,{
    depth:22,bevelEnabled:true,bevelSize:4.6,bevelThickness:3,bevelSegments:3,
  });
  const positions=hull.getAttribute("position"),indices:number[]=[];
  for(let i=0;i<positions.count;i+=3){
    if(positions.getZ(i)===-3&&positions.getZ(i+1)===-3&&positions.getZ(i+2)===-3)continue;
    indices.push(i,i+1,i+2);
  }
  hull.clearGroups();
  hull.setIndex(indices);
  hull.rotateX(Math.PI/2);
  hull.translate(0,-3,0);
  return hull;
}

/** One continuous decorative top skin bounded by the playable island outline.
 * World-space UVs retain the old 44m panel pitch and support createPanelTexture's
 * repeat(2, 2). The owning renderer registers/disposes the geometry and supplies
 * its existing panel material; this helper adds no collision geometry. */
export function buildBrIslandDeckGeometry(): THREE.BufferGeometry {
  const vertices:number[]=[],indices:number[]=[];
  for(const polygon of brBaseDeckPolygons(BR_ISLAND_OUTLINE)){
    const offset=vertices.length/3;
    for(const p of polygon)vertices.push(p.x,p.y+.006,p.z);
    indices.push(...brTriangulateDeckPolygon(polygon).map(index=>index+offset));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(new Float32Array(vertices.length/3*2),2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index), z = positions.getZ(index);
    // Match the former box tops at y=.004 + .004/2, removing their open seams.
    uv.setXY(index, (x + 460) / 44, -(z + 452) / 44);
  }
  positions.needsUpdate = true;
  uv.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
