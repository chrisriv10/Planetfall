import {PG_MAP,PG_OBJECTIVES} from "@planetfall/shared";
import { PG_SURFACE_TINT as paint } from "./pg-district-palette";
import type {PgArtContext, PgArtMaterial} from "./pg-environment-builder";

type Rect=readonly [number,number,number,number];
/** Subtract real ground obstacles so paving never advertises a route through cover. */
function clearRect(rect:Rect):Rect[]{
  let result:Rect[]=[rect];
  for(const s of PG_MAP.solids){
    if(s.id==="orbital-deck"||s.center.y-s.half.y>.04||s.center.y+s.half.y<=0)continue;
    const l=s.center.x-s.half.x-.06,r=s.center.x+s.half.x+.06,n=s.center.z-s.half.z-.06,b=s.center.z+s.half.z+.06;
    result=result.flatMap(([x0,z0,x1,z1])=>{
      if(r<=x0||l>=x1||b<=z0||n>=z1)return [[x0,z0,x1,z1]as Rect];
      const cut:Rect[]=[];
      if(l>x0)cut.push([x0,z0,l,z1]);if(r<x1)cut.push([r,z0,x1,z1]);
      const a=Math.max(x0,l),c=Math.min(x1,r);
      if(n>z0)cut.push([a,z0,c,n]);if(b<z1)cut.push([a,b,c,z1]);
      return cut;
    });
  }
  return result.filter(([x0,z0,x1,z1])=>x1-x0>.02&&z1-z0>.02);
}

/** Static street network and garden silhouettes, backed by the shared map. */
export function buildPgNeighborhoodStreets(ctx:PgArtContext):void{
  const surface=(name:string,rect:Rect,material:PgArtMaterial="paving",y=.009,tint?:number)=>{
    clearRect(rect).forEach(([x0,z0,x1,z1],i)=>ctx.add(`${name}-${i}`,"box",material,[(x0+x1)/2,y,(z0+z1)/2,x1-x0,.008,z1-z0],undefined,false,tint));
  };
  // Continuous primary spine; the east widening carries pedestrians around the
  // transit pier and along the planted ticket-bank edge.
  surface("street-spine",[8,-20,12,35],"paving",.009,paint.transitNavy);
  surface("street-pier-bypass",[10.9,.8,13.1,4.2],"paving",.009,paint.transitNavy);
  surface("street-habitat",[-34,3,8,7],"paving",.009,paint.habitatCoral);
  surface("street-garden",[-12,-20,8,-16],"paving",.009,paint.hydroTeal);
  surface("street-engineering",[12,-9,39,-5],"paving",.009,paint.ionSteel);
  surface("street-relay-approach",[-10,-11,8,-3]);
  surface("street-west-link",[-12,-16,-9,3]);
  surface("street-garden-step-approach",[-14,-30,-10,-28.4],"paving",.009,paint.hydroTeal);
  // Broad sidewalk bands and long restrained inlays are infrastructure, rather
  // than a field of isolated plates. Their entire height stays under 3cm.
  for(const [name,rect]of [
    ["spine-west",[7.1,-20,7.9,35]],["spine-east",[12.1,-20,12.9,35]],
    ["habitat-north",[-34,2.1,8,2.9]],
    ["engineering-north",[13,-10,39,-9.1]],["engineering-south",[13,-4.9,39,-4]],
    ["garden-north",[-12,-21,8,-20.1]],
  ] as const)surface(`walk-${name}`,rect,"ivory",.016);
  // Reserve the service bay in the pavement itself. The same finish is visible
  // when the Zombies equipment is absent, with no painted interaction cue.
  const bay=PG_OBJECTIVES.power.x;
  surface("walk-habitat-south-west",[-34,7.1,bay-1.2,8],"ivory",.016);
  surface("walk-habitat-south-east",[bay+1.2,7.1,8,8],"ivory",.016);
  surface("walk-habitat-service",[bay-1.2,7.1,bay+1.2,8],"paving",.016,paint.ionSteel);
  for(const z of [-15,-11,9,13,19,23,27,31])surface(`spine-guide-${z}`,[9.94,z,10.06,z+1.6],"ivory",.023);
  for(const x of [-32,-28,-24,-20,-16,-12,-4,0,4])surface(`habitat-guide-${x}`,[x,4.94,x+1.5,5.06],"amber",.023);
  // Crosswalks stay on the actual four-meter street surface.
  for(let i=0;i<6;i++){
    surface(`crossing-habitat-${i}`,[8.3,7.9+i*.48,11.7,8.14+i*.48],"ivory",.023);
    surface(`crossing-engineering-${i}`,[14.4+i*.48,-8.7,14.65+i*.48,-5.3],"ivory",.023);
  }
  // The road is assembled from large serviceable slabs. Fine dark expansion
  // joints and inset access lids provide scale without glowing grid clutter.
  for(const z of[-18,-12,12,18,24,30]){
    surface(`street-spine-joint-${z}`,[8.03,z,11.97,z+.035],"frame",.019);
    for(const x of[7.12,12.12])surface(`walk-spine-joint-${x}-${z}`,[x,z,x+.76,z+.035],"frame",.025);
  }
  for(const x of[-32,-26,-20,-14,-8,-2,4])surface(`street-habitat-joint-${x}`,[x,3.03,x+.035,6.97],"frame",.019);
  for(const [x,z]of[[11.15,14],[-18.5,6.05],[23,-8.05]]as const){
    surface(`street-access-frame-${x}`,[x-.41,z-.57,x+.41,z+.57],"frame",.021);
    surface(`street-access-lid-${x}`,[x-.35,z-.51,x+.35,z+.51],"paving",.024);
    // Two recessed grips make these maintenance hatches rather than road paint.
    for(const dz of[-.35,.35])surface(`street-access-grip-${x}-${dz}`,[x-.14,z+dz-.025,x+.14,z+dz+.025],"dark",.025);
  }
  // Two maintained drain runs belong to the sidewalk edge, not combat lanes.
  // Their shallow relief and regular access joints break up the broad paving.
  for(const [x,z,length]of [[7.35,14,14],[-27,7.55,8]]as const){
    const alongZ=x>0;
    surface(`walk-drain-${x}`,[x-.09,z-.09,x+(alongZ?.09:length),z+(alongZ?length:.09)],"frame",.021);
    for(let i=0;i<4;i++){
      const a=length*(i+.5)/4;
      surface(`walk-drain-joint-${x}-${i}`,[x+(alongZ?-.12:a),z+(alongZ?a:-.12),x+(alongZ?.12:a+.045),z+(alongZ?a+.045:.12)],"ivory",.025);
    }
  }
  const terrace=PG_MAP.solids.find(s=>s.id==="habitat-garden-terrace");
  if(terrace){
    const {center:c,half:h}=terrace,top=c.y+h.y;
    ctx.add("garden-terrace-paving","box","paving",[c.x,top+.008,c.z,h.x*2-.08,.016,h.z*2-.08],undefined,false,paint.hydroTeal);
    // Lift cap tops and offset outer faces from the opaque retaining body.
    // The maximum silhouette extension is 30mm, not a new obstacle.
    for(const z of [c.z-h.z+.048,c.z+h.z-.048])ctx.add(`garden-terrace-cap-${z}`,"box","ivory",[c.x,top-.005,z,h.x*2+.024,.07,.12],undefined,false,paint.hydroPorcelain);
    for(let i=0;i<8;i++)ctx.add(`garden-retaining-course-${i}`,"box","frame",[c.x-h.x+.65+i*1.25,.6,c.z+h.z+.012,.035,1.1,.024]);
    for(const step of PG_MAP.solids.filter(s=>s.id.startsWith("habitat-garden-step-")))ctx.add(`${step.id}-nosing`,"box","ivory",[step.center.x,step.center.y+step.half.y+.009,step.center.z-step.half.z+.06,step.half.x*2,.018,.12]);
  }
  for(const bed of PG_MAP.solids.filter(s=>s.id.startsWith("garden-bed-")||s.id==="transit-ticket-bank")){
    const {center:c,half:h}=bed,top=c.y+h.y;
    const transit=bed.id==="transit-ticket-bank", rimTint=transit?paint.transitOrange:paint.hydroPorcelain;
    ctx.add(`${bed.id}-soil`,"box","soil",[c.x,top+.006,c.z,h.x*2-.22,.012,h.z*2-.22]);
    // Butt-jointed rims avoid both coincident body faces and intersecting
    // corner rails. Soil sits 18mm below their top with a 12mm inset gap.
    for(const x of [c.x-h.x+.043,c.x+h.x-.043])ctx.add(`${bed.id}-rim-${x}`,"box","ivory",[x,top+.005,c.z,.11,.05,h.z*2+.024],undefined,false,rimTint);
    for(const z of [c.z-h.z+.043,c.z+h.z-.043])ctx.add(`${bed.id}-rim-${z}`,"box","ivory",[c.x,top+.005,z,h.x*2-.196,.05,.11],undefined,false,rimTint);
    const count=transit?7:3;
    for(let i=0;i<count;i++){
      const z=c.z-h.z+.55+i*(h.z*2-1.1)/Math.max(1,count-1),x=c.x+(i%2?-.45:.4);
      ctx.add(`${bed.id}-shrub-${i}`,"leafFan","leaf",[x,top+.22,z,.65,.35,.58],[0,i*.78,0]);
    }
    ctx.add(`${bed.id}-irrigation`,"box","frame",[c.x-h.x+.25,top+.023,c.z,.035,.035,h.z*2-.5],undefined,true);
    // Low paired crop rows leave a visible soil channel and read as maintained
    // hydroponics. Everything remains inside an existing raised planter.
    if(bed.id!=="transit-ticket-bank")for(const side of[-1,1]){
      const x=c.x+side*Math.min(.65,h.x*.48);
      const seedlings=Math.max(2,Math.floor((h.z*2-.6)/.52));
      for(let i=0;i<seedlings;i++){
        const z=c.z+(2*i/(seedlings-1)-1)*(h.z-.46);
        ctx.add(`${bed.id}-crop-row-${side}-${i}`,"leafFan","leaf",[x,top+.12,z,.22,.14,.24],[0,i*.71,0]);
      }
      ctx.add(`${bed.id}-feed-rail-${side}`,"box","ivory",[x,top+.027,c.z,.035,.025,h.z*2-.55],undefined,true);
    }
    // Maintenance badges and irrigation controls sit flush against real beds.
    // The transit bank carries a route diagram; planted beds use a water gauge.
    const face=c.z+h.z+.013;
    ctx.add(`${bed.id}-maintenance-label`,"box","frame",[c.x,top-.23,face,Math.min(1.1,h.x),.24,.016]);
    ctx.add(`${bed.id}-maintenance-readout`,"box","cyan",[c.x,top-.23,face+.012,transit?.8:.38,.025,.006]);
    for(let i=0;i<(transit?3:2);i++)ctx.add(`${bed.id}-maintenance-stop-${i}`,"box","ivory",[c.x+(i-(transit?1:.5))*.28,top-.23,face+.018,.045,.08,.004]);
  }
  for(const trunk of PG_MAP.solids.filter(s=>s.id.startsWith("garden-tree-"))){
    const {center:c,half:h}=trunk,top=c.y+h.y;
    // Broad asymmetrical crown, supported by the real tall trunk. No tiny
    // decorative saplings: these form a legible skyline at player height.
    for(const [i,dx,dy,dz,sx,sy,sz]of [
      [0,0,-.55,0,2.1,1.45,1.85],[1,-1.35,-1.1,.3,1.55,1.1,1.45],
      [2,1.25,-.85,-.15,1.55,1.3,1.45],[3,.15,.45,.15,1.65,1.25,1.55],
      [4,-.25,-.75,1.15,1.55,1.1,1.35],
    ]){
      ctx.add(`${trunk.id}-canopy-${i}`,"leafFan","leaf",[c.x+dx,top+dy,c.z+dz,sx,sy,sz],[0,i*.63,0]);
      if(Math.abs(dx)<=h.x && Math.abs(dz)<=h.z)continue;
      // The fan's folded blades meet at local y=-.85. Carry their heel on
      // a short rising limb of the same square section and finish as the trunk.
      const heelY=top+dy-.85*sy,rise=.65,length=Math.hypot(dx,rise,dz);
      const pitch=Math.atan2(dz,rise),roll=-Math.asin(dx/length);
      ctx.add(`${trunk.id}-branch-${i}`,"box","soil",
        [c.x+dx/2,heelY-rise/2,c.z+dz/2,.19,length,.19],[pitch,0,roll]);
    }
  }
}
