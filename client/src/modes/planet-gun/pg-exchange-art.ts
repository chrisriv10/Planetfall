import type {PgSolid} from "@planetfall/shared";

type Finish = 'trim'|'cyan'|'amber'|'ivory'|'violet'|'deck';
type Box = readonly [number,number,number,number,number,number];

/** Surface-mounted exchange enamel, clockwork and route markings. All pieces
 * are backed by the supplied solid; no new cover or traversable silhouettes.
 * Uses the renderer's six existing material batches and no runtime objects. */
export function addExchangeArt(s:PgSolid,add:(key:string,finish:Finish,box:Box)=>void){
 const {x,y,z}=s.center,h=s.half,top=y+h.y,bottom=y-h.y;
 const put=(key:string,finish:Finish,a:number,b:number,c:number,w:number,t:number,d:number)=>add(s.id+'/'+key,finish,[a,b,c,w,t,d]);
 // u runs along the face, v is world height. Separate depth layers prevent
 // coplanar windows, frames and lettering. Maximum projection is 9 cm.
 const face=(axis:'x'|'z',sign:number,key:string,finish:Finish,u:number,v:number,w:number,t:number,depth=.018)=>{
  if(axis==='z')put(axis+sign+'/'+key,finish,x+u,v,z+sign*(h.z+depth),w,t,.012);
  else put(axis+sign+'/'+key,finish,x+sign*(h.x+depth),v,z+u,.012,t,w);
 };
 const framed=(axis:'x'|'z',sign:number,key:string,u:number,v:number,w:number,t:number)=>{
  face(axis,sign,key+'-reveal','trim',u,v,w,t);
  face(axis,sign,key+'-enamel','deck',u,v,w-.12,t-.12,.032);
  for(const side of [-1,1]){
   face(axis,sign,key+'-jamb'+side,'ivory',u+side*(w/2-.035),v,.045,t-.02,.048);
   face(axis,sign,key+'-rail'+side,'ivory',u,v+side*(t/2-.035),w-.02,.045,.048);
  }
 };
 // Rectilinear transit arrow, fully on its opaque backing plate.
 const arrow=(axis:'x'|'z',sign:number,key:string,u:number,v:number,dir:number,color:Finish)=>{
  face(axis,sign,key+'-shaft',color,u,v,.34,.045,.075);
  face(axis,sign,key+'-tip',color,u+dir*.18,v,.055,.055,.075);
  for(let i=1;i<3;i++)for(const dy of [-1,1])
   face(axis,sign,key+'-head'+i+dy,color,u+dir*(.18-i*.055),v+dy*i*.055,.055,.055,.075);
 };
 const hall=/^colony\/(arrivals|dispatch)-/.exec(s.id);
 const accent:Finish=hall?.[1]==='arrivals'?'cyan':'amber';

 if(s.id==='colony/exchange-beacon'){
  // A four-sided station clock: framed porcelain dial, twelve index blocks,
  // stepped hands and a restrained illuminated hub. Fixed decorative time.
  for(const axis of ['x','z'] as const)for(const sign of [-1,1]){
   framed(axis,sign,'clock',0,y+.36,1.88,1.88);
   for(let i=0;i<12;i++){
    const angle=i*Math.PI/6,major=i%3===0;
    face(axis,sign,'index'+i,'ivory',Math.sin(angle)*.72,y+.36+Math.cos(angle)*.72,
     major&&i%6!==0?.16:.055,major&&i%6===0?.16:.055,.061);
   }
   face(axis,sign,'minute','ivory',0,y+.64,.055,.56,.077);
   face(axis,sign,'hour','amber',.215,y+.36,.43,.075,.077);
   face(axis,sign,'hub','amber',0,y+.36,.12,.12,.083);
   face(axis,sign,'clock-base','trim',0,bottom+.21,2.12,.34);
   face(axis,sign,'clock-base-led','cyan',0,bottom+.21,.65,.04,.034);
   face(axis,sign,'clock-cap','ivory',0,top-.13,2.12,.18);
  }
 }else if(s.id==='colony/exchange-crown'){
  for(const axis of ['x','z'] as const)for(const sign of [-1,1]){
   const width=(axis==='z'?h.x:h.z)*2-.1;
   face(axis,sign,'cornice-shadow','trim',0,y-.05,width,.18);
   face(axis,sign,'cornice-enamel','ivory',0,y+.09,width,.06,.034);
   // Short station lights leave the long fascia quiet.
   for(const side of [-1,1])face(axis,sign,'cornice-light'+side,side<0?'cyan':'amber',side*width*.34,y-.04,.62,.045,.035);
  }
 }else if(/^colony\/exchange-(west|east)$/.test(s.id)){
  // Narrow end faces carry route plaques; broad solid flanks carry tall
  // opaque window cassettes, matching the existing neighborhood fenestration.
  const color:Finish=s.id.endsWith('west')?'amber':'cyan';
  for(const axis of ['x','z'] as const)for(const sign of [-1,1]){
   const width=(axis==='z'?h.x:h.z)*2;
   face(axis,sign,'plinth','trim',0,bottom+.17,width-.04,.32);
   face(axis,sign,'capital','trim',0,top-.19,width-.04,.34);
   face(axis,sign,'capital-led',color,0,top-.18,width*.55,.045,.035);
   framed(axis,sign,'window',0,y+.18,width-.24,2.35);
   face(axis,sign,'transom','ivory',0,y+.56,width-.36,.045,.052);
   if(axis==='x'){
    face(axis,sign,'mullion','ivory',0,y+.18,.045,2.2,.052);
    // Thin reflection strokes, rather than emissive glass planes.
    for(const side of [-1,1])face(axis,sign,'reflection'+side,'ivory',side*.42,y+.75,.035,.38,.052);
   }
   face(axis,sign,'route-plate','trim',0,bottom+.76,width-.26,.52,.035);
   // End faces point along the bridge. Broad faces point toward
   // the stairs (west descends south, east descends north).
   const side=s.id.endsWith('west')?-1:1;
   arrow(axis,sign,'route',0,bottom+.76,axis==='x'?-side:side,color);
  }
 }else if(s.kind==='stair'&&/^colony\/(west-flight|east-flight|arrivals-stair|dispatch-stair)-/.test(s.id)){
  const sign=/west-flight|dispatch-stair/.test(s.id)?1:-1;
  const color:Finish=/arrivals-stair|east-flight/.test(s.id)?'cyan':'amber';
  // Match the existing top-tread LEDs with a separate painted riser nosing.
  // The riser face is clear of the next step; side stripes stay below it.
  face('z',sign,'riser-nosing',color,0,top-.09,h.x*2-.2,.055);
  for(const side of [-1,1])face('x',side,'stair-cheek','ivory',0,top-.17,h.z*2-.12,.055);
 }else if(hall&&s.kind==='habitat'){
  // Habitat windows, piers and LEDs are already authored by pg-world.
  // Restrict the route color to its opaque header; don't duplicate the bays.
  const axis=h.x>h.z?'z':'x',width=Math.max(h.x,h.z)*2;
  if(width>.9)for(const sign of [-1,1]){
   face(axis,sign,'route-header',accent,0,top-.18,width-.26,.055,.079);
   if(width>2.6)for(const side of [-1,1])
    face(axis,sign,'route-header-stop'+side,'ivory',side*(width/2-.2),top-.18,.07,.12,.079);
  }
 }else if(/^colony\/(sill-|bridge-.*-edge|arrivals-(parapet|balcony)|dispatch-(parapet|balcony))/.test(s.id)){
  const axis=h.x>h.z?'z':'x',width=Math.max(h.x,h.z)*2;
  const color:Finish=hall?accent:s.id.includes('west')?'amber':'cyan';
  for(const sign of [-1,1]){
   framed(axis,sign,'balustrade',0,y,width-.16,h.y*2-.18);
   face(axis,sign,'balustrade-line',color,0,top-.18,width-.34,.045,.065);
   // A pair of enamel ribs gives the balustrades a built-in railing rhythm.
   for(const side of [-1,1])face(axis,sign,'balustrade-rib'+side,'ivory',side*width*.26,y,.055,h.y*2-.34,.065);
  }
 }else if(s.kind==='floor'&&/^colony\/(west-|east-|arrivals-|dispatch-)/.test(s.id)){
  const color:Finish=hall?accent:s.id.includes('west')?'amber':'cyan';
  // Inlaid lane-edge paint sits inside the deck and clear of pg-world's
  // front edge LED. No extra railings or false barriers on open galleries.
  for(const side of [-1,1])put('deck-guide'+side,color,x+side*(h.x-.2),top+.008,z,.045,.012,h.z*2-.4);
  if(h.z>1.5&&h.x>1.5){
   // Small paired landing marks tie each gallery to its colored stair route.
   for(const side of [-1,1])put('landing-mark'+side,'ivory',x+side*.22,top+.009,z-h.z+.45,.14,.014,.36);
  }
 }
}
