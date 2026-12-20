import * as THREE from "three";
import {createPrArtKit,type PrArtContext,type PrRoundArt} from "./pr-art-shared";

/** Terraces track their real support, with field cues driven by gravityScale. */
export function createPrFluxArt(ctx:PrArtContext):PrRoundArt {
 const kit=createPrArtKit(ctx),saved=new Map<THREE.Mesh,THREE.Material|THREE.Material[]>();
 for(const p of ctx.round.platforms){
  const parent=ctx.platforms.get(p.id);if(!parent)continue;const low=(p.gravityScale??1)<1;
  const surface=ctx.surfaces.get(p.id);if(surface){saved.set(surface,surface.material);surface.material=low?kit.materials.primary:kit.materials.neutral;}
  // A continuous inlay sets the race direction. Only the edge hardware changes
  // with the deck's gravity.
  kit.add("conservatory-processional-inlay","box",low?"neutral":"primary",[0,p.half.y+.006,0,5.4,.008,p.half.z*2-.45],parent);
  // Rounded inset skirt: all upper extents remain below the true surface.
  kit.add("terrace-curved-skirt","sphere","dark",[0,-1,0,p.half.x,.9,p.half.z],parent);
  for(const side of [-1,1]){
   kit.add("terrace-inset-field-channel","box",low?"glow":"secondary",[side*(p.half.x-1),p.half.y+.01,0,.38,.015,p.half.z*2-.5],parent);
   for(let j=0;j<5;j++)kit.add("terrace-scalloped-retainer","sphere","secondary",[side*(p.half.x-.9),-.45,(j-2)*p.half.z*.36,1,.8,1.9],parent);
  }
  if(low){
   // Instruments bolt onto the edge fascia. They leave the approach and the
   // overhead silhouette open so the rotating bar is the first thing in view.
   for(const side of [-1,1]){
    const x=side*(p.half.x+.45),z=p.half.z-1.5;
    kit.add("gravity-emitter-mount","box","dark",[x,-.2,z,1.3,.75,1.7],parent);
    kit.add("gravity-emitter-housing","hex","secondary",[x,1,z,.42,2.2,.42],parent);
    kit.add("gravity-emitter-lens","hex","glow",[x,2.15,z,.31,.16,.31],parent);
   }
  }
 }
 const canopyDeck=ctx.round.platforms.find(p=>(p.gravityScale??1)<1);
 const canopyParent=canopyDeck&&ctx.platforms.get(canopyDeck.id);
 if(canopyDeck&&canopyParent){
  // Two continuous ribs frame a short conservatory roof. Its open petal slats
  // keep the first rotor and the rest of the course visible from underneath.
  const canopy=kit.group("flux-conservatory-vault",canopyParent);
  const width=canopyDeck.half.x+1.6,spring=6.25,rise=5.4,segments=16;
  for(const side of [-1,1]){
   kit.add("vault-deck-bracket","box","dark",[side*width,-.35,0,3.5,1,3.5],canopy);
   kit.add("vault-pier","box","soft",[side*width,2.82,0,1.03,6.85,2.75],canopy);
   kit.add("vault-pier-cap","box","secondary",[side*width,spring-.18,0,1.3,.44,2.9],canopy);
  }
  for(let i=0;i<segments;i++){
   const a=i*Math.PI/segments,b=(i+1)*Math.PI/segments;
   const x1=-width*Math.cos(a),x2=-width*Math.cos(b);
   const y1=spring+rise*Math.sin(a),y2=spring+rise*Math.sin(b);
   const x=(x1+x2)/2,y=(y1+y2)/2,span=Math.hypot(x2-x1,y2-y1),tilt=Math.atan2(y2-y1,x2-x1);
   for(const z of [-1.22,1.22])kit.add("vault-rib","box","white",[x,y,z,span+.08,.17,.26],canopy,[0,0,tilt]);
   if(i>=3&&i<13)kit.add("vault-petal-louver","sphere",i%2?"secondary":"primary",[x,y+.055,0,span*.44,.09,1.32],canopy,[0,0,tilt]);
  }
 }
 // Flush segmented collector faces retain the full warm authoritative silhouette
 // while making the rotating obstacles legible as built machinery.
 for(const o of ctx.round.obstacles){
  if(o.kind!=="rotator")continue;const parent=ctx.obstacles.get(o.id);if(!parent)continue;
  for(let x=-o.half.x+.8;x<o.half.x-.5;x+=1.35){
   for(const face of [-1,1])kit.add("flux-collector-face","box","dark",[x,0,face*(o.half.z+.002),.9,o.half.y*1.15,.003],parent);
   kit.add("flux-collector-crown","box","dark",[x,o.half.y+.002,0,.9,.003,o.half.z*1.4],parent);
  }
  // Flush wraparound end guards join the side cartridges to their upper casing.
  for(const side of [-1,1]){
   kit.add("flux-drive-endplate","box","dark",[side*(o.half.x+.002),0,0,.003,o.half.y*1.45,o.half.z*1.4],parent);
   kit.add("flux-drive-shoulder","box","dark",[side*(o.half.x-.25),o.half.y+.002,0,.45,.003,o.half.z*1.8],parent);
  }
 }
 const bloom=kit.group("flux-bloom-landmark");bloom.position.set(33,2,-66);
 kit.add("flux-bloom-suspended-base","sphere","dark",[0,-5,0,9,3,9],bloom);
 kit.add("flux-bloom-energy-stem","cone","secondary",[0,8,0,1.6,23,1.6],bloom);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=Math.cos(a),z=Math.sin(a);
  kit.add("flux-bloom-outer-petal","sphere","primary",[x*9,13,z*9,3.7,1.3,9],bloom,[z*.5,a,x*.5]);
  kit.add("flux-bloom-inner-petal","sphere","white",[x*5,18,z*5,2.3,1,6],bloom,[z*.7,a,x*.7]);
 }
 kit.add("flux-bloom-core","sphere","glow",[0,18,0,3,4,3],bloom);
 const halo=kit.group("flux-bloom-orbit",bloom);
 kit.add("bloom-orbital-lens","torus","secondary",[0,11,0,15,15,15],halo,[Math.PI/2+.22,0,.3]);
 kit.add("bloom-sign-arm","box","dark",[3.75,8.5,2.4,8.95,.22,.42],bloom,[0,-Math.atan2(4.8,7.5),0]);
 kit.add("bloom-sign-housing","box","dark",[7.5,8.5,5.04,8.6,1.62,.46],bloom);
 kit.label("FLUX BLOOM",[7.5,8.5,5.29,8.2,1.45,1],bloom);
 const finish=ctx.round.finish;
 const finishDeck=finish&&ctx.round.platforms.find(p=>Math.abs(finish.center.z-p.center.z)<p.half.z);
 const finishParent=finishDeck&&ctx.platforms.get(finishDeck.id);
 if(finish&&finishDeck&&finishParent){
  const x=finishDeck.half.x+.65;
  const portal=kit.group("flux-finish-gantry",finishParent);
  portal.position.z=finish.center.z-finishDeck.center.z;
  for(const side of [-1,1]){
   kit.add("finish-gantry-bracket","box","dark",[side*x,-.25,0,1.9,.7,2.4],portal);
   kit.add("finish-gantry-leg","box","soft",[side*x,2.85,0,1,6.4,1.4],portal);
  }
  kit.add("finish-gantry-header","box","primary",[0,6.4,0,2*x+1,.9,1.4],portal);
  kit.label("FLUX TRANSFER COMPLETE",[0,6.45,.72,10,.85,1],portal);
 }
 kit.finish();let disposed=false,quality="high";
 return {update(ms){if(disposed)return;halo.rotation.y=quality==="low"?0:ms*.00008;},setQuality(q){quality=q;kit.setQuality(q);},dispose(){if(disposed)return;disposed=true;for(const [mesh,material]of saved)mesh.material=material;saved.clear();kit.dispose();}};
}
