// Disposable hosted Windows worker only. No external player accounts.
const { _electron, expect } = require(process.cwd() + "/node_modules/@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const mode = process.argv[2];
const exe = process.env.PLANETFALL_DESKTOP_EXE;
const folder = process.env.RUNNER_TEMP;
const proof = path.join(folder, "proof");
const assert = require("node:assert/strict");
assert.equal(process.env.RUNNER_ENVIRONMENT, "github-hosted");
assert.equal(process.platform, "win32");

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
async function check() {
  const app = await _electron.launch({executablePath:exe, env, args:[
    "--proxy-server=http://127.0.0.1:9","--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"
  ]});
  try {
    const launcher = await app.firstWindow();
    const root = await app.evaluate(({app})=>app.getPath("userData"));
    assert.equal(path.dirname(root).toLowerCase(),process.env.APPDATA.toLowerCase());
    const marker = path.join(folder,"default-path.txt");
    if(mode==="seed") fs.writeFileSync(marker,root);
    else assert.equal(root,fs.readFileSync(marker,"utf8"));
    assert.equal(await app.evaluate(({app})=>app.getVersion()),mode==="seed"?"0.2.0":"0.3.0");
    if (mode!=="seed") {
      await expect(launcher.getByRole("button",{name:"Play Offline"})).toBeEnabled();
      await launcher.screenshot({path:path.join(proof,"launcher-"+mode+".png")});
    }
    if(mode==="save"){
      const game = app.waitForEvent("window");
      await launcher.getByRole("button",{name:"Play Offline"}).click();
      const page = await game;
      await expect(page.locator("#play-solo")).toBeEnabled({timeout:45000});
      await page.screenshot({path:path.join(proof,"installed-offline.png")});
      await expect.poll(()=>fs.existsSync(path.join(root,"offline","player-profiles.json"))).toBe(true);
      return;
    }
    // Resolve only the canonical home request in memory. Leave all other traffic blocked.
    const fixture = route=>route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><h1>Upgrade fixture</h1>"});
    let page=launcher;
    if(mode==="seed"){
      await expect(launcher.getByRole("heading",{name:"Planetfall couldn’t load"})).toBeVisible({timeout:30000});
      await launcher.context().route("https://planetfall.pages.dev/",fixture);
      await launcher.getByRole("link",{name:"Retry connection"}).click();
    } else {
      await app.context().route("https://planetfall.pages.dev/",fixture);
      const game=app.waitForEvent("window");
      await launcher.getByRole("button",{name:"Play Online"}).click();
      page=await game;
    }
    await expect(page.getByRole("heading",{name:"Upgrade fixture"})).toBeVisible();
    const ok=await page.evaluate(seed=>{
      const values={"planetfall:profile-token":"disposable-upgrade-fixture","planetfall:settings:v1":JSON.stringify({graphicsQuality:"low",musicVolume:.25})};
      if(seed) for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);
      return Object.entries(values).every(([key,value])=>localStorage.getItem(key)===value);
    },mode==="seed");
    assert(ok,"Guest or preferences missing");
    console.log("Guest storage and settings fixture verified",mode);
  } finally { await app.close(); }
}
check().catch(e=>{console.error(e);process.exitCode=1;});
