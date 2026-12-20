import { createColonyInteriors } from "../../interiors/colony-interiors";
import * as THREE from "three";
import { brAuthoredDeckHeight } from "@planetfall/shared";
import { buildBrRoofMassing } from "@planetfall/shared";
import { BR_LANDFORMS } from "@planetfall/shared";
import {
  BR_ISLAND_OUTLINE,
  BR_ENTRANCE_HEADERS,
  BR_LOOT_SOCKETS,
  BR_MAP_BLOCKS,
  BR_POIS,
  BR_ROADS,
  BR_SECONDARY_LOCATIONS,
  BR_STRUCTURES,
  BR_TERRACES,
  BR_TERRAIN_PATCHES,
  BR_TRAVERSAL,
  type BrPoi,
  type BrStructure
} from "@planetfall/shared";
import { QUALITY_PRESETS, type GraphicsQuality } from "../../settings";
import { BrMaterialLibrary } from "./br-materials";
import { layoutBrPoiLabel } from "./br-poi-label-layout";
import { brPoiLabelPresentation } from "./br-poi-label-presentation";
import { brWayfindingOpacity } from "./br-wayfinding-presentation";
import { brGravityColumnOpacity } from "./br-gravity-column-presentation";
import { buildBrNovaTowerPanelIdentity, type NovaPanelBounds } from "./br-nova-tower-panel-identity";
import { buildDistantFacadeParts, buildStorefrontFrameParts } from "./br-facades";
import { buildBrEntranceHeaderFinish } from "./br-entrance-header-finish";
import { buildBrFacadeSkin } from "./br-facade-skin";
import { createBrNexusCrown } from "./br-nexus-crown";
import { createBrReactorCrown } from "./br-reactor-crown";
import { buildBrWreckEngineMounts } from "./br-wreck-engines";
import { buildBrDoorwayParts, buildBrFreightPilasters } from "./br-facade-attachments";
import { brPlazaUvScale } from "./br-plaza-finish";
import { BR_COLONY_DECK_COLOR } from "./br-district-palette";
import { brColonyFinish, buildBrColonySurfaces, type BrColonySurfaceFinish } from "./br-colony-art";
import { buildBrLandformPlantingColors, buildBrLandformBlend, configureBrLandformMaterial } from "./br-landform-finish";
import { brAuthoredWallFinish } from "./br-authored-wall-finish";
import { buildBrUtilityCoverBatches } from "./br-utility-cover-finish";
import { buildBrConnectiveGreens } from "./br-connective-greens";
import { brRestoredFacadeLedColor, buildBrEntranceLeds, buildBrFacadeLeds } from "./br-facade-leds";
import { buildBrFacadeSign, getBrFacadeSignText } from "./br-facade-signs";
import { buildBrRoadBends } from "./br-road-bends";
import { buildNovaEntrancePaving } from "./br-entrance-paving";
import { buildBrRooftopDetails, type BrRoofPart } from "./br-rooftop-details";
import { buildReactorInterior } from "./br-reactor-interior";
import { buildReactorFloorChannels } from "./br-reactor-floor";
import { buildNexusPlaza } from "./br-nexus-plaza";
import { buildBrRoadMarkings } from "./br-road-markings";
import { spinBrMachinery } from "./br-machinery";
import { createBrTransitOrbit } from "./br-transit-craft";
import { freezeBrStaticTransforms } from "./br-static-transforms";
import { buildGrowhouseRoof } from "./br-growhouse";
import { buildRetailInterior } from "./br-retail-interiors";
import { buildInteriorSurfaces } from "./br-interior-surfaces";
import { buildFunctionalInterior } from "./br-functional-interiors";
import { buildHotelLobbyFinishes, buildResidentialInterior, buildResidentialCeiling, buildResidentialLandingMarkers, buildResidentialServiceWall, buildResidentialEntranceWall, buildResidentialRampSkins } from "./br-residential-interiors";
import { buildCargoCrane, buildIndustrialRoof } from "./br-industrial";
import { buildWreckRoof, buildWreckInterior } from "./br-wreck";
import { buildBrWreckPanelIdentity } from "./br-wreck-panel-identity";
import { buildWreckExterior } from "./br-wreck-exterior";
import { buildFoundryEngines } from "./br-foundry";
import { buildRoadsideInfrastructure, type RoadsideFinish } from "./br-roadside-infrastructure";
import { buildBrRoadSurfaces } from "./br-road-surfaces";
import { buildBrRoadRouteGradeDetails } from "./br-road-grade-details";
import { buildBrTransitCourtDressing } from "./br-transit-court";
import { buildBrSouthExchangeDressing } from "./br-south-exchange";
import { buildBrWestJunctionDressing } from "./br-west-junction";
import { buildBrTransferYardDressing } from "./br-transfer-yard";
import { buildBrCivicFrontageDressing } from "./br-civic-frontage";
import { buildBrNovaLandingDressing } from "./br-nova-landing";
import { buildBrEngineGateFrontage } from "./br-engine-gate-frontage";
import { buildBrCoolantFrontage } from "./br-coolant-frontage";
import { buildBrNorthCivicFrontage } from "./br-north-civic-frontage";
import { buildBrNorthCivicIdentity } from "./br-north-civic-identity";
import { buildBrTerrainSurface } from "./br-terrain-surfaces";
import { buildMaintenanceStrips } from "./br-maintenance-strips";
import { buildMallDirectories } from "./br-mall-directories";
import { buildMallWallBays } from "./br-mall-wall-bays";
import { buildMallRampSkins } from "./br-mall-ramp-skins";
import { buildMallCeilingEdges } from "./br-mall-ceiling-edges";
import { buildPerimeterArmor } from "./br-perimeter-armor";
import { buildDeckTransitions, type DeckTransitionPart } from "./br-deck-transitions";
import { buildBrSectorFields, type BrSectorFieldPart } from "./br-sector-fields";
import { buildBrLandingZoneMarkings, type BrLandingMarkingFinish } from "./br-landing-zone-markings";
import { buildMallArcade, buildMallShopfrontSigns } from "./br-mall-atrium-walls";
import { buildBrRoofServiceUnits, createBrRoofServiceGeometry, type BrRoofServiceFamily } from "./br-building-architecture";
import { buildFoundryInterior } from "./br-foundry-interior";
import { buildConnectiveClusters, type ConnectiveClusterPart } from "./br-connective-clusters";
import { buildBrCorridorGroves, type BrCorridorGrovePart } from "./br-corridor-groves";
import { buildBrIslandDeckGeometry } from "./br-island-deck";
import { buildBrTerraceDetails, type BrTerraceDetailPart } from "./br-terrace-details";
import { buildBrRaisedDeckDetails, type BrRaisedDeckPart } from "./br-raised-deck-details";
import { buildBrAuthoredDistrictProps, type BrDistrictPropPart } from "./br-authored-district-props";
import { buildBrContextVehiclePlacements } from "./br-context-placements";
import { buildBrNovaStreetscape } from "./br-nova-streetscape";
import { buildBrEastRimStreetscape } from "./br-east-rim-streetscape";
import { buildBrAcademyPromenade } from "./br-academy-streetscape";
import { createBrAcademyLowerFrontage } from "./br-academy-lower-frontage";
import { buildBrSolarServiceFrontage, type SolarServicePart } from "./br-solar-service-frontage";
import { buildBrShipworksStreetscape } from "./br-shipworks-streetscape";
import { buildBrTransferBridgeDressing, type BrTransferBridgePart } from "./br-transfer-bridge-dressing";
import {
  buildBrAuthoredSecondaryDressing,
  buildBrAuthoredTransitionDressing,
  type BrAuthoredSecondaryDressing,
  type BrAuthoredSecondaryPart
} from "./br-authored-secondary-dressing";
import { buildBrSouthShipworksDressing, type BrSouthShipworksPart } from "./br-south-shipworks-dressing";
import { buildBrTerminalCrown, buildBrSouthTerminalBoardingSigns, buildBrSouthTerminalDressing, type BrSouthTerminalPart } from "./br-south-terminal-dressing";

export type BrPoiLabel = { sprite: THREE.Sprite; position: THREE.Vector3 };

type DistrictDetail = {
  group: THREE.Group;
  distant?: THREE.Group;
  silhouette?: THREE.Group;
  center: THREE.Vector3;
  visible: boolean;
  distanceScale?: number;
};

type MatrixSpec = {
  position: THREE.Vector3;
  scale: THREE.Vector3;
  rotationY?: number;
  rotationX?: number;
  rotationZ?: number;
  color?: THREE.Color;
};

const position = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
// Selected facade fields retain the original low-light saturation beneath
// the bright fixtures while using the same pane and structural batches.
const restoredFacadePaint=new Map([
  ["#65c9ff",new THREE.Color(0x7a9de8)],
  ["#ff6bba",new THREE.Color(0xc895b4)],
  ["#ee7ac4",new THREE.Color(0xb48cce)],
]);

export class BrWorldRenderer {
  readonly root = new THREE.Group();
  readonly collidableMeshes: THREE.Mesh[] = [];
  readonly poiLabels: BrPoiLabel[] = [];
  readonly materials = new BrMaterialLibrary();

  private readonly geometries = new Set<THREE.BufferGeometry>();
  private readonly roofServiceGeometries = new Map<BrRoofServiceFamily, THREE.BufferGeometry>();
  private readonly districtDetails: DistrictDetail[] = [];
  private readonly animated: THREE.Object3D[] = [];
  private readonly presentationDisposers: Array<() => void> = [];
  private readonly energyMaterials: THREE.Material[] = [];
  private readonly secondaryLabels:THREE.Sprite[]=[];
  private readonly wayfindingLabels: THREE.Sprite[] = [];
  private readonly roadsideSites = buildRoadsideInfrastructure();
  private connectiveClusterDetail: THREE.Group | null = null;
  private maintenanceDetail: THREE.Group | null = null;
  private deckTransitionDetail: THREE.Group | null = null;
  private sectorFieldDetail: THREE.Group | null = null;
  private corridorGroveDetail: THREE.Group | null = null;
  private roadsideDetail: THREE.Group | null = null;
  private southShipworksDetail: THREE.Group | null = null;
  private southTerminalEnhancedDetail: THREE.Group | null = null;
  private readonly qualityStreetscapes: Array<Record<GraphicsQuality, THREE.Group>> = [];
  private quality: GraphicsQuality;
  private disposed = false;
  private interiors?: ReturnType<typeof createColonyInteriors>;

  constructor(quality: GraphicsQuality, fixedWorld = false, overview = false, private readonly installed = true) {
    this.quality = quality;
    this.root.name = "orbital-isle";
    this.buildSurface();
    this.buildLandforms();
    this.buildRoads(overview);
    this.buildGameplayGeometry(overview);
    if(overview){
      // The home card shows the real island from hundreds of metres away.
      // Build its authored solids, distant facades, landmarks and vegetation;
      // room furniture and street-level micro-details cannot be read there.
      this.buildOverviewFacades();
      this.buildDistricts(true);
      this.buildGreenways();
      this.buildUnderside();
      freezeBrStaticTransforms(this.root,this.animated,fixedWorld);
      return;
    }
    this.buildTerraceDetails();
    this.buildArchitecture();
    if (this.installed) {
      this.interiors = createColonyInteriors();
      this.root.add(this.interiors.root);
    }
    this.buildDistricts();
    this.buildGreenways();
    this.buildSecondaryLocations();
    this.buildRaisedStreetscapes();
    this.buildTransferBridgeDressing();
    this.buildConnectiveDressing();
    this.buildSouthShipworksDressing();
    this.buildSouthTerminalDressing();
    const transit = createBrTransitOrbit();
    this.root.add(transit.pivot);
    this.animated.push(transit.pivot);
    this.presentationDisposers.push(transit.dispose);
    transit.pivot.visible=this.quality!=="low";
    this.buildConnectiveClusters();
    this.buildSectorFields();
    this.buildRoadsideInfrastructure();
    this.buildMaintenanceStrips();
    this.buildTraversal();
    this.buildUnderside();
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh && object.userData.cameraCollision === true) this.collidableMeshes.push(object);
    });
    freezeBrStaticTransforms(this.root, this.animated, fixedWorld);
  }

  setQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    if (this.maintenanceDetail) this.maintenanceDetail.visible = quality !== "low";
    if (this.deckTransitionDetail) this.deckTransitionDetail.visible = quality !== "low";
    if (this.sectorFieldDetail) this.sectorFieldDetail.visible = quality !== "low";
    if (this.connectiveClusterDetail) this.connectiveClusterDetail.visible = quality !== "low";
    if (this.corridorGroveDetail) this.corridorGroveDetail.visible = quality !== "low";
    if (this.roadsideDetail) this.roadsideDetail.visible = quality !== "low";
    if (this.southShipworksDetail) this.southShipworksDetail.visible = quality !== "low";
    if (this.southTerminalEnhancedDetail) this.southTerminalEnhancedDetail.visible = quality !== "low";
    for (const object of this.animated) {
      if (object.name === "south-terminal-orbit") object.visible = quality !== "low";
    }
    for (const tiers of this.qualityStreetscapes) for (const tier of ["low", "medium", "high"] as const) {
      tiers[tier].visible = tier === quality;
    }
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
        object.castShadow = quality === "high" && object.userData.cameraCollision === true;
      }
    });
    for (const detail of this.districtDetails) this.updateSilhouetteShadows(detail);
  }

  private updateSilhouetteShadows(detail: DistrictDetail): void {
    // Retain the existing near-sector shadow budget even though the solid
    // envelope now survives facade LOD. Distant silhouettes need no shadow pass.
    detail.silhouette?.traverse(object => {
      if (object instanceof THREE.Mesh) object.castShadow = this.quality === "high" && detail.visible && object.userData.cameraCollision === true;
    });
  }

  private buildLandforms():void {
    const material=this.materials.own((this.materials.surface("grass",8) as THREE.MeshStandardMaterial).clone());
    material.color.setHex(0xffffff);material.vertexColors=true;
    configureBrLandformMaterial(material);
    const deckTint=new THREE.Color(BR_COLONY_DECK_COLOR);
    for(const h of BR_LANDFORMS){
      const geometry=this.geometry(new THREE.BufferGeometry());
      geometry.setAttribute("position",new THREE.BufferAttribute(h.vertices.slice(),3));
      geometry.setIndex(new THREE.BufferAttribute(h.indices.slice(),1));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(Array.from(h.vertices).flatMap((value,index)=>index%3===0?[value/8,h.vertices[index+2]/8]:[]),2));
      geometry.computeVertexNormals();
      const colors=buildBrLandformPlantingColors(h,deckTint);
      geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
      geometry.setAttribute("landformBlend",new THREE.BufferAttribute(buildBrLandformBlend(h),1));
      const mesh=new THREE.Mesh(geometry,material);
      mesh.name=`landform-${h.id}`;mesh.userData.cameraCollision=true;mesh.receiveShadow=true;this.root.add(mesh);
    }
  }

  debugStats(): { objects: number; meshes: number; instances: number; visibleInstances:number; materials: number; visibleDistricts: number; visibleSecondaryLabels:number } {
    let objects = 0, meshes = 0, instances = 0, visibleInstances=0; const materials = new Set<THREE.Material>();
    this.root.traverseVisible(object=>{if(object instanceof THREE.InstancedMesh)visibleInstances+=object.count;});
    this.root.traverse((object) => {
      objects++;
      if (object instanceof THREE.Mesh || object instanceof THREE.InstancedMesh) {
        meshes++;
        if (object instanceof THREE.InstancedMesh) instances += object.count;
        const source = object.material; for (const material of Array.isArray(source) ? source : [source]) materials.add(material);
      }
    });
    return { objects, meshes, instances, visibleInstances, materials: materials.size, visibleDistricts: this.districtDetails.filter((detail) => detail.group.visible).length, visibleSecondaryLabels:this.secondaryLabels.filter(label=>label.visible).length };
  }

  update(camera: THREE.Camera, now: number): void {
    // Building silhouettes remain visible island-wide; only facade, signage and
    // interior dressing are sector-activated. Keeping aerial views out of the
    // near-detail tier prevents the Starliner sequence from rendering the whole
    // settlement's interiors at once.
    // High keeps a full nearby neighborhood rather than activating most of the
    // 1 km island at once. Distant shells still preserve skyline and landmark
    // silhouettes; only facade/interior/prop layers use this tighter budget.
    this.interiors?.update(camera);
    const maxDetailDistance = QUALITY_PRESETS[this.quality].worldDetailDistance;
    for (const detail of this.districtDetails) {
      const distance = camera.position.distanceTo(detail.center);
      const nextVisible = distance < maxDetailDistance * (detail.distanceScale ?? 1) + (detail.visible ? 36 : 0);
      if (nextVisible !== detail.visible) {
        detail.visible = nextVisible;
        detail.group.visible = nextVisible;
        if (detail.distant) detail.distant.visible = !nextVisible;
        this.updateSilhouetteShadows(detail);
      }
    }
    for (let index = 0; index < this.animated.length; index++) {
      const object = this.animated[index];
      if (!object.visible || (this.quality === "low" && object.name === "foundry-turbopump")) continue;
      const speed = Number(object.userData.rotationSpeed ?? .0002);
      spinBrMachinery(object, now * speed + Number(object.userData.rotationOffset ?? 0), object.userData.rotationAxis ?? "y");
      if (object.userData.pulse) {
        const base = Number(object.userData.baseScale ?? 1);
        object.scale.setScalar(base + Math.sin(now * .0024 + index) * .035);
      }
    }
    const columnOpacity = brGravityColumnOpacity(now * .001);
    for (const material of this.energyMaterials) material.opacity = columnOpacity;
    for(const label of this.secondaryLabels){
      const presentation=brPoiLabelPresentation(camera.position,label.position,camera.position,false);
      label.visible=camera.position.y<110&&presentation.visible&&camera.position.distanceTo(label.position)<175;
      if(!label.visible)continue;
      label.scale.set(presentation.scale*2,presentation.scale*.58,1);
      label.material.opacity=presentation.opacity;
    }
    // Route guidance is an annotation, not an overhead physical sign. A
    // camera-facing 17m quad must fade before the camera can pass through it.
    for (const label of this.wayfindingLabels) {
      const opacity = brWayfindingOpacity(camera.position.distanceTo(label.position));
      label.visible = opacity > 0;
      label.material.opacity = opacity;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.interiors?.root.removeFromParent();
    this.interiors?.dispose();
    this.interiors=undefined;
    for (const dispose of this.presentationDisposers) dispose();
    this.presentationDisposers.length = 0;
    // Geometry/material disposal does not release per-object instance buffers.
    // Helpers remove and dispose their own batches first; release those still
    // in the world before clearing it so the shared renderer can reclaim them.
    this.root.traverse(object => {
      if (object instanceof THREE.InstancedMesh) object.dispose();
    });
    for (const geometry of this.geometries) geometry.dispose();
    this.materials.dispose();
    this.geometries.clear();
    this.collidableMeshes.length = 0;
    this.poiLabels.length = 0;
    this.districtDetails.length = 0;
    this.animated.length = 0;
    this.energyMaterials.length = 0;
    this.secondaryLabels.length=0;
    this.wayfindingLabels.length = 0;
    this.qualityStreetscapes.length = 0;
    this.connectiveClusterDetail = null;
    this.maintenanceDetail = null;
    this.deckTransitionDetail = null;
    this.sectorFieldDetail = null;
    this.corridorGroveDetail = null;
    this.roadsideDetail = null;
    this.southShipworksDetail = null;
    this.southTerminalEnhancedDetail = null;
    this.root.clear();
  }

  private geometry<T extends THREE.BufferGeometry>(geometry: T): T {
    this.geometries.add(geometry);
    return geometry;
  }

  private buildSurface(): void {
    const shape = new THREE.Shape();
    BR_ISLAND_OUTLINE.forEach(([x, z], index) => index ? shape.lineTo(x, z) : shape.moveTo(x, z));
    shape.closePath();
    const shell = new THREE.Mesh(
      this.geometry(new THREE.ExtrudeGeometry(shape, { depth: 22, bevelEnabled: true, bevelSize: 4.6, bevelThickness: 3, bevelSegments: 3 })),
      this.materials.get("paintedMetal")
    );
    shell.rotation.x = Math.PI / 2;
    shell.position.y = -3;
    shell.receiveShadow = true;
    shell.userData.cameraCollision = true;
    this.root.add(shell);

    const panelTexture = this.materials.createPanelTexture();
    const panelMaterial = this.materials.own(new THREE.MeshStandardMaterial({ map: panelTexture, color: BR_COLONY_DECK_COLOR, roughness: .74, metalness: .25, polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1 }));
    // A single outline-triangulated skin keeps the tiled finish clipped to the
    // actual island silhouette. The former center-tested square instances
    // allowed their corners to extend beyond angled perimeter segments.
    const deckSkin = new THREE.Mesh(this.geometry(buildBrIslandDeckGeometry()), panelMaterial);
    deckSkin.name = "island-deck-skin";
    deckSkin.receiveShadow = true;
    this.root.add(deckSkin);

    for (const patch of BR_TERRAIN_PATCHES) {
      const key = patch.kind === "park" ? "grass" : patch.kind === "coolant" ? "glass" : patch.kind === "industrial" ? "concrete" : patch.kind === "landing" ? "paintedMetal" : "sidewalk";
      const plazaUv = patch.kind === "plaza" ? brPlazaUvScale(patch.size) : { x: 1, y: 1 };
      // A rotated surface can cross a real retaining edge. Its center height
      // cannot support the whole footprint: partition the finish, not collision.
      const vertices:number[]=[],uvs:number[]=[],indices:number[]=[];
      for(const fragment of buildBrTerrainSurface(patch)){
        const offset=vertices.length/3;
        for(const point of fragment.vertices)vertices.push(point.x,point.y,point.z);
        for(const uv of fragment.uvs)uvs.push(uv.u*plazaUv.x,uv.v*plazaUv.y);
        indices.push(...fragment.indices.map(index=>index+offset));
      }
      if(!indices.length)continue;
      const geometry=this.geometry(new THREE.BufferGeometry());
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(uvs,2));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      // Lawns deliberately overlay civic/farm plazas. Give their coplanar
      // finish its own decal layer rather than letting equal-depth surfaces fight.
      const deck = new THREE.Mesh(geometry, patch.kind === "plaza" ? this.materials.plazaSurface(patch.color,2) : this.materials.surface(key,patch.kind === "park" ? 3 : 2));
      deck.name=`terrain-finish-${patch.id}`;
      deck.receiveShadow = true;
      this.root.add(deck);
      const trim = new THREE.LineSegments(
        this.geometry(new THREE.EdgesGeometry(deck.geometry)),
        this.materials.own(new THREE.LineBasicMaterial({ color: patch.kind === "coolant" ? 0x70f5ff : 0x88a7b8, transparent: true, opacity: .7 }))
      );
      trim.position.copy(deck.position);
      trim.rotation.copy(deck.rotation);
      trim.userData.cameraCollision = false;
      this.root.add(trim);
    }

    const landingBatches = new Map<BrLandingMarkingFinish, MatrixSpec[]>();
    for (const part of buildBrLandingZoneMarkings()) {
      const batch = landingBatches.get(part.finish) ?? [];
      batch.push({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.scale.x, part.scale.y, part.scale.z),
        rotationY: part.rotationY
      });
      landingBatches.set(part.finish, batch);
    }
    for (const [finish, parts] of landingBatches) this.addInstances(
      this.root,
      this.materials.unitBox,
      this.materials.surface(finish, 3),
      parts,
      false
    );

    const rimPoints = BR_ISLAND_OUTLINE.map(([x, z]) => new THREE.Vector3(x, .25, z));
    // Thin guide-light bands clarify the silhouette without turning the whole
    // island edge into a blown-out neon tube; the armor modules carry the mass.
    for (const [y, radius, color, opacity] of [[.2, .48, 0x70f5ff, .68], [-7, .56, 0x2b668b, .5], [-16, .4, 0xa86bff, .32]] as const) {
      const curve = new THREE.CatmullRomCurve3(rimPoints.map((point) => point.clone().setY(y)), true, "catmullrom", .08);
      const rim = new THREE.Mesh(this.geometry(new THREE.TubeGeometry(curve, 144, radius, 6, true)), this.materials.translucent(color, opacity, true));
      rim.userData.cameraCollision = false;
      this.root.add(rim);
    }

    for (const batch of buildPerimeterArmor()) this.addInstances(
      this.root,
      batch.shape === "chamferedBox" ? this.materials.unitChamferedBox : this.materials.unitBox,
      this.materials.get(batch.finish),
      batch.parts.map((part) => ({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.scale.x, part.scale.y, part.scale.z),
        rotationY: part.rotationY
      })),
      false
    );
  }

  private buildRoads(overview=false): void {
    const curbs: MatrixSpec[] = [];
    const edgeLights: MatrixSpec[] = [];
    const dashMatrices: MatrixSpec[] = [];
    const crossings: MatrixSpec[] = [];
    const medians: MatrixSpec[] = [];
    const lampPosts: MatrixSpec[] = [];
    const lampBulbs: MatrixSpec[] = [];
    const gradeEdges: MatrixSpec[] = [];
    const gradeSupports: MatrixSpec[] = [];
    const gradeLights: MatrixSpec[] = [];
    const markingGroups={curb:curbs,"edge-light":edgeLights,dash:dashMatrices,crossing:crossings,"lamp-post":lampPosts,"lamp-bulb":lampBulbs};
    for(const part of overview?[]:buildBrRoadMarkings())markingGroups[part.role].push({
      position:position(part.position.x,part.position.y,part.position.z),
      scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY,rotationZ:part.rotationZ,
    });
    for(const part of overview?[]:buildBrRoadRouteGradeDetails()){
      const spec={position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY,rotationZ:part.rotationZ};
      (part.role==="edge"?gradeEdges:part.role==="support"?gradeSupports:gradeLights).push(spec);
    }
    for(const bend of overview?[]:buildBrRoadBends(BR_ROADS))for(const edge of [bend.edge,bend.outerEdge])for(let i=1;i<edge.length;i++){
      const a=edge[i-1],b=edge[i],dx=b.x-a.x,dz=b.z-a.z;
      curbs.push({position:position((a.x+b.x)/2,a.y+.039,(a.z+b.z)/2),scale:position(Math.hypot(dx,dz),.07,.24),rotationY:-Math.atan2(dz,dx)});
      if(i%2===1)edgeLights.push({position:position((a.x+b.x)/2,a.y+.08,(a.z+b.z)/2),scale:position(Math.hypot(dx,dz)*.7,.018,.07),rotationY:-Math.atan2(dz,dx)});
    }
    const roadVertices:number[]=[],roadUvs:number[]=[];
    for(const surface of buildBrRoadSurfaces(BR_ROADS)){
      for(let i=1;i<surface.vertices.length-1;i++){
        // X/Z polygons are CCW; reverse fan winding for upward-facing normals.
        for(const v of [surface.vertices[0],surface.vertices[i+1],surface.vertices[i]]){
          roadVertices.push(v.x,v.y,v.z);roadUvs.push(v.x/12,v.z/12);
        }
      }
    }
    const roadGeometry=this.geometry(new THREE.BufferGeometry());
    roadGeometry.setAttribute("position",new THREE.Float32BufferAttribute(roadVertices,3));
    roadGeometry.setAttribute("uv",new THREE.Float32BufferAttribute(roadUvs,2));roadGeometry.computeVertexNormals();
    const pavement=new THREE.Mesh(roadGeometry,this.materials.surface("road",4));pavement.name="continuous-road-network";pavement.receiveShadow=true;this.root.add(pavement);
    this.addInstances(this.root, this.materials.unitBox, this.materials.get("sidewalk"), curbs, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.get("brushedMetal"), edgeLights, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.surface("sidewalk",5), dashMatrices, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.surface("structuralWhite",5), crossings, false);
    this.addInstances(this.root, this.materials.unitChamferedBox, this.materials.get("industrialOrange"), medians, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.get("structuralDark"), lampPosts, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.get("windowLit"), lampBulbs, false);
    this.addInstances(this.root,this.materials.unitBox,this.materials.get("brushedMetal"),gradeEdges,false);
    this.addInstances(this.root,this.materials.unitBox,this.materials.get("structuralDark"),gradeSupports,false);
    this.addInstances(this.root,this.materials.unitBox,this.materials.get("windowLit"),gradeLights,false);
  }

  private buildGameplayGeometry(overview=false): void {
    // Literal solids remain identical. Bounded vertex-color box finishes
    // distinguish district terraces, exterior roof ramps and readable room slabs.
    const slabGeometries=new Map<string,THREE.BufferGeometry>();
    const batches=new Map<string,{geometry:THREE.BufferGeometry;material:THREE.Material;blocks:typeof BR_MAP_BLOCKS[number][]}>();
    for (const block of BR_MAP_BLOCKS) {
      if(block.id.startsWith("installed/"))continue;
      const bridgePier=block.id.startsWith("bridge-pier-");
      const greenwayTrunk=(block.id.startsWith("greenway-")||block.id.startsWith("landform-"))&&block.id.endsWith("-trunk");
      const authoredVisible=bridgePier||greenwayTrunk||block.kind==="platform"||block.kind==="ramp"||block.kind==="cover"||(block.kind==="wall"&&(overview||block.id.includes("-room-")||block.id.includes("-retaining-")))||(overview&&block.kind==="building");
      if(!authoredVisible)continue;
      const finish=brAuthoredWallFinish(block),slab=block.kind==="platform"||block.kind==="ramp";
      let geometry=this.materials.unitBox as THREE.BufferGeometry;
      let material=bridgePier||greenwayTrunk?this.materials.get("structuralDark"):block.kind==="cover"?this.materials.get("paintedMetal"):this.materials.get("structuralWhite");
      let finishKey="default";
      if(slab){
        finishKey=finish.slabBatchKey;
        let cached=slabGeometries.get(finishKey);
        if(!cached){
          cached=this.geometry(this.materials.unitBox.clone());
          const normals=cached.getAttribute("normal"),colors=new Float32Array(normals.count*3);
          for(let index=0;index<normals.count;index++){
            const normal=normals.getY(index),color=normal>.5?finish.slab.top:normal<-.5?finish.slab.underside:finish.slab.side;
            colors.set([color.r,color.g,color.b],index*3);
          }
          cached.setAttribute("color",new THREE.BufferAttribute(colors,3));slabGeometries.set(finishKey,cached);
        }
        geometry=cached;material=this.materials.authoredSlabMaterial();
      }else if(overview&&(block.kind==="wall"||block.kind==="building")){
        finishKey=`overview:${block.color}`;material=this.materials.districtShell(block.color);
      }else if(finish.kind==="room-wall"){
        finishKey=`room:${finish.family}`;material=this.materials.authoredRoomWall(finish.sourceColor);
      }else if(finish.kind==="retaining-wall"){
        finishKey=`retaining:${finish.family}`;material=this.materials.districtShell(finish.sourceColor);
      }
      const key=`${block.kind}:${finishKey}`;
      const batch=batches.get(key)??{geometry,material,blocks:[]};batch.blocks.push(block);batches.set(key,batch);
    }
    for (const {geometry,material,blocks} of batches.values()) {
      const matrices = blocks.map((block) => ({
        position: position(block.position.x, block.position.y, block.position.z),
        scale: position(block.size.x, block.size.y, block.size.z),
        rotationX: block.rotation?.x,
        rotationY: block.rotation?.y,
        rotationZ: block.rotation?.z
      }));
      this.addInstances(this.root,geometry,material,matrices,true);
    }
  }

  private buildTerraceDetails():void {
    const group=new THREE.Group();group.name="authored-terrace-details";
    const batches=new Map<string,BrTerraceDetailPart[]>();
    for(const part of BR_TERRACES.filter(terrace=>!terrace.gradedRoadAccess).flatMap(terrace=>buildBrTerraceDetails(terrace).map(part=>({...part,position:{...part.position,y:part.position.y+brAuthoredDeckHeight(terrace.position)}})))){
      const key=`${part.geometry}:${part.finish}:${part.role}`;
      const batch=batches.get(key)??[];batch.push(part);batches.set(key,batch);
    }
    for(const [key,batch] of batches){
      const [geometryKey,finish,role]=key.split(":") as [BrTerraceDetailPart["geometry"],BrTerraceDetailPart["finish"],BrTerraceDetailPart["role"]];
      const geometry=geometryKey==="octahedron"?this.materials.unitOctahedron:this.materials.unitBox;
      const material=role==="fascia"?this.materials.surface(finish,1):this.materials.get(finish);
      this.addInstances(group,geometry,material,batch.map(part=>({
        position:position(part.position.x,part.position.y,part.position.z),
        scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY
      })),false);
    }
    const raisedBatches=new Map<string,BrRaisedDeckPart[]>();
    for(const part of BR_TERRACES.filter(terrace=>terrace.gradedRoadAccess).flatMap(terrace=>buildBrRaisedDeckDetails(terrace))){
      const key=`${part.finish}:${part.role}`;
      const batch=raisedBatches.get(key)??[];batch.push(part);raisedBatches.set(key,batch);
    }
    for(const [key,batch] of raisedBatches){
      const [finish]=key.split(":") as [BrRaisedDeckPart["finish"]];
      this.addInstances(group,this.materials.unitBox,this.materials.get(finish),batch.map(part=>({
        position:position(part.position.x,part.position.y,part.position.z),
        scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY
      })),false);
    }
    this.root.add(group);
  }

  private buildArchitecture(): void {
    const finishes = new Map<string, THREE.MeshStandardMaterial>();
    for (const poi of [...BR_POIS,...BR_SECONDARY_LOCATIONS]) {
      const group = new THREE.Group();
      group.name = `detail-${poi.id}`;
      group.position.y=poi.position.y;
      // Structural envelopes remain visible when interiors and facade detail
      // are culled. Otherwise distant towers collapse into floating floor bands.
      const silhouette = new THREE.Group();
      silhouette.name = `architecture-silhouette-${poi.id}`;
      silhouette.position.y = poi.position.y;
      const distant = new THREE.Group();
      distant.name = `distant-facade-${poi.id}`;
      distant.position.y=poi.position.y;
      distant.visible = false;
      const distantWindows: MatrixSpec[] = [];
      const structures = BR_STRUCTURES.filter((structure) => structure.districtId === poi.id);
      const columns: MatrixSpec[] = [];
      const trims: MatrixSpec[] = [];
      const windowsDark: MatrixSpec[] = [];
      const windowsLit: MatrixSpec[] = [];
      const facadePlants: MatrixSpec[] = [];
      const roofUnits: MatrixSpec[] = [];
      const roofServices = new Map<BrRoofServiceFamily, MatrixSpec[]>();
      const roofEdges: MatrixSpec[] = [], roofAccents: MatrixSpec[] = [], roofSolar: MatrixSpec[] = [], roofVents: MatrixSpec[] = [];
      const doorFrames: MatrixSpec[] = [];
      const interiorProps: MatrixSpec[] = [];
      const facadePanels: MatrixSpec[] = [];
      const facadeLeds: MatrixSpec[] = [];
      const restoredFacadeLeds=new Map<string,MatrixSpec[]>();
      const interiorDark: MatrixSpec[] = [];
      const interiorLights: MatrixSpec[] = [];
      const railings: MatrixSpec[] = [];
      const shells: MatrixSpec[] = [];
      const massing: MatrixSpec[] = [];
      const glassVolumes: MatrixSpec[] = [];
      const accentVolumes: MatrixSpec[] = [];
      const machinery: MatrixSpec[] = [];
      const displayGlass: MatrixSpec[] = [];
      const mallEnergyPurple: MatrixSpec[] = [], mallEnergyCyan: MatrixSpec[] = [];
      const floorSeams: MatrixSpec[] = [], floorTrim: MatrixSpec[] = [];
      const interiorSurfaces: Record<BrColonySurfaceFinish, MatrixSpec[]> = {floor:[],ceiling:[],inlay:[]};
      const entrancePavers: MatrixSpec[] = [], entranceInsets: MatrixSpec[] = [], entranceDrains: MatrixSpec[] = [];
      const reactorFrames: MatrixSpec[] = [], reactorPanels: MatrixSpec[] = [], reactorEnergy: MatrixSpec[] = [], reactorWarnings: MatrixSpec[] = [];
      const growFrames: MatrixSpec[] = [], growGlass: MatrixSpec[] = [], growBases: MatrixSpec[] = [];
      const industrial = { frame: [] as MatrixSpec[], paint: [] as MatrixSpec[], metal: [] as MatrixSpec[], glass: [] as MatrixSpec[] };
      const solarCorners:Record<SolarServicePart["finish"],MatrixSpec[]>={structuralDark:[],structuralWhite:[],paintedMetal:[],brushedMetal:[],concrete:[]};
      const solarShells:Record<SolarServicePart["finish"],MatrixSpec[]>={structuralDark:[],structuralWhite:[],paintedMetal:[],brushedMetal:[],concrete:[]};
      const solarBacking:MatrixSpec[]=[];
      const structureBatches=[distantWindows,columns,trims,windowsDark,windowsLit,facadePlants,roofUnits,roofEdges,roofAccents,roofSolar,roofVents,doorFrames,interiorProps,facadePanels,facadeLeds,interiorDark,interiorLights,railings,shells,massing,glassVolumes,accentVolumes,machinery,displayGlass,mallEnergyPurple,mallEnergyCyan,floorSeams,floorTrim,entrancePavers,entranceInsets,entranceDrains,reactorFrames,reactorPanels,reactorEnergy,reactorWarnings,growFrames,growGlass,growBases,solarBacking,...Object.values(industrial),...Object.values(solarCorners),...Object.values(solarShells)];
      for (const structure of structures) {
        const batchStarts=structureBatches.map(batch=>batch.length),childStart=group.children.length;
        // Presentation helpers author local height above a district's deck;
        // the district group supplies its fixed world elevation. Gameplay,
        // collision and loot continue using the real elevated structure.
        const visualStructure:BrStructure={...structure,position:{...structure.position,y:0}};
        for (const part of buildBrRoofServiceUnits(visualStructure)) {
          const batch = roofServices.get(part.family) ?? [];
          batch.push({
            position: position(part.position.x, part.position.y + structure.position.y - poi.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z),
          });
          roofServices.set(part.family, batch);
        }
        const roofLoot=BR_LOOT_SOCKETS.find(socket=>socket.structureId===structure.id&&socket.kind==="roof");
        const visualRoofLoot=roofLoot?{...roofLoot,position:{...roofLoot.position,y:roofLoot.position.y-structure.position.y}}:undefined;
        const roofTargets:Record<BrRoofPart["finish"],MatrixSpec[]>={edge:roofEdges,accent:roofAccents,solar:roofSolar,vent:roofVents};
        for(const part of structure.id==="zero-spire"?[]:buildBrRooftopDetails(visualStructure,visualRoofLoot))roofTargets[part.finish].push({
          position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),
          rotationX:part.rotationX,rotationY:part.rotationY
        });
        for(const part of buildReactorFloorChannels(visualStructure)){
          (part.finish==="channel"?reactorFrames:part.finish==="energy"?reactorEnergy:reactorWarnings).push({
            position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)
          });
        }
        for (const part of buildNovaEntrancePaving(visualStructure)) {
          (part.finish === "paver" ? entrancePavers : part.finish === "inset" ? entranceInsets : entranceDrains).push({
            position: position(part.position.x, part.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z)
          });
        }
        for (const part of buildIndustrialRoof(visualStructure)) industrial[part.finish].push({
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z)
        });
        for(const part of buildInteriorSurfaces(structure)) if(!this.installed || part.rotationX===undefined) (part.finish==="seam"?floorSeams:floorTrim).push({
          position:position(part.position.x,part.position.y-structure.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationX:part.rotationX
        });
        for (const part of buildBrColonySurfaces(structure, BR_MAP_BLOCKS)) {
          interiorSurfaces[part.finish].push({
            position: position(part.position.x, part.position.y - poi.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z),
          });
        }
        const civicIdentity=buildBrNorthCivicIdentity(structure);
        const identityTargets={structuralDark:roofEdges,interiorWall:interiorProps,windowDark:displayGlass,
          brushedMetal:roofUnits,energyCyan:mallEnergyCyan,energyPurple:mallEnergyPurple,
          industrialOrange:reactorWarnings,windowLit:interiorLights};
        for(const part of civicIdentity.parts){
          const target=identityTargets[part.finish];
          target.push({position:position(part.position.x,part.position.y,part.position.z),
            scale:position(part.scale.x,part.scale.y,part.scale.z)});
        }
        const retail=civicIdentity.supported?{parts:[],signs:[]}:buildRetailInterior(structure);
        const retailTargets={frame:interiorDark,panel:interiorProps,glass:displayGlass,light:interiorLights,accent:accentVolumes,foliage:facadePlants};
        for(const part of retail.parts) retailTargets[part.finish].push({
          // Retail helpers already return height relative to the structure's
          // deck. The district group supplies world elevation once.
          position:position(part.position.x,part.position.y,part.position.z),
          scale:position(part.scale.x,part.scale.y,part.scale.z),
          color:part.color === undefined ? undefined : new THREE.Color(part.color)
        });
        for(const label of retail.signs) {
          const sign=this.materials.createMountedSign(label.text,{border:poi.color});
          sign.position.set(label.position.x,label.position.y,label.position.z); sign.rotation.y=label.rotationY;
          sign.scale.set(label.width,.58,1);group.add(sign);
        }
        for (const directory of buildMallDirectories(visualStructure)) {
          for (const part of directory.parts) retailTargets[part.finish].push({
            position: position(part.position.x, part.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z)
          });
          for (const label of directory.signs) {
            const sign = this.materials.createMountedSign(label.text, { border: poi.color });
            sign.position.set(label.position.x, label.position.y, label.position.z);
            sign.rotation.y = label.rotationY;
            sign.scale.set(label.width, label.height, 1);
            group.add(sign);
          }
        }
        for (const bay of buildMallWallBays(visualStructure)) {
          for (const part of bay.parts) {
            const spec = {
              position: position(part.position.x, part.position.y, part.position.z),
              scale: position(part.scale.x, part.scale.y, part.scale.z)
            };
            if (part.finish === "energyPurple") mallEnergyPurple.push(spec);
            else if (part.finish === "energyCyan") mallEnergyCyan.push(spec);
            else retailTargets[part.finish].push(spec);
          }
        }
        for (const part of buildMallArcade(visualStructure)) {
          const spec = {
            position: position(part.position.x, part.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z),
            rotationX: part.rotationX, rotationZ: part.rotationZ,
            color: part.color === undefined ? undefined : new THREE.Color(part.color)
          };
          if (part.finish === "energyPurple") mallEnergyPurple.push(spec);
          else if (part.finish === "energyCyan") mallEnergyCyan.push(spec);
          else retailTargets[part.finish].push(spec);
        }
        for (const label of buildMallShopfrontSigns(visualStructure)) {
          const sign=this.materials.createMountedSign(label.text,{border:label.text==="LUNAR GOODS"?"#71e6ff":"#bf8dff"});
          sign.position.set(label.position.x,label.position.y,label.position.z);
          sign.rotation.y=label.rotationY;
          sign.scale.set(label.width,label.height,1);
          group.add(sign);
        }
        for (const skin of this.installed ? [] : buildMallRampSkins(visualStructure)) {
          for (const part of skin.parts) {
            const spec = {
              position: position(part.position.x, part.position.y, part.position.z),
              scale: position(part.scale.x, part.scale.y, part.scale.z),
              rotationX: part.rotationX
            };
            if (part.finish === "energyPurple") mallEnergyPurple.push(spec);
            else if (part.finish === "energyCyan") mallEnergyCyan.push(spec);
            else if (part.finish === "brushedMetal") roofUnits.push(spec);
            else railings.push(spec);
          }
        }
        for (const ceiling of buildMallCeilingEdges(visualStructure)) {
          for (const part of ceiling.parts) {
            const spec = {
              position: position(part.position.x, part.position.y, part.position.z),
              scale: position(part.scale.x, part.scale.y, part.scale.z)
            };
            if (part.finish === "energyPurple") mallEnergyPurple.push(spec);
            else if (part.finish === "energyCyan") mallEnergyCyan.push(spec);
            else if (part.finish === "brushedMetal") roofUnits.push(spec);
            else railings.push(spec);
          }
        }
        const residential=this.installed ? { parts: [], signs: [] } : buildResidentialInterior(visualStructure);
        const landingMarkers=buildResidentialLandingMarkers(visualStructure);
        for(const part of landingMarkers.parts) retailTargets[part.finish].push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)});
        for(const label of landingMarkers.signs) {
          const sign=this.materials.createMountedSign(label.text,{border:"#8ca6b8"});
          sign.position.set(label.position.x,label.position.y,label.position.z);
          sign.scale.set(label.width,.55,1);group.add(sign);
        }
        for(const part of [...buildResidentialCeiling(visualStructure),...buildResidentialServiceWall(visualStructure),...buildResidentialEntranceWall(visualStructure),...(this.installed ? [] : buildResidentialRampSkins(visualStructure)),...buildHotelLobbyFinishes(visualStructure, this.installed),...residential.parts])
          (part.lightColor==="cyan"?mallEnergyCyan:part.lightColor==="purple"?mallEnergyPurple:retailTargets[part.finish])
            .push({
              position:position(part.position.x,part.position.y,part.position.z),
              scale:position(part.scale.x,part.scale.y,part.scale.z),
              rotationX:part.rotationX, rotationZ:part.rotationZ,
              color:part.color === undefined ? undefined : new THREE.Color(part.color)
            });
        for(const label of residential.signs) {
          const sign=this.materials.createMountedSign(label.text,{border:"#8ca6b8"});
          sign.position.set(label.position.x,label.position.y,label.position.z);sign.rotation.y=Math.PI/2;
          sign.scale.set(label.width,.45,1);group.add(sign);
        }
        for (const part of buildGrowhouseRoof(visualStructure)) {
          (part.finish === "frame" ? growFrames : part.finish === "glass" ? growGlass : growBases).push({
            position: position(part.position.x, part.position.y, part.position.z),
            scale: position(part.scale.x, part.scale.y, part.scale.z), rotationZ: part.rotationZ
          });
        }
        for (const part of buildDistantFacadeParts(visualStructure)) {
          distantWindows.push({ position: position(part.position.x,part.position.y,part.position.z), scale: position(part.scale.x,part.scale.y,part.scale.z) });
        }
        const facadeLedStart=facadeLeds.length, facadePanelStart=facadePanels.length;
        this.architectureMatrices(
          group, visualStructure, shells, columns, trims, windowsDark, windowsLit, roofUnits, doorFrames,
          interiorProps, interiorDark, interiorLights, railings, massing, glassVolumes, accentVolumes, machinery, facadePlants, structure, solarCorners, solarShells, solarBacking, facadePanels, facadeLeds, mallEnergyCyan
        );
        // Control hardware must mount to the real wall and clear the complete
        // existing interior kit. Both helper output and exclusions use local Y.
        if (structure.id === "helios-core") {
          const exclusions = [interiorProps, interiorDark, interiorLights].flatMap(batch => {
            const start = batchStarts[structureBatches.indexOf(batch)];
            return batch.slice(start).map(part => ({
              min: {x:part.position.x-part.scale.x/2,y:part.position.y-part.scale.y/2,z:part.position.z-part.scale.z/2},
              max: {x:part.position.x+part.scale.x/2,y:part.position.y+part.scale.y/2,z:part.position.z+part.scale.z/2}
            }));
          });
          for (const part of buildReactorInterior(structure, exclusions)) {
            (part.finish === "frame" ? reactorFrames : part.finish === "panel" ? reactorPanels : part.finish === "energy" ? reactorEnergy : reactorWarnings).push({
              position: position(part.position.x, part.position.y, part.position.z),
              scale: position(part.scale.x, part.scale.y, part.scale.z)
            });
          }
        }
        const restoredColor=brRestoredFacadeLedColor(visualStructure);
        const hotelReference=visualStructure.id==="comet-hotel-1";
        const restored:MatrixSpec[]=hotelReference?facadeLeds.splice(facadeLedStart):[];
        const paint=restoredColor&&restoredFacadePaint.get(restoredColor);
        if(paint)for(let part=facadePanelStart;part<facadePanels.length;part++)facadePanels[part].color=paint;
        for(const part of buildBrFacadeLeds(visualStructure)){
          const spec={
            position:position(part.position.x,part.position.y,part.position.z),
            scale:position(part.scale.x,part.scale.y,part.scale.z)
          };
          (restoredColor&&!hotelReference?restored:facadeLeds).push(spec);
        }
        if(!hotelReference||!restored.length)for(const part of buildBrEntranceLeds(visualStructure)){
          (restoredColor?restored:facadeLeds).push({
            position:position(part.position.x,part.position.y,part.position.z),
            scale:position(part.scale.x,part.scale.y,part.scale.z)
          });
        }
        const signText = getBrFacadeSignText(structure);
        const signLayout = signText ? buildBrFacadeSign(structure, signText) : null;
        if (signLayout) {
          const sign = this.materials.createMountedSign(signLayout.label.text, { border: poi.color });
          sign.name = `facade-sign-${structure.id}`;
          sign.userData.brFacadeSignOwner = structure.id;
          sign.position.set(signLayout.label.position.x, signLayout.label.position.y - structure.position.y, signLayout.label.position.z);
          sign.rotation.y = signLayout.label.rotationY;
          sign.scale.set(signLayout.label.width, signLayout.label.height, 1); group.add(sign);
          // Existing unit-box batches own the mount. Convert absolute heights
          // to local before the established per-building elevation pass below.
          for (const part of signLayout.parts) {
            (part.finish === "structuralDark" ? roofEdges : roofUnits).push({
              position: position(part.position.x, part.position.y - structure.position.y, part.position.z),
              scale: position(part.scale.x, part.scale.y, part.scale.z)
            });
          }
        }
        // A district can straddle a retaining edge. Apply each building's real
        // elevation once to all local helpers instead of assuming the center's
        // elevation supports every facade and interior.
        const relativeHeight=structure.position.y-poi.position.y;
        if(relativeHeight!==0){
          for(let batch=0;batch<structureBatches.length;batch++)for(let part=batchStarts[batch];part<structureBatches[batch].length;part++)structureBatches[batch][part].position.y+=relativeHeight;
          for(let child=childStart;child<group.children.length;child++)group.children[child].position.y+=relativeHeight;
        }
        if(restoredColor&&restored.length){
          const batch=restoredFacadeLeds.get(restoredColor)??[];
          for(const part of restored){
            part.position.y+=relativeHeight;
            batch.push(part);
          }
          restoredFacadeLeds.set(restoredColor,batch);
        }
      }
      this.addInstances(silhouette, this.materials.unitBox, this.materials.districtShell(poi.color), shells, true);
      this.addInstances(group, this.materials.unitBox, this.materials.districtFacade(poi.color), facadePanels, false);
      this.addInstances(group, this.materials.unitBox, this.materials.led(poi.color), facadeLeds, false);
      for(const [color,parts] of restoredFacadeLeds)
        this.addInstances(group,this.materials.unitBox,this.materials.led(color,true),parts,false);
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.get("structuralDark"), columns, false);
      this.addInstances(group, this.materials.unitBox, this.materials.accent(poi.color, .12), trims, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get(poi.style === "farm" ? "growGlass" : "windowDark"), windowsDark, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get(poi.style === "farm" ? "growGlass" : "facadeWindowLit"), windowsLit, false);
      this.addInstances(group, this.materials.unitOctahedron, this.materials.get("grass"), facadePlants, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("brushedMetal"), roofUnits, false);
      for (const [family, parts] of roofServices) {
        let geometry = this.roofServiceGeometries.get(family);
        if (!geometry) {
          geometry = this.geometry(createBrRoofServiceGeometry(family));
          this.roofServiceGeometries.set(family, geometry);
        }
        this.addInstances(group, geometry, this.materials.get("brushedMetal"), parts, false);
      }
      this.addInstances(group, this.materials.unitBox, this.materials.get("structuralDark"), roofEdges, false);
      this.addInstances(group, this.materials.unitBox, this.materials.accent(poi.color,.06), roofAccents, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("solarPanel"), roofSolar, false);
      this.addInstances(group, this.materials.unitCylinder, this.materials.get("brushedMetal"), roofVents, false);
      this.addInstances(group, this.materials.unitBox, this.materials.architecturalPaint(poi.color), doorFrames, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("interiorWall"), interiorProps, false);
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.get("structuralDark"), interiorDark, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("windowLit"), interiorLights, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("windowDark"), displayGlass, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("energyPurple"), mallEnergyPurple, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("energyCyan"), mallEnergyCyan, false);
      this.addInstances(group, this.materials.unitBox, this.materials.surface("paintedMetal",2), floorSeams, false);
      this.addInstances(group, this.materials.unitBox, this.materials.surface("sidewalk",2), floorTrim, false);
      const roomPalette = brColonyFinish(poi.style);
      for (const finish of Object.keys(interiorSurfaces) as BrColonySurfaceFinish[]) {
        if (!interiorSurfaces[finish].length) continue;
        const color = roomPalette[finish];
        const key = finish + color;
        let material = finishes.get(key);
        if (!material) {
          material = this.materials.own(new THREE.MeshStandardMaterial({
            color, roughness:.91, metalness:.02, emissive:finish==="ceiling"?color:0x000000, emissiveIntensity:.16,
            polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
          }));
          finishes.set(key,material);
        }
        this.addInstances(group,this.materials.unitBox,material,interiorSurfaces[finish],false);
      }
      this.addInstances(group, this.materials.unitBox, this.materials.surface("sidewalk",6), entrancePavers, false);
      this.addInstances(group, this.materials.unitBox, this.materials.surface("concrete",6), entranceInsets, false);
      this.addInstances(group, this.materials.unitBox, this.materials.surface("paintedMetal",7), entranceDrains, false);
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.get("structuralDark"), reactorFrames, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("brushedMetal"), reactorPanels, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("energyCyan"), reactorEnergy, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("industrialOrange"), reactorWarnings, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("structuralDark"), railings, false);
      // Roof crowns and major silhouette masses must not disappear at the
      // same threshold as tiny interior props and facade signs.
      this.addInstances(silhouette, this.materials.unitChamferedBox, this.materials.districtShell(poi.color), massing, false);
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.get("glass"), glassVolumes, false);
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.architecturalPaint(poi.color), accentVolumes, false);
      this.addInstances(group, this.materials.unitCylinder, this.materials.get("brushedMetal"), machinery, false);
      this.addInstances(distant, this.materials.unitBox, this.materials.get("windowDark"), distantWindows, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("structuralWhite"), growFrames, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("growGlass"), growGlass, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("structuralDark"), growBases, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("structuralDark"), industrial.frame, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("industrialOrange"), industrial.paint, false);
      this.addInstances(group, this.materials.unitBox, this.materials.get("brushedMetal"), industrial.metal, false);
      for(const finish of Object.keys(solarCorners) as SolarServicePart["finish"][])
        this.addInstances(group,this.materials.unitChamferedBox,this.materials.get(finish),solarCorners[finish],false);
      for(const finish of Object.keys(solarShells) as SolarServicePart["finish"][])
        this.addInstances(silhouette,this.materials.unitBox,this.materials.get(finish),solarShells[finish],true);
      this.addInstances(group,this.materials.unitBox,this.materials.get("concrete"),solarBacking,false);
      this.root.add(silhouette, group, distant);
      this.districtDetails.push({ group, distant, silhouette, center: position(poi.position.x, poi.position.y, poi.position.z), visible: true });
    }
  }

  private buildOverviewFacades():void {
    const parts=BR_STRUCTURES.flatMap(structure=>buildDistantFacadeParts({...structure,position:{...structure.position,y:0}})
      .map(part=>({position:position(part.position.x,part.position.y+structure.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)})));
    this.addInstances(this.root,this.materials.unitBox,this.materials.get("windowDark"),parts,false);
  }

  private architectureMatrices(
    group: THREE.Group,
    structure: BrStructure,
    shells: MatrixSpec[],
    columns: MatrixSpec[], trims: MatrixSpec[], darkWindows: MatrixSpec[], litWindows: MatrixSpec[],
    roofUnits: MatrixSpec[], doorFrames: MatrixSpec[], interiorProps: MatrixSpec[], interiorDark: MatrixSpec[],
    interiorLights: MatrixSpec[], railings: MatrixSpec[], massing: MatrixSpec[], glassVolumes: MatrixSpec[],
    accentVolumes: MatrixSpec[], machinery: MatrixSpec[], facadePlants: MatrixSpec[], sourceStructure: BrStructure,
    solarCorners:Record<SolarServicePart["finish"],MatrixSpec[]>,
    solarShells:Record<SolarServicePart["finish"],MatrixSpec[]>,
    solarBacking:MatrixSpec[], facadePanels:MatrixSpec[], facadeLeds:MatrixSpec[], cyanFixtureLights:MatrixSpec[]
  ): void {
    const { x, z } = structure.position;
    const { x: width, y: height, z: depth } = structure.size;
    const wall=.65,door=4.8;
    const solarFrontage=buildBrSolarServiceFrontage(structure);
    const entranceHeader=BR_ENTRANCE_HEADERS.find(block=>block.id===`${structure.id}-entrance-header`);
    if(entranceHeader)shells.push({position:position(entranceHeader.position.x,entranceHeader.position.y-sourceStructure.position.y,entranceHeader.position.z),
      scale:position(entranceHeader.size.x,entranceHeader.size.y,entranceHeader.size.z)});
    const wallSpec=(px:number,pz:number,sx:number,sz:number)=>{if(!solarFrontage.replaceGenericShell)shells.push({
      position:position(px,height/2,pz),
      scale:position(sx,height,sz)
    });};
    if(!structure.enterable){wallSpec(x,z-depth/2,width,wall);wallSpec(x,z+depth/2,width,wall);wallSpec(x-width/2,z,wall,depth);wallSpec(x+width/2,z,wall,depth);}
    else if(structure.entrance==="north"||structure.entrance==="south"){
      wallSpec(x-width/2,z,wall,depth);wallSpec(x+width/2,z,wall,depth);
      const doorZ=structure.entrance==="north"?z+depth/2:z-depth/2,backZ=structure.entrance==="north"?z-depth/2:z+depth/2;
      wallSpec(x,backZ,width,wall);wallSpec(x-(width+door)/4,doorZ,(width-door)/2,wall);wallSpec(x+(width+door)/4,doorZ,(width-door)/2,wall);
    }else{
      wallSpec(x,z-depth/2,width,wall);wallSpec(x,z+depth/2,width,wall);
      const doorX=structure.entrance==="east"?x+width/2:x-width/2,backX=structure.entrance==="east"?x-width/2:x+width/2;
      wallSpec(backX,z,wall,depth);wallSpec(doorX,z-(depth+door)/4,wall,(depth-door)/2);wallSpec(doorX,z+(depth+door)/4,wall,(depth-door)/2);
    }
    if(!solarFrontage.replaceGenericCorners)for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
      const corner = structure.style === "city" || structure.style === "mall" || structure.archetype === "tower" || structure.archetype === "hotel"
        ? THREE.MathUtils.clamp(Math.min(width, depth) * .11, 2.1, 4.2)
        : 1.55;
      columns.push({ position: position(x + sx * (width / 2 - corner * .42), height / 2, z + sz * (depth / 2 - corner * .42)), scale: position(corner, height + 1.1, corner) });
    }
    for(const part of solarFrontage.cornerParts)solarCorners[part.finish].push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)});
    for(const part of solarFrontage.shellParts)solarShells[part.finish].push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)});
    const facadeTargets = { panel: facadePanels, frame: columns, glass: darkWindows, lit: litWindows, accent: trims, foliage: facadePlants, metal: roofUnits, concrete: solarBacking };
    for (const part of buildBrEntranceHeaderFinish(sourceStructure)) {
      facadeTargets[part.finish].push({position: position(part.position.x, part.position.y-sourceStructure.position.y, part.position.z),
        scale: position(part.scale.x,part.scale.y,part.scale.z)});
    }
    for (const part of buildBrFacadeSkin(structure,solarFrontage)) {
      (part.identityLed ? facadeLeds : facadeTargets[part.finish]).push({position: position(part.position.x, part.position.y, part.position.z), scale: position(part.scale.x, part.scale.y, part.scale.z)});
    }
    for(const part of buildBrTerminalCrown(structure)) {
      const batch = { frame: columns, glass: darkWindows, metal: roofUnits, led: facadeLeds }[part.finish];
      batch.push({position: new THREE.Vector3().copy(part.position), scale: new THREE.Vector3().copy(part.scale)});
    }
    // The facade helper owns clear solid-wall accent intervals. Legacy bars at
    // fixed fractions of the shell crossed those panels and display glazing.
    // Keep the authored roof exposed instead of covering it with a bright slab.
    for (const side of [-1, 1]) {
      columns.push({position:position(x, height + .25, z + side * depth / 2),scale:position(width,.28,.6)});
      columns.push({position:position(x + side * width / 2, height + .25,z),scale:position(.6,.28,depth)});
    }
    if (height > 15 && !["thruster-foundry","zero-spire"].includes(structure.id)) {
      trims.push({ position: position(x + width * .19, height + 2.62, z - depth * .08), scale: position(width * .22, .2, depth * .2) });
    }
    // The facade helper supplies measured bay fins and belt courses. Generic
    // broad fins at fractional shell coordinates pierced the glazing skin.

    for(const part of buildBrDoorwayParts(structure))doorFrames.push({
      position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)
    });
    // Do not scatter generic freestanding boxes through enterable rooms. They
    // looked like heavy counters but had no authoritative collider, making the
    // player appear to phase through furniture. Archetype-specific helpers and
    // the wall-mounted kit below provide interior identity without false cover.
    if (structure.roofAccess) {
      const segments = 5;
      for (let index = 0; index < segments; index++) {
        const t = (index + .5) / segments - .5;
        railings.push({ position: position(x + t * (width - 2), height + .7, z - depth / 2 + .4), scale: position(width / segments - .3, .12, .12) });
        railings.push({ position: position(x + t * (width - 2), height + .7, z + depth / 2 - .4), scale: position(width / segments - .3, .12, .12) });
      }
    }
    // Broad generic balconies cut through upper windows and had no matching
    // playable slab. Authored facade shade cassettes provide supported detail.
    if(structure.id!=="crash-fuselage"&&(structure.archetype==="utility"||structure.archetype==="lab")){
      roofUnits.push({position:position(x,height+3.2,z),scale:position(.35,5.2,.35)});
      trims.push({position:position(x,height+5.9,z),scale:position(3.5,.18,.18)});
    }else if(structure.archetype==="greenhouse"){
      trims.push({position:position(x,height+1.2,z),scale:position(width*.72,.28,depth*.72)});

    }
    this.addArchetypeMassing(structure, massing, glassVolumes, accentVolumes, machinery, roofUnits, railings);
    this.addInteriorKit(group, structure, interiorProps, interiorDark, interiorLights, cyanFixtureLights, sourceStructure);
  }

  private addArchetypeMassing(
    structure: BrStructure,
    massing: MatrixSpec[], glass: MatrixSpec[], accents: MatrixSpec[], machinery: MatrixSpec[],
    roofUnits: MatrixSpec[], railings: MatrixSpec[]
  ): void {
    // The observatory has an authored dome. Generic tower crowns used to
    // protrude through its glass and obscure the instrument chamber.
    if (["astra-observatory", "crash-fuselage", "thruster-foundry", "zero-spire"].includes(structure.id)) return;
    const { x, z } = structure.position;
    const { x: width, y: height, z: depth } = structure.size;
    const northSouth = structure.entrance === "north" || structure.entrance === "south";
    const frontSign = structure.entrance === "north" || structure.entrance === "east" ? 1 : -1;
    const facadeScale = (wide: number, tall: number, thick: number): THREE.Vector3 => northSouth ? position(wide, tall, thick) : position(thick, tall, wide);

    // Shallow masses create readable silhouettes while staying visually tied to
    // the authoritative box collider beneath them.
    if (structure.archetype === "shop" || structure.archetype === "transit") {
      // Storefront windows are split around the door by buildFacadeParts.
      // A single canopy is emitted with the doorway; three nearly coplanar
      // versions used to stack into a large fluorescent slab here.
      for (const part of buildStorefrontFrameParts(structure)) {
        accents.push({ position: position(part.position.x, part.position.y, part.position.z), scale: position(part.scale.x, part.scale.y, part.scale.z) });
      }
    } else if (structure.archetype === "office" || structure.archetype === "lab" || structure.archetype === "academy") {
      // The doorway assembly already owns the entrance canopy.
      // Service ribs are mounted outside the back wall by buildExteriorServiceParts.
      // The old solid annex occupied an entire strip of the playable interior.
    } else if (structure.archetype === "apartment" || structure.archetype === "hotel" || structure.archetype === "tower") {
      const targets = { massing, machinery: massing, accent: accents };
      for (const part of buildBrRoofMassing(structure)) targets[part.finish].push({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.size.x, part.size.y, part.size.z)
      });
    } else if (structure.archetype === "warehouse" || structure.archetype === "hangar") {
      for(const part of buildBrFreightPilasters(structure))massing.push({
        position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)
      });
    } else if (structure.archetype === "mall") {
      const facadeSpan = (northSouth ? width : depth) * .62;
      const facadeHeight = Math.min(9, height * .68);
      const backX = northSouth ? x : x - frontSign * (width / 2 + .34);
      const backZ = northSouth ? z - frontSign * (depth / 2 + .34) : z;
      glass.push({ position: position(backX, Math.min(5.2, height * .48), backZ), scale: facadeScale(facadeSpan * .72, facadeHeight * .7, .28) });
      // The measured doorway awning owns entrance shading; the old two
      // fractionally placed shelves pierced the mall's front glazing.
      massing.push({ position: position(x, height + 1.4, z), scale: position(width * .55, 2.8, depth * .5) });
      glass.push({ position: position(x, height + 2.65, z), scale: position(width * .34, 1.7, depth * .3) });
      accents.push({ position: position(x, height + 3.65, z), scale: position(width * .42, .35, depth * .38) });
    } else if (structure.archetype === "industrial" || structure.archetype === "utility") {
      for (const side of [-1, 1]) {
        machinery.push({ position: position(x + side * width * .28, height + 2.1, z), scale: position(1.35, 4.2, 1.35) });
        accents.push({ position: position(x + side * width * .28, height + 4.25, z), scale: position(1.7, .34, 1.7) });
      }
    }

    if (structure.roofAccess) {
      // Roof access remains open; details hug the perimeter instead of creating
      // misleading collision-free masses in the combat lane.
      for (const side of [-1, 1]) {
        if (!["warehouse", "hangar"].includes(structure.archetype)) roofUnits.push({ position: position(x + side * width * .34, height + .52, z + depth * .31), scale: position(width * .14, 1.04, depth * .18) });
        railings.push({ position: position(x + side * width * .42, height + .72, z), scale: position(.12, .14, depth * .72) });
      }
    }
  }

  private addInteriorKit(group: THREE.Group, structure: BrStructure, light: MatrixSpec[], dark: MatrixSpec[], emissive: MatrixSpec[], cyanFixtureLights: MatrixSpec[], sourceStructure: BrStructure): void {
    if (!structure.enterable) return;
    // Complete, geometry-supported replacements own these two interiors.
    // Declined layouts keep the established kit rather than becoming bare.
    if(buildBrNorthCivicIdentity(sourceStructure).supported)return;
    const foundry = buildFoundryInterior(sourceStructure);
    if (foundry.supported) {
      const finishes = { panel: light, frame: dark, light: emissive };
      // Each wall pump has one pivot. Keep the eight blades in a single batch
      // and let the district apply the same elevation as the fixed casing.
      const pumps = new Map<number, { pivot: THREE.Group; blades: MatrixSpec[] }>();
      for (const part of foundry.parts) {
        const spec: MatrixSpec = {
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z),
          rotationZ: part.rotationZ,
          color: part.color === undefined ? undefined : new THREE.Color(part.color),
        };
        const center = part.rotorCenter;
        if (!center) {
          (part.lightColor === "cyan" ? cyanFixtureLights : finishes[part.finish]).push(spec);
          continue;
        }
        let pump = pumps.get(center.y);
        if (!pump) {
          const pivot = new THREE.Group();
          pivot.position.copy(center);
          pivot.name = "foundry-turbopump";
          pivot.userData.rotationSpeed = .00036;
          pivot.userData.rotationAxis = "z";
          pump = { pivot, blades: [] };
          pumps.set(center.y, pump);
        }
        spec.position.sub(center);
        pump.blades.push(spec);
      }
      for (const { pivot, blades } of pumps.values()) {
        this.addInstances(pivot, this.materials.unitBox, this.materials.get("interiorWall"), blades, false);
        group.add(pivot);
        this.animated.push(pivot);
      }
      return;
    }
    if (structure.id === "crash-fuselage") {
      const targets={panel:light,frame:dark,light:emissive};
      for(const part of buildBrWreckPanelIdentity(structure, buildWreckInterior(structure))) targets[part.finish].push({
        position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)
      });
      return;
    }
    const { x, z } = structure.position;
    const width = structure.size.x, depth = structure.size.z;
    const archetype = structure.archetype;
    const serviceRoom = ["industrial", "reactor", "dock"].includes(structure.style) || ["lab", "office", "academy"].includes(archetype);
    const floorHeight=structure.size.y/structure.floors;
    const kitStarts = [light.length, dark.length, emissive.length];
    const originalBoards: MatrixSpec[] = [];
    for(let floor=0;floor<structure.floors;floor++) {
      const base=floor*floorHeight,ceiling=base+floorHeight-.35;
      // Ceiling luminaires sit against the actual floor above, not suspended
      // at a fixed 3.75m through the middle of tall rooms and stairwells.
      for(const side of ["apartment","hotel"].includes(archetype)?[]:[-1,1]) {
        dark.push({position:position(x-width*.18,ceiling,z+side*depth*.28),scale:position(width*.48,.18,.65)});
        emissive.push({position:position(x-width*.18,ceiling-.11,z+side*depth*.28),scale:position(width*.4,.035,.19)});
      }
      for(const side of [-1,1]) {
        const face=side<0?"south":"north";
        if(structure.entrance===face)continue;
        const wallZ=z+side*(depth/2-.45);
        // Durable wall dado, inset service panels and console clusters.
        dark.push({position:position(x,base+.52,wallZ),scale:position(width-1.8,.9,.13)});
        // Structural wall bays give tall rooms scale without introducing false
        // cover into the floor plan. All detail stays within .9m of the wall.
        dark.push({position:position(x,ceiling-.65,wallZ),scale:position(width-1.8,.28,.21)});
        if (structure.id !== "void-anchor") for(const offset of [-.45,-.15,.15,.45]) {
          dark.push({position:position(x+width*offset,base+floorHeight/2,wallZ),scale:position(.19,floorHeight-.9,.26)});
        }
        // Tall mall perimeter bays already provide finished, collider-backed
        // display walls. The generic boards sit in front of that glazing.
        if (structure.id !== "comet-hotel-1" && !(archetype === "mall" && structure.size.y >= 10)) for(const offset of [-.3,0,.3]) {
          const board = {position:position(x+width*offset,base+2.1,wallZ-side*.1),scale:position(width*.23,Math.min(2.5,floorHeight-1.5),.12)};
          light.push(board); originalBoards.push(board);
          if(serviceRoom){
            const panelX=x+width*offset;
            dark.push({position:position(panelX,base+1.72,wallZ-side*.22),scale:position(2.5,1.4,.22)});
            emissive.push({position:position(panelX,base+1.86,wallZ-side*.345),scale:position(2.08,.87,.025)});
            // Graphic bars break the screen into a readable instrument panel,
            // instead of a uniform glowing rectangle.
            for(let bar=0;bar<3;bar++) dark.push({position:position(panelX-.58+bar*.55,base+1.72+bar*.1,wallZ-side*.365),scale:position(.33,.32+bar*.12,.018)});
            dark.push({position:position(panelX,base+1.12,wallZ-side*.32),scale:position(2.6,.13,.45)});
            light.push({position:position(panelX,base+.98,wallZ-side*.29),scale:position(2.05,.15,.32)});
            if(floorHeight>6) {
              // High-level ventilation arrays keep the reactor's fourteen-metre
              // storeys from reading as blank warehouse walls.
              dark.push({position:position(panelX,ceiling-1.9,wallZ-side*.1),scale:position(width*.21,1.25,.18)});
              for(let slat=0;slat<4;slat++)light.push({position:position(panelX,ceiling-2.3+slat*.25,wallZ-side*.21),scale:position(width*.19,.09,.12)});
            }
          }
        }
      }
    }
    if (archetype === "shop" || archetype === "mall") {
      // The partition-mounted display kit replaces blocks and counters placed
      // in the aisle (including the former exact overlap with interior loot).
      for(let floor=0;floor<structure.floors;floor++) {
        const ceiling=(floor+1)*floorHeight-.3;
        // Suspended detail hugs the ceiling and stops before the stair slot.
        for(let strip=0;strip<5;strip++) dark.push({position:position(x-width*.16,ceiling,z-depth*.36+strip*depth*.18),scale:position(width*.55,.08,.23)});
        for(const side of [-1,1]) light.push({position:position(x-width*.16+side*width*.255,ceiling,z),scale:position(.16,.09,depth*.82)});
      }
    } else if (["warehouse", "hangar", "lab", "academy", "office", "industrial", "utility", "tower", "greenhouse", "transit"].includes(archetype)) {
      const targets = {dark, panel:light, light:emissive};
      for(const part of buildFunctionalInterior(sourceStructure))targets[part.finish].push({
        position:position(part.position.x,part.position.y,part.position.z),
        scale:position(part.scale.x,part.scale.y,part.scale.z)
      });
    }
    if (structure.id === "nova-tower-b") {
      const bounds = (p: {x:number;y:number;z:number}, s: {x:number;y:number;z:number}, rotationX = 0): NovaPanelBounds => {
        const y = Math.abs(Math.cos(rotationX))*s.y + Math.abs(Math.sin(rotationX))*s.z;
        const z = Math.abs(Math.sin(rotationX))*s.y + Math.abs(Math.cos(rotationX))*s.z;
        return {min:{x:p.x-s.x/2,y:p.y-y/2,z:p.z-z/2},max:{x:p.x+s.x/2,y:p.y+y/2,z:p.z+z/2}};
      };
      const blocks = BR_MAP_BLOCKS.filter(b=>b.id.startsWith(`${sourceStructure.id}-`));
      const boards = new Set(originalBoards);
      const dressing = [light.slice(kitStarts[0]),dark.slice(kitStarts[1]),emissive.slice(kitStarts[2])].flat()
        .filter(p=>!boards.has(p)).map(p=>bounds({...p.position,y:p.position.y+sourceStructure.position.y},p.scale));
      const forbidden = [...dressing,...blocks.filter(b=>b.kind==="ramp").map(b=>bounds(b.position,b.size,b.rotation?.x)),
        ...BR_LOOT_SOCKETS.filter(s=>s.structureId===sourceStructure.id).map(s=>bounds({...s.position,y:s.position.y+.7},{x:1.5,y:1.6,z:1.5}))];
      const replacements = buildBrNovaTowerPanelIdentity(sourceStructure,originalBoards,
        blocks.filter(b=>b.kind==="wall").map(b=>bounds(b.position,b.size)),
        blocks.filter(b=>b.kind==="platform"&&!b.id.endsWith("-roof")).map(b=>bounds(b.position,b.size)),forbidden);
      const targets = {light,dark,emissive};
      for (const replacement of replacements) {
        const boardIndex = light.indexOf(originalBoards[replacement.index]);
        if (boardIndex >= 0) light.splice(boardIndex,1);
        for (const part of replacement.parts) targets[part.finish].push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z)});
      }
    }
  }

  private buildDistricts(overview=false): void {
    for (const poi of BR_POIS) {
      const radius = poi.style === "city" || poi.style === "mall" ? 75 : 62;
      // Authored streets/courtyards replace circular POI carpets over roads.
      const landmark = this.buildLandmark(poi);
      this.root.add(landmark);
      if(overview)continue;
      landmark.updateWorldMatrix(true, true);
      const landmarkBounds = new THREE.Box3().setFromObject(landmark);
      const labelLayout = layoutBrPoiLabel(poi.position, { landmarkBounds });
      const label = this.materials.createSign(poi.name, { border: poi.color, subtitle: this.poiSubtitle(poi) });
      label.position.set(labelLayout.position.x, labelLayout.position.y, labelLayout.position.z);
      label.scale.set(labelLayout.scale.x, labelLayout.scale.y, labelLayout.scale.z);
      label.userData.cameraCollision = false;
      this.root.add(label);
      this.poiLabels.push({ sprite: label, position: label.position.clone() });
      this.buildDistrictProps(poi);
    }
  }

  private buildGreenways():void {
    const group=new THREE.Group();group.name="interdistrict-greenways";
    const tiers={} as Record<GraphicsQuality,THREE.Group>;
    for(const quality of ["low","medium","high"] as const){
      const tier=new THREE.Group();tier.visible=quality===this.quality;
      const batches=new Map<string,ReturnType<typeof buildBrConnectiveGreens>>();
      for(const part of buildBrConnectiveGreens(quality)){
        const key=`${part.geometry}:${part.finish}`,batch=batches.get(key)??[];
        batch.push(part);batches.set(key,batch);
      }
      for(const [key,parts] of batches){
        const [geometry,finish]=key.split(":");
        const mesh=geometry==="octahedron"?this.materials.unitOctahedron:geometry==="cylinder"?this.materials.unitCylinder:this.materials.unitBox;
        const material=finish==="canopy"?this.materials.greenwayCanopy():this.materials.get(finish as "soil"|"sidewalk"|"grass");
        this.addInstances(tier,mesh,material,parts.map(p=>({
          position:position(p.position.x,p.position.y,p.position.z),scale:position(p.scale.x,p.scale.y,p.scale.z),
          rotationY:p.rotationY,rotationZ:p.rotationZ,color:p.color===undefined?undefined:new THREE.Color(p.color),
        })),false);
      }
      tiers[quality]=tier;group.add(tier);
    }
    this.qualityStreetscapes.push(tiers);this.root.add(group);
  }

  private buildSecondaryLocations():void {
    for(const location of BR_SECONDARY_LOCATIONS){
      const group=new THREE.Group();group.name=`secondary-${location.id}`;
      const title=this.materials.createSign(location.name,{border:location.color,subtitle:this.poiSubtitle(location)});title.name="secondary-title";title.position.set(location.position.x,location.position.y+8.5,location.position.z);title.scale.set(13,3.8,1);group.add(title);this.secondaryLabels.push(title);
      const authored=buildBrAuthoredSecondaryDressing(location);
      if(authored)this.addAuthoredSecondaryDressing(group,authored);
      if(location.id==="west-junction"){
        const frontage=buildBrWestJunctionDressing();
        if(frontage)this.addAuthoredSecondaryDressing(group,frontage);
      }
      if(location.id==="transfer-yard"){
        const frontage=buildBrTransferYardDressing();
        if(frontage)this.addAuthoredSecondaryDressing(group,frontage);
      }
      if(location.id==="civic-frontage"){
        const frontage=buildBrCivicFrontageDressing();
        if(frontage)this.addAuthoredSecondaryDressing(group,frontage);
      }
      if(location.id==="nova-landing"){
        const frontage=buildBrNovaLandingDressing();
        if(frontage)this.addAuthoredSecondaryDressing(group,frontage);
      }
      if(location.id==="engine-gate"){
        for(const frontage of buildBrEngineGateFrontage())this.addAuthoredSecondaryDressing(group,frontage);
      }
      if(location.id==="transit-court"||location.id==="south-exchange"){
        const court=location.id==="transit-court"?buildBrTransitCourtDressing():buildBrSouthExchangeDressing();
        if(court){
          this.addAuthoredSecondaryDressing(group,{...court,id:location.id,family:"commercial",context:"Fixed road-first neighbourhood"});
          for(const label of court.signs){
            const sign=this.materials.createMountedSign(label.text,{border:location.color,subtitle:label.subtitle});
            sign.position.set(label.position.x,label.position.y,label.position.z);sign.rotation.y=label.rotationY;
            sign.scale.set(label.width,label.height,1);group.add(sign);
          }
        }
      }
      this.root.add(group);this.districtDetails.push({group,center:position(location.position.x,location.position.y,location.position.z),visible:true});
    }
    for(const authored of buildBrAuthoredTransitionDressing()){
      const group=new THREE.Group();group.name=`transition-${authored.id}`;
      this.addAuthoredSecondaryDressing(group,authored);
      this.root.add(group);
      this.districtDetails.push({group,center:position(authored.center.x,authored.center.y,authored.center.z),visible:true,distanceScale:.85});
    }
  }

  private addAuthoredSecondaryDressing(group:THREE.Group,authored:BrAuthoredSecondaryDressing):void{
    const batches=new Map<string,BrAuthoredSecondaryPart[]>();
    for(const part of authored.parts){
      const key=`${part.geometry}:${part.finish}:${part.surface}`;
      const batch=batches.get(key)??[];batch.push(part);batches.set(key,batch);
    }
    for(const [key,batch] of batches){
      const [geometryKey,finish,surface]=key.split(":") as [BrAuthoredSecondaryPart["geometry"],BrAuthoredSecondaryPart["finish"],string];
      const geometry=geometryKey==="cylinder"?this.materials.unitCylinder:geometryKey==="octahedron"?this.materials.unitOctahedron:this.materials.unitBox;
      const material=finish==="canopy"?this.materials.canopy():surface==="true"?this.materials.surface(finish,1):this.materials.get(finish);
      this.addInstances(group,geometry,material,batch.map(part=>({
        position:position(part.position.x,part.position.y,part.position.z),
        scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY
      })),false);
    }
  }

  private buildRaisedStreetscapes(): void {
    this.addRaisedStreetscapeGroup("nova-streetscape", buildBrNovaStreetscape, position(-175, 0, -135));
    this.addRaisedStreetscapeGroup("east-rim-streetscape", buildBrEastRimStreetscape, position(418, 12, 105));
    this.addRaisedStreetscapeGroup("academy-streetscape", buildBrAcademyPromenade, position(-272, 12, 235));
    this.addRaisedStreetscapeGroup("south-shipworks-streetscape", buildBrShipworksStreetscape, position(190, 6, -392));
    // The lower dorm frontage stays at world height. Its shallow skins belong
    // to the existing retaining wall, never a second raised neighborhood.
    const frontage = createBrAcademyLowerFrontage(this.materials);
    this.root.add(frontage.group);
    this.presentationDisposers.push(frontage.dispose);
    this.districtDetails.push({ group: frontage.group, center: position(-348, 4, 156), visible: true, distanceScale: .8 });
  }

  private buildTransferBridgeDressing(): void {
    const name="south-transfer-bridge-dressing",group=new THREE.Group();group.name=name;
    const tiers={} as Record<GraphicsQuality,THREE.Group>;
    for(const quality of ["low","medium","high"] as const){
      const tierGroup=new THREE.Group();tierGroup.name=`${name}-${quality}`;tierGroup.visible=quality===this.quality;
      const batches=new Map<string,BrTransferBridgePart[]>();
      for(const part of buildBrTransferBridgeDressing(quality)){
        const key=`${part.finish}:${part.surface}`;
        const batch=batches.get(key)??[];batch.push(part);batches.set(key,batch);
      }
      for(const [key,batch] of batches){
        const [finish,surface]=key.split(":") as [BrTransferBridgePart["finish"],string];
        const material=surface==="true"?this.materials.surface(finish,6):this.materials.get(finish);
        this.addInstances(tierGroup,this.materials.unitBox,material,batch.map(part=>({
          position:position(part.position.x,part.position.y,part.position.z),
          scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY,rotationZ:part.rotationZ
        })),false);
      }
      tiers[quality]=tierGroup;group.add(tierGroup);
    }
    this.qualityStreetscapes.push(tiers);this.root.add(group);
    this.districtDetails.push({group,center:position(105,2,-414),visible:true,distanceScale:.85});
  }

  private addRaisedStreetscapeGroup(name: string, build: (quality: GraphicsQuality) => { parts: BrDistrictPropPart[] }[], center: THREE.Vector3): void {
    const group = new THREE.Group(); group.name = name;
    const tiers = {} as Record<GraphicsQuality, THREE.Group>;
    for (const quality of ["low", "medium", "high"] as const) {
      const tierGroup = new THREE.Group(); tierGroup.name = `${name}-${quality}`; tierGroup.visible = quality === this.quality;
      const batches = new Map<string, (BrDistrictPropPart & {rotationZ?:number; color?:number})[]>();
      for (const composition of build(quality)) for (const part of composition.parts) {
        const key = `${part.geometry}:${part.finish}:${part.surface}`;
        const batch = batches.get(key) ?? []; batch.push(part); batches.set(key, batch);
      }
      for (const [key, batch] of batches) {
        const [geometryKey, finish, surface] = key.split(":") as [BrDistrictPropPart["geometry"], BrDistrictPropPart["finish"], string];
        const geometry = geometryKey === "cylinder" ? this.materials.unitCylinder : geometryKey === "octahedron" ? this.materials.unitOctahedron : this.materials.unitBox;
        const material = finish === "canopy"
          ? (batch[0].color === undefined ? this.materials.canopy() : this.materials.greenwayCanopy())
          : surface === "true" ? this.materials.surface(finish, 1) : this.materials.get(finish);
        this.addInstances(tierGroup, geometry, material, batch.map(part => ({
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z),
          rotationY: part.rotationY, rotationZ: part.rotationZ,
          color: part.color === undefined ? undefined : new THREE.Color(part.color)
        })), false);
      }
      tiers[quality] = tierGroup; group.add(tierGroup);
    }
    this.qualityStreetscapes.push(tiers); this.root.add(group);
    this.districtDetails.push({ group, center, visible: true, distanceScale: .8 });
  }

  private buildDistrictProps(poi: BrPoi): void {
    const group = new THREE.Group();
    group.name = `props-${poi.id}`;
    group.position.y=poi.position.y;
    const nexusInsets:MatrixSpec[]=[],nexusEnergy:MatrixSpec[]=[],nexusWarnings:MatrixSpec[]=[];
    const propBatches=new Map<string,BrDistrictPropPart[]>();
    const authoredProps=buildBrAuthoredDistrictProps(poi);
    for(const authored of authoredProps)for(const part of authored.parts){
      const key=`${part.geometry}:${part.finish}:${part.surface}`;
      const batch=propBatches.get(key)??[];
      batch.push({...part,position:{...part.position,y:part.position.y+brAuthoredDeckHeight(authored.center)-poi.position.y}});
      propBatches.set(key,batch);
    }
    for(const [key,batch] of propBatches){
      const [geometryKey,finish,surface]=key.split(":") as [BrDistrictPropPart["geometry"],BrDistrictPropPart["finish"],string];
      const geometry=geometryKey==="cylinder"?this.materials.unitCylinder:geometryKey==="octahedron"?this.materials.unitOctahedron:this.materials.unitBox;
      const material=finish==="canopy"?this.materials.canopy():surface==="true"?this.materials.surface(finish,6):this.materials.get(finish);
      this.addInstances(group,geometry,material,batch.map(part=>({
        position:position(part.position.x,part.position.y,part.position.z),
        scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY
      })),false);
    }
    for(const part of buildNexusPlaza(poi)){
      const target=part.finish==="inset"?nexusInsets:part.finish==="energy"?nexusEnergy:nexusWarnings;
      target.push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY});
    }
    this.addInstances(group,this.materials.unitBox,this.materials.get("structuralDark"),nexusInsets,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("energyCyan"),nexusEnergy,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("industrialOrange"),nexusWarnings,false);
    this.addContextProps(group, poi);
    if(poi.id==="zero-point")for(const frontage of buildBrCoolantFrontage())this.addAuthoredSecondaryDressing(group,frontage);
    if(poi.id==="void-mall")for(const frontage of buildBrNorthCivicFrontage())this.addAuthoredSecondaryDressing(group,frontage);
    this.root.add(group);
    this.districtDetails.push({ group, center: position(poi.position.x, 0, poi.position.z), visible: true });
  }

  private addContextProps(group: THREE.Group, poi: BrPoi): void {
    const x = poi.position.x, z = poi.position.z;
    // Parking belongs to authored parcels, not offsets from a POI center:
    // those old offsets embedded Nova taxis and a Thruster rover in buildings.
    // Keep the model origin relative to this elevated district group while
    // retaining complete world-space presentation transforms for inspection.
    for (const placement of buildBrContextVehiclePlacements().filter(p => p.districtId === poi.id)) {
      const vehicle = placement.kind === "hover-taxi"
        ? this.makeHoverVehicle(placement.position.x, placement.position.z, placement.rotationY, poi.color)
        : placement.kind === "cargo-mover"
          ? this.makeCargoMover(placement.position.x, placement.position.z, placement.rotationY, poi.color)
          : this.makeMaintenanceRover(placement.position.x, placement.position.z, placement.rotationY, poi.color);
      vehicle.name = placement.id;
      vehicle.position.y = placement.position.y - poi.position.y;
      vehicle.userData.contextVehicleKind = placement.kind;
      group.add(vehicle);
    }
    // Context billboards formerly named the wrong buildings and crossed their
    // facades. Real named-building mounts and district titles supply wayfinding.
    if (poi.style === "reactor") {
      for (const offset of [-22, 22]) {
        const conduit = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(12, 1.2, 8, 24, Math.PI)), this.materials.get("industrialOrange"));
        conduit.position.set(x + offset, 2, z); conduit.rotation.y = Math.PI / 2; group.add(conduit);
      }
    } else if (poi.style === "academy") {
      group.add(this.makeEnergyFountain(x, z + 20, poi.color));
    } else if (poi.style === "mall") {
      // Interior signs/displays belong to the real partition walls. Floating
      // POI-relative signs and kiosks overlapped ceilings, aisles and loot.
    } else if (poi.style === "farm") {
      this.addCropRows(group, x, z);
    } else if (poi.style === "wreck") {
      // The landmark owns the sole wreck shell, aligned to its playable room.
    } else if (poi.style === "industrial") {
      // Large turbine housings used to intersect the foundry's occupied rooms.
      // Its rooftop engine-test assembly now owns the machinery landmark.
    }
  }

  private buildLandmark(poi: BrPoi): THREE.Group {
    const group = new THREE.Group();
    group.position.set(poi.position.x, poi.position.y+.45, poi.position.z);
    const accent = this.materials.accent(poi.color, .62);
    const dark = this.materials.get("structuralDark");
    if (poi.style === "nexus") {
      const crown=createBrNexusCrown(BR_STRUCTURES.find(s=>s.id==="zero-spire")!,group.position,{
        geometry:g=>this.geometry(g),box:this.materials.unitChamferedBox,dark,
        metal:this.materials.get("brushedMetal"),energy:accent,conduit:this.materials.get("energyCyan")
      });
      group.add(crown.group);this.animated.push(...crown.animated);
    } else if (poi.style === "reactor") {
      const crown=createBrReactorCrown(poi.color,{
        geometry:g=>this.geometry(g),box:this.materials.unitChamferedBox,dark,
        energy:this.materials.get("energyCyan"),orange:this.materials.get("industrialOrange"),metal:this.materials.get("brushedMetal"),
        makeTurbine:(x,z,color)=>this.makeTurbine(x,z,color)
      });
      group.add(crown.group);this.animated.push(...crown.animated);
      this.presentationDisposers.push(...crown.disposers);
    } else if (poi.style === "dock") {
      for (const offset of [-25, 25]) group.add(this.makeCrane(offset, 8, offset < 0 ? 1 : -1));
    } else if (poi.style === "academy") {
      // The observatory is the northern tower, not the occupied campus hall.
      const observatory = BR_STRUCTURES.find(s => s.id === "astra-observatory")!;
      const mount = new THREE.Group(); mount.position.set(observatory.position.x - poi.position.x, observatory.size.y + 3, observatory.position.z - poi.position.z); group.add(mount);
      const dome = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), this.materials.get("glass")); mount.add(dome);
      const base = new THREE.Mesh(this.materials.unitCylinder, dark); base.scale.set(8.4,.7,8.4); mount.add(base);
      const drum = new THREE.Mesh(this.materials.unitCylinder, this.materials.get("structuralWhite")); drum.position.y=-1.5; drum.scale.set(8.1,3,8.1); mount.add(drum);
      const instrument = new THREE.Mesh(this.materials.unitCylinder,this.materials.get("brushedMetal")); instrument.position.set(0,3.2,0); instrument.scale.set(.9,5,.9); instrument.rotation.z=-.65; mount.add(instrument);
      const ribGeometry = this.geometry(new THREE.TorusGeometry(8.1,.16,6,28,Math.PI));
      for (let rib = 0; rib < 4; rib++) { const frame = new THREE.Mesh(ribGeometry,this.materials.get("structuralWhite")); frame.rotation.y = rib*Math.PI/4; mount.add(frame); }
      const orbit = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(10, .25, 8, 36)), accent); orbit.position.y = 10; orbit.rotation.x = .9; orbit.userData.rotationSpeed = .00018; mount.add(orbit); this.animated.push(orbit);
    } else if (poi.style === "mall") {
      // The old 36m arch and dome cut through the mall's playable floors.
      const arch = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(4, .28, 8, 28, Math.PI)), dark); arch.position.set(0,4,-18); group.add(arch);
      const skylight = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(8, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2)), this.materials.get("glass")); skylight.position.set(0,18.3,4); group.add(skylight);
    } else if (poi.style === "farm") {
      // Growing houses are authored roof assemblies, not overlapping domes.
    } else if (poi.style === "wreck") {
      group.add(this.makeWreck(0, 0));
    } else if (poi.style === "industrial") {
      const foundry=BR_STRUCTURES.find(s=>s.id==="thruster-foundry")!;
      const geometries={box:this.materials.unitBox,barrel:this.materials.unitCylinder,
        bell:this.geometry(new THREE.CylinderGeometry(1,.8,1,16,1,true)),
        ring:this.geometry(new THREE.TorusGeometry(1,.06,6,24))};
      const finishes={frame:"structuralDark",shell:"paintedMetal",metal:"brushedMetal",paint:"industrialOrange",energy:"energyCyan"} as const;
      const batches=new Map<string,{shape:keyof typeof geometries;finish:keyof typeof finishes;parts:MatrixSpec[]}>();
      for(const part of buildFoundryEngines(foundry)) {
        const key=`${part.shape}:${part.finish}`;
        let batch=batches.get(key);
        if(!batch){batch={shape:part.shape,finish:part.finish,parts:[]};batches.set(key,batch);}
        batch.parts.push({position:position(part.position.x-poi.position.x,part.position.y-.45,part.position.z-poi.position.z),
          scale:position(part.scale.x,part.scale.y,part.scale.z),rotationX:part.rotationX,rotationZ:part.rotationZ});
      }
      for(const batch of batches.values()) this.addInstances(group,geometries[batch.shape],this.materials.get(finishes[batch.finish]),batch.parts,false);
    } else {
      // Nova's plaza marker is open filigree, not a large solid-looking knot
      // blocking the main street view despite having no gameplay collider.
      const marker=new THREE.Group();marker.position.set(-9,0,14);group.add(marker);
      const plinth=new THREE.Mesh(this.materials.unitCylinder,dark);plinth.position.y=.22;plinth.scale.set(1.85,.44,1.85);marker.add(plinth);
      const rim=new THREE.Mesh(this.geometry(new THREE.TorusGeometry(1.6,.08,6,28)),this.materials.get("brushedMetal"));rim.rotation.x=Math.PI/2;rim.position.y=.47;marker.add(rim);
      const core=new THREE.Mesh(this.geometry(new THREE.OctahedronGeometry(.65,1)),this.materials.get("energyCyan"));core.position.y=2.15;core.userData.rotationSpeed=.00023;marker.add(core);this.animated.push(core);
      const orbitGeometry=this.geometry(new THREE.TorusGeometry(1.35,.075,6,32));
      for(const angle of [-.55,.55]){const orbit=new THREE.Mesh(orbitGeometry,angle<0?this.materials.get("brushedMetal"):accent);orbit.position.y=2.15;orbit.rotation.set(.3,angle,.18);orbit.userData.rotationSpeed=angle<0?.0001:-.0001;marker.add(orbit);this.animated.push(orbit);}
    }
    group.userData.cameraCollision = false;
    return group;
  }

  private buildTraversal(): void {
    for (const traversal of BR_TRAVERSAL) {
      const color = traversal.kind === "grav-lift" ? 0x70f5ff : 0xffd84d;
      const group = new THREE.Group(); group.position.set(traversal.position.x, traversal.position.y, traversal.position.z);
      const pad = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(3.4, 4, .65, 18)), this.materials.get("paintedMetal")); group.add(pad);
      const ring = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(2.9, .18, 7, 24)), this.materials.translucent(color, .85, true)); ring.rotation.x = Math.PI / 2; ring.position.y = .52; ring.userData.rotationSpeed = .0006; group.add(ring); this.animated.push(ring);
      if (traversal.kind === "grav-lift") {
        const height = traversal.target.y - traversal.position.y;
        const column = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(2.3, 2.3, height, 20, 1, true)), this.materials.translucent(color, .14, true));
        column.name = `grav-column-${traversal.id}`; column.position.y = height / 2; group.add(column);
        // The material library shares identical columns; animate each material once.
        if (!this.energyMaterials.includes(column.material)) this.energyMaterials.push(column.material);
      } else {
        const arrow = new THREE.Mesh(this.geometry(new THREE.ConeGeometry(.9, 2.6, 5)), this.materials.get("energyCyan")); arrow.rotation.x = Math.PI / 2; arrow.position.y = .9; group.add(arrow);
      }
      group.userData.cameraCollision = false;
      this.root.add(group);
    }
  }

  private buildConnectiveDressing(): void {
    // Retire the old one-cabinet-per-road-piece scatter. It multiplied with
    // grade subdivision, ignored deck elevation, crossed junctions and looked
    // like cover despite having no collider. Authored district furniture and
    // the route-based streetscape below supply deliberate roadside context.
    const transitionGroup = new THREE.Group();
    transitionGroup.name = "deck-transition-fields";
    transitionGroup.visible = this.quality !== "low";
    const transitionBatches = new Map<string, MatrixSpec[]>();
    for (const site of buildDeckTransitions()) for (const part of site.parts) {
      const key = `${part.finish}:${part.layer}`;
      const batch = transitionBatches.get(key) ?? [];
      batch.push({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.scale.x, part.scale.y, part.scale.z),
        rotationY: part.rotationY
      });
      transitionBatches.set(key, batch);
    }
    for (const [key, parts] of transitionBatches) {
      const [finish, layer] = key.split(":") as [DeckTransitionPart["finish"], string];
      this.addInstances(transitionGroup, this.materials.unitBox, this.materials.surface(finish, Number(layer)), parts, false);
    }
    this.root.add(transitionGroup);
    this.deckTransitionDetail = transitionGroup;
    for (const batch of buildBrUtilityCoverBatches(BR_MAP_BLOCKS)) {
      const specs = batch.parts.map(part => ({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.scale.x, part.scale.y, part.scale.z),
        rotationX: part.rotation.x, rotationY: part.rotation.y, rotationZ: part.rotation.z
      }));
      this.addInstances(this.root, this.materials.unitBox, this.materials.get(batch.finish), specs, false);
    }
    for (const [x, z, number] of [[-35, -305, "07"], [25, -298, "12"], [85, -290, "21"]] as const) {
      const marker = this.materials.createSign(`PAD ${number}`, { border: "#ffd84d", subtitle: "AUTHORIZED LANDING" }); marker.position.set(x, 1.2, z); marker.scale.set(12, 3.7, 1); this.root.add(marker);
      const ring = new THREE.Mesh(this.geometry(new THREE.RingGeometry(9, 9.7, 32)), this.materials.translucent(0xffd84d, .56, true)); ring.rotation.x = -Math.PI / 2; ring.position.set(x, .62, z); ring.userData.cameraCollision = false; this.root.add(ring);
    }
    const wayfinding = [
      [0, -72, "NOVA  ←   ZERO  ↑   HELIOS  →"],
      [-78, 88, "ASTRA  ←   VOID MALL  →"],
      [92, 78, "HELIOS  →   FARMS  ↑"]
    ] as const;
    for (const [x, z, text] of wayfinding) {
      const sign = this.materials.createSign(text, { border: "#70f5ff" });
      // Opacity belongs to this label; never mutate a cached sign material
      // that a future facade/other world label might also borrow.
      sign.material = this.materials.own(sign.material.clone());
      sign.name = `route-wayfinding-${x}-${z}`;
      sign.position.set(x, 5.2, z);
      sign.scale.set(17, 4.2, 1);
      sign.visible = false;
      this.wayfindingLabels.push(sign);
      this.root.add(sign);
    }
    const grove = new THREE.Group(); grove.name = "corridor-space-tree-groves";
    grove.visible = this.quality !== "low";
    this.corridorGroveDetail = grove;
    const groveBatches = new Map<string, BrCorridorGrovePart[]>();
    for (const part of buildBrCorridorGroves()) {
      const key = `${part.geometry}:${part.finish}`;
      const batch = groveBatches.get(key) ?? []; batch.push(part); groveBatches.set(key, batch);
    }
    for (const [key, parts] of groveBatches) {
      const [geometryKey, finish] = key.split(":") as [BrCorridorGrovePart["geometry"], BrCorridorGrovePart["finish"]];
      const geometry = geometryKey === "cylinder" ? this.materials.unitCylinder : geometryKey === "octahedron" ? this.materials.unitOctahedron : this.materials.unitBox;
      const material = finish === "canopy" ? this.materials.canopy() : finish === "sidewalk" ? this.materials.surface("sidewalk", 4) : this.materials.get(finish);
      this.addInstances(grove, geometry, material, parts.map(part => ({ position: position(part.position.x, part.position.y, part.position.z), scale: position(part.scale.x, part.scale.y, part.scale.z), rotationY: part.rotationY })), false);
    }
    this.root.add(grove);
  }

  private buildSectorFields(): void {
    const group = new THREE.Group();
    group.name = "orbital-sector-fields";
    group.visible = this.quality !== "low";
    const batches = new Map<string, MatrixSpec[]>();
    for (const field of buildBrSectorFields()) for (const part of field.parts) {
      const key = `${part.finish}:${part.layer}`;
      const batch = batches.get(key) ?? [];
      batch.push({
        position: position(part.position.x, part.position.y, part.position.z),
        scale: position(part.scale.x, part.scale.y, part.scale.z),
        rotationY: part.rotationY
      });
      batches.set(key, batch);
    }
    for (const [key, parts] of batches) {
      const [finish, layer] = key.split(":") as [BrSectorFieldPart["finish"], string];
      this.addInstances(group, this.materials.unitChamferedBox, this.materials.surface(finish, Number(layer)), parts, false);
    }
    this.root.add(group);
    this.sectorFieldDetail = group;
  }

  private buildUnderside(): void {
    const hull = this.geometry(new THREE.BufferGeometry());
    const hullPositions: number[] = [], hullColors: number[] = [];
    const hullRings = [[.965,-21],[.96,-32],[.78,-47],[.58,-58],[.12,-61]];
    const hullColorsByBand = [0x526d86,0x657f91,0x465b72,0x3d4e67].map(color=>new THREE.Color(color));
    const jointColor = new THREE.Color("#26384c");
    const ribColor = new THREE.Color("#8da4af");
    const ribEdge = new THREE.Color("#526c80");
    const accessColor = new THREE.Color("#ad8f67");
    const hullLights: number[] = [];
    for (let ring = 0; ring < hullRings.length - 1; ring++) {
      const [outerRadius,outerY] = hullRings[ring], [innerRadius,innerY] = hullRings[ring+1];
      for (let i = 0; i < BR_ISLAND_OUTLINE.length; i++) {
        const [x,z] = BR_ISLAND_OUTLINE[i], [xx,zz] = BR_ISLAND_OUTLINE[(i+1)%BR_ISLAND_OUTLINE.length];
        const panel = hullColorsByBand[ring].clone().multiplyScalar(i%4===0?.86:1);
        const edge = i % 3 === 0 ? .082 : .038;
        const point = (across: number, down: number, relief = 0) => {
          const radius=THREE.MathUtils.lerp(outerRadius,innerRadius,down);
          return [THREE.MathUtils.lerp(x,xx,across)*radius,THREE.MathUtils.lerp(outerY,innerY,down)-relief,
            THREE.MathUtils.lerp(z,zz,across)*radius];
        };
        const addPanel = (from: number, to: number, color: THREE.Color | null,
          start = 0, end = 1, left = 0, right = left) => {
          const a=point(from,start,left), b=point(to,start,right);
          const c=point(from,end,left), d=point(to,end,right);
          (color ? hullPositions : hullLights).push(...a,...b,...c,...b,...d,...c);
          if (color) for (let vertex=0;vertex<6;vertex++) hullColors.push(color.r,color.g,color.b);
        };
        addPanel(0,edge,jointColor);
        addPanel(edge,1,panel);
        if (ring > 0) {
          // The belt follows the shell joint. Service cartridges are inset
          // between ribs with only a shallow relief below the original hull.
          addPanel(edge,.99,jointColor,.095,.147,.16);
          addPanel(edge,.99,ribEdge,.15,.168,.17);
          if (i % 2 === 0) {
            addPanel(.40,.81,jointColor,.44,.73,.22);
            addPanel(.43,.78,ribEdge,.46,.71,.43);
            addPanel(.46,.75,panel,.50,.66,.65);
            addPanel(.48,.58,accessColor,.53,.55,.75);
            addPanel(.48,.56,null,.595,.62,.75);
          }
        }
        if (i % 3 === 0) {
          const depth=ring===0?.49:1.05;
          addPanel(edge,edge+.036,ribEdge,0,1,0,depth);
          addPanel(edge+.036,edge+.094,ribColor,0,1,depth);
          addPanel(edge+.094,edge+.124,ribEdge,0,1,depth,0);
        }
      }
    }
    hull.setAttribute("position",new THREE.Float32BufferAttribute(hullPositions,3));
    hull.setAttribute("color",new THREE.Float32BufferAttribute(hullColors,3));
    hull.computeVertexNormals();
    const plating = new THREE.Mesh(hull,this.materials.own(new THREE.MeshStandardMaterial({
      vertexColors:true, roughness:.88, metalness:.07, emissive:0x263d59, emissiveIntensity:.26, side:THREE.DoubleSide,
    })));
    plating.name = "colony-hull-plating";
    this.root.add(plating);
    const indicators = this.geometry(new THREE.BufferGeometry());
    indicators.setAttribute("position",new THREE.Float32BufferAttribute(hullLights,3));
    const serviceLights=new THREE.Mesh(indicators,this.materials.own(new THREE.MeshBasicMaterial({color:0x439cdb,side:THREE.DoubleSide})));
    serviceLights.name="colony-hull-service-indicators";
    this.root.add(serviceLights);
    const dark = this.materials.get("structuralDark");
    const metal = this.materials.get("brushedMetal");
    const cyan = this.materials.translucent(0x65efff, .7, true);
    const spine = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(32, 49, 142, 18)), dark); spine.position.y = -115; this.root.add(spine);
    for (const [radius, y] of [[48, -48], [43, -92], [37, -136]] as const) {
      const band = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(radius, 2.6, 8, 32)), y === -92 ? this.materials.get("energyPurple") : metal);
      band.rotation.x = Math.PI / 2; band.position.y = y; this.root.add(band);
    }
    for (let index = 0; index < 12; index++) {
      const angle = index / 12 * Math.PI * 2;
      const outer = position(Math.cos(angle) * 340, -21, Math.sin(angle) * 340);
      const inner = position(Math.cos(angle) * 48, -74, Math.sin(angle) * 48);
      this.root.add(this.makeBeam(outer, inner, 4.2, metal));
    }
    const engineFins: MatrixSpec[] = [];
    const maintenanceDecks: MatrixSpec[] = [];
    // Shared stepped coupling and engine shells replace the simple box struts
    // and single tapered cylinders at the same mount and nozzle locations.
    const mountGeometry=this.geometry(new THREE.LatheGeometry([
      new THREE.Vector2(6.5,-30.5),new THREE.Vector2(9,-26),new THREE.Vector2(9,-22),
      new THREE.Vector2(6.7,-20),new THREE.Vector2(6.7,22),new THREE.Vector2(9,24),
      new THREE.Vector2(9,28),new THREE.Vector2(7,30.5),
    ],12));
    const engineGeometry=this.geometry(new THREE.LatheGeometry([
      new THREE.Vector2(19,-21),new THREE.Vector2(21,-17),new THREE.Vector2(21,-13),
      new THREE.Vector2(18,-11),new THREE.Vector2(15,9),new THREE.Vector2(16,12),
      new THREE.Vector2(16,17),new THREE.Vector2(14,21),
    ],14));
    for (let index = 0; index < 8; index++) {
      const angle = index / 8 * Math.PI * 2;
      const radius = 78;
      const x = Math.cos(angle) * radius, z = Math.sin(angle) * radius;
      const mount = new THREE.Mesh(mountGeometry, metal); mount.position.set(x, -105, z); mount.rotation.y = -angle; this.root.add(mount);
      const engine = new THREE.Mesh(engineGeometry, dark); engine.position.set(x, -162, z); this.root.add(engine);
      const nozzle = new THREE.Mesh(this.geometry(new THREE.ConeGeometry(18, 32, 14, 1, true)), metal); nozzle.position.set(x, -197, z); nozzle.rotation.x = Math.PI; this.root.add(nozzle);
      const flame = new THREE.Mesh(this.geometry(new THREE.ConeGeometry(11, 76, 14, 1, true)), cyan); flame.position.set(x, -249, z); flame.rotation.x = Math.PI; flame.userData.pulse = true; flame.userData.baseScale = 1; this.root.add(flame); this.animated.push(flame);
      for (const offset of [-1, 1]) engineFins.push({ position: position(x + Math.cos(angle + Math.PI / 2) * offset * 13, -146, z + Math.sin(angle + Math.PI / 2) * offset * 13), scale: position(5.2, 32, 1.4), rotationY: -angle });
      maintenanceDecks.push({ position: position(x, -77, z), scale: position(27, .9, 13), rotationY: -angle });
    }
    const pipes: MatrixSpec[] = [];
    const lights: MatrixSpec[] = [];
    const radialConduits: MatrixSpec[] = [];
    const hangingMachinery: MatrixSpec[] = [];
    for (let ring = 0; ring < 4; ring++) {
      const radius = 135 + ring * 57;
      const count = 12 + ring * 4;
      for (let index = 0; index < count; index++) {
        const angle = index / count * Math.PI * 2;
        pipes.push({ position: position(Math.cos(angle) * radius, -27 - ring * 3, Math.sin(angle) * radius), scale: position(9, 2.2, 2.2), rotationY: -angle });
        if (index % 2 === 0) lights.push({ position: position(Math.cos(angle) * radius, -29.2 - ring * 3, Math.sin(angle) * radius), scale: position(2.6, .35, .35), rotationY: -angle });
      }
    }
    for (let index = 0; index < 16; index++) {
      const angle = index / 16 * Math.PI * 2;
      radialConduits.push({ position: position(Math.cos(angle) * 210, -35, Math.sin(angle) * 210), scale: position(245, .72, .72), rotationY: -angle });
      if (index % 2 === 0) hangingMachinery.push({ position: position(Math.cos(angle) * 245, -54, Math.sin(angle) * 245), scale: position(11, 31, 8), rotationY: -angle });
    }
    this.addInstances(this.root, this.materials.unitBox, dark, pipes, false);
    this.addInstances(this.root, this.materials.unitBox, this.materials.get("energyCyan"), lights, false);
    this.addInstances(this.root, this.materials.unitChamferedBox, metal, engineFins, false);
    this.addInstances(this.root, this.materials.unitChamferedBox, metal, maintenanceDecks, false);
    this.addInstances(this.root, this.materials.unitBox, metal, radialConduits, false);
    this.addInstances(this.root, this.materials.unitChamferedBox, dark, hangingMachinery, false);
  }

  private makeEnergyFountain(x: number, z: number, color: string): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, .4, z);
    const basin = new THREE.Mesh(this.geometry(new THREE.CylinderGeometry(7, 8, .7, 18)), this.materials.get("structuralWhite")); group.add(basin);
    const core = new THREE.Mesh(this.geometry(new THREE.OctahedronGeometry(2.1, 1)), this.materials.accent(color, .7)); core.position.y = 4; core.userData.rotationSpeed = .00035; core.userData.pulse = true; core.userData.baseScale = 1; group.add(core); this.animated.push(core);
    return group;
  }

  private makeCrane(x: number, z: number, direction: -1 | 1): THREE.Group {
    // Cancel the landmark's display offset so the mast actually meets the deck.
    const group = new THREE.Group(); group.position.set(x, -.45, z);
    const batches = { frame: [] as MatrixSpec[], paint: [] as MatrixSpec[], metal: [] as MatrixSpec[], glass: [] as MatrixSpec[] };
    for (const part of buildCargoCrane(direction)) batches[part.finish].push({
      position: position(part.position.x, part.position.y, part.position.z),
      scale: position(part.scale.x, part.scale.y, part.scale.z), rotationZ: part.rotationZ
    });
    this.addInstances(group, this.materials.unitBox, this.materials.get("structuralDark"), batches.frame, false);
    this.addInstances(group, this.materials.unitBox, this.materials.get("industrialOrange"), batches.paint, false);
    this.addInstances(group, this.materials.unitBox, this.materials.get("brushedMetal"), batches.metal, false);
    this.addInstances(group, this.materials.unitBox, this.materials.get("windowDark"), batches.glass, false);
    return group;
  }

  private addCropRows(group: THREE.Group, x: number, z: number): void {
    const leaves: MatrixSpec[] = [], buds: MatrixSpec[] = [], beds: MatrixSpec[] = [], irrigation: MatrixSpec[] = [];
    for (let row = -6; row <= 6; row++) for (let column = -7; column <= 7; column++) {
      const bx = x + column * 6, bz = z + row * 8;
      // Test the whole bed footprint against roads/buildings/cover, not just
      // its center. These low plants are decoration, never apparent cover.
      if ([-1.4,0,1.4].some(dx => [-3.2,0,3.2].some(dz =>
        !this.insideIsland(bx+dx,bz+dz,8) || this.isReservedForGameplay(bx+dx,bz+dz) ||
        BR_MAP_BLOCKS.some(b => b.kind === "cover" && Math.abs(bx+dx-b.position.x)<b.size.x/2+2 && Math.abs(bz+dz-b.position.z)<b.size.z/2+2)))) continue;
      beds.push({position:position(bx,.12,bz),scale:position(2.8,.12,6.4)});
      irrigation.push({position:position(bx,.25,bz),scale:position(.09,.09,6.4)});
      for (let plant=0;plant<5;plant++) for (const side of [-1,1]) {
        const px=bx+side*.72,pz=bz-2.5+plant*1.2;
        leaves.push({position:position(px,.48,pz),scale:position(.45,.34,.25),rotationZ:side*.55,rotationY:plant*.7});
        leaves.push({position:position(px,.65,pz),scale:position(.24,.4,.22),rotationZ:-side*.35});
        if ((row+column)%3===0) buds.push({position:position(px,.92,pz),scale:position(.17,.18,.17)});
      }
    }
    this.addInstances(group,this.materials.unitBox,this.materials.get("soil"),beds,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("brushedMetal"),irrigation,false);
    const planting = new THREE.Group(); planting.name="near-crop-foliage"; group.add(planting);
    // Eight faces are enough for sub-metre leaves. The shared detailed
    // octahedron quadrupled the triangle cost without a visible benefit.
    const leafGeometry=this.geometry(new THREE.OctahedronGeometry(1,0));
    this.addInstances(planting,leafGeometry,this.materials.get("grass"),leaves,false);
    this.addInstances(planting,leafGeometry,this.materials.get("industrialOrange"),buds,false);
    this.districtDetails.push({group:planting,center:position(x,0,z),visible:true,distanceScale:.45});
  }

  private makeWreck(x: number, z: number): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, 0, z);
    const fuselage = BR_STRUCTURES.find(s => s.id === "crash-fuselage")!;
    const batches = { hull: [] as MatrixSpec[], frame: [] as MatrixSpec[], paint: [] as MatrixSpec[] };
    for (const part of buildWreckRoof(fuselage)) batches[part.finish].push({
      position:position(part.position.x-fuselage.position.x,part.position.y-.45,part.position.z-fuselage.position.z),
      scale:position(part.scale.x,part.scale.y,part.scale.z),rotationX:part.rotationX
    });
    // The POI landmark parent has a .45m display offset. Undo it here so the
    // tested shell bounds remain aligned with the actual authoritative roof.
    this.addInstances(group,this.materials.unitBox,this.materials.get("paintedMetal"),batches.hull,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("brushedMetal"),batches.frame,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("warningRed"),batches.paint,false);
    const exterior={hull:[] as MatrixSpec[],frame:[] as MatrixSpec[],paint:[] as MatrixSpec[],scorch:[] as MatrixSpec[],rib:[] as MatrixSpec[],breach:[] as MatrixSpec[],stripe:[] as MatrixSpec[]};
    for(const part of buildWreckExterior(fuselage))exterior[part.finish].push({position:position(part.position.x,part.position.y-.45,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY,rotationZ:part.rotationZ});
    this.addInstances(group,this.materials.unitChamferedBox,this.materials.get("paintedMetal"),exterior.hull,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("structuralDark"),exterior.frame,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("warningRed"),exterior.paint,false);
    this.addInstances(group,this.materials.unitBox,this.materials.surface("structuralDark",13),exterior.scorch,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("brushedMetal"),exterior.rib,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("structuralDark"),exterior.breach,false);
    this.addInstances(group,this.materials.unitBox,this.materials.get("warningRed"),exterior.stripe,false);
    const engineRingGeometry=this.geometry(new THREE.TorusGeometry(3.7,.72,9,28));
    for(const mount of buildBrWreckEngineMounts(fuselage)){const engineRing=new THREE.Mesh(engineRingGeometry,this.materials.get("brushedMetal"));engineRing.name="crash-engine-ring";engineRing.position.set(mount.x,mount.y,mount.z);engineRing.rotation.y=Math.PI/2;group.add(engineRing);const ember=new THREE.Mesh(this.geometry(new THREE.CircleGeometry(2.75,20)),this.materials.get("warningRed"));ember.position.set(mount.emberX,mount.y,mount.z);ember.rotation.y=-Math.PI/2;group.add(ember);}
    return group;
  }

  private buildRoadsideInfrastructure(): void {
    const group = new THREE.Group();
    group.name = "roadside-service-pockets";
    group.visible = this.quality !== "low";
    this.roadsideDetail = group;
    const batches = new Map<string, MatrixSpec[]>();
    for (const site of this.roadsideSites) {
      for (const part of site.parts) {
        const key = `${part.geometry}:${part.finish}:${part.surface}`;
        const batch = batches.get(key) ?? [];
        batch.push({
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z),
          rotationY: part.rotationY
        });
        batches.set(key, batch);
      }
    }
    for (const [key, parts] of batches) {
      const [geometryKey, finish, surface] = key.split(":") as ["box" | "cylinder" | "octahedron", RoadsideFinish, string];
      const geometry = geometryKey === "cylinder" ? this.materials.unitCylinder
        : geometryKey === "octahedron" ? this.materials.unitOctahedron : this.materials.unitBox;
      const material = finish === "canopy" ? this.materials.canopy()
        : geometryKey === "octahedron" && finish === "energyCyan" ? this.materials.accent(0x72dfe8, .18)
        : surface === "true" ? this.materials.surface(finish, 6) : this.materials.get(finish);
      this.addInstances(group, geometry, material, parts, false);
    }
    this.root.add(group);
  }

  private buildConnectiveClusters(): void {
    const group = new THREE.Group();
    group.name = "connective-micro-clusters";
    group.visible = this.quality !== "low";
    const batches = new Map<string, MatrixSpec[]>();
    for (const cluster of buildConnectiveClusters()) {
      for (const part of cluster.parts) {
        const key = `${part.geometry}:${part.finish}:${part.surface}`;
        const batch = batches.get(key) ?? [];
        batch.push({
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z),
          rotationY: part.rotationY
        });
        batches.set(key, batch);
      }
    }
    for (const [key, parts] of batches) {
      const [geometryKey, finish, surface] = key.split(":") as [ConnectiveClusterPart["geometry"], ConnectiveClusterPart["finish"], string];
      const geometry = geometryKey === "cylinder" ? this.materials.unitCylinder
        : geometryKey === "octahedron" ? this.materials.unitOctahedron : this.materials.unitBox;
      const material = surface === "true" ? this.materials.surface(finish, 6) : this.materials.get(finish);
      this.addInstances(group, geometry, material, parts, false);
    }
    this.root.add(group);
    this.connectiveClusterDetail = group;
  }

  private buildMaintenanceStrips(): void {
    const group = new THREE.Group();
    group.name = "roadside-maintenance-strips";
    group.visible = this.quality !== "low";
    const exclusions = this.roadsideSites.map((site) => ({ position: site.center }));
    const batches = new Map<string, MatrixSpec[]>();
    for (const strip of buildMaintenanceStrips({ traversal: [...BR_TRAVERSAL, ...exclusions] })) {
      for (const part of strip.parts) {
        const key = `${part.finish}:${part.layer}`;
        const batch = batches.get(key) ?? [];
        batch.push({
          position: position(part.position.x, part.position.y, part.position.z),
          scale: position(part.scale.x, part.scale.y, part.scale.z),
          rotationY: part.rotationY
        });
        batches.set(key, batch);
      }
    }
    for (const [key, parts] of batches) {
      const [finish, layer] = key.split(":") as ["structuralDark" | "brushedMetal" | "energyCyan", string];
      this.addInstances(group, this.materials.unitBox, this.materials.surface(finish, Number(layer)), parts, false);
    }
    this.root.add(group);
    this.maintenanceDetail = group;
  }

  private buildSouthShipworksDressing():void {
    const group=new THREE.Group();group.name="south-shipworks-maintenance-route";group.visible=this.quality!=="low";
    const batches=new Map<string,MatrixSpec[]>();
    for(const part of buildBrSouthShipworksDressing().parts){
      const key=`${part.finish}:${part.surface}`;const batch=batches.get(key)??[];
      batch.push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY});
      batches.set(key,batch);
    }
    for(const [key,parts] of batches){
      const [finish,surface]=key.split(":") as [BrSouthShipworksPart["finish"],string];
      this.addInstances(group,this.materials.unitBox,surface==="true"?this.materials.surface(finish,3):this.materials.get(finish),parts,false);
    }
    this.root.add(group);this.southShipworksDetail=group;
  }

  private buildSouthTerminalDressing():void {
    const group=new THREE.Group();group.name="south-terminal-wayfinding-pocket";
    const enhanced=new THREE.Group();enhanced.name="south-terminal-enhanced-detail";enhanced.visible=this.quality!=="low";
    const batches=new Map<string,MatrixSpec[]>();
    const {parts,bayFields}=buildBrSouthTerminalDressing();
    for(const part of [...parts,...bayFields]){
      const key=`${part.detail}:${part.finish}:${part.surface}`;const batch=batches.get(key)??[];
      batch.push({position:position(part.position.x,part.position.y,part.position.z),scale:position(part.scale.x,part.scale.y,part.scale.z),rotationY:part.rotationY});
      batches.set(key,batch);
    }
    for(const [key,parts] of batches){
      const [detail,finish,surface]=key.split(":") as [BrSouthTerminalPart["detail"],BrSouthTerminalPart["finish"],string];
      const target=detail==="enhanced"?enhanced:group;
      this.addInstances(target,surface==="true"?this.materials.unitBox:this.materials.unitChamferedBox,surface==="true"?this.materials.terminalMarking(finish):this.materials.get(finish),parts,false);
    }
    for(const label of buildBrSouthTerminalBoardingSigns(BR_MAP_BLOCKS)){
      const sign=this.materials.createMountedSign(label.text,{border:"#55dffe",subtitle:label.subtitle});
      sign.position.copy(label.position);
      sign.scale.copy(label.scale);
      sign.rotation.y=label.rotationY;
      group.add(sign);
    }
    group.add(enhanced);this.root.add(group);this.southTerminalEnhancedDetail=enhanced;
  }

  private makeTurbine(x: number, z: number, color: string): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, 0, z);
    const casing = new THREE.Mesh(this.geometry(new THREE.TorusGeometry(6, 1.5, 9, 24)), this.materials.get("brushedMetal")); casing.position.y = 6; group.add(casing);
    const rotor = new THREE.Group(); rotor.position.y = 6; rotor.rotation.z = .2;
    for (let index = 0; index < 6; index++) { const blade = new THREE.Mesh(this.geometry(new THREE.BoxGeometry(5.2, .7, .24)), this.materials.accent(color, .2)); blade.rotation.z = index / 6 * Math.PI * 2; blade.position.x = Math.cos(blade.rotation.z) * 2.3; blade.position.y = Math.sin(blade.rotation.z) * 2.3; rotor.add(blade); }
    rotor.userData.rotationSpeed = .00042; rotor.userData.rotationAxis = "z"; group.add(rotor); this.animated.push(rotor);
    return group;
  }

  private makeHoverVehicle(x: number, z: number, rotationY: number, color: string): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, 1.15, z); group.rotation.y = rotationY;
    const body = new THREE.Mesh(this.geometry(new THREE.CapsuleGeometry(1.25, 3.8, 5, 9)), this.materials.get("structuralWhite")); body.rotation.z = Math.PI / 2; group.add(body);
    const canopy = new THREE.Mesh(this.geometry(new THREE.SphereGeometry(1.15, 10, 6)), this.materials.get("glass")); canopy.scale.set(1.3, .65, .9); canopy.position.set(.25, .75, 0); group.add(canopy);
    for (const side of [-1, 1]) { const hover = new THREE.Mesh(this.geometry(new THREE.BoxGeometry(2.4, .25, .45)), this.materials.accent(color, .5)); hover.position.set(0, -.55, side * 1.25); group.add(hover); }
    return group;
  }

  private makeCargoMover(x: number, z: number, rotationY: number, color: string): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, .75, z); group.rotation.y = rotationY;
    const chassis = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("structuralDark")); chassis.scale.set(5.8, .72, 2.8); group.add(chassis);
    const cabin = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("structuralWhite")); cabin.position.set(-1.65, 1.05, 0); cabin.scale.set(2.1, 1.7, 2.45); group.add(cabin);
    const glass = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("windowDark")); glass.position.set(-2.72, 1.15, 0); glass.scale.set(.12, .82, 1.75); group.add(glass);
    const cargo = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("cargoMetal")); cargo.position.set(1.2, 1.15, 0); cargo.scale.set(2.6, 2.05, 2.35); group.add(cargo);
    for (const side of [-1, 1]) { const lift = new THREE.Mesh(this.materials.unitBox, this.materials.accent(color, .42)); lift.position.set(0, -.47, side * 1.56); lift.scale.set(4.6, .16, .3); group.add(lift); }
    return group;
  }

  private makeMaintenanceRover(x: number, z: number, rotationY: number, color: string): THREE.Group {
    const group = new THREE.Group(); group.position.set(x, .72, z); group.rotation.y = rotationY;
    const body = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("paintedMetal")); body.scale.set(4.4, 1.2, 2.5); group.add(body);
    const canopy = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("glass")); canopy.position.set(-.65, 1.05, 0); canopy.scale.set(1.85, 1.15, 2); group.add(canopy);
    const tool = new THREE.Mesh(this.materials.unitCylinder, this.materials.get("brushedMetal")); tool.position.set(1.45, 1.15, 0); tool.scale.set(.34, 1.6, .34); group.add(tool);
    const beacon = new THREE.Mesh(this.materials.unitOctahedron, this.materials.accent(color, .8)); beacon.position.set(1.45, 2.08, 0); beacon.scale.setScalar(.26); group.add(beacon);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const skid = new THREE.Mesh(this.materials.unitChamferedBox, this.materials.get("structuralDark")); skid.position.set(sx * 1.45, -.55, sz * 1.42); skid.scale.set(1.25, .22, .36); group.add(skid); }
    return group;
  }

  private makeBeam(from: THREE.Vector3, to: THREE.Vector3, width: number, material: THREE.Material): THREE.Mesh {
    const center = from.clone().add(to).multiplyScalar(.5);
    const direction = to.clone().sub(from);
    const beam = new THREE.Mesh(this.geometry(new THREE.BoxGeometry(width, width, direction.length())), material);
    beam.position.copy(center);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction.normalize());
    beam.userData.cameraCollision = false;
    return beam;
  }

  private addInstances(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, specs: MatrixSpec[], cameraCollision: boolean): void {
    if (!specs.length) return;
    const instances = new THREE.InstancedMesh(geometry, material, specs.length);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    for (let index = 0; index < specs.length; index++) {
      const spec = specs[index];
      euler.set(spec.rotationX ?? 0, spec.rotationY ?? 0, spec.rotationZ ?? 0);
      quaternion.setFromEuler(euler);
      matrix.compose(spec.position, quaternion, spec.scale);
      instances.setMatrixAt(index, matrix);
      if (spec.color) instances.setColorAt(index, spec.color);
    }
    instances.instanceMatrix.needsUpdate = true;
    instances.castShadow = this.quality === "high" && cameraCollision;
    instances.receiveShadow = cameraCollision;
    instances.userData.cameraCollision = cameraCollision;
    parent.add(instances);
  }

  private poiSubtitle(poi: Pick<BrPoi,"style">): string {
    const subtitles: Record<BrPoi["style"], string> = {
      nexus: "ORBITAL ENERGY NEXUS", city: "CITY CORE", dock: "CARGO & TRANSIT", reactor: "SOLAR CONTAINMENT",
      academy: "RESEARCH CAMPUS", mall: "RETAIL CONCOURSE", farm: "LIFE SUPPORT", wreck: "IMPACT ZONE", industrial: "PROPULSION SYSTEMS"
    };
    return subtitles[poi.style];
  }

  private isReservedForGameplay(x:number,z:number,margin=0):boolean {
    for (const structure of BR_STRUCTURES) {
      // Neighbouring district structures can overlap the dressing radius too.
      if(Math.abs(x-structure.position.x)<structure.size.x/2+3.5+margin&&Math.abs(z-structure.position.z)<structure.size.z/2+3.5+margin)return true;
    }
    for (const road of BR_ROADS) {
      const dx = road.to.x - road.from.x, dz = road.to.z - road.from.z;
      const lengthSquared = dx * dx + dz * dz;
      const t = lengthSquared > 0 ? THREE.MathUtils.clamp(((x - road.from.x) * dx + (z - road.from.z) * dz) / lengthSquared, 0, 1) : 0;
      const rx = road.from.x + dx * t, rz = road.from.z + dz * t;
      if(Math.hypot(x-rx,z-rz)<road.width*.8+margin)return true;
    }
    return false;
  }

  private insideIsland(x: number, z: number, margin = 0): boolean {
    let inside = false;
    for (let current = 0, previous = BR_ISLAND_OUTLINE.length - 1; current < BR_ISLAND_OUTLINE.length; previous = current++) {
      const [xi, zi] = BR_ISLAND_OUTLINE[current];
      const [xj, zj] = BR_ISLAND_OUTLINE[previous];
      const intersects = zi > z !== zj > z && x < (xj - xi) * (z - zi) / (zj - zi) + xi;
      if (intersects) inside = !inside;
    }
    if (!inside || margin <= 0) return inside;
    return Math.hypot(x, z) < 500 - margin;
  }

}
