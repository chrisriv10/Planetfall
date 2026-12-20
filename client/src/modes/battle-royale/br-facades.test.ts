import { describe, expect, it } from "vitest";
import { BR_STRUCTURES } from "@planetfall/shared";
import { buildFacadeParts, buildDistantFacadeParts, buildExteriorServiceParts, buildStorefrontFrameParts } from "./br-facades";

describe("BR architectural skin", () => {
  it("articulates residential wall fields and keeps district LEDs bounded to one corner per section", () => {
    for (const structure of BR_STRUCTURES.filter(s => ["apartment", "hotel", "mall"].includes(s.archetype))) {
      const parts = buildFacadeParts(structure);
      for (const face of ["north", "south", "east", "west"] as const) {
        const along = face === "north" || face === "south" ? "x" : "z";
        const sectionCount = structure.enterable && face === structure.entrance ? 2 : 1;
        const returns = parts.filter(p => p.face === face && p.finish === "accent" && p.scale[along] === .14);
        expect(returns, structure.id).toHaveLength(sectionCount);
        for (const light of returns) {
          expect(light.scale.y).toBeLessThanOrEqual(1.4);
          expect(light.position.y + light.scale.y / 2).toBeLessThan(structure.size.y);
          if (sectionCount === 2) expect(Math.abs(light.position[along] - structure.position[along]) - light.scale[along] / 2).toBeGreaterThan(2.4);
        }
        const podium = parts.filter(p => p.face === face && p.finish === "metal" && p.scale.y > 1 && p.position.y < structure.size.y * .25);
        expect(podium.length, structure.id).toBeGreaterThanOrEqual(sectionCount);
      }
    }
  });
  it("replaces storefront bars with two shallow full-height pane-edge uprights", () => {
    for (const s of BR_STRUCTURES) {
      const frames = buildStorefrontFrameParts(s);
      if (!["shop", "transit"].includes(s.archetype) || !s.enterable) { expect(frames).toEqual([]); continue; }
      expect(frames).toHaveLength(2);
      const along = s.entrance === "north" || s.entrance === "south" ? "x" : "z";
      const normal = along === "x" ? "z" : "x";
      const panes = buildFacadeParts(s).filter(p => p.face === s.entrance && (p.finish === "glass" || p.finish === "lit"));
      for (const frame of frames) {
        expect(frame.scale[normal]).toBe(.12);
        expect(frame.scale[along]).toBe(.18);
        expect(Math.abs(frame.position[along] - s.position[along]) - frame.scale[along] / 2).toBeGreaterThan(2.4);
        expect(Math.abs(frame.position[along] - s.position[along]) + frame.scale[along] / 2).toBeLessThan(s.size[along] / 2);
        for (const pane of panes) expect(Math.abs(frame.position[along] - pane.position[along]) + 1e-8)
          .toBeGreaterThanOrEqual((frame.scale[along] + pane.scale[along]) / 2);
        expect(frame.position.y - frame.scale.y / 2).toBeCloseTo(Math.min(...panes.map(p => p.position.y - p.scale.y / 2)) - .13);
        expect(frame.position.y + frame.scale.y / 2).toBeCloseTo(Math.max(...panes.map(p => p.position.y + p.scale.y / 2)) + .13);
      }
    }
  });
  it("distinguishes functional facade proportions without inventing shop floors", () => {
    const source = BR_STRUCTURES.find(s => s.id === "transfer-yard-shop")!;
    const panes = (archetype: typeof source.archetype) => buildFacadeParts({ ...source, archetype })
      .filter(p => p.finish === "glass" || p.finish === "lit");
    for (const archetype of ["shop", "transit", "lab", "academy", "office", "utility", "industrial"] as const) {
      expect(panes(archetype).length).toBeGreaterThan(0);
      expect(new Set(panes(archetype).map(p => p.position.y)).size).toBe(1);
    }
    expect(panes("shop")[0].scale.y).toBe(3.15);
    expect(panes("transit")[0].scale.y).toBe(3.15);
    for (const archetype of ["lab", "academy"] as const) for (const pane of panes(archetype)) {
      const axis = pane.face === "north" || pane.face === "south" ? "x" : "z";
      expect(pane.scale.y).toBe(1.25);
      expect(pane.scale[axis]).toBeGreaterThan(pane.scale.y);
    }
    for (const pane of panes("office")) {
      const axis = pane.face === "north" || pane.face === "south" ? "x" : "z";
      expect(pane.scale[axis]).toBeLessThanOrEqual(1.65);
      expect(pane.scale.y).toBeGreaterThan(pane.scale[axis]);
    }
    for (const archetype of ["utility", "industrial"] as const) for (const pane of panes(archetype)) {
      expect(pane.scale.y).toBe(.95);
      expect(pane.position.y - pane.scale.y / 2).toBeGreaterThan(source.size.y * .6);
    }
  });
  it("preserves floor spacing, shallow supported envelopes and full functional door clearances", () => {
    const targets = BR_STRUCTURES.filter(s => ["shop", "transit", "lab", "academy", "office", "utility", "industrial"].includes(s.archetype));
    const before = JSON.stringify(targets);
    for (const structure of targets) {
      const parts = buildFacadeParts(structure);
      const panes = parts.filter(p => p.finish === "glass" || p.finish === "lit");
      if (["shop", "transit", "lab", "academy", "office"].includes(structure.archetype))
        expect(new Set(panes.map(p => p.position.y)).size).toBe(structure.floors);
      for (const part of parts) {
        const axis = part.face === "north" || part.face === "south" ? "x" : "z";
        const normal = axis === "x" ? "z" : "x";
        expect(Math.abs(part.position[axis] - structure.position[axis]) + part.scale[axis] / 2).toBeLessThanOrEqual(structure.size[axis] / 2 + 1e-8);
        expect(Math.abs(part.position[normal] - structure.position[normal]) + part.scale[normal] / 2).toBeLessThanOrEqual(structure.size[normal] / 2 + 1.12);
        expect(part.position.y - part.scale.y / 2).toBeGreaterThanOrEqual(0);
        expect(part.position.y + part.scale.y / 2).toBeLessThanOrEqual(structure.size.y + .04);
        if (structure.enterable && part.face === structure.entrance)
          expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThanOrEqual(2.4 - 1e-8);
      }
    }
    expect(JSON.stringify(targets)).toBe(before);
  });
  it("replaces the old repeated grids within the existing representative part budgets", () => {
    for (const [id, oldCount] of [["transfer-yard-shop", 140], ["transfer-yard-office", 180],
      ["transfer-yard-utility", 62], ["civic-frontage-clinic", 145]] as const) {
      const parts = buildFacadeParts(BR_STRUCTURES.find(s => s.id === id)!);
      expect(parts.length).toBeLessThan(oldCount);
      expect(parts.every(p => ["panel", "frame", "glass", "lit", "accent", "foliage", "metal"].includes(p.finish))).toBe(true);
    }
  });
  it("gives residences room-sized shaded windows rather than tower curtain glazing", () => {
    const apartment = BR_STRUCTURES.find(s => s.archetype === "apartment")!;
    const panes = buildFacadeParts(apartment).filter(p => p.finish === "glass" || p.finish === "lit");
    const towerPanes = buildFacadeParts({ ...apartment, archetype: "tower" }).filter(p => p.finish === "glass" || p.finish === "lit");
    expect(panes.length).toBeGreaterThan(0);
    expect(Math.max(...panes.map(p=>p.scale.y))).toBeLessThan(Math.max(...towerPanes.map(p=>p.scale.y)));
    for (const pane of panes) {
      expect(pane.scale.y).toBeLessThanOrEqual(2.35);
      const axis = pane.face === "north" || pane.face === "south" ? "x" : "z";
      expect(pane.scale[axis]).toBeLessThanOrEqual(2.65);
      expect(buildFacadeParts(apartment).some(p=>p.finish === "panel" && p.face === pane.face && p.position[axis] === pane.position[axis] && p.position.y > pane.position.y && p.scale.y === .18)).toBe(true);
    }
  });
  it("gives cargo halls high glazing and solid lower wall cassettes", () => {
    for (const structure of BR_STRUCTURES.filter(s => ["warehouse", "hangar"].includes(s.archetype) || s.id === "thruster-foundry")) {
      const parts = buildFacadeParts(structure);
      const glass = parts.filter(p => p.finish === "glass" || p.finish === "lit");
      const cladding = parts.filter(p => p.finish === "metal");
      expect(glass.length).toBeGreaterThan(0);
      expect(cladding.length).toBeGreaterThan(0);
      expect(new Set(glass.map(p => p.position.y)).size).toBe(1);
      for (const pane of glass) expect(pane.position.y - pane.scale.y / 2).toBeGreaterThan(structure.size.y * .7);
      for (const panel of cladding) expect(panel.position.y + panel.scale.y / 2).toBeLessThan(structure.size.y * .65);
    }
  });
  it("keeps street planting low and out of entrances", () => {
    let plants = 0;
    for (const structure of BR_STRUCTURES) for (const part of buildFacadeParts(structure).filter(p => p.finish === "foliage")) {
      plants++;
      expect(part.position.y + part.scale.y / 2).toBeLessThan(1);
      expect(structure.style).toBe("city");
      const axis = part.face === "north" || part.face === "south" ? "x" : "z";
      if (structure.enterable && part.face === structure.entrance)
        expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThan(2.4);
    }
    expect(plants).toBeGreaterThan(50);
  });
  it("mounts service architecture outside rooms without blocking an entrance", () => {
    let checked = 0;
    for (const structure of BR_STRUCTURES) for (const part of buildExteriorServiceParts(structure)) {
      checked++;
      const axis = part.face === "north" || part.face === "south" ? "z" : "x";
      expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThan(structure.size[axis] / 2 + .325);
      expect(part.face).not.toBe(structure.entrance);
      expect(part.scale[axis]).toBeLessThanOrEqual(.55);
      expect(part.position.y - part.scale.y / 2).toBeGreaterThan(0);
      expect(part.position.y + part.scale.y / 2).toBeLessThan(structure.size.y);
    }
    expect(checked).toBeGreaterThan(100);
  });
  it("keeps every facade layer outside its authoritative wall", () => {
    for (const structure of BR_STRUCTURES) for (const part of buildFacadeParts(structure)) {
      const ns = part.face === "north" || part.face === "south";
      const axis = ns ? "z" : "x";
      const near = Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2;
      expect(near).toBeGreaterThan(structure.size[axis] / 2 + .325);
      for (const value of Object.values(part.scale)) expect(value).toBeGreaterThan(0);
      for (const value of Object.values(part.position)) expect(Number.isFinite(value)).toBe(true);
    }
  });
  it("never spans an open entrance, including east/west storefronts", () => {
    for (const structure of BR_STRUCTURES.filter(s => s.enterable)) {
      const axis = structure.entrance === "north" || structure.entrance === "south" ? "x" : "z";
      for (const part of buildFacadeParts(structure).filter(p => p.face === structure.entrance)) {
        expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThanOrEqual(2.39);
      }
    }
  });
  it("gives towers and industrial buildings different window proportions", () => {
    const tower = BR_STRUCTURES.find(s => s.archetype === "tower")!;
    const factory = { ...tower, archetype: "industrial" as const };
    const windows = (s: typeof tower) => buildFacadeParts(s).filter(p => p.finish === "glass");
    expect(windows(tower)[0].scale.y).toBeGreaterThan(windows(factory)[0].scale.y);
  });
  it("breaks tall residential and tower facades into shallow stacked masses", () => {
    const tall = BR_STRUCTURES.filter(s => ["tower", "hotel", "apartment"].includes(s.archetype) && s.size.y >= 18 && s.id !== "thruster-foundry");
    expect(tall.length).toBeGreaterThan(0);
    for (const structure of tall) {
      const parts = buildFacadeParts(structure);
      for (const face of ["north", "south", "east", "west"] as const) {
        const axis = face === "north" || face === "south" ? "x" : "z";
        const belts = parts.filter(p => p.face === face && p.finish === "frame" && p.scale.y === .24);
        const fins = parts.filter(p => p.face === face && p.finish === "metal" && p.scale[axis] === .28 && p.scale.y > structure.size.y * .65);
        expect(belts).toHaveLength(structure.enterable && face === structure.entrance ? 4 : 2);
        expect(fins).toHaveLength(structure.enterable && face === structure.entrance ? 4 : 2);
        for (const part of [...belts, ...fins]) {
          const normal = axis === "x" ? "z" : "x";
          const near = Math.abs(part.position[normal] - structure.position[normal]) - part.scale[normal] / 2;
          expect(near).toBeGreaterThan(structure.size[normal] / 2 + .325);
          if (structure.enterable && face === structure.entrance)
            expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThanOrEqual(2.39);
        }
      }
    }
  });
  it("reduces distant glazing without bridging door openings", () => {
    for (const structure of BR_STRUCTURES) {
      const near = buildFacadeParts(structure).filter(p => p.finish === "glass" || p.finish === "lit");
      const far = buildDistantFacadeParts(structure);
      expect(far.length).toBeLessThanOrEqual(near.length);
      expect(far.length).toBeGreaterThan(0);
      const axis = structure.entrance === "north" || structure.entrance === "south" ? "x" : "z";
      for (const part of far) {
        expect(Object.values(part.scale).every(v => v > 0 && Number.isFinite(v))).toBe(true);
        if (structure.enterable && part.face === structure.entrance) {
          expect(Math.abs(part.position[axis] - structure.position[axis]) - part.scale[axis] / 2).toBeGreaterThan(2.4);
        }
      }
    }
  });
});
