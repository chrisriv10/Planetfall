import { PG_BALANCE, PG_MAP, pgCapsuleClear, type Vec3 } from "@planetfall/shared";
import { pgStrikePlantSightline } from "./pg-objective-sight";
import * as THREE from "three";

type ObjectiveKind = "charge" | "relay" | "uplink";
type Site = { position: Vec3; radius: number };

const edgeWidth = .185;
const inset = .237;
const accentWidth = .11;
const turn = Math.PI * 2;

/**
 * Bake a single, site-local mesh at setup. The caller lifts it above the paving
 * once, without scaling it. Height here is the player's feet, as on the server.
 */
export function createPgObjectiveMarking(kind: ObjectiveKind, site: Site): THREE.BufferGeometry {
  const { position: center, radius } = site;
  const vertices: number[] = [];
  const reach = radius + PG_BALANCE.radius;
  const solids = PG_MAP.solids.filter(({ center: c, half: h }) =>
    Math.abs(c.x - center.x) <= reach + h.x && Math.abs(c.z - center.z) <= reach + h.z);
  const localMap = { ...PG_MAP, solids };

  // A gallery and the ground below it can both be eligible. Intersect the
  // server's sphere with each walkable top independently, never a vertical face.
  for (const surface of solids) {
    if (surface.kind !== "floor" && !surface.mantle) continue;
    const { center: c, half: h } = surface;
    const y = c.y + h.y, dy = y - center.y;
    if (Math.abs(dy) >= radius) continue;
    const r = Math.sqrt(radius * radius - dy * dy);
    const dx = Math.abs(c.x - center.x), dz = Math.abs(c.z - center.z);
    if (Math.hypot(Math.max(0, dx - h.x), Math.max(0, dz - h.z)) > r ||
        Math.hypot(dx + h.x, dz + h.z) < r - edgeWidth) continue;

    function clear(angle: number, depth: number) {
      // Check the same precision as the vertex buffer, even at tangent contacts.
      const x = center.x + Math.fround(Math.cos(angle) * (r - depth));
      const z = center.z + Math.fround(Math.sin(angle) * (r - depth));
      // End the stroke just before a lip. Leave clearance for the player at
      // risers, under ceilings and alongside the partition at the west site.
      if (Math.abs(x - c.x) > h.x - .015 || Math.abs(z - c.z) > h.z - .015 ||
          !pgCapsuleClear({ x, y, z }, PG_BALANCE.height, localMap)) return false;
      return kind !== "charge" || pgStrikePlantSightline({ x, y, z }, center, localMap);
    }

    function stroke(a: number, b: number, outer: number, innerA: number, innerB: number) {
      const ax = Math.cos(a), az = Math.sin(a), bx = Math.cos(b), bz = Math.sin(b);
      vertices.push(
        ax * outer, dy, az * outer, ax * innerA, dy, az * innerA, bx * outer, dy, bz * outer,
        bx * outer, dy, bz * outer, ax * innerA, dy, az * innerA, bx * innerB, dy, bz * innerB,
      );
    }

    // Keep the outside edge exactly on the boundary. Refine only cut ends
    // so they finish cleanly at the obstacle regardless of tessellation.
    // A full-width road stripe on a short tread turns into a square. Trace
    // the same outer contour with a slim inlay, right up to each cut.
    const width = surface.kind === "stair" ? .065 : edgeWidth;
    const supported = (a: number) => clear(a, 0) && clear(a, width);
    const steps = Math.max(64, Math.ceil(turn * r / (surface.kind === "stair" ? .065 : .24)));
    const runs: [number, number][][] = [];
    let run: [number, number][] = [];
    let start = 0, startClear = supported(0);
    for (let i = 1; i <= steps; i++) {
      const end = turn * i / steps, endClear = supported(end);
      if (startClear || endClear) {
        let a = start, b = end;
        if (startClear !== endClear) {
          let valid = startClear ? start : end, invalid = startClear ? end : start;
          for (let j = 0; j < 7; j++) {
            const mid = (valid + invalid) / 2;
            if (supported(mid)) valid = mid;
            else invalid = mid;
          }
          if (startClear) b = valid;
          else a = valid;
        }
        if ((b - a) * r > .004 && supported((a + b) / 2)) {
          if (run.length && a - run[run.length - 1][1] > 1e-6) { runs.push(run); run = []; }
          run.push([a, b]);
        }
      }
      start = end;
      startClear = endClear;
    }

    if (run.length) runs.push(run);
    // A stroke crossing zero is one continuous arc. Measure it as a whole.
    if (runs.length > 1 && runs[0][0][0] < 1e-6 &&
        turn - runs[runs.length - 1].at(-1)![1] < 1e-6) {
      runs[0] = [...runs.pop()!, ...runs[0]];
    }
    for (const arc of runs) {
      // A tiny cut at a riser reads as a loose fleck. Keep usable boundary
      // spans with a minimum length of five stroke widths on stairs.
      if (arc.reduce((sum, [a, b]) => sum + (b - a) * r, 0) < (surface.kind === "stair" ? width*5 : .4)) continue;
      const length = arc.reduce((sum, [a, b]) => sum + (b - a) * r, 0);
      const closed = Math.abs(length - turn * r) < 1e-5;
      const bevel = width * .5;
      const inner = (distance: number) => r - width *
        (closed ? 1 : .7 + .3 * Math.min(1, distance / bevel, (length - distance) / bevel));
      let distance = 0;
      for (const [a, b] of arc) {
        const end = distance + (b - a) * r;
        // Clip only the inner corners of open ends. The outer boundary and
        // every support gap stay intact, including arcs that cross zero.
        const cuts = [distance, ...[bevel, length - bevel].filter(d => !closed && d > distance && d < end), end];
        for (let i = 0; i < cuts.length - 1; i++) {
          const from = cuts[i], to = cuts[i + 1];
          stroke(a + (from - distance) / r, a + (to - distance) / r, r, inner(from), inner(to));
        }
        distance = end;
      }
    }

    // Short inset keys face the four diagonal approaches. Leave narrow
    // stairs plain and omit a whole key if either end would be cut off.
    if (surface.kind === "stair") continue;
    const keys = kind === "relay" ? 1 : kind === "charge" ? 2 : 3;
    const length = (1.48 - .11 * (keys - 1)) / keys;
    for (let side = 0; side < 4; side++) {
      const bearing = (side + .5) * turn / 4;
      for (let k = 0; k < keys; k++) {
        const a = bearing + (k * (length + .11) - .74) / r;
        const b = a + length / r;
        const segments = Math.max(3, Math.ceil(length / .19));
        const angles = Array.from({ length: segments + 1 }, (_, i) => a + (b - a) * i / segments);
        if (!angles.every(t => supported(t) && clear(t, inset) && clear(t, inset + accentWidth))) continue;
        const inner = r - inset - accentWidth;
        for (let i = 0; i < segments; i++) {
          stroke(angles[i], angles[i + 1], r - inset,
            i === 0 ? inner + .075 : inner, i === segments - 1 ? inner + .075 : inner);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeBoundingSphere();
  return geometry;
}
