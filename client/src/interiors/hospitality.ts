import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Piece = "desk" | "sofa" | "seat" | "table" | "planter" | "bed" | "dining" | "stool";

// A broad corner in plan with a much smaller bevel on the lip.
function slabGeometry(width: number, height: number, depth: number, radius: number) {
  const bevel = Math.min(.018, height * .24);
  const w = width / 2 - bevel, d = depth / 2 - bevel, r = radius - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, d - r);
  shape.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, d);
  shape.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -d + r);
  shape.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
  return new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1, curveSegments: 4,
  }).rotateX(-Math.PI / 2).center();
}

/** Interior furniture. Local origin is the centre of the footprint, +Z faces the guest. */
export function hospitalityPiece(kind: Piece, variant = 0): THREE.Group {
  const group = new THREE.Group();
  group.name = 'Hospitality / ' + kind;
  const cool = variant === 1, home = variant === 2, retail = variant === 3;
  const ink = 0x20263f, brass = 0xffbc71, pearl = 0xffebd3;
  const shell = home ? 0x53606e : retail ? 0x344d68 : cool ? 0x215969 : 0x703956;
  const upholstery = home ? 0x859b9a : retail ? 0x3b8fb1 : cool ? 0x379998 : 0xd76578;
  const cushion = home ? 0xbccbb6 : retail ? 0x82c3d0 : cool ? 0x76c9bb : 0xff9489;
  const accent = cool ? 0xffa374 : 0x52c2b3;
  const light = cool ? 0x93fff6 : 0xffda94;
  const screen = 0x80f2f0;
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  function finish(color: number) {
    let material = materials.get(color);
    if (!material) {
      const luminous = color === light || color === screen;
      material = new THREE.MeshStandardMaterial({
        color, roughness: color === brass ? .38 : .68, metalness: color === brass ? .24 : .08,
        emissive: color, emissiveIntensity: luminous ? .8 : .105,
      });
      materials.set(color, material);
    }
    return material;
  }
  function add(color: number, geometry: THREE.BufferGeometry, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geometry, finish(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  function box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, r = .025) {
    return add(color, new RoundedBoxGeometry(w, h, d, 1, r), x, y, z);
  }
  function slab(color: number, x: number, y: number, z: number, w: number, h: number, d: number, r: number) {
    return add(color, slabGeometry(w, h, d, r), x, y, z);
  }
  function lathe(color: number, x: number, y: number, z: number, top: number, base: number, h: number) {
    return add(color, new THREE.CylinderGeometry(top, base, h, 16), x, y, z);
  }
  function planter(x: number, y: number, z: number, size: number) {
    lathe(ink, x, y + .065 * size, z, .37 * size, .34 * size, .13 * size);
    lathe(pearl, x, y + .43 * size, z, .49 * size, .365 * size, .62 * size);
    lathe(brass, x, y + .762 * size, z, .5 * size, .5 * size, .076 * size);
    lathe(ink, x, y + .79 * size, z, .449 * size, .449 * size, .034 * size);
    // Fold each leaf down its central vein. Tall leaves grow upright inside a low spreading crown.
    for (let i = 0; i < 13; i++) {
      const t = i / 12, reach = .47 - .38 * t, h = .32 + .73 * t;
      const blade = new THREE.BufferGeometry();
      blade.setAttribute("position", new THREE.Float32BufferAttribute([
        0, 0, 0, -.132, h * .59, reach * .57, 0, h * .69, reach * .51,
        .132, h * .59, reach * .57, 0, h, reach,
      ], 3));
      blade.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3]);
      blade.computeVertexNormals();
      const leaf = add([0x248572, 0x51cf97, 0x32ab95][i % 3], blade, x, y + .8 * size, z);
      leaf.material.side = THREE.DoubleSide;
      leaf.scale.setScalar(size);
      leaf.rotation.y = i * 2.4;
    }
  }

  if (kind === "desk") {
    // A curved upper counter on a recessed toe kick, with a lower, open-ended return.
    slab(ink, -.6, .105, .26, 3.15, .21, .85, .38);
    slab(brass, -.6, .225, .26, 3.31, .055, .95, .42);
    slab(shell, -.6, .72, .26, 3.38, .95, .98, .45);
    slab(ink, -.6, 1.22, .26, 3.4, .07, .99, .45);
    slab(light, -.6, 1.259, .26, 3.43, .034, 1, .46);
    slab(pearl, -.6, 1.325, .26, 3.6, .11, 1.13, .51);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        box(i === 4 ? brass : upholstery, -.6 + side * (.68 + i * .124), .72, .752, .052, .935, .042);
      }
    }
    // The hotel's comet motif, inlaid directly into the desk face.
    box(brass, -.77, .675, .756, .275, .275, .032).rotation.z = Math.PI / 4;
    for (const offset of [-.072, .072]) {
      box(offset < 0 ? cushion : brass, -.424, .83 + offset, .758, .5, .065, .033).rotation.z = .48;
    }
    slab(ink, 1.99, .08, -.02, .54, .16, 1.28, .24);
    slab(shell, 1.99, .543, -.02, .62, .774, 1.43, .28);
    slab(brass, 1.99, .933, -.02, .63, .05, 1.44, .28);
    slab(pearl, 1.635, 1, -.02, 1.53, .102, 1.61, .3);
    // Staff worktop and drawer bank leave the middle clear for knees.
    slab(ink, -.58, 1, -.45, 3.42, .1, .75, .18);
    slab(ink, -1.87, .475, -.415, .66, .95, .72, .09);
    for (const y of [.28, .68]) {
      box(shell, -1.87, y, -.777, .58, .37, .04);
      box(brass, -1.87, y + .1, -.8, .22, .029, .028);
    }
    slab(brass, -.94, 1.075, -.541, .5, .05, .265, .11);
    box(ink, -.94, 1.268, -.541, .108, .38, .1);
    box(ink, -.94, 1.457, -.541, .747, .416, .088, .043);
    box(0x28526a, -.94, 1.46, -.59, .678, .347, .014);
    box(screen, -.94, 1.457, -.494, .155, .025, .014);
    for (const [x, y, z] of [[.33, 1.38, .35], [1.62, 1.051, .24]]) {
      box(ink, x, y + .052, z, .417, .102, .276);
      box(ink, x, y + .134, z, .47, .055, .339).rotation.x = .39;
      box(screen, x, y + .163, z + .012, .397, .012, .268).rotation.x = .39;
    }
  } else if (kind === "seat" || kind === "sofa") {
    const sofa = kind === "sofa", w = sofa ? 3.4 : 1.45;
    const count = sofa ? (home ? 2 : 3) : 1, pitch = (w - .456) / count;
    slab(ink, 0, .105, 0, w - .28, .21, 1.03, .22);
    slab(home ? shell : retail ? ink : brass, 0, .215, 0, w - .126, .055, 1.18, .205);
    box(shell, 0, .33, 0, w, .212, 1.32, .099);
    box(shell, 0, .834, -.54, w, 1.01, .228, .113);
    box(home || retail ? shell : brass, 0, .493, -.656, w - .23, .041, .008);
    for (const side of [-1, 1]) {
      const arm = side * (w / 2 - .12);
      box(shell, arm, .612, .015, .24, .662, 1.229, .113);
      box(upholstery, arm, .91, .023, .24, .173, 1.225, .085);
    }
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * pitch;
      box(cushion, x, .511, .118, pitch - .014, .207, 1.049, .102);
      box(upholstery, x, .963, -.337, pitch - .008, .825, .273, .132).rotation.x = -.146;
    }
    for (const side of retail ? [] : home ? [1] : sofa ? [-1, 1] : [1]) {
      const pillow = box(side < 0 ? brass : accent, side * (w / 2 - .55), .867, .001, .488, .474, .206, .101);
      pillow.rotation.set(-.34, -.27 * side, -.22 * side);
    }
  } else if (kind === "bed") {
    slab(ink, 0, .101, 0, 1.83, .202, 2.91, .215);
    slab(brass, 0, .217, 0, 2, .049, 3.03, .164);
    box(shell, 0, .337, 0, 2.1, .22, 3.1, .106);
    box(shell, 0, .816, -1.425, 2.1, .972, .25, .109);
    for (const side of [-1, 1]) {
      box(upholstery, side * .485, .951, -1.297, .956, .571, .113, .055);
      box(pearl, side * .48, .801, -.949, .89, .239, .575, .119).rotation.x = .138;
    }
    box(pearl, 0, .57, .106, 2.025, .285, 2.806, .135);
    box(cushion, 0, .703, .505, 2.075, .129, 2.035, .062);
    box(pearl, 0, .773, -.383, 2.079, .079, .285, .039);
    box(shell, 0, .765, 1.104, 2.085, .067, .519, .033);
    for (const z of [.908, 1.3]) box(brass, 0, .798, z, 2.032, .009, .029);
  } else if (kind === "stool") {
    lathe(ink, 0, .054, 0, .301, .351, .108);
    lathe(shell, 0, .275, 0, .38, .287, .35);
    lathe(brass, 0, .45, 0, .397, .38, .062);
    slab(upholstery, 0, .551, 0, .85, .198, .85, .415);
  } else if (kind === "planter") {
    planter(0, 0, 0, 1);
  } else {
    const dining = kind === "dining", w = dining ? 2.2 : 1.7, d = dining ? 1.25 : .92;
    const h = dining ? 1.02 : .57;
    slab(ink, 0, .049, 0, w * .637, .098, d * .694, d * .31);
    slab(shell, 0, (h - .054) / 2, 0, w * .438, h - .208, d * .455, d * .207);
    slab(brass, 0, h - .123, 0, w - .093, .061, d - .093, d * .41);
    slab(pearl, 0, h - .05, 0, w, .1, d, d * .46);
    planter(dining ? 0 : .36, h, 0, dining ? .245 : .192);
    if (!dining) {
      box(shell, -.284, h + .028, .012, .49, .056, .334).rotation.y = -.13;
      box(accent, -.271, h + .081, .013, .424, .052, .322).rotation.y = .11;
    }
  }
  return group;
}
