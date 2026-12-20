import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { configureClassicBiomeSurfaceMaterial, createClassicBiomeSurfaceColors } from "./classic-biome-surface";

describe("Classic biome shell paint", () => {
  it("shares one bounded shader across biomes without changing shell material properties", () => {
    const keys = new Set<string>();
    for (let biome = 0; biome < 6; biome++) {
      const material = new THREE.MeshStandardMaterial({
        color: 0xffffff, vertexColors: true, flatShading: true, roughness: .86,
      });
      configureClassicBiomeSurfaceMaterial(material, biome);
      keys.add(material.customProgramCacheKey());
      const shader = {
        uniforms: {} as Record<string, { value: unknown }>,
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      };
      material.onBeforeCompile(shader as Parameters<THREE.MeshStandardMaterial["onBeforeCompile"]>[0], {} as THREE.WebGLRenderer);
      expect(shader.uniforms.pfSurfaceBiome.value).toBe(biome);
      expect(shader.vertexShader).toContain("pfSurfacePosition = position;");
      expect(shader.fragmentShader).toContain("diffuseColor.rgb *= pfBiomePaint");
      expect(shader.fragmentShader).toContain("#include <normal_fragment_begin>");
      expect(shader.fragmentShader).toContain("#include <lights_fragment_begin>");
      expect(shader.fragmentShader.match(/sampler2D/g)?.length ?? 0)
        .toBe(THREE.ShaderLib.standard.fragmentShader.match(/sampler2D/g)?.length ?? 0);
      expect(material.flatShading).toBe(true);
      expect(material.vertexColors).toBe(true);
      expect(material.color.getHex()).toBe(0xffffff);
      expect(material.map).toBeNull();
      expect(material.roughness).toBe(.86);
      const version = material.version;
      configureClassicBiomeSurfaceMaterial(material, biome);
      expect(material.version).toBe(version);
      material.dispose();
    }
    expect(keys.size).toBe(1);
  });

  it("preserves an earlier material hook and its cache identity", () => {
    const material = new THREE.MeshStandardMaterial();
    material.onBeforeCompile = (shader) => { shader.uniforms.existing = { value: 1 }; };
    material.customProgramCacheKey = () => "existing-presentation";
    configureClassicBiomeSurfaceMaterial(material, 0);
    const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: "", fragmentShader: "" };
    material.onBeforeCompile(shader as Parameters<THREE.MeshStandardMaterial["onBeforeCompile"]>[0], {} as THREE.WebGLRenderer);
    expect(shader.uniforms.existing.value).toBe(1);
    expect(material.customProgramCacheKey()).toContain("existing-presentation");
    material.dispose();
  });

  it("preserves shell geometry and supplies bounded colors for each original vertex", () => {
    const geometry = new THREE.IcosahedronGeometry(8, 4);
    const positions = geometry.getAttribute("position");
    const original = Array.from(positions.array);
    for (let biome = 0; biome < 6; biome++) {
      const colors = createClassicBiomeSurfaceColors(positions, biome);
      expect(colors.count).toBe(positions.count);
      expect(Array.from(colors.array).every((v) => Number.isFinite(v) && v >= 0 && v <= 1)).toBe(true);
      expect(Array.from(positions.array)).toEqual(original);
      expect(geometry.index).toBeNull();
      expect(Object.keys(geometry.attributes)).toEqual(["position", "normal", "uv"]);
    }
    geometry.dispose();
  });

  it("paints repeatably with six visibly distinct, region-varied palettes", () => {
    const geometry = new THREE.IcosahedronGeometry(8, 4);
    const positions = geometry.getAttribute("position");
    const signatures: string[] = [];
    for (let biome = 0; biome < 6; biome++) {
      const colors = createClassicBiomeSurfaceColors(positions, biome);
      expect(colors.array).toEqual(createClassicBiomeSurfaceColors(positions, biome + 6).array);
      const luminances = Array.from({ length: colors.count }, (_, i) =>
        colors.getX(i) * .2126 + colors.getY(i) * .7152 + colors.getZ(i) * .0722);
      expect(Math.max(...luminances) - Math.min(...luminances)).toBeGreaterThan(.12);
      signatures.push(Array.from(colors.array).map((v) => v.toFixed(3)).join(","));
    }
    expect(new Set(signatures).size).toBe(6);
    geometry.dispose();
  });

  it("has no duplicate-vertex seams or radius-dependent pattern drift", () => {
    const positions = new THREE.Float32BufferAttribute([1, 2, 2, 1, 2, 2, 2, 4, 4], 3);
    for (let biome = 0; biome < 6; biome++) {
      const colors = createClassicBiomeSurfaceColors(positions, biome);
      expect(Array.from(colors.array.slice(0, 3))).toEqual(Array.from(colors.array.slice(3, 6)));
      expect(Array.from(colors.array.slice(0, 3))).toEqual(Array.from(colors.array.slice(6, 9)));
    }
  });
});
