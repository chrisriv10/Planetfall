import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BR_INTERIORS } from "@planetfall/shared";
import { createColonyInteriors } from "./colony-interiors";

describe("colony interior visibility", () => {
  it("preallocates camera collision batches, renders nearby floors and hides the aerial view", () => {
    const colony = createColonyInteriors(), camera = new THREE.PerspectiveCamera();
    const meshes: THREE.InstancedMesh[] = [];
    colony.root.traverse(o => { if (o instanceof THREE.InstancedMesh) meshes.push(o); });
    expect(meshes.length).toBeGreaterThan(0);
    expect(meshes.every(m => m.userData.cameraCollision && m.count === 0)).toBe(true);
    const room = BR_INTERIORS.find(floors => floors[0].items.some(p => p.kind === "desk"))![0];
    camera.position.set(room.bounds.x, room.y + 2, room.bounds.z);
    colony.update(camera);
    const active = meshes.filter(m => m.count);
    expect(active.length).toBeGreaterThan(0);
    expect(active.every(m => m.boundingSphere && Number.isFinite(m.boundingSphere.radius))).toBe(true);
    const versions = meshes.map(m => m.instanceMatrix.version);
    colony.update(camera);
    expect(meshes.map(m => m.instanceMatrix.version)).toEqual(versions);
    camera.position.y = 500; colony.update(camera);
    expect(meshes.every(m => m.count === 0)).toBe(true);
    expect(colony.root.children.every(g => !g.visible)).toBe(true);
    colony.dispose();
  });

  it("disposes shared geometries exactly once and remains safe after disposal", () => {
    const colony = createColonyInteriors();
    const geometries = new Set<THREE.BufferGeometry>();
    colony.root.traverse(o => { if (o instanceof THREE.Mesh) geometries.add(o.geometry); });
    let count = 0;
    for (const geometry of geometries) geometry.addEventListener("dispose", () => count++);
    colony.dispose(); colony.dispose(); colony.update(new THREE.PerspectiveCamera());
    expect(count).toBe(geometries.size);
    expect(colony.root.children).toHaveLength(0);
  });
});
