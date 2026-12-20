import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createAstronautVisual } from "../astronaut";

type Piece = "press" | "workbench" | "cart" | "kiosk" | "rack" | "hydro" | "lab" | "locker";
type Point = [number, number, number];
const sides = [-1, 1];
const halfPi = Math.PI / 2;

/** Freestanding interior props. Local origin is the centre of the floor footprint. */
export function workshopPiece(kind: Piece, variant = 0): THREE.Group {
  const root = new THREE.Group();
  root.name = "workshop-" + kind;
  const cool = variant === 1;
  const rubber = 0x1a2436, frame = cool ? 0x354e68 : 0x364559;
  const steel = 0x92abbc, shell = cool ? 0xe2f1f6 : 0xc2d2df, copper = 0xd67c48;
  const paint = cool ? 0x3597b4 : 0xf5a24f, wire = 0x72f4ff;
  const stock = cool ? [0x44cad1, 0x6376d6, 0xf8b376] : [0xaf82e8, 0x4dd1cb, 0xff976c];
  const batches = new Map<number, THREE.BufferGeometry[]>();
  const glass = 0x97ebfe;
  function part(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0) {
    const geo = g.index ? g.toNonIndexed() : g;
    if (geo !== g) g.dispose();
    geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")));
    geo.translate(x, y, z);
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color)!.push(geo);
  }
  function box(c: number, x: number, y: number, z: number, w: number, h: number, d: number,
    bevel = .025, rz = 0, ry = 0, rx = 0) {
    part(bevel ? new RoundedBoxGeometry(w,h,d,1,bevel) : new THREE.BoxGeometry(w,h,d), c,x,y,z,rx,ry,rz);
  }
  function drum(c: number, x: number, y: number, z: number, r: number, h: number, rx = 0, rz = 0) {
    part(new THREE.CylinderGeometry(r,r,h,r > .28 ? 20 : 8),c,x,y,z,rx,0,rz);
  }
  function hoop(c: number, x: number, y: number, z: number, r: number, gauge: number, rx = 0) {
    part(new THREE.TorusGeometry(r,gauge,6,20),c,x,y,z,rx);
  }
  function pipe(c: number, r: number, ...points: Point[]) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    part(new THREE.TubeGeometry(path,points.length * 3,r,6,false),c,0,0,0);
  }
  function pads(x: number, z: number) {
    for (const i of sides) for (const j of sides) {
      drum(rubber,i*x,.042,j*z,.118,.084);
      drum(steel,i*x,.105,j*z,.076,.09);
    }
  }
  function luggage(x: number, y: number, z: number, color: number, height = .7) {
    for (const i of sides) {
      drum(rubber,x+i*.205,y+.055,z,.055,.22,halfPi);
      box(steel,x+i*.124,y+height+.12,z,.032,.17,.04);
    }
    box(rubber,x,y+height+.21,z,.31,.056,.069);
    box(color,x,y+.08+height/2,z,.575,height,.398,.095);
    box(frame,x,y+.08+height/2,z,.58,height+.008,.042);
    for (const j of sides) for (const i of [-1,0,1]) {
      box(color,x+i*.125,y+.08+height/2,z+j*.199,.064,height-.19,.028);
    }
  }
  function drawer(x: number, y: number, z: number, w: number, c: number) {
    box(c,x,y,z,w,.225,.075);
    box(rubber,x,y+.02,z+.045,w*.6,.062,.02);
    box(steel,x,y+.04,z+.077,w*.6,.033,.055);
  }
  function spool(x: number, y: number, z: number, c: number) {
    drum(c,x,y+.16,z,.14,.24);
    for (const h of [.02,.3]) drum(frame,x,y+h,z,.18,.04);
    drum(rubber,x,y+.325,z,.077,.015);
  }

  function turbopump() {
    pads(1.68,1.06);
    box(frame,0,.24,0,3.9,.22,2.6,.085);
    box(steel,0,.37,0,3.78,.075,2.48);
    for (const i of sides) {
      box(rubber,i*.75,.48,0,.41,.16,2.24);
      box(paint,i*.82,.88,0,.27,1.03,1.54,.055,-i*.35);
      box(frame,i*.88,.76,0,.18,.72,1.68,.03,-i*.35);
      // Reservoirs, rubber isolators and return lines on both sides of the cradle.
      const x = i*1.51;
      drum(rubber,x,.48,-.25,.338,.16);
      drum(steel,x,1.095,-.25,.292,1.15);
      for (const y of [.65,1.47]) drum(frame,x,y,-.25,.315,.107);
      drum(copper,x,1.68,-.25,.24,.11);
      drum(frame,x,1.79,-.25,.127,.135);
      pipe(copper,.083,[x,1.82,-.25],[x,2.06,-.25],[i*1.36,2.21,-.25],[i*.66,2.21,-.25]);
      box(frame,x,.69,.69,.55,.57,.62,.075);
      for (const j of sides) {
        drum(steel,x+j*.114,.997,.69,.076,.086);
        pipe(j === i ? wire : rubber,.032,[x+j*.114,1.03,.69],[x+j*.114,1.31,.69],
          [i*1.24,1.53+j*.08,.63],[i*.9,1.53+j*.08,.63]);
      }
      for (const h of [.58,.69,.8]) box(rubber,x,h,1.001,.36,.045,.022);
    }
    const y = 1.59;
    drum(frame,0,y,0,1.025,1.43,halfPi);
    for (const z of [-.58,-.38,-.18,.02,.22,.42,.62]) drum(z === .02 ? copper : steel,0,y,z,1.051,.074,halfPi);
    for (const i of sides) {
      drum(copper,0,y,i*.748,1.1,.155,halfPi);
      drum(rubber,0,y,i*.831,.918,.036,halfPi);
      hoop(steel,0,y,i*.886,.945,.084);
      for (let k=0;k<12;k++) {
        const angle = k*Math.PI/6;
        const x = Math.sin(angle), h = Math.cos(angle);
        drum(frame,1.047*x,y+1.047*h,i*.84,.042,.046,halfPi);
        const blade = new RoundedBoxGeometry(.205,.695,.082,1,.03);
        blade.rotateY(.55*i).rotateZ(-angle+.24);
        part(blade,k%2 ? steel : shell,.568*x,y+.568*h,i*.959);
      }
      drum(frame,0,y,i*1.003,.297,.28,halfPi);
      drum(copper,0,y,i*1.146,.229,.085,halfPi);
      drum(steel,0,y,i*1.206,.096,.064,halfPi);
    }
  }

  function bench(lab: boolean) {
    const depth = lab ? 1.5 : 1.4;
    pads(1.27,.49);
    for (const i of sides) {
      for (const j of sides) box(frame,i*1.27,.68,j*.49,.16,1.12,.16);
      box(steel,i*1.27,.27,0,.175,.14,1.108);
    }
    box(frame,0,1.17,0,2.86,.141,depth-.14);
    box(lab ? shell : steel,0,1.305,0,3,.14,depth,.054);
    box(frame,0,.48,-.485,2.54,.17,.128);
    box(frame,-.742,.729,0,.915,.826,1.084,.04);
    for (const y of [.468,.729,.99]) drawer(-.742,y,.558,.841,lab ? shell : paint);
    for (const z of [-.39,0,.39]) box(steel,-1.211,.722,z,.028,.58,.058);
    if (lab) {
      // Paired culture vessels share a rear manifold and a recirculating supply.
      box(frame,-.423,1.445,-.094,1.84,.14,1.062,.067);
      for (const x of [-.838,-.016]) {
        drum(steel,x,1.565,-.05,.37,.112);
        drum(glass,x,1.978,-.05,.328,.74);
        drum(x < -.5 ? 0x40c6ad : 0x7795db,x,1.78,-.05,.295,.36);
        drum(steel,x,2.344,-.05,.36,.11);
        drum(frame,x,2.435,-.05,.177,.09);
        drum(wire,x,2.398,-.05,.181,.022);
        drum(steel,x,2.1,-.05,.037,.55);
        pipe(frame,.043,[x,2.46,-.05],[x,2.58,-.09],[x,2.56,-.465],[x,2.33,-.527],[x,1.49,-.527]);
      }
      for (const h of [1.422,1.75]) box(frame,.916,h,.135,.838,.069,.457);
      for (const i of sides) box(steel,.916+i*.387,1.588,.135,.055,.34,.422);
      for (const x of [.684,.916,1.148]) {
        drum(glass,x,1.726,.135,.081,.537);
        drum(0x46bcae,x,1.58,.135,.069,.245);
        drum(paint,x,2,.135,.09,.064);
      }
    } else {
      // Bench vise with a traversing jaw, lead screw and sliding cross handle.
      drum(frame,-.917,1.44,.174,.35,.13);
      box(paint,-.917,1.623,.174,.907,.262,.38,.052);
      for (const x of [-1.248,-.665]) {
        box(paint,x,1.79,.174,.178,.404,.456);
        box(steel,x,1.98,.174,.198,.087,.49);
      }
      drum(steel,-.42,1.622,.174,.065,.56,0,halfPi);
      drum(frame,-.156,1.622,.174,.025,.46);
      for (const y of [1.401,1.838]) drum(steel,-.156,y,.174,.045,.045);
      spool(.44,1.375,-.315,copper);
      spool(.863,1.375,-.315,paint);
      box(rubber,.786,1.39,.281,1.116,.03,.56);
      for (const x of [.418,.684,.95,1.15]) {
        drum(steel,x,1.464,.284,.057,.444,halfPi);
        drum(paint,x,1.472,.396,.077,.232,halfPi);
      }
    }
  }

  function cart() {
    for (const i of sides) for (const j of sides) {
      const x = .614*i, z = .36*j;
      drum(rubber,x,.126,z,.126,.102,halfPi);
      drum(steel,x,.126,z,.062,.118,halfPi);
      box(frame,x,.216,z-j*.054,.094,.2,.049);
      box(steel,x,.688,z,.075,.824,.074);
    }
    for (const y of [.31,1.055]) {
      box(frame,0,y,0,1.5,.093,.98);
      box(paint,0,y+.064,0,1.49,.071,.966);
      box(rubber,0,y+.1,0,1.398,.018,.878);
    }
    for (const x of [-.43,0,.43]) spool(x,.42,0,x ? copper : steel);
    pipe(steel,.044,[-.645,1.13,-.33],[-.645,1.382,-.33],[-.645,1.402,.33],[-.645,1.13,.33]);
    drum(rubber,-.645,1.43,0,.065,.464,halfPi);
    box(frame,.12,1.313,0,.969,.313,.599,.061);
    box(paint,.12,1.532,0,1.003,.149,.63,.057);
    for (const i of sides) box(steel,.12+i*.292,1.458,.317,.092,.137,.04);
    pipe(rubber,.034,[-.08,1.59,0],[-.08,1.721,0],[.32,1.721,0],[.32,1.59,0]);
  }

  function kiosk() {
    // Racetrack-shaped plinth with uninterrupted curved end caps.
    function tier(y: number, h: number, w: number, d: number, c: number) {
      const r = d/2, l = (w-d)/2;
      const shape = new THREE.Shape();
      shape.moveTo(-l,-r);
      shape.lineTo(l,-r);
      shape.absarc(l,0,r,-halfPi,halfPi,false);
      shape.lineTo(-l,r);
      shape.absarc(-l,0,r,halfPi,3*halfPi,false);
      part(new THREE.ExtrudeGeometry(shape,{depth:h,bevelEnabled:false,curveSegments:10}),c,0,y,0,-halfPi);
    }
    tier(0,.165,4.265,1.91,frame);
    tier(.165,.078,4.377,2.004,stock[0]);
    tier(.243,.728,4.607,2.215,shell);
    tier(.971,.079,4.622,2.231,frame);
    tier(1.05,.135,4.8,2.4,0xeff3ff);
    tier(1.185,.13,3.396,.978,frame);
    tier(1.315,.052,3.404,.987,stock[0]);
    for (const i of [-1,0,1]) {
      const x = 1.071*i;
      const c = stock[i+1];
      drum(steel,x,1.411,0,.35,.088);
      drum(frame,x,1.504,0,.235,.129);
      const rig = createAstronautVisual({identityColor:"#b5ffff",suitAccent:new THREE.Color(c).getStyle(),isBot:false});
      const {helmet} = rig;
      helmet.removeFromParent();
      const unused = new THREE.Group();
      unused.add(rig.group, ...helmet.children.filter(child => child instanceof THREE.InstancedMesh));
      const retained = new Set<THREE.Material | THREE.BufferGeometry>();
      helmet.traverse(child => { if (child instanceof THREE.Mesh) { retained.add(child.geometry); for (const m of Array.isArray(child.material) ? child.material : [child.material]) retained.add(m); } });
      const discarded = new Set<THREE.Material | THREE.BufferGeometry>();
      unused.traverse(child => { if (child instanceof THREE.Mesh) { discarded.add(child.geometry); for (const m of Array.isArray(child.material) ? child.material : [child.material]) discarded.add(m); if (child instanceof THREE.InstancedMesh) child.dispose(); } });
      for (const resource of discarded) if (!retained.has(resource)) resource.dispose();
      helmet.scale.setScalar(.775);
      helmet.position.set(x,1.938,0);
      helmet.rotation.y = i*.395;
      root.add(helmet);
      for (const j of sides) luggage(x,1.185,j*.826,stock[(i+1+(j>0 ? 1 : 2))%3],i ? .59 : .454);
    }
    for (const i of sides) luggage(i*1.854,1.185,0,stock[i+1],.846);
  }

  function rack() {
    pads(1.106,.386);
    box(frame,0,.191,0,2.6,.123,1.1,.054);
    box(shell,0,.28,0,2.509,.069,1.013);
    for (const i of sides) {
      drum(steel,i*1.145,1.394,0,.053,2.166);
      drum(frame,i*1.145,.39,0,.092,.159);
      drum(frame,i*1.145,2.442,0,.076,.128);
    }
    drum(steel,0,2.444,0,.054,2.44,0,halfPi);
    // Flight jackets hang perpendicular to the pole, sleeves down at each side.
    for (let k=0;k<7;k++) {
      const x = (k-3)*.295, c = stock[Math.floor(k*3/7)];
      pipe(steel,.021,[x,2.18,0],[x,2.34,0],[x,2.457,.081],[x,2.52,0],[x,2.45,-.08]);
      box(c,x,1.628,0,.234,1.079,.664,.111);
      box(frame,x,1.129,0,.238,.114,.638,.049);
      box(frame,x,2.155,0,.25,.163,.303,.069);
      box(shell,x+.118,1.642,0,.014,1.016,.033,.005);
      for (const j of sides) {
        box(c,x,1.703,j*.348,.236,.856,.219,.087,0,0,j*.146);
        box(frame,x,1.313,j*.404,.228,.132,.218,.038,0,0,j*.146);
        box(shell,x,1.903,j*.318,.24,.09,.234,.022,0,0,j*.146);
      }
    }
  }

  function hydro() {
    pads(1.735,.66);
    for (const i of sides) {
      for (const j of sides) box(frame,i*1.735,.422,j*.66,.15,.56,.15);
      box(steel,i*1.735,.27,0,.154,.151,1.419);
      drum(steel,0,.38,i*.622,.063,3.47,0,halfPi);
      pipe(0x2d938e,.052,[i*1.748,.75,.332],[i*1.748,.355,.332],[i*1.748,.355,-.329],[i*1.748,.75,-.329]);
    }
    box(frame,0,.752,0,3.863,.31,1.669,.101);
    box(shell,0,.965,0,4,.28,1.8,.113);
    box(0x29616a,0,1.111,0,3.819,.057,1.632,.028);
    for (let i=0;i<5;i++) for (const j of sides) {
      const x = (i-2)*.745, z = j*.39;
      drum(frame,x,1.146,z,.247,.054);
      drum(0x262e38,x,1.175,z,.184,.03);
      // Fold along a raised midrib and arch the outer leaves over the baskets.
      for (let k=0;k<9;k++) {
        const reach = .325-k*.022, rise = .252+k*.055+.069*Math.sin(i*4+j);
        const leaf = new THREE.BufferGeometry();
        const vertices = [
          0,0,0, -.101,rise*.67,reach*.62, 0,rise*.79,reach*.58,
          .101,rise*.67,reach*.62, 0,rise,reach,
        ];
        leaf.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
        leaf.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);
        leaf.computeVertexNormals();
        part(leaf,[0x269673,0x54c877,0xa9de68][Math.floor(k/3)],x,1.183,z,0,k*2.4+i*j);
      }
    }
  }

  function locker() {
    pads(.969,.323);
    box(frame,0,1.393,-.066,2.4,2.53,.75,.069);
    for (const y of [.19,2.598]) box(steel,0,y,0,2.4,.12,.95,.041);
    for (const x of [-.77,0,.77]) {
      box(shell,x,1.4,.322,.728,2.354,.108,.04);
      box(cool ? steel : paint,x,2.155,.38,.699,.286,.025);
      for (const y of [.443,.556,.669,2.114,2.205]) {
        const z = y > 2 ? .395 : .379;
        box(frame,x,y,z,.448,.05,.012,0);
        box(steel,x,y+.017,z+.018,.452,.02,.046,.008,0,0,-.28);
      }
      box(rubber,x-.211,1.424,.38,.139,.391,.022,.009);
      for (const y of [1.284,1.56]) box(steel,x-.211,y,.418,.047,.044,.085);
      box(steel,x-.211,1.422,.447,.047,.313,.047);
      for (const y of [.732,2.047]) drum(steel,x+.348,y,.367,.029,.166);
      box(frame,x,1.4,-.444,.715,2.305,.027);
      for (const y of [.594,2.198]) box(rubber,x,y,-.459,.5,.058,.012,0);
    }
  }

  switch (kind) {
    case "press": turbopump(); break;
    case "workbench": bench(false); break;
    case "cart": cart(); break;
    case "lab": bench(true); break;
    case "locker": locker(); break;
    case "kiosk": kiosk(); break;
    case "rack": rack(); break;
    case "hydro": hydro(); break;
  }
  // Keep fasteners, stems and cabling in the same static draw as their parent finish.
  for (const [color, parts] of batches) {
    const metal = color === steel || color === copper;
    const material = color === wire ? new THREE.MeshBasicMaterial({color}) :
      new THREE.MeshStandardMaterial({
        // Shared satin/metal responses let installed hospitality and workshop
        // pieces batch together while retaining their individual vertex colors.
        color, metalness:metal ? .24 : .08, roughness:metal ? .38 : .68,
        emissive:color, emissiveIntensity:.105,
        side:kind === "hydro" ? THREE.DoubleSide : THREE.FrontSide,
        ...(color === glass && {transparent:true,opacity:.34,depthWrite:false,roughness:.1}),
      });
    const mesh = new THREE.Mesh(mergeGeometries(parts),material);
    for (const geometry of parts) geometry.dispose();
    mesh.castShadow = color !== glass;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
