import * as THREE from "three";
import { BALANCE, brLandformHeightAt, brLandformsNear } from "@planetfall/shared";
import { environments, families, survey, viewsFor, type Environment, type Family, type Point, type View } from "./catalog";
import { buildStage, disposeTree, type Collider, type Stage } from "./stage";
import { BrNeonRenderer } from "../modes/battle-royale/br-neon";

if (!import.meta.env.DEV) throw new Error("The map inspector requires the Vite development server.");

const el = <T extends HTMLElement>(id:string) => document.getElementById(id) as T;
const canvas = el<HTMLCanvasElement>("viewport");
const family = el<HTMLSelectElement>("family");
const mode = el<HTMLSelectElement>("mode");
const map = el<HTMLSelectElement>("map");
const landmark = el<HTMLSelectElement>("landmark");
const speed = el<HTMLInputElement>("speed");
const selection = el("selection");
const labels = el("labels");
const status = el("status");
const captureLabel = el("capture-id");
const toggle = (id:string)=>el<HTMLInputElement>(id).checked;
const renderer = new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance"});
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
const camera=new THREE.PerspectiveCamera(66,1,.08,1800);
const ray=new THREE.Raycaster();
const pointer=new THREE.Vector2();
const keys=new Set<string>();
const transform=new THREE.Matrix4();
const instance=new THREE.Matrix4();
const worldPosition=new THREE.Vector3();
const worldRotation=new THREE.Quaternion();
const worldScale=new THREE.Vector3();
const wireframes=new Map<THREE.Material,boolean>();
const move=new THREE.Vector3();
const forward=new THREE.Vector3();
const right=new THREE.Vector3();
const settings={quality:"high",antialias:true,pixelRatio:1,lighting:true,shadows:false,hud:false};
const params=new URLSearchParams(location.search);
const automation=params.has("capture");
let env=environments[0];
let stage:Stage|undefined;
let bloom:BrNeonRenderer|undefined;
let current:View;
let scenario=0;
let selected:THREE.Intersection|undefined;
let selectionMarker:THREE.Box3Helper|undefined;
let colliderMesh:THREE.Group|undefined;
let boundsGroup:THREE.Group|undefined;
let displayDirty=true;
let dirty=true;
let dragging=false;
let captured=false;
let baselineLights:THREE.Light[]=[];
let latestObjects: ReturnType<typeof describe>[]=[];
let screenshotBusy=false;

function options(select:HTMLSelectElement, entries:readonly [string,string][], preferred:string) {
  select.replaceChildren(...entries.map(([value,label])=>new Option(label,value)));
  if(entries.some(([value])=>value===preferred)) select.value=preferred;
}

function load(next:Environment) {
  if(stage && env.key===next.key) return;
  clearSelection();
  clearHelpers();
  wireframes.clear();
  bloom?.dispose();
  bloom=undefined;
  stage?.dispose();
  renderer.renderLists.dispose();
  env=next;
  stage=buildStage(env);
  if(env.family==="BR"){
    bloom=new BrNeonRenderer(renderer,stage.scene,camera);
    bloom.setQuality("high");
  }
  renderer.toneMappingExposure=stage.exposure;
  renderer.shadowMap.type=stage.shadowType;
  el<HTMLInputElement>("shadows").checked=true;
  el<HTMLInputElement>("shadows").disabled=!stage.defaultShadows;
  baselineLights=stage.scene.children.filter(object=>object instanceof THREE.Light);
  status.textContent=env.map+" · "+env.submode;
  displayDirty=true;
}

function choose(next:Environment) {
  options(family,Object.entries(families),next.family);
  const candidates=environments.filter(e=>e.family===next.family);
  const modes=[...new Set(candidates.map(e=>e.submode))];
  options(mode,modes.map(m=>[m,m]),next.submode);
  options(map,candidates.filter(e=>e.submode===next.submode).map(e=>[e.key,e.map]),next.key);
  load(next);
  const landmarks=viewsFor(next);
  options(landmark,landmarks.map(v=>[v.id,v.location]),landmarks[0].id);
  place(landmarks[0]);
}

function place(view:View, exact?:{orientation:Point;quaternion?:[number,number,number,number]}) {
  current=view;
  scenario=view.scenario??0;
  camera.fov=view.fov??env.fov;
  camera.position.fromArray(view.position);
  camera.up.fromArray(view.up??[0,1,0]).normalize();
  camera.lookAt(new THREE.Vector3().fromArray(view.focus));
  if(exact?.quaternion) camera.quaternion.fromArray(exact.quaternion);
  else if(exact) camera.rotation.set(...exact.orientation);
  camera.updateProjectionMatrix();
  clearSelection();
  clearHelpers();
  dirty=true;
  displayDirty=true;
}

function clearSelection() {
  selected=undefined;
  if(selectionMarker){disposeTree(selectionMarker);selectionMarker=undefined;}
  selection.hidden=true;
}
function clearHelpers() {
  if(colliderMesh) disposeTree(colliderMesh);
  if(boundsGroup) disposeTree(boundsGroup);
  colliderMesh=boundsGroup=undefined;
  labels.replaceChildren();
}

function meshHits(x:number,y:number) {
  if(!stage) return [];
  pointer.set(x,y);
  ray.setFromCamera(pointer,camera);
  const visible:THREE.Mesh[]=[];
  stage.root.traverseVisible(object=>{
    if(object instanceof THREE.Mesh && object.visible && !object.userData.inspectorHud &&
      !/^(sky|backdrop|atmosphere)/i.test(object.name)) visible.push(object);
  });
  return ray.intersectObjects(visible,false).filter(hit=>
    hit.object instanceof THREE.Mesh && (Array.isArray(hit.object.material)?hit.object.material:[hit.object.material])
      .some(m=>m.visible && (!m.transparent || m.opacity>=.2) && m.type!=="ShaderMaterial"));
}
function round(array:number[]) {return array.map(n=>Number(n.toFixed(5)));}
function matrix(hit:THREE.Intersection) {
  transform.copy(hit.object.matrixWorld);
  if(hit.instanceId!==undefined && hit.object instanceof THREE.InstancedMesh){
    hit.object.getMatrixAt(hit.instanceId,instance);
    transform.multiply(instance);
  }
  return transform;
}
function hitId(hit:THREE.Intersection) {
  const object=hit.object;
  const chain:string[]=[];
  for(let node:THREE.Object3D|null=object;node&&node!==stage?.root;node=node.parent){
    chain.push((node.name||node.type)+"["+Math.max(0,node.parent?.children.indexOf(node)??0)+"]");
  }
  return chain.reverse().join("/")+(hit.instanceId===undefined?"":"#"+hit.instanceId);
}
function describe(hit:THREE.Intersection) {
  const object=hit.object as THREE.Mesh;
  matrix(hit).decompose(worldPosition,worldRotation,worldScale);
  let source:string|undefined;
  let authoredId:string|undefined;
  let generationKey:string|undefined;
  for(let node:THREE.Object3D|null=object;node;node=node.parent){
    source??=node.userData.source;
    authoredId??=node.userData.mapId??node.userData.id;
    generationKey??=node.userData.generationKey;
  }
  const geometry=object.geometry;
  return {
    name:object.name||null,authoredId:authoredId??null,sceneLocator:hitId(hit),instanceIndex:hit.instanceId??null,
    type:object.type,position:round(worldPosition.toArray()),
    rotation:round(new THREE.Euler().setFromQuaternion(worldRotation).toArray().slice(0,3) as number[]),
    scale:round(worldScale.toArray()),hitPoint:round(hit.point.toArray()),
    geometry:{type:geometry.type,vertices:geometry.getAttribute("position")?.count??0},
    materials:(Array.isArray(object.material)?object.material:[object.material]).map(material=>({
      name:material.name||null,type:material.type,color:"color" in material && material.color instanceof THREE.Color
        ? "#"+material.color.getHexString():null,transparent:material.transparent,opacity:material.opacity,
    })),
    parent:object.parent?.name||object.parent?.type||null,
    seed:env.seed,generationKey:generationKey??null,
    source:source??null,sourceModules:env.sourceModules,
  };
}
function highlight(hit:THREE.Intersection, color:number) {
  const mesh=hit.object as THREE.Mesh;
  mesh.geometry.computeBoundingBox();
  const box=mesh.geometry.boundingBox!.clone().applyMatrix4(matrix(hit));
  return new THREE.Box3Helper(box,color);
}
function pick(event:MouseEvent) {
  const hit=meshHits(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2)[0];
  clearSelection();
  if(!hit||!stage) {dirty=true;return;}
  selected=hit;
  selectionMarker=highlight(hit,0x72f5ff);
  stage.overlays.add(selectionMarker);
  el("object-data").textContent=JSON.stringify(describe(hit),null,2);
  selection.hidden=false;
  dirty=true;
}
function collisionOverlay(colliders:Collider[]) {
  const group=new THREE.Group();
  const edge=(geometry:THREE.BufferGeometry)=>{const edges=new THREE.EdgesGeometry(geometry);geometry.dispose();return edges;};
  const cube=edge(new THREE.BoxGeometry(1,1,1));
  const sphere=edge(new THREE.SphereGeometry(.5,16,8));
  const hexagon=edge(new THREE.CylinderGeometry(.5,.5,1,6));
  const material=new THREE.LineBasicMaterial({color:0xffba67,transparent:true,opacity:.72});
  for(const collider of colliders){
    let geometry:THREE.BufferGeometry=collider.shape==="sphere"?sphere:collider.shape==="hexagon"?hexagon:cube;
    if(collider.triangles){
      const triangles=new THREE.BufferGeometry();
      triangles.setAttribute("position",new THREE.BufferAttribute(collider.triangles.vertices,3));
      triangles.setIndex(new THREE.BufferAttribute(collider.triangles.indices,1));
      geometry=new THREE.WireframeGeometry(triangles);
      triangles.dispose();
    }
    const wire=new THREE.LineSegments(geometry,material);
    wire.position.fromArray(collider.position);
    wire.scale.fromArray(collider.size);
    if(collider.rotation) wire.rotation.set(...collider.rotation);
    group.add(wire);
  }
  // Keep geometry ownership explicit when a shape is unused on this map.
  for(const geometry of [cube,sphere,hexagon]) if(!group.children.some(child=>(child as THREE.LineSegments).geometry===geometry)) geometry.dispose();
  if(!group.children.length) material.dispose();
  return group;
}
function nearbyHits() {
  const unique=new Map<string,THREE.Intersection>();
  for(const [x,y] of [[0,0],[-.45,-.25],[.45,-.25],[-.42,.27],[.42,.27],[0,-.55],[0,.48]]){
    const hit=meshHits(x,y)[0];
    if(hit) unique.set(hitId(hit),hit);
  }
  return [...unique.values()];
}
function render() {
  if(!stage) return;
  stage.update(camera,scenario);
  if(displayDirty){
    baselineLights.forEach(light=>light.visible=toggle("lighting"));
    renderer.shadowMap.enabled=stage.defaultShadows&&toggle("shadows");
    stage.root.traverse(object=>{
      if(object.userData.inspectorHud) object.visible=!document.body.classList.contains("clean");
      if(!(object instanceof THREE.Mesh))return;
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!("wireframe" in material)) continue;
        if(!wireframes.has(material)) wireframes.set(material,Boolean(material.wireframe));
        const wire=toggle("wireframe")||wireframes.get(material)!;
        if(material.wireframe!==wire){material.wireframe=wire;material.needsUpdate=true;}
      }
    });
    if(colliderMesh) disposeTree(colliderMesh);
    colliderMesh=toggle("collision")?collisionOverlay(stage.colliders(scenario)):undefined;
    if(colliderMesh) stage.overlays.add(colliderMesh);
    displayDirty=false;
  }
  camera.updateMatrixWorld();
  stage.scene.updateMatrixWorld();
  if(boundsGroup) disposeTree(boundsGroup);
  boundsGroup=undefined;
  labels.replaceChildren();
  if(toggle("bounds")||toggle("identifiers")){
    boundsGroup=new THREE.Group();
    for(const hit of nearbyHits()){
      if(toggle("bounds")) boundsGroup.add(highlight(hit,0x96a7fb));
      if(!toggle("identifiers")) continue;
      const marker=document.createElement("span");
      const at=hit.point.clone().project(camera);
      marker.style.left=(at.x+1)*50+"%";
      marker.style.top=(1-at.y)*50+"%";
      marker.textContent=hit.object.name||hitId(hit).split("/").slice(-2).join("/");
      labels.append(marker);
    }
    stage.overlays.add(boundsGroup);
  }
  if(bloom) bloom.render();
  else renderer.render(stage.scene,camera);
  el("camera-readout").textContent="XYZ "+camera.position.toArray().map(n=>n.toFixed(2)).join(" / ")+"\nRotation ° "+
    [camera.rotation.x,camera.rotation.y,camera.rotation.z].map(n=>THREE.MathUtils.radToDeg(n).toFixed(1)).join(" / ")+" · FOV "+camera.fov+"°";
}

function resize() {
  renderer.setPixelRatio(automation?1:Math.min(devicePixelRatio,1.8));
  renderer.setSize(innerWidth,innerHeight);
  bloom?.resize();
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  dirty=true;
}
function clean(value:boolean){
  document.body.classList.toggle("clean",value);
  displayDirty=true;
  dirty=true;
}
function mark(id:string){
  captureLabel.hidden=!id;
  captureLabel.textContent=id;
}
function ground() {
  if(!stage) return;
  // Snap to the solid directly below. Planetfall gravity is radial.
  const up = new THREE.Vector3(0,1,0);
  if(env.family==="PF"){
    const bodies=stage.colliders(scenario);
    const center=new THREE.Vector3();
    const nearest=bodies.reduce((a,b)=>center.fromArray(a.position).distanceToSquared(camera.position)
      <center.fromArray(b.position).distanceToSquared(camera.position)?a:b);
    center.fromArray(nearest.position);
    up.subVectors(camera.position,center).normalize();
    camera.up.copy(up);
    const facing=camera.getWorldDirection(new THREE.Vector3()).projectOnPlane(up).normalize();
    camera.position.copy(center).addScaledVector(up,BALANCE.planetRadius+1.65);
    if(facing.lengthSq()>.1) camera.lookAt(new THREE.Vector3().copy(camera.position).add(facing));
  } else {
    const cursor=camera.position;
    const fallbacks=stage.colliders(scenario).filter(c=>!c.triangles&&!c.rotation&&Math.abs(c.position[0]-cursor.x)<=c.size[0]/2
      && Math.abs(c.position[2]-cursor.z)<=c.size[2]/2 && c.position[1]+c.size[1]/2<=cursor.y+.3);
    const landforms=env.family==="BR" ? brLandformsNear(cursor).map(land=>brLandformHeightAt(land,cursor)??-Infinity) : [];
    const height=Math.max(...fallbacks.map(c=>c.position[1]+c.size[1]/2),...landforms,env.family==="PG"?0:-Infinity);
    if (Number.isFinite(height)) cursor.y=height+1.65;
    else place(viewsFor(env).find(v=>/player height|right|plaza/i.test(v.location))??viewsFor(env)[0]);
  }
  dirty=true;
}

family.onchange=()=>choose(environments.find(e=>e.family===family.value)!);
mode.onchange=()=>choose(environments.find(e=>e.family===family.value&&e.submode===mode.value)!);
map.onchange=()=>choose(environments.find(e=>e.key===map.value)!);
landmark.onchange=()=>place(viewsFor(env).find(v=>v.id===landmark.value)!);
el("reset").onclick=()=>place(current);
el("ground").onclick=ground;
el("aerial").onclick=()=>place(viewsFor(env).find(v=>/overview|panorama|overhead|oblique/i.test(v.location))??viewsFor(env)[0]);
el("copy-object").onclick=async()=>{
  if(selected) await navigator.clipboard.writeText(JSON.stringify(describe(selected),null,2));
};
for(const id of ["lighting","shadows","collision","wireframe","bounds","identifiers"]) el(id).onchange=()=>{displayDirty=dirty=true;};
el("screenshot").onclick=()=>{
  if(!stage||screenshotBusy) return;
  screenshotBusy=true;
  const previous=document.body.classList.contains("clean");
  clean(true);
  render();
  canvas.toBlob(blob=>{
    if(blob){
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download=env.map.toLowerCase().replaceAll(" ","-")+"-"+new Date().toISOString().replaceAll(":","-")+".png";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }
    clean(previous);
    screenshotBusy=false;
  },"image/png");
};

canvas.addEventListener("contextmenu",e=>e.preventDefault());
canvas.addEventListener("pointerdown",e=>{
  canvas.focus();
  if(e.button===0) pick(e);
  if(e.button===2){dragging=true;canvas.setPointerCapture(e.pointerId);}
});
canvas.addEventListener("pointerup",()=>{dragging=false;});
canvas.addEventListener("pointercancel",()=>{dragging=false;});
canvas.addEventListener("pointermove",e=>{
  if(!dragging)return;
  camera.rotateOnWorldAxis(camera.up,-e.movementX*.0025);
  camera.rotateX(-e.movementY*.0025);
  if(Math.abs(camera.getWorldDirection(forward).dot(camera.up))>.995) camera.rotateX(e.movementY*.0025);
  dirty=true;
});
addEventListener("keydown",event=>{
  if(event.altKey||event.ctrlKey||event.metaKey) return;
  const target=event.target;
  if(target instanceof HTMLSelectElement||target instanceof HTMLInputElement&&target.type!=="checkbox") return;
  if(event.code==="KeyH"&&!event.repeat) clean(!document.body.classList.contains("clean"));
  if(["KeyW","KeyS","KeyA","KeyD","KeyQ","KeyE","ShiftLeft","ShiftRight"].includes(event.code)){
    keys.add(event.code);event.preventDefault();
  }
});
addEventListener("keyup",event=>keys.delete(event.code));
addEventListener("blur",()=>{keys.clear();dragging=false;});
addEventListener("resize",resize);
addEventListener("pagehide",()=>{bloom?.dispose();stage?.dispose();renderer.dispose();},{once:true});
let last=performance.now();
function frame(now:number){
  const dt=Math.min(.05,(now-last)/1000);
  last=now;
  if(keys.size){
    camera.getWorldDirection(forward);
    right.crossVectors(forward,camera.up).normalize();
    move.set(0,0,0).addScaledVector(forward,Number(keys.has("KeyW"))-Number(keys.has("KeyS")))
      .addScaledVector(right,Number(keys.has("KeyD"))-Number(keys.has("KeyA")))
      .addScaledVector(camera.up,Number(keys.has("KeyE"))-Number(keys.has("KeyQ")));
    const base=Math.max(1,Math.min(350,Number(speed.value)||14));
    if(move.lengthSq()) camera.position.addScaledVector(move.normalize(),dt*base*(keys.has("ShiftLeft")||keys.has("ShiftRight")?3:1));
    dirty=true;
  }
  if(dirty&&!captured){dirty=false;render();}
  requestAnimationFrame(frame);
}
type Reproduction = {position:Point;focus:Point;orientation:Point;quaternion?:[number,number,number,number];up:Point;fov:number;scenario:number;cameraHistory?:Point[]};
const api={
  catalog:survey,
  environments,
  measureRendering() {
    if (!stage) throw new Error("Load a map before measuring its renderer");
    const gl = renderer.getContext();
    const samples: number[] = [];
    for (let i = 0; i < 11; i++) {
      const start = performance.now();
      if (bloom) bloom.render();
      else renderer.render(stage.scene, camera);
      gl.finish();
      if (i >= 2) samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    const { calls, triangles, lines, points } = renderer.info.render;
    const { geometries, textures } = renderer.info.memory;
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    return {
      calls, triangles, lines, points, geometries, textures,
      medianMs: samples[Math.floor(samples.length / 2)],
      gpu: String(gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)),
    };
  },
  async capture(id:string,reproduction?:Reproduction) {
    const view=survey.find(candidate=>candidate.id===id);
    if(!view) throw new Error("Unknown screenshot "+id);
    const target=environments.find(e=>e.key===view.environment)!;
    captured=true;
    const changed=!stage||env.key!==target.key;
    load(target);
    const cameraHistory=target.family==="BR" ? (reproduction?.cameraHistory ?? survey.slice(0,survey.indexOf(view))
      .filter(v=>v.environment===view.environment).map(v=>v.position)) : undefined;
    if(changed&&cameraHistory) stage?.prepareCameraHistory?.(cameraHistory);
    for (const id of ["collision","wireframe","bounds","identifiers"]) el<HTMLInputElement>(id).checked=false;
    el<HTMLInputElement>("lighting").checked=true;
    el<HTMLInputElement>("shadows").checked=true;
    clean(true);
    place(reproduction?{...view,...reproduction}:view,reproduction);
    mark(id);
    render();
    await renderer.compileAsync(stage!.scene,camera);
    render();
    renderer.getContext().finish();
    latestObjects=nearbyHits().map(describe);
    return {
      id,environment:env.key,family:families[env.family],submode:env.submode,map:env.map,location:view.location,
      position:camera.position.toArray(),focus:current.focus,orientation:[camera.rotation.x,camera.rotation.y,camera.rotation.z],
      quaternion:camera.quaternion.toArray(),up:camera.up.toArray(),fov:camera.fov,scenario,seed:env.seed,cameraHistory,
      graphics:{...settings,shadows:renderer.shadowMap.enabled,bloom:Boolean(bloom),width:canvas.width,height:canvas.height},
      sourceModules:env.sourceModules,nearbyObjects:latestObjects,
    };
  },
  state:()=>({environment:env.key,position:camera.position.toArray(),orientation:camera.rotation.toArray(),object:selected&&describe(selected)}),
};
choose(environments.find(e=>e.key===params.get("environment"))??environments[0]);
resize();
if(automation) clean(true);
Object.assign(window,{mapInspector:api});
requestAnimationFrame(frame);
