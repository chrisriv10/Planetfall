import {PR_BALANCE} from "@planetfall/shared";
import {createPrArtKit,PR_ART_PALETTES,type PrArtContext,type PrArtQuality,type PrRoundArt} from "./pr-art-shared";

/** Containment art is peripheral or deep below elimination, never a false landing. */
export function createPrShatterdeckArt(ctx:PrArtContext):PrRoundArt {
 const kit=createPrArtKit(ctx,{...PR_ART_PALETTES.shatterdeck,primary:0x6b9bc6,secondary:0xae80c4,hazard:0xce7867,glow:0xbefcff,white:0xc1d5df}),{add,group}=kit;
 // Only the sunken reactor uses rings. Keep them slender so the depth stays open.
 const hoop=kit.geometries.torus,vertices=hoop.getAttribute("position");
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),y=vertices.getY(i),length=Math.hypot(x,y),cx=x/length,cy=y/length;
  vertices.setXYZ(i,cx+(x-cx)*.1,cy+(y-cy)*.1,vertices.getZ(i)*.1);
 }
 vertices.needsUpdate=true;
 hoop.computeBoundingBox();hoop.computeBoundingSphere();
 const decks=new Map<number,{low:number;high:number}>();
 let footprint=0;
 for(const {deck,center} of ctx.round.tiles){
  const level=decks.get(deck);
  if(level){level.low=Math.min(level.low,center.y);level.high=Math.max(level.high,center.y);}
  else decks.set(deck,{low:center.y,high:center.y});
  footprint=Math.max(footprint,Math.hypot(center.x,center.z)+PR_BALANCE.tileRadius);
 }
 const levels=[...decks.values()].sort((a,b)=>b.high-a.high);
 if(!levels.length){kit.dispose();throw Error("Shatterdeck containment requires a playable deck");}
 const top=levels[0].high,bottom=Math.min(...levels.map(level=>level.low));
 const spacing=Math.max(3,(top-bottom)/Math.max(1,levels.length-1));
 const radius=footprint+12,deep=ctx.round.killY-24;
 const spireTop=top+spacing*2.3,spireBase=ctx.round.killY-2;
 const spireY=(spireTop+spireBase)/2,spireHeight=spireTop-spireBase;
 const cage=group("shatterdeck-final-containment"),flow=group("shatterdeck-conduit-flow",undefined,1);
 // Each pylon has a conduit and a small band at each deck's elevation.
 const layers=["white","primary","secondary","hazard"] as const;
 for(let i=0;i<4;i++){
  const a=i*Math.PI/2,dx=Math.cos(a),dz=Math.sin(a),x=dx*radius,z=dz*radius;
  add("final-arena-spire","cone","dark",[x,spireY,z,1.25,spireHeight,1.25],cage);
  const spineOffset=.98;
  add("spire-energy-spine","box","dark",[x+dx*spineOffset,(top+bottom)/2,z+dz*spineOffset,.12,top-bottom+1.4,.12],cage);
  add("spire-crown","hex","neutral",[x,spireTop,z,.8,.5,.8],cage);
  add("spire-crown-collar","hex","neutral",[x,spireTop-1.2,z,1.4,.65,1.4],cage);
  add("spire-equipment-chest","box","dark",[x,spireTop-2.4,z,1.6,2,1.6],cage,[0,-a,0]);
  add("spire-beacon","sphere","glow",[x,spireTop+1,z,.4,.9,.4],cage);
  for(const [deck,level] of levels.entries()){
   const y=(level.low+level.high)/2,band=1.25*(spireTop-y)/spireHeight+.09;
   add("spire-deck-band","hex",layers[deck%layers.length],[x,y,z,band,.32,band],cage);
   add("spire-conduit-brace","box","dark",[x+dx*.46,y,z+dz*.46,1.15,.24,.22],cage,[0,-a,0]);
  }
  add("conduit-packet","hex","glow",[x+dx*spineOffset,0,z+dz*spineOffset,.17,.55,.17],flow);
 }
 // One scoreboard is supported by the rear pylon. Its crossbars make the
 // attachment readable across the arena and the other sightlines stay clear.
 const display=group("shatterdeck-final-display");display.position.set(0,top+spacing*.8,-radius+2.25);
 add("display-back","box","dark",[0,0,0,21,5,1],display);
 for(const y of [-1.7,1.7]){
  add("display-pylon-arm","box","dark",[0,y,-1.15,2.4,.8,2.6],display);
  add("display-luminous-border","box","secondary",[0,y,.54,20,.09,.08],display);
 }
 kit.label("SHATTERDECK / FINAL",[0,0,.52,18,2,1],display);
 // Reactor throat begins 24 m below the kill plane; it cannot conceal a live gap.
 const throatRadius=footprint*.75;
 const reactor=group("shatterdeck-deep-reactor");reactor.position.y=deep;
 for(let i=0;i<5;i++)add("reactor-depth-ring","torus",i%2?"hazard":"secondary",[0,-i*11,0,throatRadius*(1-i*.1),throatRadius*(1-i*.1),throatRadius*(1-i*.1)],reactor,[Math.PI/2,0,0]);
 add("reactor-terminal-core","sphere","hazard",[0,-55,0,5,9,5],reactor);
 const turbine=group("shatterdeck-void-turbine",reactor,2);
 for(let i=0;i<10;i++){const a=i*Math.PI/5;add("deep-rotor-fin","box","primary",[Math.cos(a)*throatRadius*.78,-12,Math.sin(a)*throatRadius*.78,2,6,8],turbine,[0,-a,0]);}
 kit.finish();let disposed=false,quality:PrArtQuality="high";
 return {
  update(ms){if(disposed)return;if(quality!=="low")flow.position.y=bottom+((ms*.002)%Math.max(1,top-bottom));if(quality==="high")turbine.rotation.y=-ms*.00009;},
  setQuality(q){quality=q;kit.setQuality(q);},
  dispose(){if(disposed)return;disposed=true;kit.dispose();},
 };
}
