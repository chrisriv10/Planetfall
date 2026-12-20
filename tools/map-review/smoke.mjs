import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { createServer } from "vite";

const manifest=JSON.parse(await readFile(".map-review/manifest.json","utf8"));
const ids=new Set(manifest.shots.map(s=>s.id));
assert.equal(ids.size,manifest.shots.length);
assert.equal(new Set(manifest.shots.map(s=>s.environment)).size,14);
assert.ok(manifest.sheets.length>=20);
for(const shot of manifest.shots){
  assert.match(shot.id,/^(PF|BR|PR|PG)-\d{3}$/);
  assert.equal(shot.position.length,3);
  assert.equal(shot.quaternion.length,4);
  assert.equal(shot.graphics.quality,"high");
  assert.ok((await stat(join(".map-review",shot.image))).size>10000);
  assert.ok((await stat(join(".map-review",shot.thumbnail))).size>800);
}

const vite=await createServer({root:"client",configLoader:"native",server:{host:"127.0.0.1",port:0}});
await vite.listen();
const url=new URL("map-inspector/",vite.resolvedUrls.local[0]).href;
const browser=await chromium.launch({channel:"chromium",args:["--enable-unsafe-swiftshader"]});
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const pageErrors=[];
  page.on("pageerror",e=>pageErrors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(()=>Boolean(window.mapInspector),{},{timeout:60000});
  const state=()=>page.evaluate(()=>window.mapInspector.state());
  const h=await state();
  await page.locator("#viewport").focus();
  await page.keyboard.down("KeyW");
  await page.waitForFunction(before=>window.mapInspector.state().position.some((v,i)=>Math.abs(v-before[i])>.3),h.position);
  await page.keyboard.up("KeyW");
  await page.mouse.move(720,470);
  await page.mouse.down({button:"right"});
  await page.mouse.move(800,492,{steps:5});
  await page.mouse.up({button:"right"});
  assert.notDeepEqual((await state()).orientation,h.orientation);
  await page.locator("#reset").click();
  assert.deepEqual((await state()).position,h.position);
  await page.locator("#family").selectOption("PG");
  await page.locator("#landmark").selectOption("PG-004");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Nova Block"));
  await page.mouse.click(715,580);
  await page.waitForFunction(()=>!document.querySelector("#selection").hidden);
  const selected=(await state()).object;
  assert.ok(selected.sceneLocator && selected.geometry.vertices>0 && selected.materials.length>0);
  await page.locator("#collision").check();
  await page.locator("#wireframe").check();
  await page.locator("#bounds").check();
  await page.locator("#identifiers").check();
  await page.waitForFunction(()=>document.querySelector("#labels").children.length>0);
  await page.keyboard.press("h");
  assert.equal(await page.locator("#hud").isVisible(),false);
  await page.keyboard.press("h");
  assert.equal(await page.locator("#hud").isVisible(),true);
  const screenshot=page.waitForEvent("download");
  await page.locator("#screenshot").click();
  assert.match((await screenshot).suggestedFilename(),/^nova-block-.*\.png$/);
  assert.deepEqual(pageErrors,[]);

  const gallery=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true});
  const galleryErrors=[];
  gallery.on("pageerror",e=>galleryErrors.push(e.message));
  const galleryUrl=pathToFileURL(join(process.cwd(),".map-review","index.html")).href;
  await gallery.goto(galleryUrl);
  await gallery.locator("#family").selectOption("PlanetRoyale");
  await gallery.locator("#submode").selectOption("Duo");
  assert.ok(await gallery.locator(".card").count()>90);
  await gallery.locator("#search").fill("BR-003");
  assert.equal(await gallery.locator(".card").count(),1);
  await gallery.locator(".card").click();
  await gallery.locator("#photo").evaluate(image=>image.decode());
  await gallery.locator("#shape").selectOption("marker");
  const image=await gallery.locator("#marks").boundingBox();
  await gallery.mouse.click(image.x+image.width*.45,image.y+image.height*.45);
  await gallery.locator("#description").fill("Local QA annotation");
  await gallery.locator("#improvement").fill("Example requested change");
  await gallery.locator("#object").fill(JSON.stringify(selected));
  await gallery.getByRole("button",{name:"Save feedback"}).click();
  await gallery.reload();
  await gallery.locator("#search").fill("BR-003");
  await gallery.locator(".card").click();
  assert.match(await gallery.locator("#issues").innerText(),/Local QA annotation/);
  const revs=await gallery.locator("#revision option").count();
  assert.ok(revs>1,"Actual regenerated version is available");
  await gallery.locator("#revision").selectOption({index:1});
  await gallery.locator("#comparison").evaluate(image=>image.decode());
  assert.equal(await gallery.locator(".viewer").evaluate(node=>node.classList.contains("comparing")),true);
  const threeWay=manifest.shots.find(shot=>shot.id==="BR-003")?.artPasses;
  if(threeWay){
    await gallery.locator("#revision").selectOption("three-way");
    await gallery.locator("#third-image").evaluate(image=>image.decode());
    assert.equal(await gallery.locator(".viewer").evaluate(node=>node.classList.contains("three-way")),true);
    assert.equal(await gallery.locator("#comparison").getAttribute("src"),threeWay.passOne);
    assert.equal(await gallery.locator("#third-image").getAttribute("src"),threeWay.passTwo);
  }
  if(threeWay?.passThree){
    await gallery.locator("#revision").selectOption("pass-three");
    await gallery.locator("#comparison").evaluate(image=>image.decode());
    assert.equal(await gallery.locator("#photo").getAttribute("src"),threeWay.passTwo);
    assert.equal(await gallery.locator("#comparison").getAttribute("src"),threeWay.passThree);
    await gallery.locator("#revision").selectOption("three-way");
    assert.equal(await gallery.locator("#photo").getAttribute("src"),manifest.shots.find(shot=>shot.id==="BR-003").image);
  }
  if(threeWay?.passFour){
    await gallery.locator("#revision").selectOption("pass-four");
    await gallery.locator("#third-image").evaluate(image=>image.decode());
    assert.equal(await gallery.locator("#comparison").getAttribute("src"),threeWay.passThree);
    assert.equal(await gallery.locator("#third-image").getAttribute("src"),threeWay.passFour);
  }
  await gallery.locator("#issues button").click();
  await gallery.locator("#resolution").selectOption("Resolved");
  await gallery.getByRole("button",{name:"Save feedback"}).click();
  assert.match(await gallery.locator("#issues").innerText(),/Resolved/);
  await gallery.locator("#close").click();
  if(manifest.shots.find(shot=>shot.id==="BR-012")?.artPasses?.matchingAngleBaseline){
    await gallery.locator("#search").fill("BR-012");
    await gallery.locator(".card").click();
    await gallery.locator("#revision").selectOption("three-way");
    assert.match(await gallery.locator("#third-label").innerText(),/camera retake/);
    assert.match(await gallery.locator("#compare-label").getByRole("link").getAttribute("href"),/^revisions\//);
    await gallery.locator("#close").click();
  }
  for(const [selector,extension,expected] of [["#json","json","Local QA annotation"],["#markdown","md","Example requested change"]]){
    const request=gallery.waitForEvent("download");
    await gallery.locator(selector).click();
    const file=await request;
    assert.ok(file.suggestedFilename().endsWith("."+extension));
    assert.match(await readFile(await file.path(),"utf8"),new RegExp(expected));
  }
  assert.deepEqual(galleryErrors,[]);
  console.log("Verified "+ids.size+" screenshots, inspector movement/look/reset/picking/debug toggles/download, gallery filters, annotations, JSON/Markdown exports and comparison.");
} finally {
  await browser.close();
  await vite.close();
}
