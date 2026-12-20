import { PG_MAP, pgRayBox, type PgMap, type Vec3 } from "@planetfall/shared";

// Mirror PgModeWorld.visible at the two plant anchors. Both the floor paint
// and the HUD need the server's 5 cm tolerance at the far endpoint.
export function pgStrikePlantSightline(foot: Vec3, site: Vec3, map: PgMap = PG_MAP): boolean {
  const x = site.x - foot.x, y = site.y - foot.y, z = site.z - foot.z;
  const distance = Math.hypot(x, y, z);
  if (distance < .01) return true;
  const direction = { x: x / distance, y: y / distance, z: z / distance };
  const origin = { ...foot, y: foot.y + 1 };
  return !map.solids.some(solid => {
    const hit = pgRayBox(origin, direction, solid);
    return hit !== null && hit < distance - .05;
  });
}
