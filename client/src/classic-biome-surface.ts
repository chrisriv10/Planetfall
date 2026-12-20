import * as THREE from "three";

const palettes = [
  ["#43b87d", "#236653", "#b5ce7a", "#987354"],
  ["#dca854", "#ab7042", "#f1ca82", "#875747"],
  ["#bce8ee", "#387caa", "#eef9f3", "#84cbda"],
  ["#594d65", "#303c51", "#bb7151", "#f2a55f"],
  ["#8bac5d", "#427c72", "#c8ce83", "#997da3"],
  ["#9b85c8", "#596792", "#b7d4d6", "#748fb1"],
].map((palette) => palette.map((color) => new THREE.Color(color)));

const smooth = (lo: number, hi: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
};

// Fragment sampling retains the low-poly normal/facet treatment, but does not
// smear a whole terrain region across the relatively sparse shell vertices.
// All six recipes share one program; the biome and its existing palette are
// uniforms. No texture, extra draw, clock, or per-frame material update is used.
const surfaceShader = /* glsl */ `
varying vec3 pfSurfacePosition;
uniform float pfSurfaceBiome;
uniform vec3 pfSurfaceBase;
uniform vec3 pfSurfaceDeep;
uniform vec3 pfSurfaceLight;
uniform vec3 pfSurfaceDetail;
float pfBasaltSeam(vec3 p) {
  float fault = abs(p.y + .21) * .46 - abs(p.z - .14) * .37
    + abs(p.y + p.z * .6 - .36) * .23;
  float a = abs(p.x + fault - .12);
  float b = abs(p.y + p.z * .36 + abs(p.x - .24) * .43 - .16);
  // Secondary branch ends within a plate instead of encircling the planet.
  b += smoothstep(.25, .55, p.x) * .2;
  return min(a, b);
}
vec3 pfBiomePaint(vec3 p) {
  float field = sin(p.x * 4.5 + sin(p.z * 3.1)) * .55
    + cos(p.z * 4.1 - p.y * 2.2) * .3 + sin(p.y * 5.1 + p.x * 2.) * .15;
  vec3 c = pfSurfaceBase;
  if (pfSurfaceBiome < .5) {
    // Asymmetric exposed earth regions, not concentric path-like contour bands.
    float ground = field + sin(p.y * 7. + p.z * 4.) * .13;
    float earth = 1. - smoothstep(-.36, -.12, ground);
    c = mix(c, pfSurfaceDeep, (1. - smoothstep(-.7, -.18, field)) * .8);
    c = mix(c, pfSurfaceLight, smoothstep(.25, .75, field) * .6);
    c = mix(c, pfSurfaceDetail, earth * .92);
  } else if (pfSurfaceBiome < 1.5) {
    // Swept sandstone strata, broad dune crests, occasional darker rock beds.
    float bed = p.y * 22. + sin(p.x * 3. + p.z * 2.) * 1.6;
    float band = sin(bed);
    c = mix(c, pfSurfaceDeep, (1. - smoothstep(-.65, -.25, band)) * .65);
    c = mix(c, pfSurfaceLight, smoothstep(.52, .84, band) * .75);
    float dune = sin(p.x * 8. + p.z * 4. + sin(p.y * 4.));
    c = mix(c, pfSurfaceLight, smoothstep(.6, .95, dune) * .24);
    c = mix(c, pfSurfaceDetail, smoothstep(.62, .88, field) * .5);
  } else if (pfSurfaceBiome < 2.5) {
    // Wind-packed snow reveals shallow blue drifts before the ice basins begin.
    float basin = p.x * .45 + sin(p.z * 3.4 + p.y * 2.3) * .44
      + cos(p.x * 5. - p.y * 4.) * .22 - .23;
    float drift = cos(p.x * 7.4 + p.z * 4.8 - p.y * 2.2 + sin(p.y * 5.1 - p.z * 4.1)) * .62
      + sin(p.y * 6.2 + p.x * 3.7) * .38;
    float driftCover = smoothstep(.02, .65, drift) * (.45 + smoothstep(-.7, .04, field) * .55);
    vec3 snow = mix(pfSurfaceLight, pfSurfaceDetail, .52 * driftCover);
    c = mix(pfSurfaceDeep, snow, 1. - smoothstep(-.09, .15, basin));
    float crystal = min(abs(p.x * 2.6 + p.y * 3.8 + abs(p.z - .2) * .8 + .14),
      abs(p.z * 3.3 - p.y * 2.2 + abs(p.x + .3) * 1.2 - .2));
    float frost = (1. - smoothstep(.025, .095, crystal)) * smoothstep(.04, .3, basin);
    c = mix(c, pfSurfaceDetail, smoothstep(.35, .75, field) * .25);
    c = mix(c, pfSurfaceLight, frost * .8);
  } else if (pfSurfaceBiome < 3.5) {
    // Cool basalt plates, warm seam shoulders and a restrained luminous core.
    c = mix(c, pfSurfaceDeep, smoothstep(-.45, .4, field) * .9);
    float seam = pfBasaltSeam(p);
    c = mix(c, pfSurfaceLight, (1. - smoothstep(.025, .075, seam)) * .65);
    c = mix(c, pfSurfaceDetail, 1. - smoothstep(.007, .022, seam));
  } else if (pfSurfaceBiome < 4.5) {
    // Moss and fungal growth form overlapping patches with broken margins.
    float colony = sin(p.x * 5.5 + p.z * 2.6 + sin(p.y * 4.3 + p.x * 1.6) * .85) * .42
      + cos(p.z * 5.3 - p.y * 3.1 + p.x * 2.2) * .38
      + sin(p.x * 9.3 + p.y * 5.7 - p.z * 6.1) * .2;
    c = mix(c, pfSurfaceDeep, (1. - smoothstep(-.56, .03, colony)) * .84);
    c = mix(c, pfSurfaceLight, smoothstep(.07, .68, colony) * .84);
    float margin = smoothstep(.35, .8, field) * (1. - smoothstep(.05, .4, abs(colony - .19)));
    c = mix(c, pfSurfaceDetail, margin * .5);
  } else {
    // Angular mineral plates and branching crystalline seams, not luminous cracks.
    float plate = sin(p.x * 6. + p.y * 3.) * cos(p.z * 5. - p.y * 2.);
    c = mix(c, pfSurfaceDeep, (1. - smoothstep(-.35, .1, plate)) * .65);
    c = mix(c, pfSurfaceDetail, smoothstep(.25, .6, plate) * .72);
    float vein = min(abs(p.x + p.y * .65 - p.z * .3
      + abs(p.z + .23) * .55 - abs(p.y - .12) * .4 - .17),
      abs(p.z - p.x * .48 + p.y * .72 + abs(p.x + .12) * .67 - .08));
    // Mineral seams widen into occasional angular deposits and taper elsewhere.
    vein += smoothstep(.12, .48, plate) * .06;
    c = mix(c, pfSurfaceLight, (1. - smoothstep(.012, .045, vein)) * .92);
  }
  return c;
}
`;

/** Apply only to the base planet shell's white vertex-colored standard material.
 * Original vertex colors remain a CPU fallback. Cosmetic replacement shells are
 * deliberately not touched. Damage tint stays in diffuseColor, lighting and
 * flat normals remain Three.js-owned, and the material owns every resource. */
export function configureClassicBiomeSurfaceMaterial(
  material: THREE.MeshStandardMaterial,
  paletteIndex: number,
): void {
  if (material.userData.classicBiomeSurface) return;
  material.userData.classicBiomeSurface = true;
  const biome = ((Math.trunc(paletteIndex) % 6) + 6) % 6;
  const [base, deep, light, detail] = palettes[biome];
  const previousCompile = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    previousCompile.call(this, shader, renderer);
    Object.assign(shader.uniforms, {
      pfSurfaceBiome: { value: biome },
      pfSurfaceBase: { value: base }, pfSurfaceDeep: { value: deep },
      pfSurfaceLight: { value: light }, pfSurfaceDetail: { value: detail },
    });
    shader.vertexShader = `varying vec3 pfSurfacePosition;\n${shader.vertexShader}`
      .replace("#include <begin_vertex>", "#include <begin_vertex>\npfSurfacePosition = position;");
    shader.fragmentShader = surfaceShader + shader.fragmentShader
      .replace("#include <color_fragment>", "diffuseColor.rgb *= pfBiomePaint(normalize(pfSurfacePosition));")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        if (pfSurfaceBiome > 2.5 && pfSurfaceBiome < 3.5) {
          float core = 1. - smoothstep(.006, .018, pfBasaltSeam(normalize(pfSurfacePosition)));
          totalEmissiveRadiance += pfSurfaceDetail * core * .22;
        }`);
  };
  material.customProgramCacheKey = () => `${previousKey}|classic-biome-surface-v4`;
  material.needsUpdate = true;
}

/** Paint existing shell vertices only. No random-stream consumption, new geometry,
 * textures, shader hooks or frame updates. Object-space sampling stays continuous
 * across duplicated triangle vertices and remains attached when the shell deforms.
 * Use a white, vertexColors-enabled material; damage may tint that white normally. */
export function createClassicBiomeSurfaceColors(
  positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  paletteIndex: number,
): THREE.BufferAttribute {
  const biome = ((Math.trunc(paletteIndex) % 6) + 6) % 6;
  const [base, deep, light, detail] = palettes[biome];
  const colors = new Float32Array(positions.count * 3);
  const paint = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const length = Math.hypot(positions.getX(i), positions.getY(i), positions.getZ(i)) || 1;
    const x = positions.getX(i) / length, y = positions.getY(i) / length, z = positions.getZ(i) / length;
    const field = Math.sin(x * 5.3 + Math.sin(z * 3.1)) * .55
      + Math.cos(z * 4.7 - y * 2.2) * .3 + Math.sin(y * 6.1 + x * 2) * .15;
    paint.copy(base);
    if (biome === 0) {
      // Broad grass meadows, cool shaded turf and irregular exposed soil shores.
      paint.lerp(deep, smooth(-.12, -.78, field) * .72);
      paint.lerp(light, smooth(.22, .85, field) * .67);
      const soil = 1 - smooth(.1, .26, Math.abs(field + .13));
      paint.lerp(detail, soil * .78);
    } else if (biome === 1) {
      // Layered sandstone beds bend with the geological mass, not a UV grid.
      const strata = Math.sin(y * 29 + field * 2.1 + Math.sin(x * 4) * .5);
      paint.lerp(deep, smooth(-.12, -.8, strata) * .65);
      paint.lerp(light, smooth(.15, .83, strata) * .63);
      paint.lerp(detail, smooth(.4, .9, field) * .36);
    } else if (biome === 2) {
      const basin = x * .45 + Math.sin(z * 3.4 + y * 2.3) * .44 + Math.cos(x * 5 - y * 4) * .22 - .23;
      const drift = Math.cos(x * 7.4 + z * 4.8 - y * 2.2 + Math.sin(y * 5.1 - z * 4.1)) * .62
        + Math.sin(y * 6.2 + x * 3.7) * .38;
      const driftCover = smooth(.02, .65, drift) * (.45 + smooth(-.7, .04, field) * .55);
      paint.copy(light).lerp(detail, .52 * driftCover).lerp(deep, smooth(-.09, .15, basin));
      paint.lerp(detail, smooth(.35, .75, field) * .25);
    } else if (biome === 3) {
      // Basalt plates and a sparse warm mineral seam: no new hazard or glow.
      paint.lerp(deep, smooth(-.45, .4, field) * .82);
      // A low-frequency branching seam survives the original coarse shell mesh.
      const seamDistance = Math.min(
        Math.abs(x + Math.sin(y * 2.4 + z * 1.7) * .28),
        Math.abs(y + z * .34 + Math.sin(x * 2.5) * .18 + .2),
      );
      const seam = 1 - smooth(.055, .2, seamDistance);
      paint.lerp(light, (1 - smooth(.2, .32, seamDistance)) * .3);
      paint.lerp(detail, seam * .85);
    } else if (biome === 4) {
      const colony = Math.sin(x * 5.5 + z * 2.6 + Math.sin(y * 4.3 + x * 1.6) * .85) * .42
        + Math.cos(z * 5.3 - y * 3.1 + x * 2.2) * .38
        + Math.sin(x * 9.3 + y * 5.7 - z * 6.1) * .2;
      paint.lerp(deep, (1 - smooth(-.56, .03, colony)) * .84);
      paint.lerp(light, smooth(.07, .68, colony) * .84);
      const margin = smooth(.35, .8, field) * (1 - smooth(.05, .4, Math.abs(colony - .19)));
      paint.lerp(detail, margin * .5);
    } else {
      // Large mineral fields with pale crystalline veins supporting existing gems.
      paint.lerp(deep, smooth(-.45, .5, field) * .8);
      const vein = Math.abs(Math.sin(x * 7 + y * 4 + Math.sin(z * 4)));
      paint.lerp(light, (1 - smooth(.04, .25, vein)) * .77);
      paint.lerp(detail, smooth(.35, .8, -field) * .65);
    }
    paint.toArray(colors, i * 3);
  }
  return new THREE.BufferAttribute(colors, 3);
}
