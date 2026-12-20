import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BrMapBlock } from "@planetfall/shared";
import { hospitalityPiece } from "./hospitality";
import { workshopPiece } from "./workshop";
import { stairFlight } from "./stair-flight";

export type InstalledFurniture = { kind: string; turn: number; x: number; y: number; z: number };
type Finish = THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
type Part = { geometry: THREE.BufferGeometry; material: Finish; key: string };
type Placement = { parts: Part[]; matrix: THREE.Matrix4; template: string };
const hospitality = new Set(["desk", "sofa", "seat", "table", "planter", "bed", "dining", "stool"]);
const workshop = new Set(["press", "workbench", "cart", "kiosk", "rack", "hydro", "lab", "locker"]);

function copyMaterial(source: Finish): Finish {
  const copy = source.clone();
  copy.onBeforeCompile = source.onBeforeCompile;
  copy.customProgramCacheKey = source.customProgramCacheKey;
  return copy;
}

/** Flatten once, preserving normals, finish response and the canonical helmet visor mask. */
function template(root: THREE.Group): Part[] {
  root.updateMatrixWorld(true);
  const batches = new Map<string, { geometries: THREE.BufferGeometry[]; material: Finish }>();
  const sourceResources = new Set<THREE.BufferGeometry | THREE.Material>();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    const source = child.material as Finish;
    sourceResources.add(child.geometry); sourceResources.add(source);
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    // No source furniture finish samples textures; a common attribute layout allows cross-piece merging.
    for (const name of Object.keys(geometry.attributes)) if (name !== "position" && name !== "normal") geometry.deleteAttribute(name);
    const visor = source.customProgramCacheKey().includes("astronaut-visor-cap-mask");
    if (visor) geometry.setAttribute("interiorVisorPosition", geometry.getAttribute("position").clone());
    geometry.applyMatrix4(child.matrixWorld);
    const colors = new Float32Array(geometry.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) source.color.toArray(colors, i);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = copyMaterial(source);
    material.color.setHex(0xffffff); material.vertexColors = true;
    const coloredEmission = material instanceof THREE.MeshStandardMaterial && material.emissive.equals(source.color);
    if (coloredEmission) {
      (material as THREE.MeshStandardMaterial).emissive.setHex(0xffffff);
      const compile = material.onBeforeCompile;
      material.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;");
      };
      material.customProgramCacheKey = () => "installed-interior-emission-v1";
    }
    const key = JSON.stringify([material.type, material.side, material.transparent, material.opacity,
      material.depthWrite, material instanceof THREE.MeshStandardMaterial && material.flatShading, material instanceof THREE.MeshStandardMaterial ?
        [material.roughness, material.metalness, material.emissive.getHex(), material.emissiveIntensity] : null, visor, coloredEmission]);
    if (visor) {
      const compile = source.onBeforeCompile;
      material.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.vertexShader = "attribute vec3 interiorVisorPosition;\n" + shader.vertexShader.replace("= position.xy;", "= interiorVisorPosition.xy;");
      };
      material.customProgramCacheKey = () => "installed-interior-visor-v1";
    }
    let batch = batches.get(key);
    if (!batch) { batch = { geometries: [], material }; batches.set(key, batch); }
    else material.dispose();
    batch.geometries.push(geometry);
  });
  const result: Part[] = [];
  for (const [key, batch] of batches) {
    const geometry = mergeGeometries(batch.geometries)!;
    for (const part of batch.geometries) part.dispose();
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    result.push({ key, geometry, material: batch.material });
  }
  for (const resource of sourceResources) resource.dispose();
  return result;
}

/** A kit owns CPU templates only. Returned groups own all their GPU resources independently. */
export function createInteriorKit() {
  const templates = new Map<string, Part[]>();
  const get = (key: string, make: () => THREE.Group) => {
    let parts = templates.get(key);
    if (!parts) { parts = template(make()); templates.set(key, parts); }
    return parts;
  };
  function furnitureParts(kind: string, station: boolean, variant = Number(station)) {
    if (!hospitality.has(kind) && !workshop.has(kind)) return [];
    return get(`${kind}:${variant}`, () => hospitality.has(kind)
      ? hospitalityPiece(kind as Parameters<typeof hospitalityPiece>[0], variant)
      : workshopPiece(kind as Parameters<typeof workshopPiece>[0], Number(station)));
  }
  function flightParts(block: BrMapBlock, industrial: boolean) {
    const key = JSON.stringify(["flight", block.size, block.rotation, block.id.endsWith("-stairs-2"), industrial]);
    return get(key, () => stairFlight({ ...block, position: { x: 0, y: 0, z: 0 } }, industrial));
  }
  // Shared instances are for managers that own the entire kit lifetime. Dispose the
  // InstancedMesh buffers themselves, then kit.dispose(); do not recursively dispose these groups.
  function instances(parts: Part[], capacity: number) {
    const group = new THREE.Group();
    for (const part of parts) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.userData.cameraCollision = true;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
    group.matrixAutoUpdate = false;
    return group;
  }
  function buildFurnitureInstances(kind: string, station: boolean, capacity: number, variant = Number(station)) {
    return instances(furnitureParts(kind, station, variant), capacity);
  }
  function buildFlightInstances(block: BrMapBlock, industrial: boolean, capacity: number) {
    return instances(flightParts(block, industrial), capacity);
  }
  function build(placements: Placement[], name: string) {
    const root = new THREE.Group(); root.name = name;
    // A built group owns one copy of each finish, including its instanced pieces.
    const finishes = new Map<string, Finish>();
    const finish = (part: { key: string; material: Finish }) => {
      let material = finishes.get(part.key);
      if (!material) { material = copyMaterial(part.material); finishes.set(part.key, material); }
      return material;
    };
    const merged = new Map<string, { geometries: THREE.BufferGeometry[]; material: Finish }>();
    const repeated = new Map<string, Placement[]>();
    for (const placement of placements) {
      const list = repeated.get(placement.template) ?? [];
      list.push(placement); repeated.set(placement.template, list);
    }
    for (const list of repeated.values()) {
      // Repeated large templates save geometry memory; small populations share finish draws instead.
      const instance = list.length >= 8;
      for (const part of list[0].parts) {
        if (instance) {
          const mesh = new THREE.InstancedMesh(part.geometry.clone(), finish(part), list.length);
          list.forEach((placement, i) => mesh.setMatrixAt(i, placement.matrix));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.computeBoundingBox(); mesh.computeBoundingSphere();
          mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
        } else {
          let batch = merged.get(part.key);
          if (!batch) { batch = { geometries: [], material: part.material }; merged.set(part.key, batch); }
          for (const placement of list) batch.geometries.push(part.geometry.clone().applyMatrix4(placement.matrix));
        }
      }
    }
    for (const [key, batch] of merged) {
      const geometry = mergeGeometries(batch.geometries)!;
      for (const part of batch.geometries) part.dispose();
      geometry.computeBoundingBox(); geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, finish({ key, material: batch.material }));
      mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
    }
    return root;
  }
  function buildFurniture(items: readonly InstalledFurniture[], station: boolean): THREE.Group {
    const placements: Placement[] = [];
    for (const item of items) {
      if (!hospitality.has(item.kind) && !workshop.has(item.kind)) continue;
      const key = `${item.kind}:${Number(station)}`;
      const parts = furnitureParts(item.kind, station);
      const matrix = new THREE.Matrix4().makeRotationY(item.turn * Math.PI / 2);
      matrix.setPosition(item.x, item.y, item.z);
      placements.push({ template: key, parts, matrix });
    }
    return build(placements, "Installed furniture");
  }
  function buildFlights(stairs: readonly BrMapBlock[], industrial: boolean): THREE.Group {
    const placements = stairs.map(block => {
      const key = JSON.stringify(["flight", block.size, block.rotation, block.id.endsWith("-stairs-2"), industrial]);
      const parts = flightParts(block, industrial);
      return { template: key, parts, matrix: new THREE.Matrix4().makeTranslation(block.position.x, block.position.y, block.position.z) };
    });
    return build(placements, "Installed stair flights");
  }
  function dispose() {
    for (const parts of templates.values()) for (const part of parts) { part.geometry.dispose(); part.material.dispose(); }
    templates.clear();
  }
  return { buildFurniture, buildFlights, buildFurnitureInstances, buildFlightInstances, dispose };
}

/** One-shot convenience; use a kit when constructing multiple buildings. */
export function buildFurniture(items: readonly InstalledFurniture[], station: boolean): THREE.Group {
  const kit = createInteriorKit();
  try { return kit.buildFurniture(items, station); } finally { kit.dispose(); }
}
export function buildFlights(stairs: readonly BrMapBlock[], industrial: boolean): THREE.Group {
  const kit = createInteriorKit();
  try { return kit.buildFlights(stairs, industrial); } finally { kit.dispose(); }
}
