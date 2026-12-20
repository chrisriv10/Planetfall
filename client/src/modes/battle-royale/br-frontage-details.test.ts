import { BR_STRUCTURES } from "@planetfall/shared";
import { describe, expect, it } from "vitest";
import { buildDistantFacadeParts, buildFacadeParts } from "./br-facades";

const structure = (id: string) => BR_STRUCTURES.find(s => s.id === id)!;

describe("street-facing architecture", () => {
  it("keeps both utility intake banks between the planted sill and clerestory", () => {
    const utility = structure("central-heights-3");
    const face = buildFacadeParts(utility).filter(p => p.face === "east");
    const vents = face.filter(p => p.finish === "metal" && p.scale.y === 2.48);
    expect(vents).toHaveLength(2);
    const bottom = Math.max(...face.filter(p => p.finish === "foliage").map(p => p.position.y + p.scale.y / 2));
    const top = Math.min(...face.filter(p => p.finish === "glass" || p.finish === "lit").map(p => p.position.y - p.scale.y / 2));
    for (const vent of vents) {
      expect(vent.position.y - vent.scale.y / 2).toBeGreaterThan(bottom);
      expect(vent.position.y + vent.scale.y / 2).toBeLessThan(top);
      expect(face.filter(p => p.position.z === vent.position.z && p.scale.y === .135)).toHaveLength(5);
    }
  });

  it("splits the two end displays without widening the market glazing or adding a floor", () => {
    const market = structure("nova-market");
    const panes = buildFacadeParts(market).filter(p => p.face === "north" && ["glass", "lit"].includes(p.finish));
    expect(panes.filter(p => p.finish === "lit")).toHaveLength(2);
    expect(panes.filter(p => p.finish === "glass")).toHaveLength(3);
    const reference = buildDistantFacadeParts({ ...market, id: "generic-shop" }).filter(p => p.face === "north");
    const distant = buildDistantFacadeParts(market).filter(p => p.face === "north");
    expect(distant).toHaveLength(1);
    expect(distant[0].position.x).toBeCloseTo(reference[0].position.x);
    expect(distant[0].scale.x).toBeCloseTo(reference[0].scale.x);
    expect(panes.every(p => p.position.y === distant[0].position.y)).toBe(true);
  });

  it("fits the transit diagram completely between the apron-facing window rows", () => {
    const terminal = structure("south-terminal-1");
    const west = buildFacadeParts(terminal).filter(p => p.face === "west");
    const band = west.find(p => p.finish === "frame" && p.scale.y === 1.6)!;
    expect(west.filter(p => p.finish === "metal" && p.position.y === band.position.y)).toHaveLength(3);
    const panes = west.filter(p => p.finish === "glass" || p.finish === "lit");
    expect(panes.filter(p => p.finish === "lit")).toHaveLength(2);
    for (const pane of panes) {
      expect(Math.abs(pane.position.y - band.position.y)).toBeGreaterThan((pane.scale.y + band.scale.y) / 2);
    }
  });
});
