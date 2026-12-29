import {writeFile} from "node:fs/promises";
import {expect,test,type Page} from "@playwright/test";
import {MUSIC_TRACKS} from "../client/src/audio-catalog";
import {openLobbyConfiguration,selectExperimentalFamily} from "./select-family";

// Observe the real streams, including ones detached from the DOM. No fake
// playback, injected game state, clock changes or server outcome overrides.
async function observeMusic(page:Page){
  await page.addInitScript(()=>{
    const streams=new Set<HTMLMediaElement>();
    const play=HTMLMediaElement.prototype.play;
    const starts:string[]=[];
    const active=()=>[...streams].filter(el=>!el.paused).map(el=>new URL(el.src).pathname);
    const errors=new Set<string>();
    let since:number|undefined,peak=0,longest=0;
    const sample=()=>{
      const tracks=active();
      peak=Math.max(peak,tracks.length);
      if(tracks.length>1||new Set(tracks).size!==tracks.length)errors.add(tracks.join(" + "));
      if(tracks.length>1){
        since??=performance.now();
        longest=Math.max(longest,performance.now()-since);
      }else since=undefined;
    };
    HTMLMediaElement.prototype.play=function(){
      if(this.loop){
        streams.add(this);
        starts.push(new URL(this.src).pathname);
      }
      const result=play.call(this);
      sample();
      return result;
    };
    setInterval(sample,20);
    Object.assign(window,{musicProbe:()=>({tracks:active(),starts,errors:[...errors],peak,longest,
      advancing:[...streams].filter(el=>!el.paused&&el.volume>0&&el.currentTime>0).length})});
  });
}
const probe=(page:Page)=>page.evaluate(()=>(window as unknown as {musicProbe:()=>{tracks:string[];starts:string[];errors:string[];peak:number;longest:number;advancing:number}}).musicProbe());
async function song(page:Page,id:keyof typeof MUSIC_TRACKS){
  await expect.poll(async()=>{const p=await probe(page);return [p.tracks,p.advancing]}).toEqual([[MUSIC_TRACKS[id].url],1]);
}
async function enter(page:Page,name:string){
  await page.goto("/play/");
  await page.getByLabel("Name",{exact:true}).fill(name);
  await selectExperimentalFamily(page,"planet-run");
  await page.locator("#settings-open").click();
  await page.locator("#graphics-quality").selectOption("low");
  await page.locator("#settings-close").click();
}

test("PlanetRun music stays exclusive across three consecutive head-to-head tournaments",async({page,browser},info)=>{
  test.setTimeout(180000);
  const other=await browser.newPage();
  try{
    await Promise.all([observeMusic(page),observeMusic(other)]);
    const clients=[page,other];
    const expected=clients.map(()=>[MUSIC_TRACKS.menu.url] as string[]);
    await Promise.all([enter(page,"Music Pilot"),enter(other,"Rival")]);
    await song(page,"menu");
    await page.locator("#create-room").click();
    await openLobbyConfiguration(page);
    await page.locator("#pr-fill").uncheck();
    await other.locator("#room-code").fill(await page.locator("#pr-code").innerText());
    await other.locator("#join-room").click();
    await expect(other.locator("#pr-lobby-screen")).toBeVisible();
    for(const hostJumps of [true,false,true]){
      await Promise.all(clients.map(client=>song(client,"menu")));
      await other.locator("#pr-ready").click();
      await page.locator("#pr-ready").click();
      await page.locator("#pr-start").click();
      await expect(page.locator("#pr-hud")).toBeVisible();
      await Promise.all(clients.map(client=>song(client,"planet-run")));
      await expect.poll(()=>page.evaluate(()=>(window as unknown as {__PLANETFALL_PR_DEBUG__?:()=>{phase:string}}).__PLANETFALL_PR_DEBUG__?.().phase)).toBe("running");
      // Small rosters go straight to Shatterdeck. One player runs off the
      // edge, the other jumps on fresh tiles until the round is decided.
      const survivor=hostJumps?page:other, runner=hostJumps?other:page;
      await runner.keyboard.down("a");
      try{
        for(let i=0;i<12 && !await page.locator("#pr-results-screen").isVisible();i++){
          await survivor.keyboard.press("Space",{delay:80});
          await survivor.waitForTimeout(430);
        }
        // Movement and tile timing decide which browser wins. Check both
        // perspectives against the announced winner before returning to lobby.
        await Promise.all(clients.map(client=>expect(client.locator("#pr-results-screen")).toBeVisible()));
        const titles=await Promise.all(clients.map(client=>client.locator("#pr-winner-title").textContent()));
        expect([["YOU WIN!","Music Pilot wins!"],["Rival wins!","YOU WIN!"]]).toContainEqual(titles);
        await Promise.all(clients.map(async(client,index)=>{
          const won=titles[index]==="YOU WIN!";
          expected[index].push(MUSIC_TRACKS["planet-run"].url);
          if(won)expected[index].push(MUSIC_TRACKS.game.url);
          expected[index].push(MUSIC_TRACKS.menu.url);
          await song(client,won?"game":"menu");
        }));
      }finally{await runner.keyboard.up("a");}
      await page.locator("#pr-return").click();
      await expect(page.locator("#pr-lobby-screen")).toBeVisible();
      await expect(other.locator("#pr-lobby-screen")).toBeVisible();
    }
    await page.locator("#pr-leave-lobby").click();
    await expect(page.locator("#home-screen")).toBeVisible();
    await song(page,"menu");
    for(const [i,client] of clients.entries()){
      await song(client,"menu");
      const result=await probe(client);
      await writeFile(info.outputPath("music-playback-"+i+".json"),JSON.stringify(result,null,2));
      expect(result.errors).toEqual([]);
      expect(result.peak).toBe(1);
      expect(result.longest).toBe(0);
      expect(result.starts).toEqual(expected[i]);
    }
  }finally{await other.close();}
});
