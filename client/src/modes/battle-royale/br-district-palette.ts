import * as THREE from "three";

const PALETTES = [
  { id: "nexus", source: "#70f5ff", shell: "#609fa9" },
  { id: "nova", source: "#ff6bba", shell: "#b27b9b" },
  { id: "dock", source: "#ffb347", shell: "#b5936b" },
  { id: "reactor", source: "#ffd84d", shell: "#b0a45e" },
  { id: "academy", source: "#a88cff", shell: "#9183b5" },
  { id: "farm", source: "#63ef8b", shell: "#6eaa84" },
  { id: "salvage", source: "#ff795f", shell: "#b67c70" },
  { id: "industrial", source: "#65b8ff", shell: "#728fab" },
] as const;
const hues = PALETTES.map(p => new THREE.Color(p.source).getHSL({ h: 0, s: 0, l: 0 }).h);

export const BR_COLONY_DECK_COLOR = "#243747";

/** Quantize authored district colors into eight readable ceramic-paint families.
 * Close variations share materials; shell/facade tints never create textures.
 */
export function brDistrictPalette(color: THREE.ColorRepresentation): {
  id: typeof PALETTES[number]["id"]; shell: THREE.Color; facade: THREE.Color;
} {
  const hue = new THREE.Color(color).getHSL({ h: 0, s: 0, l: 0 }).h;
  const distance = (h: number) => Math.min(Math.abs(h - hue), 1 - Math.abs(h - hue));
  let index = 0;
  for (let i = 1; i < hues.length; i++) if (distance(hues[i]) < distance(hues[index])) index = i;
  const palette = PALETTES[index], shell = new THREE.Color(palette.shell);
  // Pale face panels and colored structural shells stay distinct in shadow.
  // Keep chroma in the paint itself rather than depending on luminous trim.
  return { id: palette.id, shell, facade: shell.clone().lerp(new THREE.Color("#dbe2df"), .24) };
}
