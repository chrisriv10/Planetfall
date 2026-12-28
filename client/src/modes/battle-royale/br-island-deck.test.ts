import { describe, expect, it } from "vitest";
import { BR_ISLAND_OUTLINE, BR_SUNKEN_REGIONS, brBaseDeckPolygons } from "@planetfall/shared";
import { buildBrIslandDeckGeometry, buildBrIslandHull } from "./br-island-deck";
import * as THREE from "three";

describe("island deck skin", () => {
  it("leaves Transit Court open down to its deck and retains the hull underside",()=>{
    const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
    const hull=new THREE.Mesh(buildBrIslandHull(),material);
    const deck=new THREE.Mesh(buildBrIslandDeckGeometry(),material);
    try{
      for(const [x,z,height] of [[137.5,92.5,-3],[122,99.5,-3],[174,132,-3],[139,137,-3],
        [131,98,-3],[137.5,130,-3],[137.5,140,-3],[137.5,148,0],[91,92.5,0]]){
        const ray=new THREE.Raycaster(new THREE.Vector3(x,12,z),new THREE.Vector3(0,-1,0));
        expect(ray.intersectObject(hull)[0]?.point.y).toBeCloseTo(-28,4);
        const hit=ray.intersectObjects([deck,hull])[0];
        expect(hit.object).toBe(deck);
        expect(hit.point.y).toBeCloseTo(height+.006,4);
      }
    }finally{material.dispose();hull.geometry.dispose();deck.geometry.dispose();}
  });
  it("covers exactly the island polygon with upward-facing triangles and no tile overhang", () => {
    const geometry = buildBrIslandDeckGeometry();
    const positions = geometry.getAttribute("position");
    const indices = geometry.getIndex()!;
    let triangleArea = 0;
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const x = positions.getX(vertex), z = positions.getZ(vertex);
      expect(brBaseDeckPolygons(BR_ISLAND_OUTLINE).flat().some(p=>Math.abs(p.x-x)<.0001&&Math.abs(p.z-z)<.0001)).toBe(true);
      const y=positions.getY(vertex);
      expect([.006,...BR_SUNKEN_REGIONS.map(region=>region.height+.006)].some(height=>Math.abs(y-height)<1e-6)).toBe(true);
      // The authored outline is convex: every vertex must be on or inside
      // every edge, including the diagonals formerly crossed by square tiles.
      for (let edge = 0; edge < BR_ISLAND_OUTLINE.length; edge++) {
        const [ax, az] = BR_ISLAND_OUTLINE[edge];
        const [bx, bz] = BR_ISLAND_OUTLINE[(edge + 1) % BR_ISLAND_OUTLINE.length];
        expect((bx - ax) * (z - az) - (bz - az) * (x - ax)).toBeGreaterThanOrEqual(0);
      }
    }
    for (let index = 0; index < indices.count; index += 3) {
      const a = indices.getX(index), b = indices.getX(index + 1), c = indices.getX(index + 2);
      const upwardCross = (positions.getZ(b) - positions.getZ(a)) * (positions.getX(c) - positions.getX(a))
        - (positions.getX(b) - positions.getX(a)) * (positions.getZ(c) - positions.getZ(a));
      expect(upwardCross).toBeGreaterThan(0);
      triangleArea += upwardCross / 2;
    }
    const polygonArea = BR_ISLAND_OUTLINE.reduce((sum, [x, z], index) => {
      const [nx, nz] = BR_ISLAND_OUTLINE[(index + 1) % BR_ISLAND_OUTLINE.length];
      return sum + (x * nz - nx * z) / 2;
    }, 0);
    expect(triangleArea).toBeCloseTo(polygonArea, 5);
    expect(indices.count / 3).toBe(brBaseDeckPolygons(BR_ISLAND_OUTLINE).reduce((sum,polygon)=>sum+polygon.length-2,0));
    geometry.dispose();
  });

  it("retains world-aligned 44m UV pitch for the existing repeating panel texture", () => {
    const geometry = buildBrIslandDeckGeometry();
    const positions = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
    for (let index = 0; index < positions.count; index++) {
      expect(uv.getX(index) * 44 - 460).toBeCloseTo(positions.getX(index), 3);
      expect(-uv.getY(index) * 44 - 452).toBeCloseTo(positions.getZ(index), 3);
      expect(geometry.getAttribute("normal").getY(index)).toBeCloseTo(1);
    }
    geometry.dispose();
  });
});
