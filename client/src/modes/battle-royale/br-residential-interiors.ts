import { BR_LOOT_SOCKETS, BR_MAP_BLOCKS, BR_STRUCTURES, type BrStructure, type Vec3 } from "@planetfall/shared";

// These helpers emit deck-local heights. Their authored collider/loot inputs
// remain world-space even when the renderer passes a zero-base visual copy.
const baseById = new Map(BR_STRUCTURES.map(structure=>[structure.id,structure.position.y]));
function localBlocks(structure:BrStructure){
  const base=baseById.get(structure.id)??structure.position.y;
  return BR_MAP_BLOCKS.filter(block=>block.id.startsWith(`${structure.id}-`))
    .map(block=>({...block,position:{...block.position,y:block.position.y-base}}));
}
function localLoot(structure:BrStructure){
  const base=baseById.get(structure.id)??structure.position.y;
  return BR_LOOT_SOCKETS.filter(socket=>socket.structureId===structure.id)
    .map(socket=>({...socket,position:{...socket.position,y:socket.position.y-base}}));
}

export type ResidentialPart = { finish: "frame" | "panel" | "glass" | "light" | "accent" | "foliage"; position: Vec3; scale: Vec3; rotationX?: number; rotationZ?: number; color?: number; lightColor?: "cyan" | "purple";
  role?: "lounge-chair" | "lounge-table" | "reception-counter" | "lobby-planter" | "wall-trim" };
export type ResidentialSign = { text: string; position: Vec3; width: number };

/** Shallow landing markers on the south wall, never freestanding in the stair. */
export function buildResidentialLandingMarkers(structure: BrStructure): {parts: ResidentialPart[]; signs: ResidentialSign[]} {
  const parts: ResidentialPart[] = [], signs: ResidentialSign[] = [];
  if (!structure.enterable || !["apartment", "hotel"].includes(structure.archetype)) return {parts, signs};
  // Existing interior wall cassettes project .61m from the wall centre.
  // Mount on that visible skin, not on the collider face behind the cladding.
  const wallZ = structure.position.z - structure.size.z / 2 + .625;
  for (const landing of localBlocks(structure).filter(b => b.id.startsWith(`${structure.id}-deck-`) && b.id.endsWith("-landing") && !b.id.endsWith("-lower-landing"))) {
    const width = Math.min(3.6, landing.size.x - .6), x = landing.position.x;
    const floorY = landing.position.y + landing.size.y / 2;
    const floorHeight = structure.size.y / structure.floors;
    if (width < 2 || floorHeight < 3.4) continue;
    if (structure.entrance === "south" && Math.abs(x - structure.position.x) - width / 2 < 2.8) continue;
    const add = (finish: ResidentialPart["finish"], dx:number, y:number, sx:number, sy:number, offset:number, thickness:number) =>
      parts.push({finish, position:{x:x+dx,y:floorY+y,z:wallZ+offset}, scale:{x:sx,y:sy,z:thickness}});
    add("frame", 0, 1.9, width, 2.5, .045, .06);
    add("panel", 0, 1.9, width-.16, 2.32, .085, .02);
    add("glass", 0, 2.2, width-.42, .92, .105, .018);
    add("accent", -width/2+.2, 1.3, .09, .56, .105, .018);
    add("frame", .2, 1.45, width-.9, .065, .105, .018);
    add("frame", .2, 1.2, width-.9, .065, .105, .018);
    add("light", 0, 3.1, width-.38, .045, .105, .018);
    const level = Math.round(landing.position.y / floorHeight) + 1;
    signs.push({text:`LEVEL ${String(level).padStart(2,"0")}`,position:{x,y:floorY+2.2,z:wallZ+.13},width:width-.58});
  }
  return {parts, signs};
}

/** Thin soffit panels follow real overhead slabs, leaving stairwell voids open. */
export function buildResidentialCeiling(structure: BrStructure): ResidentialPart[] {
  if(!structure.enterable||!["apartment","hotel"].includes(structure.archetype))return [];
  const parts:ResidentialPart[]=[];
  for(const slab of localBlocks(structure).filter(b=>b.kind==="platform"&&!b.id.endsWith("-floor"))) {
    const width=slab.size.x-1.3,depth=slab.size.z-1.3;
    if(width<2.5||depth<3)continue;
    const ceilingY=slab.position.y-slab.size.y/2;
    const add=(finish:ResidentialPart["finish"],dx:number,dz:number,sx:number,sz:number,drop:number,height:number)=>
      parts.push({finish,position:{x:slab.position.x+dx,y:ceilingY-drop,z:slab.position.z+dz},scale:{x:sx,y:height,z:sz}});
    // A lighter central raft breaks the dark lid without changing room height.
    add("panel",0,0,width*.78,depth*.8,.035,.04);
    const bays=Math.max(2,Math.ceil(depth/5));
    for(let bay=0;bay<=bays;bay++)add("frame",0,-depth*.4+depth*.8*bay/bays,width*.82,.065,.07,.035);
    for(const side of [-1,1]) {
      add("frame",side*width*.4,0,.22,depth*.82,.07,.06);
      add("light",side*width*.4,0,.065,depth*.75,.11,.015);
    }
  }
  return parts;
}

/** Thin service/display bays on the stair-side wall. These break up the former
 * blank full-height panel while remaining behind the stair and combat lane. */
export function buildResidentialServiceWall(structure: BrStructure): ResidentialPart[] {
  if(!structure.enterable||!["apartment","hotel"].includes(structure.archetype))return [];
  const parts:ResidentialPart[]=[];
  const {x,z}=structure.position,width=structure.size.x,depth=structure.size.z;
  const wallFace=x+width/2-.325;
  const loot=localLoot(structure);
  const floorHeight=structure.size.y/structure.floors;
  for(let floor=0;floor<structure.floors;floor++){
    const floorY=floor===0?.36:floor*floorHeight+.175;
    const usableHeight=floorHeight-.75;
    for(const side of [-1,1]){
      const center=z+side*depth*.29,span=Math.min(4.2,depth*.31);
      if(structure.entrance==="east"&&Math.abs(center-z)-span/2<2.8)continue;
      if(loot.some(socket=>socket.position.y>floorY-.4&&socket.position.y<floorY+usableHeight+.4&&
        socket.position.x>wallFace-1.1&&Math.abs(socket.position.z-center)<span/2+1))continue;
      const add=(finish:ResidentialPart["finish"],dx:number,y:number,dz:number,sx:number,sy:number,sz:number)=>
        parts.push({finish,position:{x:wallFace-dx,y:floorY+y,z:center+dz},scale:{x:sx,y:sy,z:sz}});
      add("frame",.06,usableHeight/2,0,.12,usableHeight,span);
      add("panel",.13,usableHeight/2,0,.045,usableHeight-.18,span-.18);
      for(const end of [-1,1])add("frame",.17,usableHeight/2,end*(span/2-.17),.025,usableHeight-.32,.16);
      add("glass",.18,usableHeight*.55,0,.025,Math.min(1.4,usableHeight*.34),span-.65);
      add("accent",.2,usableHeight*.27,-span*.22,.018,.5,.11);
      add("light",.2,usableHeight-.24,0,.018,.055,span-.5);
    }
  }
  return parts;
}

/** Framed lobby panels on the solid halves of the entrance wall. The central
 * 4.8m authoritative opening remains visually and physically unobstructed. */
export function buildResidentialEntranceWall(structure: BrStructure): ResidentialPart[] {
  if(!structure.enterable||!["apartment","hotel"].includes(structure.archetype))return [];
  const parts:ResidentialPart[]=[];
  const {x,z}=structure.position,width=structure.size.x,depth=structure.size.z;
  const ns=structure.entrance==="north"||structure.entrance==="south";
  const sign=structure.entrance==="north"||structure.entrance==="east"?1:-1;
  const span=ns?width:depth,normal=(ns?depth:width)/2;
  const bayWidth=(span-6.4)/2;
  if(bayWidth<2)return parts;
  const normalCoordinate=(ns?z:x)+sign*(normal-.41);
  const add=(finish:ResidentialPart["finish"],lateral:number,y:number,breadth:number,height:number,thickness:number)=>{
    // The original pieces shared one center, burying the panel, glazing and
    // accents inside the opaque frame. Each visible layer clears the last.
    const inset=finish==="frame"?0:finish==="panel"?.09:finish==="glass"?.13:.16;
    const face=normalCoordinate-sign*inset;
    parts.push({finish,position:{x:ns?x+lateral:face,y,z:ns?face:z+lateral},scale:{x:ns?breadth:thickness,y:height,z:ns?thickness:breadth}});
  };
  for(const side of [-1,1]){
    const lateral=side*(3.2+bayWidth/2);
    add("frame",lateral,2.15,bayWidth,3.55,.12);
    add("panel",lateral,2.15,bayWidth-.18,3.35,.045);
    add("glass",lateral,2.45,bayWidth-.55,1.45,.025);
    add("accent",lateral-side*(bayWidth*.28),1.15,.09,.58,.018);
    add("light",lateral,3.68,bayWidth-.42,.055,.018);
    if(structure.archetype==="hotel") {
      // Built-in dado panels give the blank entrance corners the same layered
      // hotel vocabulary as the lounge. Everything stays on the solid wall.
      add("accent",lateral,.68,bayWidth-.28,.28,.025);
      for(const end of [-1,1])add("panel",lateral+end*(bayWidth*.37),1.19,.075,.64,.025);
      add("frame",lateral,1.58,bayWidth-.38,.065,.12);
    }
  }
  return parts;
}

/** Visual-only underside construction for the authored residential ramps. The
 * walking surface and collision remain untouched; every piece stays beneath
 * and inside the existing ramp envelope. */
export function buildResidentialRampSkins(structure: BrStructure): ResidentialPart[] {
  if(!structure.enterable||!["apartment","hotel"].includes(structure.archetype))return [];
  const parts:ResidentialPart[]=[];
  for(const ramp of localBlocks(structure).filter(block=>block.kind==="ramp"&&block.id.startsWith(`${structure.id}-stairs-`))){
    const angle=ramp.rotation?.x;
    if(angle===undefined||!Number.isFinite(angle)||angle<=.05||angle>=1.1||ramp.size.x<1||ramp.size.z<5)continue;
    const cos=Math.cos(angle),sin=Math.sin(angle),underside=-ramp.size.y/2,length=ramp.size.z-1.5;
    const add=(finish:ResidentialPart["finish"],lx:number,ly:number,lz:number,sx:number,sy:number,sz:number)=>parts.push({
      finish,rotationX:angle,
      position:{x:ramp.position.x+lx,y:ramp.position.y+ly*cos-lz*sin,z:ramp.position.z+ly*sin+lz*cos},
      scale:{x:sx,y:sy,z:sz}
    });
    for(const side of [-1,1]){
      const edge=side*(ramp.size.x/2-.1);
      add("frame",edge,underside-.08,0,.16,.14,length);
      for(const along of [-.28,.28])add(side<0?"accent":"light",edge,underside-.155,along*length,.065,.018,1.2);
    }
    for(const along of [-.3,0,.3])add("panel",0,underside-.06,along*length,ramp.size.x-.42,.08,.13);
  }
  return parts;
}

/** Use the real ground slab and west alcove, up to the suite partition.
 * The flush pile and contrasting woven edge sit just above the floor seams. */
export function buildHotelLobbyFinishes(structure: BrStructure, roomStudy = false): ResidentialPart[] {
  if (structure.id !== "comet-hotel-1" || !structure.enterable || structure.entrance !== "east") return [];
  const blocks = localBlocks(structure);
  const floor = blocks.find(block => block.id === structure.id + "-floor" && !block.rotation);
  const wall = blocks.find(block => block.id === structure.id + "-south" && !block.rotation);
  const divider = blocks.find(block => block.id === structure.id + "-room-lobby-left-level-1");
  if (!floor || !wall || !divider) return [];
  const parts: ResidentialPart[] = [];
  const base = floor.position.y + floor.size.y / 2;
  const west = floor.position.x - floor.size.x / 2 + .325;
  const south = wall.position.z + wall.size.z / 2;
  const add = (finish: ResidentialPart["finish"], x: number, y: number, z: number,
    sx: number, sy: number, sz: number, color?: number) => parts.push({
      finish, color, position: { x: west + x, y: base + y, z: south + z }, scale: { x: sx, y: sy, z: sz },
    });
  // A pair of inset rugs leaves both the loot socket and the through route clear.
  if (!roomStudy) for (const [z, width, depth] of [[4.295, 4.4, 4.86], [10.675, 3.92, 5.89]]) {
    add("panel", .36 + width / 2, .022, z, width, .006, depth, 0xbb8396);
    add("panel", .36 + width / 2, .029, z, width - .34, .006, depth - .34, 0x82587c);
  }
  // A timber wainscot wraps the return to the actual room divider. Three
  // glass lights run above the dado rather than a row of blank display boards.
  const span = divider.position.x - divider.size.x / 2 - west - 1.6;
  if (span < 6 || span > floor.size.x / 2) return [];
  add("panel", 1.45 + span / 2, .97, .21, span, 1.94, .17, 0x965b6c);
  add("panel", 1.45 + span / 2, 1.96, .26, span, .13, .21, 0xffc288);
  add("frame", 1.45 + span / 2, 3.05, .13, span, 2.15, .21);
  for (let bay = 0; bay < 3; bay++) {
    const x = 1.45 + span * (bay + .5) / 3;
    add("glass", x, 3.05, .254, span / 3 - .21, 1.83, .048);
    add("panel", x, 3.05, .29, .075, 1.83, .044, 0xffbf91);
    add("light", x, 4.02, .26, span / 3 - .18, .055, .058);
  }
  return parts;
}

/** Shallow lounge furniture against the west wall, away from the east stair.
 * Whole bays are omitted at doorways, dividers or loot, never partially clipped. */
export function buildResidentialInterior(structure: BrStructure): {parts: ResidentialPart[]; signs: ResidentialSign[]} {
  const parts: ResidentialPart[]=[], signs: ResidentialSign[]=[];
  if(!structure.enterable || !["apartment","hotel"].includes(structure.archetype))return {parts,signs};
  const {x,z}=structure.position, width=structure.size.x, depth=structure.size.z;
  const wallFace=x-width/2+.325;
  const blocks=localBlocks(structure);
  const loot=localLoot(structure);
  const clearBay=(center:number,halfWidth:number,floorY:number)=> {
    if(structure.entrance==="west"&&center-halfWidth<z+2.8&&center+halfWidth>z-2.8)return false;
    if(blocks.some(b=>b.id.includes("-room-")&&b.position.y+b.size.y/2>floorY&&
      b.position.x+b.size.x/2>wallFace&&b.position.x-b.size.x/2<wallFace+.88&&
      b.position.z+b.size.z/2+.2>center-halfWidth&&b.position.z-b.size.z/2-.2<center+halfWidth))return false;
    return !loot.some(s=>s.position.y>floorY-.5&&s.position.y<floorY+3.7&&
      s.position.x>wallFace-1&&s.position.x<wallFace+1.88&&s.position.z>center-halfWidth-1&&s.position.z<center+halfWidth+1);
  };
  for(let floor=0;floor<structure.floors;floor++) {
    const floorY=floor===0?.36:floor*structure.size.y/structure.floors+.175;
    for(const side of [-1,1]) {
      const center=z+side*depth*.29, bay:ResidentialPart[]=[];
      const add=(finish:ResidentialPart["finish"],distance:number,y:number,dz:number,sx:number,sy:number,sz:number,role?:ResidentialPart["role"])=>
        bay.push({finish,position:{x:wallFace+distance,y:floorY+y,z:center+dz},scale:{x:sx,y:sy,z:sz},role,lightColor:finish==="light"?(structure.archetype==="hotel"?"purple":"cyan"):undefined});
      const bayHeight=structure.archetype==="hotel"?Math.min(3.6,structure.size.y/structure.floors-1):structure.size.y/structure.floors-1;
      if (structure.archetype === "hotel") {
        const finish = (color: number) => { bay[bay.length - 1].color = color; };
        for (const seat of [-1.08, 1.08]) {
          add("frame", .46, .17, seat, .58, .34, .87, "lounge-chair");
          add("panel", .47, .44, seat, .79, .18, 1.04, "lounge-chair");
          finish(0xffbbc5);
          add("accent", .226, .91, seat, .245, .99, 1.04, "lounge-chair");
          bay[bay.length - 1].rotationZ = .12;
          for (const end of [-1, 1]) {
            add("accent", .47, .525, seat + end * .566, .79, .52, .18, "lounge-chair");
            add("panel", .47, .817, seat + end * .566, .79, .075, .18, "lounge-chair");
            finish(0xffb779);
          }
          add("panel", .4, .775, seat, .18, .39, .79, "lounge-chair");
          finish(0xffc68d);
        }
        add("frame", .465, .245, 0, .25, .49, .31, "lounge-table");
        add("panel", .465, .53, 0, .76, .1, .73, "lounge-table");
        finish(0xffc78b);
        add("panel", .45, .72, 0, .2, .29, .2, "lounge-table");
        finish(0x58c0bd);
        add("foliage", .45, .94, 0, .16, .2, .22, "lounge-table");
      }else{
        add("panel",.03,bayHeight/2+.1,0,.04,bayHeight,4.25);
        for(const end of [-1,1])add("frame",.075,bayHeight/2+.1,end*2.13,.09,bayHeight,.065);
        add("frame",.07,bayHeight+.1,0,.1,.12,4.3);
        add("frame",.085,2.42,0,.14,2.24,3.65);
        add("glass",.17,2.42,0,.035,1.94,3.34);
        for(let stripe=0;stripe<3;stripe++) {
          add(stripe===1?"light":"panel",.2,2.14+stripe*.25,-.88+stripe*.78,.025,.16,1.04);
          add("panel",.21,2.68-stripe*.16,-.96+stripe*.65,.025,.4,.065);
        }
        // Housing retains its communal bench vocabulary, scaled against the
        // shared ~2m astronaut: .53m seat top and 1.07m back top rather than
        // the former .62m / 1.23m oversized arrangement.
        add("frame",.43,.36,0,.7,.12,3.6);
        for(const end of [-1,1]) {
          add("frame",.43,.14,end*1.4,.46,.28,.16);
          add("accent",.45,.62,end*1.72,.78,.14,.2);
          add("frame",.45,.48,end*1.72,.58,.2,.13);
        }
        for(const seat of [-1,0,1]) {
          add("panel",.46,.45,seat*1.07,.64,.16,1.01);
          add("accent",.16,.82,seat*1.07,.2,.5,1.01);
        }
      }
      if (structure.archetype !== "hotel") for(const end of [-1,1]) {
        add("frame",.16,2.56,end*2.04,.22,.74,.19);
        add("light",.285,2.56,end*2.04,.025,.46,.08);
      }
      if(!clearBay(center,2.2,floorY))continue;
      parts.push(...bay);
    }
    if(floor===0&&clearBay(z,1.75,floorY)) {
      const add=(finish:ResidentialPart["finish"],distance:number,y:number,dz:number,sx:number,sy:number,sz:number,role?:ResidentialPart["role"])=>
        parts.push({finish,position:{x:wallFace+distance,y:floorY+y,z:z+dz},scale:{x:sx,y:sy,z:sz},role,lightColor:finish==="light"?(structure.archetype==="hotel"?"purple":"cyan"):undefined});
      add("frame",.13,1.62,0,.22,2.8,3.35);
      add("panel",.265,1.62,0,.08,2.58,3.1);
      if(structure.archetype==="hotel") {
        const paint = (color: number) => { parts[parts.length - 1].color = color; };
        paint(0x684971);
        // Keep the key fittings compact, with no proscenium around the desk.
        for (const end of [-1, 1]) {
          add("panel", .33, 1.23, end * 1.52, .085, 2.1, .085, "wall-trim");
          paint(0xe79e68);
        }
        for (const row of [2.075, 2.59]) {
          add("frame", .365, row, 0, .14, .4, 2.77);
          for (let column = -2; column <= 2; column++) {
            add("panel", .46, row, column * .547, .069, .29, .452);
            paint((column === 1) === (row > 2.3) ? 0xfccc89 : 0xb18389);
          }
        }
        add("frame", .475, 1.07, 0, .78, .15, 2.72, "reception-counter");
        add("panel", .48, 1.165, 0, .76, .04, 2.56, "reception-counter");
        paint(0xffeab7);
        for (const end of [-1,1]) {
          add("frame", .46, .535, end * 1.16, .63, 1.07, .21, "reception-counter");
          add("panel", .787, .55, end * 1.16, .055, .89, .16, "reception-counter");
          paint(0xffc483);
        }
        add("panel", .69, .56, 0, .14, .88, 2.16, "reception-counter");
        paint(0x9e6076);
        add("frame", .59, 1.29, -.66, .14, .21, .25);
        add("frame", .59, 1.54, -.66, .165, .43, .76);
        add("glass", .685, 1.54, -.66, .032, .35, .675);
        add("light", .705, 1.53, -.66, .019, .04, .36);
      } else {
        // Housing gets parcel compartments, not another hotel kiosk.
        for(let row=0;row<3;row++)for(const col of [-1,1]) {
          add("frame",.325,.75+row*.78,col*.73,.05,.65,1.3);
          add("panel",.365,.75+row*.78,col*.73,.045,.57,1.21);
          add("accent",.4,.75+row*.78,col*.73+.4,.025,.08,.18);
        }
      }
      signs.push({text:structure.archetype==="hotel"?"CHECK IN":"PARCELS",position:{x:wallFace+(structure.archetype==="hotel"?.32:.28),y:floorY+2.96,z},width:1.72});
    }
    // Paired planted light-wells give the ground-floor service wall a real
    // lobby composition instead of leaving the check-in/parcel bay floating
    // alone. They stay shallow against the west wall, clear of the reception
    // counter, central combat route, authored dividers and loot sockets.
    if(floor===0&&clearBay(z,3.05,floorY)) {
      const add=(finish:ResidentialPart["finish"],distance:number,y:number,dz:number,sx:number,sy:number,sz:number)=>
        parts.push({finish,position:{x:wallFace+distance,y:floorY+y,z:z+dz},scale:{x:sx,y:sy,z:sz},role:"lobby-planter",lightColor:finish==="light"?"cyan":undefined});
      for(const side of [-1,1]) {
        const center=side*2.48;
        add("frame",.42,.25,center,.72,.5,.82);
        add("panel",.48,.53,center,.58,.09,.68);
        add("light",.785,.35,center,.025,.08,.56);
        // Three small octahedral leaf clusters reuse the shared grass/canopy
        // path. Their shallow wall-normal reach stays within the planter base;
        // staggered width/height reads as foliage rather than a solid bush wall.
        add("foliage",.48,.84,center-side*.2,.28,.42,.48);
        add("foliage",.48,.75,center+side*.22,.25,.34,.4);
        add("foliage",.48,.65,center,.3,.27,.52);
      }
    }
    // High mounted wayfinding is readable from the stair landing, not a false door.
    const signZ=z-depth*.29;
    if (floor > 0) signs.push({text:`LEVEL ${String(floor+1).padStart(2,"0")}`,
      position:{x:wallFace+(structure.archetype==="hotel"?.02:.25),y:floorY+Math.min(structure.archetype==="hotel"?3.4:4,structure.size.y/structure.floors-.85),z:signZ},width:structure.archetype==="hotel"?2.1:3.1});
  }
  return {parts,signs};
}
