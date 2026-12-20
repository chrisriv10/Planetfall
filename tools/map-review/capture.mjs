import { chromium } from "playwright";
import { createServer as createVite } from "vite";
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { readFile, writeFile, mkdir, stat, rename, open, unlink } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const output = join(repository,".map-review");
const manifestPath = join(output,"manifest.json");
const galleryTemplate = fileURLToPath(new URL("./gallery.html",import.meta.url));
const args = process.argv.slice(2);
const serve = args[0] === "--serve";
const reframe = args[0] === "--reframe";
const comparisons = args[0] === "--comparisons";
const threeWay = args[0] === "--three-way";
const passTwo = args[0] === "--pass-2";
const passThree = args[0] === "--pass-3";
const passFour = args[0] === "--pass-4";
const comparisonPass = args[0] === "--pass-4-comparisons" ? 4 : args[0] === "--pass-3-comparisons" ? 3 : 0;
const capturePass = passFour ? 4 : passThree ? 3 : passTwo ? 2 : 0;
const latestPass = comparisonPass || capturePass;
const latestComparisons = comparisonPass > 0;
const latestName = latestPass === 4 ? "passFour" : "passThree";
const latestLabel = latestPass === 4 ? "Environmental Pass IV" : "Environmental Pass III";
const measure = args[0] === "--measure" ? args[1] : undefined;
const sheetMode = comparisons || threeWay || latestComparisons;
const shotIds = args.slice(serve || reframe || sheetMode || capturePass ? 1 : measure ? 2 : 0);
const validId = /^(PF|BR|PR|PG)-\d{3}$/;
if (((serve || sheetMode) && shotIds.length) || ((reframe || measure || capturePass) && !shotIds.length) ||
    (args[0] === "--measure" && !/^(before|after|pass-[2-4])$/.test(measure)) || shotIds.some(id => !validId.test(id))) {
  throw new Error("Usage: npm run map:survey -- [ID ... | --serve | --reframe ID ... | --measure before|after|pass-2|pass-3|pass-4 ID ... | --comparisons | --pass-2 ID ... | --three-way | --pass-3 ID ... | --pass-3-comparisons | --pass-4 ID ... | --pass-4-comparisons]");
}
const manifest = await readFile(manifestPath,"utf8").then(JSON.parse,error=>{
  if(error.code!=="ENOENT") throw error;
  return {schemaVersion:1,shots:[],sheets:[]};
});
const passOne = passTwo || threeWay ? new Map(JSON.parse(await readFile(join(output,"manifest-pass-1.json"),"utf8"))
  .shots.map(shot => [shot.id, shot.revisions?.at(-1)])) : null;
const previousName = latestPass === 4 ? "passThree" : "passTwo";
const previousPass = latestPass >= 3 ? new Map(JSON.parse(await readFile(join(output,`manifest-pass-${latestPass-1}.json`),"utf8"))
  .shots.map(shot => [shot.id, shot.revisions?.find(view => view.image === shot.artPasses?.[previousName])])) : null;
const types = {".html":"text/html; charset=utf-8",".json":"application/json",".png":"image/png",".webp":"image/webp"};
const rootUrl = await startGallery();

async function startGallery(){
  const server=createServer(async (request,response)=>{
    try {
      const path=decodeURIComponent(new URL(request.url,"http://127.0.0.1").pathname);
      if(path==="/sheet"){
        response.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end("<!doctype html><title>Map review sheet</title><body>");
        return;
      }
      const file=resolve(output,"."+path+(path==="/"?"index.html":""));
      if(!file.startsWith(output+sep) || !Object.hasOwn(types,extname(file))) {
        response.writeHead(404).end();return;
      }
      const info=await stat(file);
      if(!info.isFile()){response.writeHead(404).end();return;}
      response.writeHead(200,{"Content-Type":types[extname(file)],"Content-Length":info.size,"Cache-Control":"no-store"});
      createReadStream(file).on("error",()=>response.destroy()).pipe(response);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise((ok,fail)=>server.once("error",fail).listen(serve?5189:0,"127.0.0.1",ok));
  if(!serve) server.unref();
  return "http://127.0.0.1:"+server.address().port;
}

if(serve){
  console.log("Map review gallery "+rootUrl);
} else {
  await mkdir(output,{recursive:true});
  const lockPath=join(output,"capture.lock");
  const lock=await open(lockPath,"wx").catch(error=>{
    if(error.code==="EEXIST") throw new Error("A map survey is already running. If it was interrupted, remove .map-review/capture.lock and run again.");
    throw error;
  });
  let vite;
  let browser;
  try {
    browser=await chromium.launch({channel:"chromium",args:["--enable-unsafe-swiftshader"]});
    if (sheetMode) {
      await comparisonSheets(browser, threeWay);
      if (latestComparisons) await contactSheets(browser, true);
      await save();
    } else {
    const metadata=execFileSync("git",["rev-parse","HEAD"],{cwd:repository,encoding:"utf8"}).trim();
    const worldDirty=execFileSync("git",["status","--porcelain","--","client/src","shared/src","server/src"],{cwd:repository,encoding:"utf8"})
      .split("\n").some(line=>line.trim()&&!/client\/src\/map-inspector\//.test(line));
    const revision=metadata+(worldDirty?"+working-tree":"");
    vite=await createVite({root:join(repository,"client"),configLoader:"native",
      server:{host:"127.0.0.1",port:0,strictPort:false,hmr:false,watch:null}});
    await vite.listen();
    const address=vite.resolvedUrls.local[0];
    const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,acceptDownloads:true});
    page.on("pageerror",error=>console.error(error.message));
    await page.goto(new URL("map-inspector/?capture=1",address).href,{waitUntil:"domcontentloaded",timeout:90000});
    await page.waitForFunction(()=>Boolean(window.mapInspector),{},{timeout:90000});
    const catalog=await page.evaluate(()=>window.mapInspector.catalog);
    const unique=new Set(catalog.map(view=>view.id));
    if(unique.size!==catalog.length) throw new Error("Duplicate screenshot ID in the catalog");
    if (shotIds.length) {
      const results = [];
      for (const id of [...new Set(shotIds)]) {
        const baseline = manifest.shots.find(shot => shot.id === id);
        if (!baseline) throw new Error("Capture the baseline before revising " + id);
        if (measure) {
          await page.evaluate(baseline => window.mapInspector.capture(baseline.id, baseline), baseline);
          const stats = await page.evaluate(() => window.mapInspector.measureRendering());
          results.push({id, ...stats});
          console.log(id, stats.calls + " draws", stats.triangles + " triangles", stats.medianMs + " ms");
        } else {
          const previous = passOne?.get(id);
          const previousView = previousPass?.get(id);
          if (passTwo && !previous) throw new Error("Pass I checkpoint missing for " + id);
          if (capturePass >= 3 && !previousView) throw new Error("Previous pass checkpoint missing for " + id);
          const retake = passTwo && baseline.revisions?.find(view => view.reframed && view.image !== previous?.image &&
            !view.artPass && new Date(view.capturedAt) > new Date(previous.capturedAt));
          const camera = previousView || retake || (previous?.reframed ? previous : baseline);
          await capture(page,baseline,revision,baseline,reframe,camera,capturePass || undefined);
        }
      }
      if (measure) await atomic(join(output,"performance-"+measure+".json"),JSON.stringify({
        revision, chromium:browser.version(), samplesPerView:9, resolution:[1440,900], views:results,
      },null,2)+"\n");
    } else {
      const existing=new Set(manifest.shots.map(shot=>shot.id));
      for(const view of catalog) if(!existing.has(view.id)) await capture(page,view,revision);
    }
    if (!measure) {
      if(!shotIds.length || !manifest.sheets.length) await contactSheets(browser);
      await save();
      console.log("Gallery: "+join(output,"index.html"));
    }
    }
  } finally {
    await browser?.close();
    await vite?.close();
    await lock.close();
    await unlink(lockPath);
  }
}

function slug(value){return value.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
async function atomic(file,data){
  await mkdir(dirname(file),{recursive:true});
  const pending=file+".pending";
  await writeFile(pending,data);
  await rename(pending,file);
}
async function save(){
  manifest.shots.sort((a,b)=>a.id.localeCompare(b.id));
  for(const shot of manifest.shots){
    shot.sharedWith =
      shot.id.startsWith("BR-") ? ["Duo","Squad"] :
      shot.id.startsWith("PF-") && shot.submode==="Classic" ? ["Chaos"] :
      shot.id.startsWith("PG-") && shot.submode==="Team Deathmatch" ? ["PlanetStrike","PlanetWatch","PlanetSiege","PlanetZombies"] : [];
  }
  const json=JSON.stringify(manifest,null,2);
  await atomic(manifestPath,json+"\n");
  const template=await readFile(galleryTemplate,"utf8");
  if(!template.includes("/* MAP_REVIEW_MANIFEST */null")) throw new Error("Gallery manifest placeholder not found");
  await atomic(join(output,"index.html"),template.replace("/* MAP_REVIEW_MANIFEST */null",()=>json.replaceAll("<","\\u003c")));
}

async function capture(page,view,revision,baseline,reframe=false,camera=baseline,artPass){
  const capturedAt=new Date().toISOString();
  const version=capturedAt.replace(/[:.]/g,"-");
  const meta=await page.evaluate(({id,reproduction})=>window.mapInspector.capture(id,reproduction),
    {id:view.id,reproduction:reframe?undefined:camera});
  if(baseline && meta.environment!==baseline.environment) throw new Error("Baseline environment changed for "+view.id);
  if(artPass>=3 && !sameCapture(meta,camera)) throw new Error("Capture drifted from the previous pass for "+view.id);
  const name=view.id+"-"+slug(meta.map)+"-"+slug(view.location);
  const image=baseline?"revisions/"+version+"/"+name+".png":"screenshots/"+name+".png";
  const png=await page.screenshot({animations:"disabled",timeout:60000});
  await atomic(join(output,image),png);
  if(baseline) {
    (baseline.revisions??=[]).push({...meta,image,capturedAt,revision,
      ...(reframe||camera?.reframed?{reframed:true}:{}),...(artPass?{artPass}:{})});
    if(artPass>=3) baseline.artPasses={...baseline.artPasses,[latestName]:image};
  } else {
    const thumbnail="thumbnails/"+name+".webp";
    const thumb=await page.evaluate(async pngUrl=>{
      const bitmap=await createImageBitmap(await (await fetch(pngUrl)).blob());
      const canvas=document.createElement("canvas");
      canvas.width=420;
      canvas.height=Math.round(bitmap.height*canvas.width/bitmap.width);
      canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);
      bitmap.close();
      return canvas.toDataURL("image/webp",.86).split(",")[1];
    },"data:image/png;base64,"+png.toString("base64"));
    await atomic(join(output,thumbnail),Buffer.from(thumb,"base64"));
    manifest.shots.push({...meta,revision,capturedAt,image,thumbnail});
  }
  await atomic(manifestPath,JSON.stringify(manifest,null,2)+"\n");
  console.log(view.id+" "+meta.map+" / "+view.location);
}

async function contactSheets(browser, latest = false) {
  const shots=latest ? manifest.shots.filter(shot=>shot.artPasses?.[latestName]) : manifest.shots;
  const groups=Map.groupBy(shots,shot=>shot.family+" · "+shot.map);
  const page=await browser.newPage({viewport:{width:1584,height:1000}});
  const target=latest?latestName+"ContactSheets":"sheets";
  manifest[target]=[];
  for(const [group,shots] of groups) {
    for(let start=0;start<shots.length;start+=12){
      const pageNumber=start/12+1;
      const name=group+" / "+pageNumber;
      const image=(latest?`pass-${latestPass}-contact-sheets/`:"contact-sheets/")+slug(group)+"-"+pageNumber+".png";
      const images=shots.slice(start,start+12).map(shot=>({src:latest?shot.artPasses[latestName]:shot.thumbnail??shot.image,id:shot.id,location:shot.location}));
      await page.goto(rootUrl+"/sheet");
      await page.evaluate(async ({name,images})=>{
        document.body.replaceChildren();
        document.body.style.cssText="margin:0;background:#101a2b;color:#ecf4ff;padding:18px;font:16px system-ui";
        const title=document.createElement("h1");
        title.textContent=name;
        title.style.margin="0 0 12px";
        const grid=document.createElement("section");
        grid.style.cssText="display:grid;grid-template-columns:repeat(4,1fr);gap:12px";
        document.body.append(title,grid);
        await Promise.all(images.map(async shot=>{
          const card=document.createElement("figure");
          card.style.cssText="margin:0;background:#17253a;padding:6px";
          const img=new Image();
          img.style.cssText="width:100%;display:block";
          img.src=shot.src;
          const caption=document.createElement("figcaption");
          caption.textContent=shot.id+" · "+shot.location;
          caption.style.cssText="padding:7px 2px 3px;font-weight:bold";
          card.append(img,caption);
          grid.append(card);
          await img.decode();
        }));
      },{name:latest?name+" · "+latestLabel:name,images});
      await atomic(join(output,image),await page.screenshot({fullPage:true}));
      manifest[target].push({name,image});
    }
  }
  await page.close();
}

function sameCamera(a,b) {
  return a.fov === b.fov && a.scenario === b.scenario &&
    ["position","quaternion","up"].every(key => a[key].length === b[key].length &&
      a[key].every((value,i) => Math.abs(value-b[key][i]) < 1e-6));
}

function sameCapture(a,b) {
  return sameCamera(a,b) && a.environment===b.environment && a.seed===b.seed &&
    Object.keys(a.graphics).length===Object.keys(b.graphics).length &&
    Object.entries(a.graphics).every(([key,value])=>Object.is(value,b.graphics[key]));
}

async function comparisonSheets(browser, three) {
  const shots=manifest.shots.flatMap(shot=>{
    const after=latestComparisons ? shot.revisions?.find(view=>view.image===shot.artPasses?.[latestName])
      : three ? shot.revisions?.findLast(view=>view.artPass===2) : shot.revisions?.at(-1);
    if(!after) return [];
    if (latestComparisons) {
      const before = previousPass.get(shot.id);
      if (!before || !sameCapture(before,after)) throw new Error("No matching capture from the previous pass for " + shot.id);
      return [{id:shot.id,family:shot.family,map:shot.map,location:shot.location,views:[
        ...(comparisonPass===4?[[shot.image,sameCamera(shot,before)?"Original":"Original · earlier angle"]]:[]),
        [before.image,comparisonPass===4?"Environmental Pass III":"Environmental Pass II"],[after.image,latestLabel],
      ]}];
    }
    if (three) {
      const prior=passOne.get(shot.id);
      if(!prior) throw new Error("Pass I checkpoint missing for "+shot.id);
      const retake=!sameCamera(shot,after);
      const matched=retake && shot.revisions.find(view=>view.reframed && !view.artPass &&
        new Date(view.capturedAt)>new Date(prior.capturedAt) && sameCamera(after,view));
      shot.artPasses={...shot.artPasses,passOne:prior.image,passTwo:after.image, ...(matched?{matchingAngleBaseline:matched.image}:{})};
      return [{id:shot.id,family:shot.family,map:shot.map,location:shot.location,views:[
        [shot.thumbnail??shot.image,retake?"Original baseline · original angle":"Original baseline"],
        [prior.image,!sameCamera(prior,after)?"Pass I · original angle":"Environmental Pass I"],
        ...(matched?[[matched.image,"Pass I · matching-angle retake"]]:[]),
        [after.image,retake?"Pass II · camera retake":"Environmental Pass II"],
      ]}];
    }
    const before=after.reframed ? shot.revisions.slice(0,-1).find(revision =>
      revision.reframed && JSON.stringify(revision.position) === JSON.stringify(after.position) &&
      JSON.stringify(revision.quaternion) === JSON.stringify(after.quaternion) && revision.fov === after.fov) : null;
    return [{id:shot.id,family:shot.family,map:shot.map,location:shot.location,views:[
      [before?.image??shot.thumbnail??shot.image,"Baseline"],
      [after.image,after.reframed===true&&!before?"Camera retake":"Revised art"],
    ]}];
  });
  const groups=Map.groupBy(shots, shot=>shot.family+" · "+shot.map);
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  const target = latestComparisons ? latestName+"Sheets" : three ? "threeWaySheets" : "comparisonSheets";
  const sheetPath = latestComparisons ? `pass-${comparisonPass}-sheets` : three ? "three-way-sheets" : "comparison-sheets";
  const title = comparisonPass===4 ? "Original, Pass III and Pass IV" : latestComparisons ? "Environmental Pass II and Pass III" : three ? "Original, Pass I and Pass II" : "Before and after";
  manifest[target]=[];
  try {
    for (const [group,views] of groups) {
      for (let start=0;start<views.length;start+=8) {
        const number=start/8+1;
        const name=group+" / "+number;
        const image=sheetPath+"/"+slug(group)+"-"+number+".png";
        await page.goto(rootUrl+"/sheet");
        await page.evaluate(async ({name,views,caption})=>{
          document.body.style.cssText="margin:0;background:#101a2b;color:#ecf4ff;padding:18px;font:16px system-ui";
          const title=document.createElement("h1");
          title.textContent=name+" · "+caption;
          title.style.margin="0 0 12px";
          const grid=document.createElement("main");
          grid.style.cssText="display:grid;grid-template-columns:repeat(2,1fr);gap:16px";
          document.body.append(title,grid);
          await Promise.all(views.map(async view=>{
            const pair=document.createElement("article");
            pair.style.cssText="background:#17253a;padding:10px";
            const heading=document.createElement("h2");
            heading.style.cssText="font-size:17px;margin:0 0 6px";
            heading.textContent=view.id+" · "+view.location;
            const images=document.createElement("div");
            images.style.cssText="display:grid;grid-template-columns:repeat("+view.views.length+",1fr);gap:8px";
            pair.append(heading,images);
            grid.append(pair);
            await Promise.all(view.views.map(async ([source,label])=>{
              const figure=document.createElement("figure");
              figure.style.margin="0";
              const img = new Image();
              img.src=source;
              img.style.cssText="width:100%;aspect-ratio:8/5;display:block";
              const caption=document.createElement("figcaption");
              caption.textContent=label;
              figure.append(img,caption);
              images.append(figure);
              await img.decode();
            }));
          }));
        },{name,views:views.slice(start,start+8),caption:title});
        await atomic(join(output,image),await page.screenshot({fullPage:true,timeout:60000}));
        manifest[target].push({name,image});
      }
    }
  } finally {
    await page.close();
  }
  console.log(manifest[target].length+(three?" three-revision contact sheets":" before-and-after contact sheets"));
}
