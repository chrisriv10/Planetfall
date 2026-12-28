import {addExchangeArt} from "./pg-exchange-art";
import {createPgRouteArt} from "./pg-route-art";
import { PG_INTERIORS } from "@planetfall/shared";
import { buildFurniture } from "../../interiors/installed-furniture";
import {PG_DISTRICT_PALETTE as P} from "./pg-district-palette";
import {pgPerimeterRailArt} from "./pg-perimeter-rail-art";
import * as THREE from "three";
import { PG_MAP } from "@planetfall/shared";
import {createPgEnvironmentBuilder} from "./pg-environment-builder";
import {buildPgNeighborhoodArchitecture,PG_AUTHORED_FACADE_IDS} from "./pg-neighborhood-architecture";
import {buildPgNeighborhoodStreets} from "./pg-neighborhood-streets";
import {createPgOrbitalEnvironment} from "./pg-orbital-environment";
import {createPgRelayCanopyArt} from "./pg-relay-canopy-art";

type Quality = "low" | "medium" | "high";
type Box = readonly [number, number, number, number, number, number];
/** All traversable silhouettes come from PG_MAP. Surface dressing is flush;
 * distant station scenery is outside the arena and never implies playable cover. */
export class PgWorldRenderer {
  readonly root = new THREE.Group();
  readonly routes:ReturnType<typeof createPgRouteArt>;
  private readonly detail = new THREE.Group();
  private readonly skyline = new THREE.Group();
  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly resources = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  private readonly batches = new Map<string, { material: THREE.Material; boxes: Box[]; parent: THREE.Group }>();
  private readonly hologram = new THREE.Group();
  private neighborhood:ReturnType<typeof createPgEnvironmentBuilder>;
  private orbital=createPgOrbitalEnvironment();
  private relayCanopy?:ReturnType<typeof createPgRelayCanopyArt>;
  private disposed = false;

  constructor(installed=true) {
    this.root.name = "nova-block";
    this.root.add(this.detail, this.skyline, this.hologram);
    this.resources.add(this.geometry);
    const material = (color: number, emissive = 0) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: .68, metalness: .24, emissive: color, emissiveIntensity: emissive });
      this.resources.add(m); return m;
    };
    const deck = material(P.deck), west = material(P.west), east = material(P.east);
    const ivory = material(P.ivory), trim = material(P.trim), garden = material(P.garden), maintenance=material(P.maintenance);
    const solarPaving=material(P.solarPaving),paving=material(0xffffff),plazaPaving=material(P.plazaPaving);
    const cyan = material(P.cyan, 1.15), amber = material(P.amber, 1), violet = material(P.violet, 1);
    const glass = material(P.glass, .16), runPanel=material(P.runPanel,.025);
    this.routes=createPgRouteArt({shell:east,porcelain:ivory,frame:trim,inset:runPanel,cyan,amber});
    this.root.add(this.routes.root);
    const soil=material(P.soil),leaf=material(P.leaf);
    // Restrained baked fill for shaded porcelain ceilings. A shared material
    // keeps the rooms readable without extra lights or changing outdoor walls.
    const soffit=material(0xe8e4dc,.17);soffit.roughness=.92;soffit.metalness=0;
    soffit.name="nova-porcelain-soffit";
    glass.roughness=.22;glass.metalness=.58;trim.roughness=.42;trim.metalness=.48;
    deck.roughness=.93;deck.metalness=.08;ivory.roughness=.57;garden.roughness=.86;
    this.neighborhood=createPgEnvironmentBuilder({ivory,soffit,frame:west,dark:trim,glass,soil,leaf,cyan,amber,violet,paving:plazaPaving});
    buildPgNeighborhoodArchitecture(this.neighborhood.context);buildPgNeighborhoodStreets(this.neighborhood.context);this.neighborhood.finish();this.root.add(this.neighborhood.root,this.orbital.root);
    // Group flush trim by material. Keep LOD children, physical bodies and
    // independently inspected fittings in separate batches.
    const finishes=new Set(["gallery-reveal","cover-base","cover-corner","cover-recess","plant-bed","entrance-threshold","contact-footprint","deck-joints","foundation","gallery-edge","machine-status","planter-light","entrance-status","foundation-lights","cover-shoulder","route-inlay","wayfinding-edge"]);
    const pavingTints: number[] = [];
    const add = (key: string, mat: THREE.Material, b: Box, parent = this.root) => {
      // District pads and connecting strips use the same static paving finish,
      // visibility and shadow settings, so they can share one instance batch.
      if(key==="connector-paving")key="district-paving";
      if(parent===this.root&&finishes.has(key))key="station-finish";
      key = `${key}:${mat.uuid}`;
      let batch = this.batches.get(key);
      if (!batch) { batch = { material: mat, boxes: [], parent }; this.batches.set(key, batch); }
      batch.boxes.push(b);
    };
    if(installed){
      const group=buildFurniture(PG_INTERIORS.flatMap(f=>f.items.map(item=>({...item,y:f.y}))),true);
      group.traverse(child=>{
        if(child instanceof THREE.Mesh){
          this.resources.add(child.geometry);
          for(const material of [child.material].flat())this.resources.add(material);
        }
      });
      this.root.add(group);
    }
    for (const s of PG_MAP.solids) {
      if(s.id.startsWith("installed/")||s.id.startsWith("station/"))continue;
      const c = s.center, h = s.half;
      if (s.id === "center-relay-canopy") {
        this.relayCanopy=createPgRelayCanopyArt(s);
        this.root.add(this.relayCanopy.root);
        continue;
      }
      // Shared kit silhouettes need value contrast from the blue ground deck.
      const color = s.id.startsWith("colony/")?(
        s.id.includes("exchange-beacon")?glass:
        s.id.includes("exchange-crown")?ivory:
        s.id.includes("exchange-")?west:
        s.kind==="stair"?maintenance:
        s.kind==="floor"?(s.id.includes("arrivals")||s.id.includes("west")?solarPaving:east):
        s.kind==="habitat"?(c.x<0?west:east):ivory
      ):s.kind === "tree"?soil:s.kind === "landscape"?garden:s.kind === "structure"?trim:s.kind === "rail" ? ivory : s.id.startsWith("maintenance-") ? maintenance : s.kind === "wall-run" || s.kind === "planter" ? garden : s.kind === "habitat" ? c.x < 0 ? west : east : s.kind === "transit" ? ivory : deck;
      if(s.kind==="rail"){
        const rail=pgPerimeterRailArt(s),palette={trim,deck,ivory,amber};add(`body-${color.uuid}`,color,rail.body);
        for(const detail of rail.details)add(detail.key,palette[detail.material],detail.box);
        continue;
      }
      add(`body-${color.uuid}`, color, [c.x,c.y,c.z,h.x*2,h.y*2,h.z*2]);
      if(s.id.startsWith("colony/")){
        const finishes={trim,cyan,amber,ivory,violet,deck};
        addExchangeArt(s,(_key,finish,b)=>add("concourse-"+finish,finishes[finish],b));
        if(s.kind==="stair"){
          const direction=/west-flight|dispatch-stair/.test(s.id)?1:-1;
          add("concourse-tread",direction>0?amber:cyan,[c.x,c.y+h.y+.008,c.z+direction*(h.z-.07),h.x*2-.14,.012,.075]);
        }
        if(s.kind!=="floor"&&s.kind!=="habitat")continue;
      }
      if (s.id === "orbital-deck"||s.id==="service-run-east"||s.id.startsWith("nova-")||s.id.startsWith("ion-")||s.id.startsWith("center-relay-")||s.id.startsWith("garden-bed-")||s.id==="transit-ticket-bank") continue;
      if ((s.kind === "habitat" || s.kind === "wall-run") && !PG_AUTHORED_FACADE_IDS.has(s.id)) {
        const wide = h.x > h.z, length = wide ? h.x * 2 : h.z * 2;
        // Insets sit on opaque collision-backed walls, never across an opening.
        for (const sign of [-1,1]) {
          const face = (along: number, y: number, width: number, height: number, m: THREE.Material, name: string, offset=.008) => {
            // Service panels remain nearly flush against a smooth run face.
            if(s.kind==="wall-run")offset=Math.min(offset*.62,.033);
            add(name, m, wide ? [c.x+along,y,c.z+sign*(h.z+offset),width,height,.012] : [c.x+sign*(h.x+offset),y,c.z+along,.012,height,width]);
          };
          const service=s.kind === "wall-run";
          const accent=service?cyan:c.x<0?amber:violet;
          // Layered structural cassette: dark reveal behind glass/door, then
          // a shallow frame. Smooth run faces project only centimetres.
          face(0,c.y+h.y-.14,length,.28,trim,"roof-fascia",.018);
          face(0,c.y+h.y-.06,length-.15,.055,ivory,"roof-coping",.042);
          face(0,.14,length,.28,trim,"wall-plinth",.018);
          face(0,c.y+h.y-.34,length-.3,.045,accent,"wall-light",.026);
          for(let along=-length/2+.23;along<length/2;along+=3.4)
            face(along,c.y,.18,h.y*2-.12,ivory,"structural-pilaster",.052);
          const step=service?3.4:2.5;
          for(let along=-length/2+step*.56;along<length/2-step*.32;along+=step){
            const ph=service?Math.min(2.65,h.y*1.25):Math.min(1.75,h.y*1.1),pw=service?2.75:2.05;
            const py=service?c.y:c.y+.04;
            face(along,py,pw+.16,ph+.18,trim,"bay-shadow",.010);
            face(along,py,pw,ph,service?runPanel:glass,"panel",.023);
            face(along,py-ph/2-.06,pw+.23,.1,ivory,"window-sill",.048);
            face(along,py+ph/2+.06,pw+.23,.1,ivory,"bay-header",.048);
            for(const side of[-1,1])face(along+side*(pw/2+.04),py,.07,ph,ivory,"bay-jamb",.048);
            if(service){
              face(along,1.05,pw*.8,.045,cyan,"run-guide",.041);
              face(along,py,.028,ph,trim,"run-panel-seam",.045);
              for(let v=0;v<4;v++)face(along,py+.65+v*.12,pw*.6,.035,trim,"service-vent",.041);
              face(along+pw*.35,py-.4,.08,.22,amber,"bay-status",.043);
            }else{
              face(along,py,.035,ph,ivory,"window-mullion",.048);
              face(along,py+ph*.22,pw,.028,ivory,"window-transom",.065);
              face(along-pw*.32,py+.15,.12,ph*.65,ivory,"glass-reflection",.034);
            }
          }
          // Crown equipment stays within the existing solid silhouette, so it
          // never masquerades as extra cover on a traversable roof.
          if(service)for(let along=-length/2+2;along<length/2-1;along+=4.5){
            face(along,c.y+h.y-.45,1.5,.32,trim,"roof-service-recess",.027);
            for(let q=0;q<5;q++)face(along-.5+q*.25,c.y+h.y-.45,.1,.24,ivory,"roof-service-fin",.054);
          }

        }
      }
      if (s.kind === "stair") add("tread",amber,[c.x,c.y+h.y+.008,c.z+(s.id.startsWith("west-gallery")?1:-1)*(h.z-.08),h.x*2-.16,.012,.08]);
      if (s.kind === "floor") {
        add("gallery-edge",cyan,[c.x,c.y+h.y+.008,c.z+h.z-.08,h.x*2,.012,.08]);
        for(const side of[-1,1]){
          add("gallery-fascia",ivory,[c.x,c.y,c.z+side*(h.z+.012),h.x*2,.32,.018]);
          add("gallery-reveal",trim,[c.x,c.y-.12,c.z+side*(h.z+.023),h.x*2,.045,.012]);
          for(let x=-h.x+.5;x<h.x-.4;x+=2)add("gallery-bolt",trim,[c.x+x,c.y+.04,c.z+side*(h.z+.024),.055,.055,.012],this.detail);
        }
      }
      if (s.kind === "utility" || s.kind === "transit") {
        for(const sign of[-1,1]){
          add("cover-base",trim,[c.x,c.y-h.y+.1,c.z+sign*(h.z+.012),h.x*2,.2,.018]);
          add("cover-shoulder",ivory,[c.x,c.y+h.y-.13,c.z+sign*(h.z+.02),h.x*2,.16,.025]);
          for(const side of[-1,1])add("cover-corner",trim,[c.x+side*(h.x-.13),c.y,c.z+sign*(h.z+.023),.18,h.y*2-.2,.03]);
          add("cover-recess",trim,[c.x,c.y,c.z+sign*(h.z+.012),h.x*1.5,h.y*1.3,.016]);
          add("cover-panel",deck,[c.x,c.y,c.z+sign*(h.z+.024),h.x*1.4,h.y*1.15,.012]);
        }
        // Equipment enclosures have authored end faces too: the ticket bank
        // presents its long X-facing flank to the main plaza approach.
        for(const sign of[-1,1]){
          const x=c.x+sign*h.x;
          add("cover-end-base",trim,[x+sign*.011,c.y-h.y+.09,c.z,.014,.16,h.z*2-.08]);
          add("cover-end-frame",ivory,[x+sign*.012,c.y,c.z,.014,h.y*1.5,h.z*1.82]);
          add("cover-end-panel",deck,[x+sign*.024,c.y,c.z,.010,h.y*1.3,h.z*1.68]);
          const bays=Math.max(1,Math.floor(h.z*2/2));
          for(let i=0;i<bays;i++){
            const z=c.z+(i-(bays-1)/2)*(h.z*1.6/bays),width=h.z*1.2/bays;
            for(let row=0;row<3;row++)add("cover-end-vent",trim,[x+sign*.033,c.y+(row-1)*h.y*.18,z,.008,.045,width],this.detail);
            add("cover-end-status",amber,[x+sign*.033,c.y-h.y*.4,z,.008,.035,Math.min(.16,width)]);
          }
        }
        // Covers read as machinery/terminals, with vents and maintenance panels.
        for (let x=-h.x+.3;x<h.x-.2;x+=.32) add("vents",trim,[c.x+x,c.y,c.z+h.z+.041,.12,h.y*1.35,.014],this.detail);
        add("machine-screen",glass,[c.x,c.y+h.y*.25,c.z-h.z-.041,h.x*1.5,h.y*.75,.014]);
        add("machine-status",cyan,[c.x,c.y+h.y*.4,c.z-h.z-.057,h.x*.9,.065,.014]);
        add("machine-cap",ivory,[c.x,c.y+h.y+.006,c.z,h.x*2,.008,h.z*2]);
      }
      if (s.kind === "planter") {
        // Inlaid hydroponic trays preserve the exact mantle/support surface.
        add("plant-bed",trim,[c.x,c.y+h.y+.006,c.z,h.x*2-.2,.01,h.z*2-.2]);
        for(let x=-h.x+.4;x<h.x-.2;x+=.6)for(let z=-h.z+.4;z<h.z-.2;z+=.6)
          add("plant-rosettes",garden,[c.x+x,c.y+h.y+.014,c.z+z,.42,.016,.42],this.detail);
        add("planter-light",cyan,[c.x,c.y+h.y-.12,c.z+h.z+.008,h.x*2-.3,.055,.012]);
      }

    }
    // Existing door openings retain their entire clear width. These are
    // threshold inlays and jamb strips on their adjacent solid faces.
    for(const [x,z,width,axis]of [[-25,-1,4,"x"],[-35,-11,4,"z"],[19,15,8,"z"],[35,15,8,"z"],[-2,29,2,"x"]] as const){
      const acrossX=axis==="x";
      add("entrance-threshold",trim,[x,.011,z,acrossX?width:.45,.012,acrossX?.45:width]);
      for(const side of[-1,1]){
        add("entrance-jamb",ivory,[x+(acrossX?side*(width/2+.07):.42),1.22,z+(acrossX?.42:side*(width/2+.07)),acrossX?.12:.024,2.4,acrossX?.024:.12]);
        add("entrance-status",cyan,[x+(acrossX?side*(width/2+.07):.44),1.38,z+(acrossX?.44:side*(width/2+.07)),acrossX?.04:.012,.62,acrossX?.012:.04]);
      }
    }
    // Embedded district paving: continuous authored routes connect the three
    // interior identities rather than isolated islands of decorative scatter.
    for(const [tint,x,z,sx,sz]of [[P.solarPaving,-25,-11,20,20],[P.voidPaving,27,17,16,20],[P.hydroPaving,-3,-26,34,7],[P.servicePaving,-2,25,10,8],[P.plazaPaving,0,0,24,18]]as const)
      { pavingTints.push(tint); add("district-paving",paving,[x,.002,z,sx,.003,sz]); }
    for(const [tint,x,z,sx,sz]of [[P.solarPaving,-24,5,22,3],[P.voidPaving,24,-8,22,3],[P.hydroPaving,-25,-26,12,2],[P.hydroPaving,21,-26,17,2],[P.servicePaving,-2,18,18,2],[P.servicePaving,7,24,4,2]]as const)
      { pavingTints.push(tint); add("connector-paving",paving,[x,.002,z,sx,.003,sz]); }
    for(const [x,z,sx,sz]of [[-24,3.6,20,.07],[24,-6.6,20,.07],[-3,-29.1,32,.07],[-2,17.1,18,.07]])
      add("route-inlay",ivory,[x,.009,z,sx,.008,sz]);
    // Contact bands are thin opaque inlays at the base of actual solids, not
    // transparent shadow planes spanning entrances or new walkable obstacles.
    for(const s of PG_MAP.solids)if(!s.id.startsWith("installed/")&&!s.id.startsWith("station/")&&s.kind!=="floor"&&s.kind!=="stair"&&s.center.y-s.half.y<.05){
      const c=s.center,h=s.half;
      add("contact-footprint",trim,[c.x,.006,c.z,h.x*2+.14,.008,h.z*2+.14]);
    }
    // Flat paving bands, expansion joints and route identity; no extra collision.
    for(let x=-44;x<=44;x+=4) add("deck-joints",trim,[x,.006,0,.018,.01,74],this.detail);
    for(let z=-36;z<=36;z+=4) add("deck-joints",trim,[0,.006,z,90,.01,.018],this.detail);
    for(const z of [-35,35])add("perimeter",amber,[0,.016,z,90,.018,.13]);
    for(const x of [-44,44])add("perimeter",amber,[x,.016,0,.13,.018,70]);
    for(const [x,z,sx,sz]of [[-40,0,2,56],[40,0,2,56],[0,-27,29,2],[0,17,22,2]])
      {
        const alongX=sx>sz;
        for(const side of[-1,1])add("wayfinding-edge",ivory,[x+(alongX?0:side*sx*.5),.012,z+(alongX?side*sz*.5:0),alongX?sx:.045,.008,alongX?.045:sz]);
      }
    // Underside structure and distant station are clearly beyond the playable deck.
    add("foundation",trim,[0,-2.7,0,88,4.4,72]);
    for(const x of [-34,0,34])add("foundation-lights",cyan,[x,-3.8,36.01,13,.12,.03]);
    this.buildLabels();
    // A lightweight open hologram above the collision-backed transit console.
    const ringGeometry = new THREE.TorusGeometry(1.45,.018,4,48);
    const holo = new THREE.MeshBasicMaterial({color:0x6cffe4,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending});
    this.resources.add(ringGeometry); this.resources.add(holo);
    for(let i=0;i<2;i++){const ring=new THREE.Mesh(ringGeometry,holo);ring.rotation.set(i*.7,0,i*.45);this.hologram.add(ring);}
    this.hologram.position.set(-2,7.5,-7);
    this.hologram.userData.cameraCollision=false;
    for(const [key,batch]of this.batches){
      const mesh=new THREE.InstancedMesh(this.geometry,batch.material,batch.boxes.length),matrix=new THREE.Matrix4();
      batch.boxes.forEach(([x,y,z,sx,sy,sz],i)=>{matrix.makeScale(sx,sy,sz);matrix.setPosition(x,y,z);mesh.setMatrixAt(i,matrix);});
      // Preserve the district palette without allocating a material for each pavement color.
      if(batch.material===paving)pavingTints.forEach((tint,i)=>mesh.setColorAt(i,new THREE.Color(tint)));
      mesh.name=key;mesh.receiveShadow=true;mesh.castShadow=key.startsWith("body-");mesh.computeBoundingSphere();batch.parent.add(mesh);
    }
    this.batches.clear();
    this.root.traverse(o=>{o.userData.cameraCollision=false;});
    this.setQuality("medium");
  }

  private buildLabels():void {
    if(typeof document==="undefined")return;
    for(const [text,x,y,z,color]of [["SOLAR / HABITAT 01",-25,2.35,-20.515,"#ffd5a1"],["NOVA HABITAT",-26.5,6.98,-13.245,"#ffd5a1"],["VOID / OBSERVATORY",27,2.35,26.515,"#d9c5ff"],["HYDROPONICS  /  ION RUN",-6,4.45,-30.565,"#a1ffe2"],["NOVA BLOCK / TRANSIT",-2,1.6,-9.065,"#a1ffe2"],["ION SERVICE / 04",12.515,6.95,27.5,"#a1ffe2"],["MAINTENANCE / 03",-5,2.25,29.435,"#ffe3a3"]] as const){
      const canvas=document.createElement("canvas");canvas.width=1024;canvas.height=128;const ctx=canvas.getContext("2d");if(!ctx)continue;
      ctx.fillStyle="#10232d";ctx.fillRect(0,0,1024,128);ctx.fillStyle=color;ctx.font="600 54px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,512,64);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      const mat=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});
      const width=text.startsWith("MAINTENANCE")?3.6:text.startsWith("ION")?6.5:text==="NOVA HABITAT"?6:text.startsWith("NOVA")?4.5:5.6;
      const geometry=new THREE.PlaneGeometry(width,text==="NOVA HABITAT"?.43:text.startsWith("ION")?.75:width/8);
      const mesh=new THREE.Mesh(geometry,mat);mesh.name=`district-sign:${text}`;mesh.position.set(x,y,z);if(text.startsWith("ION"))mesh.rotation.y=-Math.PI/2;if(text.startsWith("VOID")||text==="NOVA BLOCK / TRANSIT")mesh.rotation.y=Math.PI;
      this.resources.add(texture);this.resources.add(mat);this.resources.add(geometry);this.root.add(mesh);
    }
  }
  setQuality(quality:Quality):void {this.detail.visible=quality!=="low";this.skyline.visible=quality!=="low";this.hologram.visible=quality!=="low";this.neighborhood.setQuality(quality);this.orbital.setQuality(quality);this.root.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.castShadow=quality==="high"&&o.name.startsWith("body-");});}
  update(time:number):void {if(Number.isFinite(time))this.hologram.rotation.y=time*.00016;this.orbital.update(time);}
  dispose():void {if(this.disposed)return;this.disposed=true;this.routes.dispose();this.neighborhood.dispose();this.orbital.dispose();this.relayCanopy?.dispose();for(const resource of this.resources)resource.dispose();this.resources.clear();this.root.clear();}
}
