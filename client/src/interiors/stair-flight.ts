import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { BrMapBlock } from "@planetfall/shared";

/** Decorative installed flight. All measurements use the source ramp's centreline. */
export function stairFlight(block: BrMapBlock, industrial: boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = block.id + " / flight";
  root.position.copy(block.position);
  const angle = block.rotation?.x ?? 0;
  const { x: width, y: thickness, z: length } = block.size;
  const run = length * Math.cos(angle), rise = length * Math.sin(angle);
  if (rise <= 0 || run <= 0) return root;

  const stacked = block.id.endsWith("-stairs-2");
  const head = -run / 2;
  const axis = (z: number) => -z * rise / run;
  // BR ground floors are .36 thick above datum, intermediate slabs straddle it.
  const bottom = -rise / 2 + (stacked ? .175 : .36), top = rise / 2 + .175;
  // The raw ramp extends below the finished slab. End every member at the
  // first exposed riser, including the rail shoes, rather than at the buried toe.
  const toe = Math.min(run / 2, (thickness / (2 * Math.cos(angle)) - bottom) * run / rise);
  const steel = industrial ? 0x344762 : 0x463958;
  const shadow = 0x202839, rail = industrial ? 0xffa138 : 0xf8bc7a;
  const deck = industrial ? 0x849cb0 : 0xbe9395;
  const trim = industrial ? 0xc5daeb : 0xffe1be;
  const marker = industrial ? 0x85f5ff : 0xffcd91;
  const pieces = new Map<number, THREE.BufferGeometry[]>();
  function part(color: number, geometry: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0) {
    geometry.rotateX(rx).translate(x, y, z);
    if (!pieces.has(color)) pieces.set(color, []);
    pieces.get(color)!.push(geometry);
  }
  function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0) {
    part(color, new THREE.BoxGeometry(w, h, d), x, y, z, rx);
  }
  function tube(color: number, x: number, y0: number, z0: number, y1: number, z1: number, radius: number) {
    const h = Math.hypot(y1 - y0, z1 - z0);
    part(color, new THREE.CylinderGeometry(radius, radius, h, 10), x, (y0+y1)/2, (z0+z1)/2,
      Math.atan2(z1-z0, y1-y0));
  }

  // Start where the inclined surface emerges from the lower slab. The uppermost
  // tread abuts the landing instead of continuing into the turn at the top.
  const start = toe;
  const steps = Math.ceil((top - bottom) / .216);
  const depth = (start - head) / steps, height = (top - bottom) / steps;
  for (let i = 0; i < steps; i++) {
    const edge = start - i * depth, z = edge - depth / 2;
    const y = bottom + height * (i + 1) + .014;
    box(steel, 0, y - height / 2 - .012, z, width, height, depth);
    box(deck, 0, y - .027, z, width + .018, .054, depth - .009);
    box(i % 5 === 0 || i === steps - 1 ? rail : trim, 0, y - .025, edge - .028, width, .065, .082);
    for (const side of [-1, 1]) {
      box(shadow, side * (width / 2 - .24), y - .025, edge + .014, .264, .066, .009);
      box(marker, side * (width / 2 - .24), y - .021, edge + .021, .18, .034, .009);
    }
  }

  // Side beams occupy the .35 m margin between the authored ramp and the opening.
  const railX = width / 2 + .10;
  const bays = 4 * Math.ceil(length / 8);
  const bay = (toe - head) / bays;
  const grip = 1.397;
  // Plumb cuts at each end of a sloping beam. The last section bears on
  // the shoe instead of leaving a long triangular sliver through the slab.
  function beam(color:number,x:number,w:number,lower:number,upper:number){
    const section = new THREE.Shape();
    section.moveTo(head,axis(head)+upper);
    section.lineTo(toe,bottom+upper);
    section.lineTo(toe,bottom+.012);
    const contact = Math.min(toe, -(bottom+.012-lower)*run/rise);
    section.lineTo(contact,bottom+.012);
    section.lineTo(head,axis(head)+lower);
    section.closePath();
    const shape = new THREE.ExtrudeGeometry(section,{depth:w,bevelEnabled:false});
    shape.rotateY(-Math.PI/2);
    part(color,shape,x+w/2,0,0);
  }
  for (let i = 1; i < bays; i++) {
    const z = toe - i * bay;
    if(axis(z)-.34>bottom) box(shadow, 0, axis(z) - .266, z, 2 * railX, .145, .177);
  }

  for (const side of [-1, 1]) {
    const x = side * railX;
    beam(steel,x,.256,-.33,.305);
    const railLength = Math.hypot(toe-head,axis(head)-bottom);
    const railAngle = Math.atan2(axis(head)-bottom,toe-head);
    box(trim,x,(axis(head)+bottom)/2+.27,(head+toe)/2,.265,.064,railLength,railAngle);

    // Four bearing points. On stacked flights the previous stringers are the
    // bearings, leaving the entire lower stair and the headroom above it clear.
    for (const z of [-run / 4, run / 4]) {
      const foot = stacked ? axis(z) - rise + .248 : bottom;
      const cap = axis(z) - .224;
      box(shadow, x, foot + .064, z, .32, .13, .42);
      box(steel, x, (foot + cap) / 2, z, .247, cap - foot, .283);
      box(rail, x, foot + .194, z, .264, .084, .304);
      box(steel, x, cap - .036, z, .32, .154, .42, angle);
      if (cap - foot > .95) {
        for (const dz of [-.46, .46]) tube(steel, x, cap - .666, z, axis(z + dz) - .244, z + dz, .068);
      }
    }

    // A continuous grip and a separate knee rail are tied into the web at each upright.
    // Guard the long sides of the deck opening, leaving both landings open.
    const edge = side * (width / 2 + .45);
    for (const h of [.6,1.18]) tube(h===.6?steel:rail,edge,top+h,head+.26,top+h,run/2-.26,.05);
    for(let k=0;k<=bays;k++){
      const z=head+.26+(run-.52)*k/bays;
      box(steel,edge,top+.59,z,.10,1.18,.10);
    }
    tube(rail, x, axis(toe) + grip, toe, axis(head) + grip, head, .064);
    tube(steel, x, axis(toe) + .818, toe, axis(head) + .818, head, .042);
    for (let i = 0; i <= bays; i++) {
      const z = toe - i * bay, y = axis(z);
      box(steel, x, y + .786, z, .103, 1.213, .112);
      box(rail, x, y + .361, z, .172, .167, .178);
      box(shadow, x, y + grip - .066, z, .141, .104, .146);
      if (i < bays) {
        const low = i % 2 ? z : z - bay, high = i % 2 ? z - bay : z;
        tube(steel, x, axis(low) + .364, low, axis(high) + 1.32, high, .032);
      }
    }
    // Bolted shoes transfer the end loads into the two actual slabs. Round
    // returns close the grips at the end posts, wholly inside the flight.
    for (const z of [toe, head]) {
      const y = z === toe ? bottom : top;
      box(shadow, x, y + .0465, z, .317, .093, .396);
      box(steel, x, y + .141, z, .193, .202, .197);
      for (const dz of [-.146, .146]) {
        part(trim, new THREE.CylinderGeometry(.031, .031, .036, 6), x, y + .095, z + dz);
      }
      part(rail, new THREE.SphereGeometry(.068, 10, 6), x, axis(z) + grip, z);
    }
  }

  // Clip the foot of each post against the finished floor. Long beams have
  // their own profile above, so this affects only the mounting hardware.
  for (const geometries of pieces.values()) for (const geometry of geometries) {
    const pos = geometry.getAttribute("position");
    for (let i=0;i<pos.count;i++) if(pos.getY(i)<bottom) pos.setY(i,bottom);
  }

  // Keep long multi-storey flights to a single draw per finish.
  for (const [color, geometries] of pieces) {
    const nonIndexed = geometries.map(g=>g.index ? g.toNonIndexed() : g);
    const geometry = mergeGeometries(nonIndexed);
    for(const part of new Set([...geometries,...nonIndexed])) part.dispose();
    const material = new THREE.MeshStandardMaterial({
      color, roughness: .73, metalness: .095, emissive: color, emissiveIntensity: color === marker ? .74 : .094,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
