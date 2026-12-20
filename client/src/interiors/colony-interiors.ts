import * as THREE from "three";
import { BR_INTERIORS, BR_STRUCTURES, type BrMapBlock } from "@planetfall/shared";
import { createInteriorKit } from "./installed-furniture";

type Floor = { building: number; minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number; visible: boolean };
type Entry = { floor: number; nextFloor?: number; matrix: THREE.Matrix4 };
type Batch = { entries: Entry[]; group: THREE.Group; meshes: THREE.InstancedMesh[] };

/** Shared, bounded interior rendering. Authoritative layouts are read-only input. */
export function createColonyInteriors() {
  const root = new THREE.Group(); root.name = "Colony interiors";
  root.matrixAutoUpdate = false;
  const kit = createInteriorKit();
  const floors: Floor[] = [];
  const buildings: { minX: number; maxX: number; minZ: number; maxZ: number; bottom: number; top: number; doorX: number; doorZ: number }[] = [];
  const furniture = new Map<string, Entry[]>();
  const flights = new Map<string, { block: BrMapBlock; industrial: boolean; entries: Entry[] }>();
  for (const rooms of BR_INTERIORS) {
    const room = rooms[0], structure = BR_STRUCTURES.find(s => s.id === room.id)!;
    const { x, z, w, d } = room.bounds;
    const building = buildings.length, first = floors.length;
    const minX = x - w / 2, maxX = x + w / 2, minZ = z - d / 2, maxZ = z + d / 2;
    const top = structure.position.y + structure.size.y;
    buildings.push({ minX, maxX, minZ, maxZ, bottom: room.y, top,
      doorX: structure.entrance === "east" ? maxX : structure.entrance === "west" ? minX : x,
      doorZ: structure.entrance === "north" ? maxZ : structure.entrance === "south" ? minZ : z });
    rooms.forEach((floor, level) => {
      const index = floors.length;
      floors.push({ building, minX, maxX, minZ, maxZ, bottom: floor.y, top: rooms[level + 1]?.y ?? top, visible: false });
      for (const item of floor.items) {
        const variant = /apartment|residential/.test(structure.archetype ?? "") ? 2 : /mall|retail/.test(structure.archetype ?? "") || room.id === "void-anchor" ? 3 : 0;
        const key = item.kind + ":" + (/sofa|seat/.test(item.kind) ? variant : 0);
        let entries = furniture.get(key);
        if (!entries) { entries = []; furniture.set(key, entries); }
        const matrix = new THREE.Matrix4().makeRotationY(item.turn * Math.PI / 2).setPosition(item.x, floor.y, item.z);
        entries.push({ floor: index, matrix });
      }
    });
    for (const [level, block] of room.stairs.entries()) {
      const industrial = /foundry|industrial|pump|hangar|warehouse/.test(room.id);
      const key = JSON.stringify([block.size, block.rotation, block.id.endsWith("-stairs-2"), industrial]);
      let batch = flights.get(key);
      if (!batch) { batch = { block, industrial, entries: [] }; flights.set(key, batch); }
      batch.entries.push({ floor: first + level, nextFloor: first + level + 1,
        matrix: new THREE.Matrix4().makeTranslation(block.position.x, block.position.y, block.position.z) });
    }
  }
  const batches: Batch[] = [];
  function add(group: THREE.Group, entries: Entry[]) {
    group.visible = false; root.add(group);
    batches.push({ group, entries, meshes: group.children as THREE.InstancedMesh[] });
  }
  for (const [key, entries] of furniture) {
    const [kind, variant] = key.split(":");
    add(kit.buildFurnitureInstances(kind, false, entries.length, Number(variant)), entries);
  }
  for (const { block, industrial, entries } of flights.values()) add(kit.buildFlightInstances(block, industrial, entries.length), entries);

  const eye = new THREE.Vector3(), inverse = new THREE.Matrix4();
  let disposed = false;
  function update(camera: THREE.Camera) {
    if (disposed) return;
    camera.getWorldPosition(eye);
    eye.applyMatrix4(inverse.copy(root.matrixWorld).invert());
    let inside = -1;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (eye.x > b.minX && eye.x < b.maxX && eye.z > b.minZ && eye.z < b.maxZ && eye.y >= b.bottom - .5 && eye.y < b.top) { inside = i; break; }
    }
    const own = inside >= 0 ? buildings[inside] : undefined;
    const nearExit = own && (eye.x - own.doorX) ** 2 + (eye.z - own.doorZ) ** 2 < 36 && eye.y < own.bottom + 5;
    let changed = false;
    for (const floor of floors) {
      const dx = Math.max(floor.minX - eye.x, 0, eye.x - floor.maxX);
      const dz = Math.max(floor.minZ - eye.z, 0, eye.z - floor.maxZ);
      const b = buildings[floor.building];
      const throughDoor = nearExit && (eye.x - b.doorX) ** 2 + (eye.z - b.doorZ) ** 2 < 22 ** 2;
      const visible = eye.y >= floor.bottom - .65 && eye.y < floor.top + .15 && dx * dx + dz * dz <= 22 ** 2 &&
        (inside < 0 || floor.building === inside || Boolean(throughDoor));
      if (visible !== floor.visible) { floor.visible = visible; changed = true; }
    }
    if (!changed) return;
    for (const batch of batches) {
      let count = 0;
      for (const entry of batch.entries) {
        if (!floors[entry.floor].visible && !(entry.nextFloor !== undefined && floors[entry.nextFloor]?.visible)) continue;
        for (const mesh of batch.meshes) mesh.setMatrixAt(count, entry.matrix);
        count++;
      }
      batch.group.visible = count > 0;
      for (const mesh of batch.meshes) {
        mesh.count = count;
        mesh.computeBoundingBox(); mesh.computeBoundingSphere();
        mesh.instanceMatrix.clearUpdateRanges();
        if (count) mesh.instanceMatrix.addUpdateRange(0, count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    root.removeFromParent(); root.clear();
    for (const batch of batches) for (const mesh of batch.meshes) mesh.dispose();
    kit.dispose();
  }
  return { root, update, dispose };
}
