import { expect, it } from "vitest";
import * as THREE from "three";
import { addClassicRepairMount, createClassicCannon, createClassicLaunchPad } from "./classic-environment-art";

it("seats the cannon around an open bore and carries the muzzle with recoil", () => {
  const { cannon, barrelRig, muzzle, cannonAccent } = createClassicCannon("#70f5ff", new THREE.MeshStandardMaterial());
  cannon.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(cannon);
  expect(bounds.min.y).toBeLessThan(-.5);
  expect(bounds.max.x).toBeLessThan(1.55);
  expect(bounds.max.y).toBeLessThan(2.05);
  expect(muzzle.getWorldPosition(new THREE.Vector3()).toArray()).toEqual([0, 1.4, -2.45]);

  const forward = new THREE.Vector3(0, 0, 1);
  const centered = new THREE.Raycaster(new THREE.Vector3(0, 1.4, -3), forward).intersectObject(barrelRig);
  const collar = new THREE.Raycaster(new THREE.Vector3(.44, 1.4, -3), forward).intersectObject(barrelRig);
  const breech = new THREE.Raycaster(new THREE.Vector3(.2, 1.4, 1.3), new THREE.Vector3(0, 0, -1)).intersectObject(barrelRig);
  expect(centered[0].point.z).toBeGreaterThan(-2);
  expect(collar[0].object).toBe(muzzle);
  expect(breech[0].object).toBe(muzzle);
  const teamColor = cannon.children.find((child): child is THREE.Mesh => child instanceof THREE.Mesh && child.material === cannonAccent)!;
  expect(new THREE.Box3().setFromObject(teamColor).max.z).toBeGreaterThan(1.1);

  barrelRig.position.z = .6;
  expect(muzzle.getWorldPosition(new THREE.Vector3()).z).toBeCloseTo(-1.85);
});

it("mounts the pad rails and charge signal inside a low terrain deck", () => {
  const { launchPad, launchRing, launchArms } = createClassicLaunchPad();
  const bounds = new THREE.Box3().setFromObject(launchPad);
  expect(bounds.min.y).toBeLessThan(-.45);
  expect(bounds.max.y).toBeLessThan(.48);
  expect(bounds.max.x).toBeLessThan(1.54);
  expect(launchArms.children).toHaveLength(2);
  expect(launchRing.material).toBeInstanceOf(THREE.MeshStandardMaterial);
  const perimeter = launchPad.children.find((part): part is THREE.Mesh =>
    part !== launchRing && part instanceof THREE.Mesh && part.material === launchRing.material)!;
  expect(new THREE.Box3().setFromObject(perimeter).max.z).toBeGreaterThan(1.38);
  const perimeterScale = perimeter.scale.clone();
  launchRing.scale.setScalar(1.3);
  expect(perimeter.scale).toEqual(perimeterScale);
  for (const arm of launchArms.children) {
    const armBounds = new THREE.Box3().setFromObject(arm);
    expect(armBounds.min.y).toBeLessThan(.15);
    expect(armBounds.max.y).toBeGreaterThan(.34);
    expect(arm.children.some((child) => child instanceof THREE.Mesh && child.material === launchRing.material)).toBe(true);
  }
});

it("extends the repair base into the terrain and connects the emitter sockets", () => {
  const repair = new THREE.Group();
  addClassicRepairMount(repair, new THREE.MeshStandardMaterial());
  const bounds = new THREE.Box3().setFromObject(repair);
  expect(repair.children).toHaveLength(1);
  expect(bounds.min.y).toBeLessThan(-1.14);
  expect(bounds.max.y).toBeGreaterThan(-.44);
  expect(bounds.max.x).toBeLessThan(1.24);
});
