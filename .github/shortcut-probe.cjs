const {chromium,expect}=require(process.cwd()+"/node_modules/@playwright/test");
const path=require("node:path");
const [port,kind]=process.argv.slice(2);
if(process.env.RUNNER_ENVIRONMENT!=="github-hosted"||!/^92[0-9]{2}$/.test(port))throw Error("Isolated runner only");
async function run(){
  const addr="http://127.0.0.1:"+port;
  await expect.poll(async()=>{try{return (await fetch(addr+"/json/version")).ok}catch{return false}},{timeout:60000}).toBe(true);
  const browser=await chromium.connectOverCDP(addr);
  let page;
  try{
    await expect.poll(()=>{
      page=browser.contexts().flatMap(c=>c.pages()).find(p=>p.url().endsWith("/launcher.html"));
      return !!page;
    }).toBe(true);
    await expect(page.getByRole("button",{name:"Play Offline"})).toBeEnabled();
    await expect(page.getByRole("button",{name:"Play Online"})).toBeEnabled();
    await expect(page.locator("img.astronaut")).toBeVisible();
    await page.screenshot({path:path.join(process.env.RUNNER_TEMP,"proof",kind+".png")});
    console.log(kind,"launcher controls verified");
  }finally{if(page)await page.close();await browser.close().catch(()=>{});}
}
run().catch(e=>{console.error(e.message.slice(0,250));process.exit(1)});
