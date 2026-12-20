import * as THREE from "three";
import {describe,it,expect,vi} from "vitest";
import {createPgZombiePowerArt} from "./pg-zombie-power-art";

describe("deck-integrated power switch",()=>{
  it("stays flush at the existing interaction point without suggesting new cover",()=>{
    const position={x:-16,y:0,z:8},art=createPgZombiePowerArt(position),bounds=new THREE.Box3().setFromObject(art.root);
    expect(art.root.position.toArray()).toEqual([-16,0,8]);
    expect(bounds.min.y).toBeGreaterThan(.029);expect(bounds.max.y).toBeLessThanOrEqual(.058);
    expect(bounds.getSize(new THREE.Vector3()).x).toBeLessThan(1.65);
    expect(art.root.children).toHaveLength(1);
    const sign=art.root.getObjectByName("power-hatch-readout")!;
    expect(sign.getWorldDirection(new THREE.Vector3()).y).toBeGreaterThan(.99);
    expect(sign.userData.status).toBe("FLOOR HATCH / OFFLINE");
    art.update(true);expect(sign.userData.status).toBe("FLOOR HATCH / ONLINE");
    art.update(false);expect(sign.userData.status).toBe("FLOOR HATCH / OFFLINE");
    const reverse=art.root.getObjectByName("power-hatch-readout-reverse") as THREE.Mesh;
    expect(reverse.getWorldDirection(new THREE.Vector3()).y).toBeGreaterThan(.99);
    expect(reverse.geometry).toBe((sign as THREE.Mesh).geometry);
    expect(reverse.material).toBe((sign as THREE.Mesh).material);
    // The central locking grip and status strips remain visible between labels.
    expect(sign.position.z+sign.scale.y/2).toBeLessThan(-.125);
    expect(reverse.position.z-reverse.scale.y/2).toBeGreaterThan(.125);
    const batch=art.root.children[0].children[0] as THREE.InstancedMesh;
    const releaseGeometry=vi.spyOn(batch.geometry,"dispose"),releaseBatch=vi.spyOn(batch,"dispose");
    art.dispose();art.dispose();expect(releaseGeometry).toHaveBeenCalledOnce();expect(releaseBatch).toHaveBeenCalledOnce();
    art.update(true);expect(art.root.children).toHaveLength(0);
  });
  it("mounts its shared readout within the existing rack rear face without new freestanding geometry",()=>{
    const site={position:{x:-16.2,y:0,z:10},yaw:Math.PI/2,bodyHalf:{x:1.05,y:1.15,z:.18}};
    const art=createPgZombiePowerArt({x:-16,y:0,z:8},site);
    const guide=art.root.getObjectByName("power-hatch-wall-readout") as THREE.Mesh;
    const floor=art.root.getObjectByName("power-hatch-readout") as THREE.Mesh;
    expect(guide.geometry).toBe(floor.geometry);expect(guide.material).toBe(floor.material);
    art.root.updateMatrixWorld(true);const bounds=new THREE.Box3().setFromObject(guide);
    expect(bounds.min.z).toBeGreaterThan(10-1.05);expect(bounds.max.z).toBeLessThan(10+1.05);
    expect(bounds.min.y).toBeGreaterThan(1.4);expect(bounds.max.y).toBeLessThan(2.3);
    expect(guide.getWorldDirection(new THREE.Vector3()).x).toBeGreaterThan(.99);
    const release=vi.spyOn(guide.geometry,"dispose");art.dispose();expect(release).toHaveBeenCalledOnce();
  });
});
