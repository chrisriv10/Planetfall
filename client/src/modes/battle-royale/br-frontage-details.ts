import type { FacadeFinish } from "./br-facades";

type Add = (finish: FacadeFinish, center: number, y: number, width: number, height: number,
  offset: number, thickness: number) => void;

/** A pair of intake banks below the high strip windows. Asymmetric widths
 * leave a narrow instrument bay between them. The grilles replace the three
 * generic service slits, and stay above the existing planted sill. */
export function addUtilityIntakes(add: Add, length: number): void {
  const width = length - 1.2;
  const split = width * .08;
  for (const [start, end] of [[-width / 2, split - .65], [split + .65, width / 2]]) {
    const w = end - start, center = (start + end) / 2;
    add("metal", center, 3.57, w, 2.48, .51, .13);
    add("frame", center, 3.57, w - .22, 2.26, .59, .1);
    for (let i = -2; i <= 2; i++) {
      add("metal", center, 3.57 + i * .41, w - .43, .135, .675, .12);
    }
    add("frame", center, 3.57, .11, 2.24, .72, .09);
  }
  add("frame", split, 3.57, .98, 2.48, .52, .17);
  add("metal", split, 3.23, .78, 1.57, .63, .075);
  add("accent", split, 4.4, .57, .13, .625, .065);
}

/** The north market wall has two illuminated end showcases and a quiet
 * central pane. Split the glazing inside its original frame, retaining both
 * outside edges and the same continuous silhouette at distant LOD. */
export function addMarketDisplay(add: Add, center: number, y: number, width: number, height: number, side: -1 | 1): void {
  const display = width * .43;
  const divider = center + side * (width / 2 - display);
  const rack = divider + side * display / 2;
  add("lit", rack + side * .025, y, display - .05, height, .605, .06);
  add("glass", divider - side * ((width - display) / 2 + .025), y, width - display - .05, height, .605, .06);
  add("frame", divider, y, .1, height, .62, .14);
  // Two staggered rows of boxed goods on shallow display rails. The glass
  // remains visible between rows, with clear reflections up to the header.
  for (let row = 0; row < 2; row++) {
    const shelf = y - height / 2 + .28 + row * .82;
    add("frame", rack, shelf, display - .12, .09, .68, .1);
    const units = row === 0 ? 3 : 2;
    const pitch = (display - .4) / units;
    for (let i = 0; i < units; i++) {
      const h = i === row ? .48 : .33;
      add(i === row ? "panel" : "metal", rack + side * (i - (units - 1) / 2) * pitch,
        shelf + .045 + h / 2, pitch - .11, h, .666, .062);
    }
  }
}

/** Readable from across the apron. An interchange and two smaller stops
 * flank the transfer line, on the opaque spandrel between the two floors. */
export function addTerminalRoute(add: Add, length: number, floor: number): void {
  const y = floor * 1.04;
  add("frame", 0, y, length, 1.6, .57, .25);
  add("metal", 0, y + .72, length, .11, .71, .12);
  add("accent", 0, y, length - 1, .16, .72, .065);
  for (const side of [-1, 0, 1]) {
    const stop = side * length / 3;
    const width = side === 0 ? 1.04 : .66;
    add("metal", stop, y, width, width, .775, .08);
    add("frame", stop, y, width - .24, width - .24, .835, .065);
    if (side === 0) add("accent", stop, y, .47, .47, .89, .06);
  }
}
