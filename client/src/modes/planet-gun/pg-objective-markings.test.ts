import { PG_BALANCE, PG_MAP, PG_OBJECTIVES, pgCapsuleClear, pgRayBox } from "@planetfall/shared";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createPgObjectiveMarking } from "./pg-objective-markings";

// Degrees in the local XZ plane. Include the same approach above and below
// the crossover, plus the two stair flights whose treads face opposite ways.
const sites = [
  { name: "Site A", kind: "charge", site: PG_OBJECTIVES.strike[0],
    open: [[0, 0], [1.6, 118], [2, 139], [2.8, 215]], blocked: [[0, 180], [2.4, 180]] },
  { name: "Site B", kind: "charge", site: PG_OBJECTIVES.strike[1],
    open: [[0, 180], [0, 90]], blocked: [[0, 0], [0, 340]] },
  { name: "central relay", kind: "relay", site: PG_OBJECTIVES.relay[0],
    // The rebuilt exchange's west pier occupies 180 degrees on the gallery.
    // Keep the boundary visible on the adjacent approach and absent in the pier.
    open: [[0, 90], [4.25, 90], [4.25, 160]], blocked: [[0, 270], [4.25, 270], [4.25, 180]] },
  { name: "west relay", kind: "relay", site: PG_OBJECTIVES.relay[1],
    open: [[0, 50], [2.4, 177], [3.5, 310]], blocked: [[0, 0], [0, 180]] },
  { name: "east relay", kind: "relay", site: PG_OBJECTIVES.relay[2],
    open: [[0, 180], [2.4, 312], [3.5, 180], [3.5, 40]], blocked: [[0, 0], [3.5, 75]] },
  { name: "west uplink", kind: "uplink", site: PG_OBJECTIVES.uplink[0],
    open: [[0, 90], [1.2, 118], [3.5, 320]], blocked: [[0, 0], [0, 180]] },
  { name: "east uplink", kind: "uplink", site: PG_OBJECTIVES.uplink[1],
    open: [[0, 180], [2.8, 325], [3.5, 180], [3.5, 35]], blocked: [[0, 0], [3.5, 75]] },
] as const;

describe("PlanetGun objective markings", () => {
  it("keeps the Site A tread boundary thin without widening it into a gold block", () => {
    const site = PG_OBJECTIVES.strike[0];
    const geometry = createPgObjectiveMarking("charge", site);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geometry, material);
    const y = 2, a = 139 * Math.PI / 180;
    const r = Math.sqrt(site.radius ** 2 - y ** 2) - .10;
    const origin = new THREE.Vector3(r * Math.cos(a), y, r * Math.sin(a));
    const world = origin.clone().add(site.position);
    try {
      // This is a legal position. The slim boundary leaves the approach unpainted.
      expect(pgCapsuleClear(world, PG_BALANCE.height)).toBe(true);
      expect(origin.length()).toBeLessThan(site.radius);
      const ray = new THREE.Raycaster(origin.clone().add(new THREE.Vector3(0,.05,0)),new THREE.Vector3(0,-1,0),0,.1);
      expect(ray.intersectObject(mesh)).toHaveLength(0);
    } finally { geometry.dispose(); material.dispose(); }
  });
  it.each(sites)("paints only supported, accessible faces at $name", ({ kind, site }) => {
    const geometry = createPgObjectiveMarking(kind, site);
    try {
      const position = geometry.getAttribute("position");
      const origin = new THREE.Vector3().copy(site.position);
      const triangle = new THREE.Triangle();
      const middle = new THREE.Vector3();
      const bad: string[] = [];
      for (let i = 0; i < position.count; i += 3) {
        const { a, b, c } = triangle;
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i + 1);
        c.fromBufferAttribute(position, i + 2);
        if (a.y !== b.y || a.y !== c.y || triangle.getNormal(middle).y < .999) {
          bad.push("sloping, degenerate or inverted triangle " + i / 3);
        }
        // Test the interior too. A bridge across a stair gap can have three
        // seemingly valid vertices and no support under its center.
        for (const v of [a, b, c, triangle.getMidpoint(middle)]) {
          const world = v.clone().add(origin);
          const supported = PG_MAP.solids.some(s =>
            (s.kind === "floor" || s.mantle) && Math.abs(s.center.y + s.half.y - world.y) < 1e-5 &&
            Math.abs(s.center.x - world.x) <= s.half.x && Math.abs(s.center.z - world.z) <= s.half.z);
          if (!supported || !pgCapsuleClear(world, PG_BALANCE.height)) bad.push("unsupported or obstructed " + world.toArray());
          if (v.length() > site.radius + 1e-5 || v.length() < site.radius - .35) bad.push("outside trim " + world.toArray());
          if (kind === "charge") {
            const direction = v.clone().normalize().negate();
            const eye = { x: world.x, y: world.y + 1, z: world.z };
            if (PG_MAP.solids.some(s => {
              const t = pgRayBox(eye, direction, s);
              return t !== null && t < v.length() - .05;
            })) bad.push("no plant sightline " + world.toArray());
          }
        }
      }
      expect(bad).toEqual([]);
    } finally {
      geometry.dispose();
    }
  });

  it.each(sites)("places the edge at the true spherical limit on each approach to $name", ({ kind, site, open, blocked }) => {
    const geometry = createPgObjectiveMarking(kind, site);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geometry, material);
    const ray = new THREE.Raycaster();
    function painted(y: number, degrees: number, offset: number) {
      const angle = degrees * Math.PI / 180;
      const r = Math.sqrt(site.radius ** 2 - y ** 2) + offset;
      ray.set(new THREE.Vector3(r * Math.cos(angle), y + .05, r * Math.sin(angle)), new THREE.Vector3(0, -1, 0));
      ray.far = .1;
      return ray.intersectObject(mesh).length > 0;
    }
    try {
      for (const [y, degrees] of open) {
        expect(painted(y, degrees, -.01), "one centimetre inside at " + [y, degrees]).toBe(true);
        expect(painted(y, degrees, .01), "one centimetre outside at " + [y, degrees]).toBe(false);
        expect(painted(y, degrees, -.45), "clear approach at " + [y, degrees]).toBe(false);
      }
      for (const [y, degrees] of blocked) {
        expect(painted(y, degrees, -.06), "occluded or missing floor at " + [y, degrees]).toBe(false);
      }
    } finally {
      material.dispose();
      geometry.dispose();
    }
  });
});
