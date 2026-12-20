import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BrStructure, Vec3 } from "@planetfall/shared";

export type BrRoofServiceFamily = "residential" | "hotel" | "commercial" | "mall" | "research" | "industrial" | "agricultural" | "transit";
export interface BrRoofServiceUnit {
  family: BrRoofServiceFamily;
  position: Vec3;
  scale: Vec3;
}

/** Replace the existing generic rooftop service boxes one for one. Coordinates
 * use world X/Z and building-local Y. Every shape fits its previous box, so
 * existing roof paths and solid roof masses keep their original envelopes.
 * The caller batches by family with its existing roof finish and disposes the
 * eight shared geometries with the rest of the world's geometry collection. */
export function buildBrRoofServiceUnits(structure: BrStructure): BrRoofServiceUnit[] {
  if (["crash-fuselage", "thruster-foundry", "zero-spire"].includes(structure.id)
    || (structure.archetype === "greenhouse" && !structure.roofAccess)
    || ["warehouse", "hangar"].includes(structure.archetype)) return [];
  const family: BrRoofServiceFamily = structure.archetype === "hotel" ? "hotel"
    : ["apartment", "tower"].includes(structure.archetype) ? "residential"
    : structure.archetype === "mall" ? "mall"
    : ["lab", "academy"].includes(structure.archetype) ? "research"
    : structure.archetype === "greenhouse" || structure.style === "farm" ? "agricultural"
    : structure.archetype === "transit" ? "transit"
    : ["industrial", "utility"].includes(structure.archetype) ? "industrial" : "commercial";
  const { x, z } = structure.position;
  const { x: width, y: height, z: depth } = structure.size;
  const parts: BrRoofServiceUnit[] = [];
  const add = (px: number, py: number, pz: number, sx: number, sy: number, sz: number) =>
    parts.push({ family, position: { x: px, y: py, z: pz }, scale: { x: sx, y: sy, z: sz } });
  add(x - width * .2, height + .7, z + depth * .18, Math.min(6, width * .22), 1.4, Math.min(4.5, depth * .2));
  add(x + width * .22, height + .42, z - depth * .16, Math.min(3.5, width * .16), .8, Math.min(5, depth * .24));
  add(x, height + .32, z, width * .58, .58, depth * .36);
  if (height > 15) {
    add(x, height + 1.15, z, width * .36, 1.65, depth * .42);
    const crownWidth = structure.style === "city" ? width * .5 : width * .38;
    add(x - width * .12, height + 2.25, z + depth * .06, crownWidth, .58, depth * .28);
  }
  return parts;
}

/** A single-material, normalized roof assembly. Broad silhouette changes come
 * from existing service equipment, with no extra unsupported roof deck. Each
 * input geometry is consumed here; the returned geometry belongs to caller. */
export function createBrRoofServiceGeometry(family: BrRoofServiceFamily): THREE.BufferGeometry {
  const pieces: THREE.BufferGeometry[] = [];
  const add = (geometry: THREE.BufferGeometry, scale: Vec3, position: Vec3, rotationX = 0, rotationZ = 0) => {
    const part = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(position.x, position.y, position.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotationX, 0, rotationZ)),
      new THREE.Vector3(scale.x, scale.y, scale.z),
    );
    part.applyMatrix4(matrix);
    pieces.push(part);
  };
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    add(new THREE.BoxGeometry(1, 1, 1), { x: sx, y: sy, z: sz }, { x, y, z });
  const drum = (x: number, y: number, z: number, sx: number, sy: number, sz: number, sides = 12) =>
    add(new THREE.CylinderGeometry(.5, .5, 1, sides), { x: sx, y: sy, z: sz }, { x, y, z });
  // Deep contact foot and separate cap surfaces remain legible from street
  // height. The inset gap is part of the equipment casing, not a floor opening.
  box(0, -.425, 0, .96, .15, .96);
  if (family === "residential") {
    // Paired low domestic air handlers with broad ribbed end faces.
    for (const side of [-1, 1]) {
      const x = side * .245;
      add(new THREE.CylinderGeometry(.5, .5, 1, 10), { x: .42, y: .78, z: .64 }, { x, y: .03, z: 0 }, Math.PI / 2);
      for (const z of [-.405, .405]) add(new THREE.CylinderGeometry(.5, .5, 1, 8),
        { x: .31, y: .035, z: .31 }, { x, y: .035, z }, Math.PI / 2);
    }
  } else if (family === "hotel") {
    // A broad vaulted plant-room crown gives the hotel a softer skyline.
    const arch = new THREE.Shape();
    arch.moveTo(-.46, -.32);
    for (let i = 0; i <= 12; i++) {
      const angle = Math.PI - i * Math.PI / 12;
      arch.lineTo(Math.cos(angle) * .46, -.32 + Math.sin(angle) * .78);
    }
    arch.closePath();
    const vault = new THREE.ExtrudeGeometry(arch, { depth: .88, bevelEnabled: false, steps: 1 });
    vault.translate(0, 0, -.44);
    add(vault, { x: 1, y: 1, z: 1 }, { x: 0, y: 0, z: 0 });
    for (const x of [-.34, 0, .34]) box(x, -.28, 0, .045, .12, .96);
  } else if (family === "research") {
    // An octagonal instrument casing with a raised concentric aperture.
    drum(0, -.12, 0, .92, .5, .92, 8);
    drum(0, .21, 0, .68, .16, .68, 12);
    add(new THREE.TorusGeometry(.25, .045, 4, 12), { x: 1, y: 1, z: 1 }, { x: 0, y: .335, z: 0 }, Math.PI / 2);
    drum(0, .325, 0, .36, .05, .36, 12);
  } else if (family === "industrial") {
    // Twin folded extractors and their return lips give the rooftop a
    // mechanical sawtooth rhythm while staying within the old box.
    for (const z of [-.23, .23]) {
      box(0, -.08, z, .84, .5, .38);
      add(new THREE.BoxGeometry(1, 1, 1), { x: .88, y: .12, z: .42 }, { x: 0, y: .245, z }, -.26);
      for (const x of [-.25, 0, .25]) box(x, .02, z + .198, .1, .28, .025);
    }
  } else if (family === "agricultural") {
    // Irrigation manifold, with rounded reservoirs and a single common bed.
    for (const x of [-.29, 0, .29]) {
      add(new THREE.CylinderGeometry(.5, .5, 1, 8), { x: .24, y: .75, z: .46 }, { x, y: -.03, z: 0 }, Math.PI / 2);
      box(x, -.25, 0, .09, .15, .88);
    }
  } else if (family === "transit") {
    // Sloped aerodynamic shelter housings have broad fronts and inset backs.
    add(new THREE.CylinderGeometry(.5, .5, 1, 4), { x: .98, y: .69, z: .98 }, { x: 0, y: -.005, z: 0 });
    box(0, .37, -.12, .66, .12, .38);
    box(0, -.08, .38, .78, .24, .09);
  } else if (family === "mall") {
    // Three stepped skylight cassettes supply a gallery roof rhythm.
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * .29;
      box(x, -.11, 0, .25, .46, .84);
      add(new THREE.BoxGeometry(1, 1, 1), { x: .25, y: .09, z: .86 }, { x, y: .2 + (i === 1 ? .13 : 0), z: 0 }, -.18);
    }
  } else {
    // Storefronts and offices use one tapered service hood, with distinct
    // front intake fins instead of the old oversized rectangular roof slab.
    add(new THREE.CylinderGeometry(.36, .5, .74, 4), { x: 1, y: 1, z: 1 }, { x: 0, y: .02, z: 0 }, 0, 0);
    for (const x of [-.22, 0, .22]) box(x, -.07, .34, .055, .3, .07);
    box(0, .43, 0, .48, .1, .48);
  }
  const result = mergeGeometries(pieces)!;
  for (const part of pieces) part.dispose();
  result.computeBoundingBox();
  result.computeBoundingSphere();
  return result;
}
