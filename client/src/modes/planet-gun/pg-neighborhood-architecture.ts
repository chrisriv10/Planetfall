import { PG_MAP } from "@planetfall/shared";
import { PG_SURFACE_TINT as paint } from "./pg-district-palette";
import type { PgArtContext, PgArtMaterial } from "./pg-environment-builder";

/** The world renderer omits its generic repeated panes for these authored skins. */
export const PG_AUTHORED_FACADE_IDS=new Set([
  "west-habitat-north","west-habitat-south-a","west-habitat-south-b","west-habitat-end-a","west-habitat-end-b",
  "east-habitat-east-north","east-habitat-east-south","east-habitat-south","east-habitat-west-a","east-habitat-west-b","east-service-wing",
  "maintenance-west","maintenance-east","maintenance-back-a","maintenance-back-b",
]);

/** Architecture decorates authored collision volumes. Nothing here creates a
 * doorway, walking surface or freestanding cover. Low retains the silhouette. */
export function buildPgNeighborhoodArchitecture(ctx: PgArtContext): void {
  const box = (name:string, material:PgArtMaterial, x:number,y:number,z:number,sx:number,sy:number,sz:number,detail=false,tint?:number) =>
    ctx.add(name,"box",material,[x,y,z,sx,sy,sz],undefined,detail,tint);
  const solid = (id:string) => { const s=PG_MAP.solids.find(s=>s.id===id); if(!s)throw new Error(`Missing architecture backing: ${id}`); return s; };
  // Every riser belongs to a solid, ground-backed flight. Keep the opaque
  // cheek, but make its load path legible above recessed plant and storage.
  for(const district of ["west","east"]){
    const flight=PG_MAP.solids.filter(s=>s.kind==="stair"&&s.id.startsWith(district+"-gallery-stair-"));
    const first=flight[0],last=flight[flight.length-1],west=district==="west";
    const direction=Math.sign(last.center.z-first.center.z),run=first.half.z*2;
    const origin=first.center.z-direction*first.half.z;
    const rise=(flight[1].half.y-first.half.y)*2,angle=Math.atan2(rise,run);
    const enamel=west?paint.habitatCream:0xacc7e4,accent=west?paint.habitatCoral:0x8494dd;
    for(const step of flight){
      const {center:c,half:h}=step;
      const face=c.z-direction*(h.z+.008);
      box(step.id+":riser","ivory",c.x,c.y+h.y-.126,face,h.x*2-.06,.235,.014,false,enamel);
      for(const side of[-1,1]){
        box(step.id+":cheek","frame",c.x+side*(h.x+.006),c.y,c.z,.012,2*h.y-.04,run-.018,false,enamel);
      }
    }
    for(const side of[-1,1]){
      const x=first.center.x+side*first.half.x;
      const cheek=(name:string,m:PgArtMaterial,distance:number,y:number,width:number,height:number,relief:number,tint?:number)=>
        box(district+":stair-"+name,m,x+side*relief,y,origin+direction*distance,.008,height,width,false,tint);
      // Tangent to the lower corners of the treads, never above them.
      const length=run*flight.length-1.13;
      for(const [offset,thickness,relief,tint] of [[0,.235,.019,0x536c83],[.025,.125,.028,accent]]){
        ctx.add(district+":stair-stringer","box","ivory",
          [x+side*relief,(length/2+.89)*Math.tan(angle)-.155+offset,origin+direction*(length/2+.89),
            .009,thickness,length/Math.cos(angle)],[-direction*angle,0,0],false,tint);
      }
      cheek("sill","dark",run*4.5,.101,run*9,.17,.021);
      // Ventilation at the toe feeds two taller access bays at the landing.
      cheek("intake","dark",run*3.8,.524,2.66,.60,.019);
      for(let i=0;i<3;i++)cheek("louvre","ivory",run*3.8,.34+i*.178,2.44,.066,.029,paint.ionSteel);
      for(const [d,h] of [[6,1.35],[7.97,2.10]]){
        cheek("gasket","dark",run*d,.23+h/2,2.23,h,.018);
        cheek("access","ivory",run*d,.23+h/2,2.10,h-.12,.026,west?0xf8d5ba:0xa8c0dd);
        cheek("latch","frame",run*d+.82,.23+h*.58,.078,.34,.034,0x495877);
        cheek("inset","frame",run*d-.21,.23+h*.74,1.26,.14,.034,accent);
      }
    }
    const end=last.center.z+direction*last.half.z;
    box(district+":stair-end","frame",last.center.x,1.5,end+direction*.008,3.96,2.93,.014,false,enamel);
    box(district+":stair-end-return","dark",last.center.x,1.52,end+direction*.018,3.25,1.68,.009);
    for(let row=0;row<6;row++)box(district+":stair-exhaust","ivory",last.center.x,.92+row*.238,end+direction*.028,3.02,.122,.01,false,paint.ionSteel);
  }
  // A continuous underside carries the floor finish across the branches of
  // each gallery. Stop on the slab boundary around every stair opening.
  for(const id of ["west-gallery-east","west-gallery-edge","east-gallery-edge","east-gallery-west","east-stair-landing","transit-crossover","ion-gallery"]){
    const {center:c,half:h}=solid(id),alongX=h.x>=h.z;
    const count=Math.ceil(Math.max(h.x,h.z)*2/3.8),length=(Math.max(h.x,h.z)*2-.10)/count;
    const tint=id.startsWith("west")?paint.habitatCream:0xafc8de;
    for(let i=0;i<count;i++){
      const a=(i-(count-1)/2)*length;
      box(id+":ceiling-liner","soffit",c.x+(alongX?a:0),c.y-h.y-.012,c.z+(alongX?0:a),
        alongX?length-.05:h.x*2-.10,.016,alongX?h.z*2-.10:length-.05,false,tint);
    }
    if(Math.min(h.x,h.z)>1)for(const side of[-1,1]){
      box(id+":ceiling-guide","ivory",c.x+(alongX?0:side*h.x*.72),c.y-h.y-.024,c.z+(alongX?side*h.z*.72:0),
        alongX?h.x*1.86:.14,.008,alongX?.14:h.z*1.86);
    }
  }
  // Occupied rooms need a readable ceiling plane, rather than the pitch-black
  // underside of a gameplay platform. Acoustic panels, recessed seams and
  // two long luminaires stay within 3cm of the existing slab underside.
  for(const id of["west-upper-gallery","east-upper-observatory","maintenance-roof","nova-suite-roof","ion-control-roof"]){
    const s=solid(id),c=s.center,h=s.half,y=c.y-h.y,west=id.startsWith("west")||id.startsWith("nova");
    const width=h.x*2-.16,depth=h.z*2-.16;
    box(`${id}:ceiling-reveal`,"frame",c.x,y-.006,c.z,width,.008,depth);
    const panels=Math.max(2,Math.floor(width/3));
    const step=width/panels;
    // Short rectangular tiles make the construction readable at player height;
    // the perpendicular joints avoid one giant featureless ceiling rectangle.
    const rows=Math.max(2,Math.floor(depth/2.5)),rowDepth=(depth-.16)/rows;
    for(let i=0;i<panels;i++)for(let row=0;row<rows;row++)
      box(`${id}:ceiling-panel`,"soffit",c.x-width/2+step*(i+.5),y-.014,c.z-(depth-.16)/2+rowDepth*(row+.5),step-.07,.008,rowDepth-.055,false,west?paint.habitatCream:paint.ionSteel);
    for(const side of[-1,1]){
      box(`${id}:ceiling-lamp-recess`,"dark",c.x,y-.021,c.z+side*depth*.31,width*.78,.006,.24);
      box(`${id}:ceiling-lamp`,"cyan",c.x,y-.026,c.z+side*depth*.31,width*.75,.004,.09);
    }
    // The centre service cassette gives the panel system an actual air-return
    // function. All folds are flush to the original slab, not hanging ductwork.
    box(`${id}:ceiling-service-well`,"dark",c.x,y-.021,c.z,width*.55,.005,.48);
    for(const side of[-1,1])
      box(`${id}:ceiling-service-fin`,"frame",c.x,y-.026,c.z+side*.13,width*.52,.004,.065,false,west?0x7979b4:paint.ionSteel);
  }
  // Broad architectural decisions replace the equal-width window kit. Habitat
  // has occupied warm lounges, Observatory a continuous technical ribbon, and
  // Maintenance closed acoustic panels. Every relief stays on its real wall.
  for(const id of PG_AUTHORED_FACADE_IDS){
    const s=solid(id),c=s.center,h=s.half,wide=h.x>h.z,length=(wide?h.x:h.z)*2;
    const west=id.startsWith("west"),utility=id.startsWith("maintenance"),accent="cyan" as const;
    for(const sign of[-1,1]){
      const skin=(part:string,m:PgArtMaterial,a:number,y:number,w:number,height:number,depth:number,tint?:number)=>
        box(`${id}:authored-${part}`,m,wide?c.x+a:c.x+sign*(h.x+depth),y,wide?c.z+sign*(h.z+depth):c.z+a,wide?w:.008,height,wide?.008:w,false,tint);
      skin("shadow","dark",0,c.y,length-.06,h.y*2-.08,.012);
      skin("dado",west?"frame":"ivory",0,.43,length-.08,.72,.025,west?paint.habitatCoral:paint.ionSteel);
      skin("crown","ivory",0,c.y+h.y-.17,length-.06,.28,.029,west?paint.habitatCream:undefined);
      skin("wash",accent,0,c.y+h.y-.36,length-.28,.045,.034);
      const bays=utility?Math.max(1,Math.floor(length/3.8)):Math.max(1,Math.floor(length/5.8));
      const step=(length-.22)/bays;
      for(let i=0;i<bays;i++){
        const a=(i-(bays-1)/2)*step,w=step-.18,cy=c.y+.16,ph=Math.min(1.8,h.y*1.12);
        // Domestic wall modules have two discrete picture windows in an opaque
        // shell; scientific rooms retain the broad observation ribbon.
        if(west){
          skin("habitat-shell","ivory",a,cy,w,ph,.023,paint.habitatCream);
          for(const side of[-1,1]){
            skin("glazing","glass",a+side*w*.225,cy,w*.35,ph*.78,.030,paint.habitatGlass);
            skin("domestic-sill","frame",a+side*w*.225,cy-ph*.40,w*.38,.07,.042,paint.habitatCoral);
          }
        }else skin("glazing",utility?"frame":"glass",a,cy,w,ph,.023,utility?paint.ionSteel:undefined);
        // Asymmetric opaque return and a thin bright sill establish a deep
        // cassette through contrasting planes, without projecting into routes.
        skin("return","ivory",a-w*.39,cy,w*.19,ph,.037,west?paint.habitatCream:undefined);
        skin("sill","ivory",a,cy-ph/2-.045,w,.08,.042);
        skin("header","frame",a,cy+ph/2-.04,w,.08,.042);
        if(utility){
          if(id.startsWith("maintenance-back")){
            // The short rear segments flank the real door. Their folded jambs
            // and low wear plates turn toward that opening on both faces.
            const side=id.endsWith("-a")?1:-1;
            skin("threshold-jamb","ivory",a+side*w*.43,cy,w*.09,ph,.038);
            skin("threshold-wear","dark",a,cy-ph*.31,w*.66,ph*.25,.034);
            skin("threshold-marker","amber",a+side*w*.3,cy+ph*.15,w*.045,ph*.36,.038);
          }else if(id==="maintenance-west" && i===0){
            skin("intake-well","dark",a+w*.075,cy,w*.70,ph*.68,.034);
            for(let blade=0;blade<3;blade++)
              skin("intake-louvre","ivory",a+w*.075,cy+(blade-1)*ph*.18,w*.64,.09,.044);
          }else if(id==="maintenance-east" && i===1){
            skin("manifold-feed","ivory",a+w*.06,cy+ph*.19,w*.67,.07,.034);
            for(let valve=0;valve<3;valve++){
              const x=a+(valve-1)*w*.22+w*.06;
              skin("manifold-drop","ivory",x,cy-.03,.07,ph*.37,.035);
              skin("manifold-valve","amber",x,cy-ph*.20,w*.14,.09,.044);
            }
          }else{
            skin("inspection-seal","dark",a+w*.08,cy,w*.70,ph*.75,.034);
            skin("inspection-cover","ivory",a+w*.08,cy,w*.66,ph*.67,.039,paint.ionSteel);
            skin("inspection-latch","frame",a+w*.30,cy,.075,ph*.27,.044);
            skin("inspection-tag","cyan",a-w*.13,cy+ph*.17,w*.18,.045,.044);
          }
        }else if(west){
          // Readable room lighting and partial blinds instead of identical panes.
          skin("blind","frame",a+w*.225,cy+ph*.28,w*.35,ph*.14,.035);
          skin("room-light","amber",a-w*.225,cy+ph*.32,w*.25,.035,.039);
        }else{
          skin("transom","ivory",a,cy-.16,w,.055,.041);
          skin("console-silhouette","dark",a+w*.13,cy-ph*.35,w*.65,ph*.25,.035);
          skin("console-trace","cyan",a+w*.13,cy-ph*.28,w*.42,.025,.041);
        }
      }
      // An offset service return breaks the long facade into unequal masses.
      const edge=-length/2+.1;
      skin("end-return","ivory",edge,c.y,.14,h.y*2-.08,.04);
    }
  }
  // Every cassette fits its own wall segment; the space between segments stays open.
  function facade(id:string, axis:"x"|"z", sign:number, style:"habitat"|"service") {
    const s=solid(id),c=s.center,h=s.half,wide=axis==="z",half=wide?h.x:h.z;
    const put=(suffix:string,m:PgArtMaterial,along:number,y:number,w:number,height:number,offset:number,detail=false,tint?:number)=>
      box(`${id}:${suffix}`,m,wide?c.x+along:c.x+sign*(h.x+offset),y,wide?c.z+sign*(h.z+offset):c.z+along,wide?w:.012,height,wide?.012:w,detail,tint);
    const interior=style==="habitat"?"ivory":"frame";
    put("base", "dark",0,c.y-h.y+.15,half*2,.3,.010);
    put("crown",interior,0,c.y+h.y-.18,half*2,.36,.013,false,style==="habitat"?paint.habitatCoral:paint.ionSteel);
    put("light",style==="habitat"?"amber":"cyan",0,c.y+h.y-.26,half*2-.12,.045,.026);
    // Observation ribbons, paired residential panes and high service glazing
    // have distinct rhythms while remaining embossed on their own real wall.
    const ribbon=style==="habitat"&&id.endsWith("north");
    const bays=Math.max(1,Math.floor(half*2/(ribbon?4.8:2.5))),step=(half*2-.18)/bays;
    for(let i=0;i<bays;i++) {
      const a=(i-(bays-1)/2)*step,w=step-.18,ph=h.y*(style==="service"?.68:ribbon?.9:1.18),cy=c.y+(style==="service"?.38:0);
      put("window-reveal","dark",a,cy,w+.08,ph+.12,.016);
      put("window", "glass",a,cy,w,ph,.028,false,style==="habitat"?paint.habitatGlass:undefined);
      for(const side of[-1,1])put("window-jamb",interior,a+side*(w/2+.04),cy,.065,ph+.12,.042);
      put("window-sill",interior,a,cy-ph/2-.05,w+.16,.10,.043);
      if(style==="service"){
        put("service-panel","frame",a,c.y-.65,w,.52,.025,false,paint.ionSteel);
        for(let row=0;row<3;row++)put("vent","dark",a,c.y-.8+row*.14,w*.78,.045,.044);
        put("service-status","cyan",a+w*.3,c.y-.65,.05,.18,.044);
      }else if(ribbon){
        put("window-transom",interior,a,cy+.25,w,.065,.043);
        put("window-reading-light","amber",a,cy+ph/2-.1,w*.72,.035,.044);
      }else{
        put("window-mullion",interior,a+w*.12,cy,.075,ph,.043);
        // A partial opaque shade makes living quarters read as occupied rooms,
        // rather than another copy of the observation gallery's continuous glass.
        put("window-shade","ivory",a-w*.22,cy+ph*.3,w*.48,ph*.22,.044);
      }
    }
  }
  for(const [id,axis]of [["nova-suite-north","z"],["nova-suite-west","x"],["nova-suite-east","x"],["nova-suite-front-west","z"],["nova-suite-front-east","z"]]as const)
    for(const sign of[-1,1])facade(id,axis,sign,"habitat");
  // Roof fascia is part of the existing slab. Rounded portals are shallow
  // embossed discs backed by the outer upper wall, not pretend windows/holes.
  const roof=solid("nova-suite-roof");
  for(const sign of[-1,1]){
    box("nova-roof-reveal","dark",roof.center.x,6.46,roof.center.z+sign*(roof.half.z+.013),11.5,.12,.018);
    box("nova-roof-coping","ivory",roof.center.x,6.72,roof.center.z+sign*(roof.half.z+.013),11.5,.14,.018);
  }
  // Recessed fascia joints articulate the existing slab silhouette, without
  // inventing roof equipment or a climbable parapet that lacks collision.
  for(let i=0;i<5;i++)for(const sign of[-1,1])
    box("nova-roof-fascia-joint","frame",roof.center.x-4.6+i*2.3,6.58,roof.center.z+sign*(roof.half.z+.024),.045,.2,.008);
  for(const x of[-30.25,-22.25]){
    ctx.add("nova-observation-medallion","torus","frame",[x,4.95,-13.407,.43,.43,.22]);
    box("nova-medallion-core","amber",x,4.95,-13.393,.08,.08,.012);
  }
  // Entry canopy has a layered bright soffit with a generous clear lower entry.
  const canopy=solid("nova-entry-canopy");
  box("nova-canopy-soffit","soffit",-25,canopy.center.y-canopy.half.y-.012,.1,6.8,.018,4.0,false,paint.habitatCream);
  box("nova-canopy-nose","ivory",-25,3.5,2.218,7,.32,.025,false,paint.habitatCoral);
  box("nova-canopy-shadow","dark",-25,3.38,2.234,6.9,.065,.012);
  box("nova-canopy-entry-light","amber",-25,3.305,1.5,5.6,.012,.16);
  for(const x of[-27.75,-22.25]){
    box("nova-entry-bearing-reveal","dark",x,3.26,-.569,1.2,.09,.012);
    box("nova-entry-bearing-light","amber",x,3.26,-.56,.6,.035,.006);
  }
  // The continuous lower west bulkhead is a smooth running surface. Its broad
  // three service cassettes stay within 3cm of the collision face and below
  // the gallery; no projecting fins or vertical sticks catch the silhouette.
  box("ion-run-face","dark",12.637,1.6,25,.018,3.12,15.9);
  box("ion-run-base","dark",12.624,.16,25,.012,.28,15.9);
  box("ion-run-guide","cyan",12.619,.72,25,.008,.045,15.6);
  // A closed shutter, diagnostic console and cooling hatch have distinct silhouettes.
  box("ion-run-shutter-border","ivory",12.625,1.7,19.7,.01,2.45,3.9,false,paint.ionBrass);
  box("ion-run-shutter","dark",12.618,1.7,19.7,.008,2.26,3.68);
  for(let row=0;row<6;row++)box("ion-run-shutter-leaf","frame",12.613,.74+row*.38,19.7,.005,.31,3.52,false,paint.ionSteel);
  box("ion-run-shutter-lock","amber",12.614,1,19.7,.004,.12,.35);
  box("ion-run-diagnostic-bezel","dark",12.624,1.93,24.55,.012,1.35,2.65);
  box("ion-run-diagnostic-screen","glass",12.616,1.93,24.55,.006,1.18,2.46);
  for(let row=0;row<4;row++)box("ion-run-diagnostic-readout","cyan",12.614,1.58+row*.22,24.15+row*.12,.004,.055,1.32-row*.2);
  box("ion-run-keypad","ivory",12.617,1.4,26.3,.01,.52,.36);
  box("ion-run-keypad-key","amber",12.613,1.4,26.3,.002,.08,.18);
  for(let row=0;row<7;row++)box("ion-run-cooling-louvre","dark",12.622,1.02+row*.23,31.35,.014,.12,1.55);
  ctx.add("ion-run-round-hatch","torus","frame",[12.623,1.9,29.4,.71,.71,.12],[0,Math.PI/2,0]);
  ctx.add("ion-run-hatch-lock","torus","frame",[12.619,1.9,29.4,.16,.16,.1],[0,Math.PI/2,0]);
  box("ion-run-hatch-label","amber",12.617,2.75,29.4,.006,.055,.75);
  // Small service codes stay legible as distinct one/two/three-bar patterns.
  // Their deliberately quiet warm marks do not compete with diagnostic data.
  for(const [z,count]of [[19.7,1],[24.55,2],[29.4,3]]as const)
    for(let i=0;i<count;i++)box("ion-run-bay-code","amber",12.615,2.97,z+(i-(count-1)/2)*.19,.006,.075,.09);
  // Ion's narrow two-storey service wing is darker and asymmetrical. Its actual
  // stair entrance and west upper doorway are not spanned by any facade piece.
  for(const [id,axis]of [["ion-service-back","x"],["ion-service-south","z"],["ion-control-back","x"],["ion-control-south","z"],["ion-control-front-a","x"],["ion-control-front-b","x"]]as const)
    for(const sign of[-1,1])facade(id,axis,sign,"service");
  for(const [id,accent]of [["ion-gallery","cyan"],["ion-control-roof","ivory"]]as const){
    const s=solid(id);
    for(const sign of[-1,1]){
      box(`${id}:beam`,"frame",s.center.x+sign*(s.half.x+.014),s.center.y,s.center.z,.02,s.half.y*2,s.half.z*2);
      box(`${id}:edge`,accent,s.center.x+sign*(s.half.x+.028),s.center.y+.08,s.center.z,.012,.045,s.half.z*2-.1);
    }
  }
  // Louvres and turbine face all sit on the real 2m-wide tower. The upper
  // silhouette is authored collision, rather than solid-looking floating art.
  const tower=solid("ion-vent-tower");
  for(const sign of[-1,1]){
    box("ion-tower-face","dark",16+sign*1.013,7.85,31.2,.018,2.65,2.02);
    for(let i=0;i<8;i++)box("ion-tower-louvre","ivory",16+sign*1.027,6.68+i*.31,31.2,.015,.1,1.8,true);
    box("ion-tower-status","cyan",16+sign*1.032,8.92,31.2,.012,.045,1.5);
  }
  ctx.add("ion-turbine-collar","torus","frame",[tower.center.x,7.85,30.13,.76,.76,.20]);
  ctx.add("ion-turbine-core","torus","frame",[tower.center.x,7.85,30.118,.5,.5,.12]);
  box("ion-tower-cap","ivory",16,9.19,31.2,2,.025,2.1);
  // The three existing tower levels retain their tall service silhouette;
  // dark joints and small identification bars give it a manufactured cadence.
  for(const y of[7.15,8.1])box("ion-tower-section-joint","dark",16,y,30.139,1.8,.045,.008);
  // Purposeful terminal tops stay within their existing cover's footprint.
  for(const id of["west-interior-console","west-gallery-terminal","east-interior-console","east-observatory-optics","maintenance-workbench"]){
    const s=solid(id),c=s.center,h=s.half;
    box(`${id}:work-surface`,"frame",c.x,c.y+h.y+.009,c.z,h.x*1.9,.014,h.z*1.9);
    box(`${id}:touch-display`,"glass",c.x,c.y+h.y+.02,c.z,h.x*1.3,.008,h.z*1.3);
    for(let i=0;i<3;i++)box(`${id}:display-row`,id.startsWith("east")?"cyan":"amber",c.x,c.y+h.y+.026,c.z+(i-1)*h.z*.32,h.x*.8,.004,.035);
  }
  // Furniture is backed by deliberate collision volumes. Cushion crowns rise
  // only four centimetres above the real bench top.
  const seat=solid("nova-lounge-seat");
  for(const dx of[-1.08,0,1.08])ctx.add("nova-lounge-seat:cushion","sphere","frame",[seat.center.x+dx,.46,-18.5,.51,.08,.59],undefined,false,paint.habitatCoral);
  box("nova-lounge-seat:front-rail","ivory",-30.5,.19,-17.838,3.35,.14,.018);
  for(const dx of[-1.08,0,1.08])box("nova-lounge-back:upholstery","frame",-30.5+dx,.75,-18.916,1.01,.64,.02,false,paint.habitatCoral);
  box("nova-suite-table:top","ivory",-30,4.5,-17.5,1.98,.024,1.48);
  box("nova-suite-table:inset","glass",-30,4.517,-17.5,1.6,.008,1.08);
  // An inset cabinet base reads as built furniture rather than a dark cube.
  // All fronts, reveals and pulls remain within 4cm of the original solid.
  for(const sign of[-1,1]){
    box("nova-suite-table:cabinet", "frame",-30,4.02,-17.5+sign*.76,1.88,.78,.012,false,paint.habitatCoral);
    box("nova-suite-table:drawer-reveal","dark",-30,4.13,-17.5+sign*.771,1.65,.025,.006);
    box("nova-suite-table:pull","ivory",-30,4.25,-17.5+sign*.781,.55,.045,.006);
    box("nova-suite-table:plinth","ivory",-30,3.59,-17.5+sign*.762,1.9,.1,.012);
  }
  for(const sign of[-1,1])box("nova-suite-table:end-panel","frame",-30+sign*1.012,4.03,-17.5,.014,.8,1.4,false,paint.habitatCoral);
  // Flush room flooring is backed by the upper gallery. No new walking plane
  // or edge extends into the existing stair and doorway openings.
  box("nova-suite-floor:inlay","frame",-26.5,3.508,-17.25,10.4,.008,6.1,false,paint.habitatCream);
  for(const z of[-19.95,-14.55])box("nova-suite-floor:border","ivory",-26.5,3.514,z,10.1,.004,.065);
  for(let x=-31;x<=-22;x+=1.5)box("nova-suite-floor:joint","dark",x,3.514,-17.25,.018,.004,5.3);
  ctx.add("nova-suite-table:interface","torus","frame",[-30,4.524,-17.5,.34,.34,.1],[Math.PI/2,0,0]);
  for(const id of["ion-repair-bench","ion-control-console"]){
    const s=solid(id),c=s.center,h=s.half;
    box(`${id}:countertop`,"ivory",c.x,c.y+h.y+.01,c.z,h.x*1.95,.018,h.z*1.96);
    box(`${id}:front-cabinet`,"frame",c.x-h.x-.014,c.y,c.z,.018,h.y*1.8,h.z*1.9,false,paint.ionSteel);
    for(const dz of[-.95,0,.95]){
      box(`${id}:drawer`,"dark",c.x-h.x-.026,c.y,c.z+dz,.006,h.y*1.25,.8);
      box(`${id}:handle`,"ivory",c.x-h.x-.033,c.y+.15,c.z+dz,.008,.055,.35);
    }
    if(id==="ion-control-console"){
      box(`${id}:screen`,"glass",c.x,c.y+h.y+.024,c.z,1,.008,2.5);
      for(let row=0;row<4;row++)box(`${id}:controls`,"cyan",c.x,c.y+h.y+.031,c.z-.9+row*.6,.65,.004,.06);
    }else{
      box(`${id}:work-mat`,"dark",c.x,c.y+h.y+.023,c.z,1.03,.006,2.5);
      for(const dz of[-.7,.4])ctx.add(`${id}:tool-ring`,"torus","frame",[c.x,c.y+h.y+.032,c.z+dz,.20,.20,.1],[Math.PI/2,0,0]);
    }
  }
  solid("ion-diagnostic-rack");
  box("ion-diagnostic-rack:backplate","ivory",17.426,1.95,30,.018,.87,2.95);
  for(const dz of[-.94,0,.94]){
    box("ion-diagnostic-rack:screen","glass",17.413,2.01,30+dz,.008,.51,.77);
    box("ion-diagnostic-rack:status","cyan",17.405,1.66,30+dz,.006,.04,.42);
  }
  for(const x of[-27.9,-22.1])ctx.add("nova-canopy-round-socket","torus","frame",[x,3.51,2.232,.12,.12,.12]);
  // The four box girders reach from the mast bearing into the folds of the
  // octagonal shell. Their lower flanges sit flush with its clearance plane.
  const cap=solid("center-relay-canopy"),base=cap.center.y-cap.half.y;
  for(const sx of[-1,1])for(const sz of[-1,1]){
    const yaw=-sx*sz*Math.atan2(1.65,2.66);
    ctx.add("relay-soffit-girder","box","dark",[-2+sx*1.54,base+.078,-7+sz*.955,2.53,.168,.32],[0,yaw,0]);
    ctx.add("relay-soffit-cassette","box","soffit",[-2+sx*1.54,base-.014,-7+sz*.955,2.54,.016,.21],[0,yaw,0]);
    ctx.add("relay-soffit-lens","box","amber",[-2+sx*2.22,base-.026,-7+sz*1.377,.56,.008,.11],[0,yaw,0]);
    box("relay-roof-cassette","ivory",-2+sx*1.83,5.89,-7+sz*1.27,3.22,.012,2.05);
    box("relay-roof-inset","frame",-2+sx*1.83,5.90,-7+sz*1.27,2.88,.006,1.72);
  }
  ctx.add("relay-bearing-socket","torus","frame",[-2,base-.022,-7,.844,.844,.16],[Math.PI/2,0,0]);
  for(const sign of[-1,1]){
    box("relay-cap-rim","cyan",-2,5.812,-7+sign*2.505,4.58,.04,.014);
    box("relay-core-casing","soffit",-2+sign*.426,3.98,-7,.012,3.08,.60);
    box("relay-core-energy","cyan",-2+sign*.438,3.95,-7,.012,2.42,.12);
    box("relay-core-spine","soffit",-2,3.98,-7+sign*.426,.62,3.08,.012,false,paint.transitNavy);
    for(const y of[2.61,5.29]){
      box("relay-core-bearing","frame",-2+sign*.445,y,-7,.018,.39,.90,false,paint.transitOrange);
      box("relay-core-bearing","frame",-2,y,-7+sign*.445,.88,.39,.018,false,paint.transitOrange);
    }
  }
}
