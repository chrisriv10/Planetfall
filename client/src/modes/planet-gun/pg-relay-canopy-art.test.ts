import * as THREE from "three";
import {describe,it,expect,vi} from "vitest";
import {PG_MAP} from "@planetfall/shared";
import {createPgRelayCanopyArt} from "./pg-relay-canopy-art";

describe("relay canopy housing",()=>{
  it("retains the complete roof and solid bounds with a closed bevelled underside",()=>{
    const solid=PG_MAP.solids.find(s=>s.id==="center-relay-canopy")!;
    const art=createPgRelayCanopyArt(solid),bounds=new THREE.Box3().setFromObject(art.root);
    for(const axis of ["x","y","z"] as const){
      expect(bounds.min[axis]).toBeCloseTo(solid.center[axis]-solid.half[axis],5);
      expect(bounds.max[axis]).toBeCloseTo(solid.center[axis]+solid.half[axis],5);
    }
    const mesh=art.root.children[0] as THREE.Mesh,positions=mesh.geometry.getAttribute("position"),index=mesh.geometry.index!;
    expect(index.count/3).toBe(positions.count*2-4);expect(art.root.children).toHaveLength(1);
    const top:number[][]=[];
    for(let i=0;i<positions.count;i++)if(Math.abs(positions.getY(i)-solid.half.y)<1e-5)
      top.push([Math.sign(positions.getX(i)),Math.sign(positions.getZ(i))]);
    expect(top).toEqual([[-1,-1],[1,-1],[1,1],[-1,1]]);
    expect(mesh.geometry.getAttribute("color").count).toBe(positions.count);
    const edges=new Map<string,number>();
    for(let i=0;i<index.count;i+=3)for(let side=0;side<3;side++){
      const a=index.getX(i+side),b=index.getX(i+(side+1)%3),key=[a,b].sort((x,y)=>x-y).join(":");
      edges.set(key,(edges.get(key)??0)+1);
    }
    expect([...edges.values()].every(count=>count===2)).toBe(true);
    const dispose=vi.spyOn(mesh.geometry,"dispose");art.dispose();art.dispose();expect(dispose).toHaveBeenCalledOnce();
  });
});
