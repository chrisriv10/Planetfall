import { describe, expect, it } from "vitest";
import { pgObjectiveLabelOpacity } from "./pg-mode-art";

describe("PlanetGun world pennants", () => {
  it.each([[960,600], [1280,800], [1600,900]])("protects the lower HUD at %i x %i", (w,h) => {
    const opacity = (x:number,y:number,d=6) => pgObjectiveLabelOpacity(w,h,x,y,80,d);
    expect(opacity(w-225,h-90)).toBe(0);
    expect(opacity(245,h-95)).toBe(0);
    expect(opacity(w-225,h-165)).toBeGreaterThan(0);
    expect(opacity(w-225,h-165)).toBeLessThan(1);
    expect(opacity(w/2,h-90)).toBe(1);
    expect(opacity(w-90,h/2)).toBe(1);
    expect(opacity(w/2,h/2,1.5)).toBe(0);
    expect(opacity(w/2,h/2,2.8)).toBeGreaterThan(0);
    expect(opacity(w/2,h/2,2.8)).toBeLessThan(1);
  });
});
