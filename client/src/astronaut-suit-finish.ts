import type {Color, MeshStandardMaterial} from "three";
import type {AstronautVisual} from "./astronaut";

export type AstronautSuitStyle = "pressure" | "courier" | "salvage" | "rescue";

const finishes = {
  rescue: {color:0xff7846, roughness:.43, metalness:.12, accentRoughness:.32, accentMetalness:.20},
  pressure: {color:0xd1e5f2, roughness:.34, metalness:.06, accentRoughness:.28, accentMetalness:.16},
  courier:  {color:0x33494c, roughness:.51, metalness:.22, accentRoughness:.37, accentMetalness:.25},
  salvage:  {color:0x826c60, roughness:.72, metalness:.49, accentRoughness:.62, accentMetalness:.36},
} as const;

interface OriginalFinish {
  style:AstronautSuitStyle;
  compile:MeshStandardMaterial["onBeforeCompile"];
  cacheKey:MeshStandardMaterial["customProgramCacheKey"];
  color:Color;
  roughness:number;
  metalness:number;
  accentRoughness:number;
  accentMetalness:number;
}
const originalFinishes=new WeakMap<AstronautVisual,OriginalFinish>();

/** The caller sets the equipped accent color. Only the housing color and panel finish vary here. */
export function applyAstronautSuitFinish(rig:AstronautVisual, style:AstronautSuitStyle|null):void {
  const original=originalFinishes.get(rig);
  if(original?.style===style || (!style && !original))return;
  const body=rig.torso.material,accent=rig.suitMaterial;
  if(original?.style==="rescue"){
    body.onBeforeCompile=original.compile;body.customProgramCacheKey=original.cacheKey;body.needsUpdate=true;
  }
  if(!style){
    if(original){
      body.color.copy(original.color);
      body.roughness=original.roughness;body.metalness=original.metalness;
      accent.roughness=original.accentRoughness;accent.metalness=original.accentMetalness;
      originalFinishes.delete(rig);
    }
    return;
  }
  if(original)original.style=style;
  else originalFinishes.set(rig,{
    style,compile:body.onBeforeCompile,cacheKey:body.customProgramCacheKey,color:body.color.clone(),roughness:body.roughness,metalness:body.metalness,
    accentRoughness:accent.roughness,accentMetalness:accent.metalness,
  });
  if(style==="rescue"){
    const saved=originalFinishes.get(rig)!;
    body.onBeforeCompile=(shader,renderer)=>{
      saved.compile.call(body,shader,renderer);
      shader.vertexShader=shader.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 rescueLocal;").replace("#include <begin_vertex>","#include <begin_vertex>\nrescueLocal=position;");
      shader.fragmentShader=shader.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 rescueLocal;").replace("#include <color_fragment>",`#include <color_fragment>
        // Conformal reflective shoulder chevrons and a navy emergency waist band.
        float band=1.-smoothstep(.045,.065,abs(rescueLocal.y+.15));
        float chevron=(1.-smoothstep(.026,.04,abs(rescueLocal.y-.28+abs(rescueLocal.x)*.48)))*step(.12,abs(rescueLocal.x));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.027,.064),band);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.97,.88),chevron);
      `);
    };
    body.customProgramCacheKey=()=>saved.cacheKey.call(body)+"-rescue-v1";
    body.needsUpdate=true;
  }
  const finish=finishes[style];
  body.color.setHex(finish.color);
  body.roughness=finish.roughness;body.metalness=finish.metalness;
  accent.roughness=finish.accentRoughness;accent.metalness=finish.accentMetalness;
}
