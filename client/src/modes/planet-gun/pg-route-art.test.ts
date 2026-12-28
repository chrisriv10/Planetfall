import * as THREE from "three";
import {describe,it,expect,vi} from "vitest";
import {PG_STATION_WINGS,PG_ROUTE_KITS,type PgModeId} from "@planetfall/shared";
import {createPgRouteArt,type Finish} from "./pg-route-art";

describe("station route art",()=>{
  it("borrows supplied finishes and exposes exactly two permanent X end panels per solid",()=>{
    const palette=Object.fromEntries((["shell","porcelain","frame","inset","cyan","amber"]as Finish[]).map(key=>[key,new THREE.MeshStandardMaterial()])) as Record<Finish,THREE.MeshStandardMaterial>;
    const spies=Object.values(palette).map(m=>vi.spyOn(m,"dispose"));
    const art=createPgRouteArt(palette),matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
    const counts=new Map<string,number>();
    art.root.traverse(o=>{
      if(!(o instanceof THREE.InstancedMesh))return;
      expect(Object.values(palette)).toContain(o.material);
      if(o.name.startsWith("body-"))expect(o.parent!.name).toBe("station-wings");
      if(!o.name.startsWith("cover-end-panel:"))return;
      expect(o.parent!.name).toBe("station-wings");
      for(let i=0;i<o.count;i++){
        const id=o.userData.solidIds[i],s=PG_STATION_WINGS.find(s=>s.id===id)!;
        counts.set(id,(counts.get(id)??0)+1);o.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);
        expect(Math.abs(position.x-s.center.x)+scale.x/2-s.half.x).toBeLessThan(.038);
        expect(Math.abs(Math.abs(position.x-s.center.x)-s.half.x)).toBeLessThan(.039);
        expect(Math.abs(position.z-s.center.z)+scale.z/2).toBeLessThanOrEqual(s.half.z+.00001);
        expect(Math.abs(position.y-s.center.y)+scale.y/2).toBeLessThanOrEqual(s.half.y+.00001);
      }
    });
    expect([...counts.keys()].sort()).toEqual(PG_STATION_WINGS.map(s=>s.id).sort());
    expect([...counts.values()].every(n=>n===2)).toBe(true);
    art.dispose();art.dispose();for(const spy of spies)expect(spy).not.toHaveBeenCalled();
    for(const m of Object.values(palette))m.dispose();
  });
  it("keeps resized and quarter-turned fittings on their own solid",()=>{
    const solid=PG_STATION_WINGS[0],original={center:solid.center,half:solid.half};
    solid.center={x:11,y:2,z:-7};solid.half={x:.7,y:1.3,z:4.1};
    let art:ReturnType<typeof createPgRouteArt>|undefined;
    try{
      art=createPgRouteArt();const matrix=new THREE.Matrix4(),unit=new THREE.Box3(new THREE.Vector3(-.5,-.5,-.5),new THREE.Vector3(.5,.5,.5));
      for(const child of art.root.getObjectByName("station-wings")!.children){
        const mesh=child as THREE.InstancedMesh;
        for(let i=0;i<mesh.count;i++)if(mesh.userData.solidIds[i]===solid.id){
          mesh.getMatrixAt(i,matrix);const box=unit.clone().applyMatrix4(matrix);
          for(const axis of ["x","y","z"]as const){
            expect(box.min[axis]).toBeGreaterThanOrEqual(solid.center[axis]-solid.half[axis]-.04);
            expect(box.max[axis]).toBeLessThanOrEqual(solid.center[axis]+solid.half[axis]+.04);
          }
        }
      }
    }finally{solid.center=original.center;solid.half=original.half;art?.dispose();}
  });
  it("renders every full authoritative body and keeps only the selected kit visible",()=>{
    const art=createPgRouteArt(),matrix=new THREE.Matrix4(),position=new THREE.Vector3(),scale=new THREE.Vector3(),rotation=new THREE.Quaternion();
    const groups={"station-wings":PG_STATION_WINGS,...PG_ROUTE_KITS};
    for(const [name,solids]of Object.entries(groups)){
      const group=art.root.getObjectByName(name)!;
      const found:string[]=[];
      for(const child of group.children){
        const mesh=child as THREE.InstancedMesh;
        expect(mesh.isInstancedMesh).toBe(true);
        if(!mesh.name.startsWith("body/")&&!mesh.name.startsWith("body-station-"))continue;
        for(let i=0;i<mesh.count;i++){
          const id=mesh.userData.solidIds[i],s=solids.find(s=>s.id===id)!;found.push(id);
          mesh.getMatrixAt(i,matrix);matrix.decompose(position,rotation,scale);
          for(const axis of ["x","y","z"]as const){expect(position[axis]).toBeCloseTo(s.center[axis],4);expect(scale[axis]).toBeCloseTo(s.half[axis]*2,4);}
        }
      }
      expect(found.sort()).toEqual(solids.map(s=>s.id).sort());
      expect(group.children.length).toBeLessThanOrEqual(name==="station-wings"?9:8);
    }
    for(const mode of Object.keys(PG_ROUTE_KITS)as PgModeId[]){
      art.setMode(mode);expect(art.root.getObjectByName("station-wings")!.visible).toBe(true);
      for(const id of Object.keys(PG_ROUTE_KITS))expect(art.root.getObjectByName(id)!.visible).toBe(id===mode);
    }
    const mesh=art.root.children[0].children[0] as THREE.InstancedMesh;
    const geometryDispose=vi.spyOn(mesh.geometry,"dispose"),materialDispose=vi.spyOn(mesh.material as THREE.Material,"dispose");
    art.dispose();art.dispose();expect(geometryDispose).toHaveBeenCalledOnce();expect(materialDispose).toHaveBeenCalledOnce();
  });
});
