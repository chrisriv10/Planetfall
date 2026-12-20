import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type BiomeMaterials = { prop: THREE.Material; rock: THREE.Material; glow: THREE.Material; pale: THREE.Material };

/** Two static meshes per existing distant world, with baked sunlight and broad
 * cloud bands. Normal depth testing keeps the backdrop behind arena geometry.
 * The containing scene owns both geometries and materials. */
export function createClassicDistantWorld(position: THREE.Vector3, color: THREE.ColorRepresentation, radius: number): THREE.Group {
  const group = new THREE.Group();
  group.name = "classic-distant-world";
  group.position.copy(position);
  const geometry = new THREE.IcosahedronGeometry(radius, 2);
  const vertices = geometry.getAttribute("position");
  const colors = new Float32Array(vertices.count * 3);
  const sunlight = new THREE.Vector3(-.7, .55, .45).normalize();
  const direction = new THREE.Vector3();
  const paint = new THREE.Color(color);
  const shadow = new THREE.Color("#11162f");
  const shaded = new THREE.Color();
  for (let i = 0; i < vertices.count; i += 3) {
    // A single value per triangle preserves the game's low-poly facets.
    direction.set(0, 0, 0);
    for (let corner = 0; corner < 3; corner++) {
      direction.x += vertices.getX(i + corner);
      direction.y += vertices.getY(i + corner);
      direction.z += vertices.getZ(i + corner);
    }
    direction.normalize();
    const light = Math.max(0, direction.dot(sunlight));
    const band = .92 + .08 * Math.cos((direction.y + direction.x * .15) * 14);
    shaded.copy(shadow).lerp(paint, (.025 + light * .19) * band);
    for (let corner = 0; corner < 3; corner++) shaded.toArray(colors, (i + corner) * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const world = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  world.name = "distant-world-surface";
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.045, 16, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .045, side: THREE.BackSide, depthTest: true, depthWrite: false, fog: false }),
  );
  halo.name = "distant-world-atmosphere";
  group.add(world, halo);
  return group;
}

function piece(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** Batch static decoration by material; caller retains material ownership. */
function batch(parent: THREE.Object3D, parts: THREE.Mesh[], name: string): void {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const part of parts) {
    part.updateMatrix();
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geometry.applyMatrix4(part.matrix);
    const material = part.material as THREE.Material;
    const bucket = buckets.get(material) ?? [];
    bucket.push(geometry); buckets.set(material, bucket);
    part.geometry.dispose();
  }
  for (const [material, geometries] of buckets) {
    const geometry = mergeGeometries(geometries);
    for (const source of geometries) source.dispose();
    if (geometry) { const mesh = new THREE.Mesh(geometry, material); mesh.name = name; parent.add(mesh); }
  }
}

/** Pure local art: no placement RNG, collision, or gameplay state. */
export function createClassicBiomeProp(paletteIndex: number, index: number, landmark: number, m: BiomeMaterials): THREE.Group {
  const group = new THREE.Group();
  group.name = `classic-biome-${paletteIndex}-${index}`;
  const parts: THREE.Mesh[] = [];
  if (paletteIndex === 0) {
    // Compact branching umbrella crowns, rather than stacked identical balls.
    parts.push(piece(new THREE.CylinderGeometry(.09, .15, .72, 6), m.rock, 0, .36));
    for (const side of [-1, 1]) {
      const branch = piece(new THREE.CylinderGeometry(.045, .075, .42, 5), m.rock, side * .13, .65);
      branch.rotation.z = -side * .6; parts.push(branch);
      const crown = piece(new THREE.IcosahedronGeometry(.34, 1), m.prop, side * .19, .9, side * .05);
      crown.scale.set(1, .72, .95); parts.push(crown);
    }
    const crown = piece(new THREE.IcosahedronGeometry(.29, 1), m.prop, .03, 1.11);
    crown.scale.y = .72; parts.push(crown);
    if (index % 5 === 0) for (let petal = 0; petal < 4; petal++) {
      const a = petal * Math.PI / 2;
      parts.push(piece(new THREE.IcosahedronGeometry(.065, 0), m.pale, -.28 + Math.cos(a) * .06, .15, .12 + Math.sin(a) * .06));
    }
  } else if (paletteIndex === 1) {
    if (index % 3 === 0) {
      parts.push(piece(new THREE.CapsuleGeometry(.13, .91, 2, 6), m.prop, 0, .65));
      for (const side of [-1, 1]) {
        const arm = piece(new THREE.CapsuleGeometry(.075, .3, 2, 5), m.prop, side * .19, .66);
        arm.rotation.z = side * .72; parts.push(arm);
      }
      parts.push(piece(new THREE.IcosahedronGeometry(.095, 0), m.pale, 0, 1.23));
    } else {
      // Weathered stacked strata stay within the original mesa envelope.
      parts.push(piece(new THREE.CylinderGeometry(.27, .44, .26, 7), m.rock, 0, .13));
      parts.push(piece(new THREE.CylinderGeometry(.25, .32, .14, 7), m.pale, -.025, .31));
      parts.push(piece(new THREE.CylinderGeometry(.21, .27, .12, 7), m.rock, -.035, .44));
    }
  } else if (paletteIndex === 2) {
    for (let shard = 0; shard < 3; shard++) {
      const crystal = piece(new THREE.OctahedronGeometry(.24 + shard * .035, 0), shard === 1 ? m.glow : m.pale, (shard - 1) * .18, .4 + shard * .1, shard % 2 * .08);
      crystal.scale.set(.65, 1.7, .65); crystal.rotation.z = (shard - 1) * .17; parts.push(crystal);
    }
    const shelf = piece(new THREE.IcosahedronGeometry(.3, 0), m.prop, 0, .065);
    shelf.scale.y = .2; parts.push(shelf);
  } else if (paletteIndex === 3) {
    // Dark basalt crater with a contained warm center, not a floating ember.
    parts.push(piece(new THREE.CylinderGeometry(.18, .37, .5, 7, 1, true), m.rock, 0, .25));
    const lip = piece(new THREE.TorusGeometry(.18, .055, 4, 7), m.rock, 0, .5); lip.rotation.x = Math.PI / 2; parts.push(lip);
    const lava = piece(new THREE.SphereGeometry(.14, 7, 4), m.glow, 0, .46); lava.scale.y = .3; parts.push(lava);
    for (const side of [-1, 1]) { const slab = piece(new THREE.IcosahedronGeometry(.13, 0), m.rock, side * .23, .09, .08); slab.scale.y = .55; parts.push(slab); }
    group.userData.vent = true;
  } else if (paletteIndex === 4) {
    parts.push(piece(new THREE.CylinderGeometry(.075, .12, .72, 6), m.rock, 0, .36));
    const cap = piece(new THREE.SphereGeometry(.34, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.prop, 0, .84);
    cap.scale.y = .85; parts.push(cap);
    parts.push(piece(new THREE.ConeGeometry(.33, .15, 9), m.pale, 0, .77));
    for (const side of [-1, 1]) parts.push(piece(new THREE.IcosahedronGeometry(.07, 0), m.pale, side * .14, 1.055, .08));
    parts.push(piece(new THREE.SphereGeometry(.09, 7, 5), m.glow, .24, 1.04));
    group.userData.bulb = true;
  } else {
    // Keep these three child slots and their animation-local positions intact.
    const shard = piece(new THREE.OctahedronGeometry(.42 * landmark, 0), m.glow, 0, .58 * landmark);
    shard.scale.set(.83, 1.75, .83);
    const orbit = piece(new THREE.TorusGeometry(.48 * landmark, .035, 5, 14), m.pale, 0, .56 * landmark);
    orbit.rotation.x = Math.PI / 2;
    const floater = piece(new THREE.DodecahedronGeometry(.14 * landmark, 0), m.rock, .45 * landmark, 1.02 * landmark);
    group.add(shard, orbit, floater); group.userData.cosmic = true;
    return group;
  }
  batch(group, parts, "classic-biome-detail");
  // Bake size into geometry: existing vent/bulb animation owns group.scale.
  group.traverse(object => { if (object instanceof THREE.Mesh) object.geometry.scale(landmark, landmark, landmark); });
  return group;
}

function housingMaterial(color: THREE.ColorRepresentation): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, metalness: .38, roughness: .46, flatShading: true });
}

function lathedProfile(profile: [number, number][], segments = 10): THREE.LatheGeometry {
  return new THREE.LatheGeometry(profile.map(([radius, height]) => new THREE.Vector2(radius, height)), segments);
}

/** Local −Z remains the shot direction. The named groups carry the existing aim and recoil. */
export function createClassicCannon(ownerColor: THREE.ColorRepresentation, shell: THREE.MeshStandardMaterial) {
  const cannon = new THREE.Group();
  const barrelRig = new THREE.Group();
  barrelRig.position.y = 1.4;
  const bearing = housingMaterial(0x8796ba);
  const bore = housingMaterial(0x586987);
  const cannonAccent = new THREE.MeshStandardMaterial({ color: ownerColor, emissive: ownerColor, emissiveIntensity: .22, metalness: .4, roughness: .3 });

  // The skirt extends past the local tangent so the edge seats into the planet.
  const frame = [
    piece(new THREE.CylinderGeometry(1.36, 1.46, .65, 10), shell, 0, -.23),
    piece(new THREE.CylinderGeometry(.96, 1.17, .25, 10), bearing, 0, .18),
    piece(new THREE.CylinderGeometry(.84, .94, .25, 10), shell, 0, .39),
    piece(lathedProfile([[1.11, .132], [1.137, .144], [1.083, .223], [1.034, .228], [1.11, .132]]), cannonAccent),
  ];
  for (const side of [-1, 1]) {
    const support = piece(new THREE.CylinderGeometry(.24, .4, .94, 4), shell, side * .57, .91, .07);
    support.rotation.y = Math.PI / 4;
    const socket = piece(new THREE.CylinderGeometry(.31, .35, .34, 10), bearing, side * .60, 1.4);
    socket.rotation.z = Math.PI / 2;
    const axle = piece(new THREE.CylinderGeometry(.19, .23, .08, 10), cannonAccent, side * .79, 1.4);
    axle.rotation.z = Math.PI / 2;
    frame.push(support, socket, axle);
  }
  batch(cannon, frame, "Cannon · foot and trunnions");

  const tube = piece(lathedProfile([
    [0, -.91], [.33, -.91], [.43, -.73], [.47, -.56], [.46, .19], [.43, .39], [.37, 1.89],
    [.57, 2.08], [.57, 2.36], [.52, 2.45], [.38, 2.45], [.34, 2.28], [.31, 1.83], [0, 1.83],
  ]), bore);
  tube.rotation.x = -Math.PI / 2;
  const collar = piece(new THREE.CylinderGeometry(.512, .524, .25, 10), bearing, 0, 0, -.23);
  collar.rotation.x = -Math.PI / 2;
  batch(barrelRig, [tube, collar], "Cannon · launch tube");

  // The cuff wraps the muzzle shoulder and shares its firing pulse with the breech contact.
  const muzzleCuff = lathedProfile([
    [.565, -.27], [.59, -.245], [.59, -.14], [.545, -.025], [.535, .018],
    [.4, .018], [.39, -.065], [.5, -.065], [.545, -.16], [.565, -.27],
  ]);
  const breechContact = lathedProfile([[.138, -.016], [.242, -.016], [.27, .027], [.25, .044], [.16, .044], [.138, -.016]]);
  breechContact.translate(0, -3.36, 0);
  const muzzle = new THREE.Mesh(
    mergeGeometries([muzzleCuff, breechContact])!,
    new THREE.MeshStandardMaterial({ color: 0xffdc4f, emissive: 0x7a3b00, emissiveIntensity: 1.1, flatShading: true }),
  );
  muzzleCuff.dispose();
  breechContact.dispose();
  muzzle.name = "Cannon · muzzle";
  muzzle.position.z = -2.45;
  muzzle.rotation.x = -Math.PI / 2;
  barrelRig.add(muzzle);
  cannon.add(barrelRig);
  return { cannon, barrelRig, muzzle, cannonAccent };
}

function launchChevron(width: number, nose: number, shoulder: number, tail: number): THREE.ShapeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -nose);
  shape.lineTo(width, -shoulder);
  shape.lineTo(width, -tail);
  shape.lineTo(0, -shoulder);
  shape.lineTo(-width, -tail);
  shape.lineTo(-width, -shoulder);
  shape.closePath();
  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Launch status runs along the two charge rails and the inlaid takeoff chevrons. */
export function createClassicLaunchPad() {
  const launchPad = new THREE.Group();
  const frame = housingMaterial(0x364464);
  const deck = housingMaterial(0x637394);
  const rail = housingMaterial(0x98a8c7);
  const charge = new THREE.MeshStandardMaterial({ color: 0x70f5ff, emissive: 0x16708a, emissiveIntensity: 2.1, metalness: .25, roughness: .25 });
  batch(launchPad, [
    piece(new THREE.CylinderGeometry(1.38, 1.48, .55, 12), frame, 0, -.215),
    piece(new THREE.CylinderGeometry(1.27, 1.36, .12, 12), deck, 0, .085),
    piece(new THREE.BoxGeometry(1.25, .025, 1.72), frame, 0, .147, -.04),
    piece(lathedProfile([[1.372, .021], [1.406, .026], [1.406, .065], [1.341, .083], [1.372, .021]], 12), charge),
  ], "Launch pad · shell and deck");
  const marking = new THREE.Group();
  batch(marking, [
    piece(launchChevron(.39, -.77, -.35, -.16), charge),
    piece(launchChevron(.30, -.06, .25, .40), charge),
  ], "Launch pad · charge chevrons");
  const launchRing = marking.children[0] as THREE.Mesh;
  launchRing.position.y = .173;
  launchPad.add(launchRing);

  const launchArms = new THREE.Group();
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * .79, .126, -.03);
    arm.rotation.z = -side * .2;
    const body = piece(new THREE.BoxGeometry(.27, .23, 1.39), rail, 0, .12);
    const chargeStrip = piece(new THREE.BoxGeometry(.095, .023, 1.12), charge, 0, .241);
    batch(arm, [body, chargeStrip], "Launch pad · hinged charge rail");
    launchArms.add(arm);
  }
  launchPad.add(launchArms);
  return { launchPad, launchRing, launchArms };
}

/** A terrain-seated skirt and three raised sockets connect the existing repair emitter. */
export function addClassicRepairMount(repair: THREE.Group, shell: THREE.Material): void {
  const mount = [piece(new THREE.CylinderGeometry(1.12, 1.2, .34, 10), shell, 0, -.99)];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    mount.push(piece(new THREE.CylinderGeometry(.16, .24, .34, 6), shell, Math.cos(a) * .73, -.56, Math.sin(a) * .73));
  }
  batch(repair, mount, "Repair station · terrain mount");
}
