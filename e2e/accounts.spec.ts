import {expect,test,type Page} from "@playwright/test";
import {selectExperimentalFamily} from "./select-family";

const ready=(page:Page)=>expect(page.locator("#create-room")).toBeEnabled();
const panel=(page:Page)=>page.locator("#account-overlay");
const balance=(page:Page)=>panel(page).locator(".account-stat").filter({hasText:"Fallbucks"}).locator("dd");
const signedIn=(page:Page)=>expect(panel(page)).toHaveAttribute("data-state","signed-in");

async function earnGuestProgress(page:Page) {
  await page.getByLabel("Name",{exact:true}).fill("Guest Flight One");
  await page.locator("#play-solo").click();
  await expect(page.locator("#results-screen")).toHaveClass(/active/,{timeout:40_000});
  await page.locator("#leave-button").click();
  await ready(page);
}

async function openAccount(page:Page) {
  await page.locator("#account-home").click();
  await expect(panel(page)).toBeVisible();
}

async function signIn(page:Page) {
  await openAccount(page);
  await panel(page).getByRole("button",{name:"Sign in with Google"}).click();
  await signedIn(page);
  await expect(balance(page)).not.toHaveText("—");
}

test("a real guest match survives account linking and carries into PlanetGun on another browser",async({page,browser,baseURL},testInfo)=>{
  await page.goto("/play/");
  await ready(page);
  await openAccount(page);
  await expect(panel(page)).toHaveAttribute("data-state","guest");
  await panel(page).screenshot({path:testInfo.outputPath("guest-account-panel.png")});
  await panel(page).getByRole("button",{name:"Continue as Guest"}).click();
  await earnGuestProgress(page);

  await page.locator("#settings-open").click();
  await page.locator("#graphics-quality").selectOption("low");
  await page.locator("#invert-y").check();
  await page.locator("#account-settings").click();
  await expect(panel(page)).toHaveAttribute("data-state","guest");
  await expect(balance(page)).not.toHaveText("0");
  const earned=await balance(page).innerText();
  await panel(page).getByRole("button",{name:"Sign in with Google"}).click();
  await signedIn(page);
  await expect(balance(page)).toHaveText(earned);
  await expect(panel(page)).toContainText("Guest progress linked");
  await panel(page).screenshot({path:testInfo.outputPath("signed-in-account-panel.png")});
  // Signed-in preferences are written separately from the hardware preset.
  await expect.poll(async()=>{
    const response=await page.evaluate(()=>fetch("/api/account/session",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}).then(res=>res.json()));
    return response.preferences?.value?.controls?.invertY;
  }).toBe(true);

  await panel(page).getByRole("button",{name:"Sign Out",exact:true}).click();
  await expect(panel(page)).toHaveAttribute("data-state","guest");
  await expect(panel(page)).not.toContainText("Stella Pilot");
  await expect(balance(page)).toHaveText("0");
  await panel(page).getByRole("button",{name:"Continue as Guest"}).click();
  await ready(page);
  await page.close();

  const second=await browser.newContext({baseURL,viewport:{width:930,height:650}});
  try {
    const device=await second.newPage();
    await device.goto("/play/");
    await ready(device);
    await signIn(device);
    await expect(balance(device)).toHaveText(earned);
    await device.keyboard.press("Escape");
    await device.locator("#settings-open").click();
    await expect(device.locator("#invert-y")).toBeChecked();
    await expect(device.locator("#graphics-quality")).toHaveValue("auto");
    await device.locator("#settings-close").click();

    await selectExperimentalFamily(device,"planet-gun");
    await device.getByLabel("Name",{exact:true}).fill("Same Account Other Device");
    await device.locator("#create-room").click();
    await expect(device.locator("#pg-lobby-screen")).toHaveClass(/active/);
    await device.locator("#pg-shop").click();
    await expect(device.locator("#shop-balance")).toHaveText(earned.replace(/[^\d]/g,""));
    await device.locator("#shop-close").click();
  } finally {await second.close();}
});

test("switching accounts leaves the room and loads only the new pilot preferences",async({page,context,baseURL})=>{
  await context.addCookies([{name:"pf-test-selected",value:"switch-from",url:baseURL!}]);
  await page.goto("/play/");
  await ready(page);
  await signIn(page);
  await page.keyboard.press("Escape");
  await page.locator("#settings-open").click();
  await page.locator("#invert-y").check();
  await page.locator("#settings-close").click();
  await page.getByLabel("Name",{exact:true}).fill("Switch Account Pilot");
  await page.locator("#create-room").click();
  await expect(page.locator("#lobby-screen")).toHaveClass(/active/);
  // The new verified user deliberately has the same display name as the old user.
  await context.addCookies([{name:"pf-test-selected",value:"switch-to",url:baseURL!}]);
  await page.locator("#settings-lobby").click();
  await page.locator("#account-settings").click();
  await Promise.all([
    page.waitForURL(url=>url.searchParams.get("account")==="return",{waitUntil:"commit"}),
    panel(page).getByRole("button",{name:"Switch Account"}).click(),
  ]);
  await signedIn(page);
  await expect(balance(page)).toHaveText("0");
  await expect(page.locator("#home-screen")).toHaveClass(/active/);
  await page.keyboard.press("Escape");
  await page.locator("#settings-open").click();
  await expect(page.locator("#invert-y")).not.toBeChecked();
});

test("a revoked provider cookie recovers guest controls and progression safely",async({page,context,baseURL})=>{
  await context.addCookies([{name:"pf-test-selected",value:"revocation-pilot",url:baseURL!}]);
  await page.goto("/play/");
  await ready(page);
  await signIn(page);
  const cookie=(await context.cookies()).find(cookie=>cookie.name==="pf-test-session")!;
  await page.request.post("http://127.0.0.1:23000/__test/revoke",{headers:{cookie:`${cookie.name}=${cookie.value}`}});
  await page.reload();
  await ready(page);
  await openAccount(page);
  await expect(panel(page)).toHaveAttribute("data-state","guest");
  await expect(panel(page)).not.toContainText("Stella Pilot");
  await panel(page).getByRole("button",{name:"Continue as Guest"}).click();
  await page.getByLabel("Name",{exact:true}).fill("Guest After Expiry");
  await page.locator("#create-room").click();
  await expect(page.locator("#lobby-screen")).toHaveClass(/active/);
});

test("the conflict screen keeps the earned guest wallet separate from an existing account",async({page,context,browser,baseURL},testInfo)=>{
  const existing=await browser.newContext({baseURL});
  try {
    await existing.addCookies([{name:"pf-test-selected",value:"conflict-pilot",url:baseURL!}]);
    const owner=await existing.newPage();
    await owner.goto("/play/");
    await ready(owner);
    await signIn(owner);
    await expect(balance(owner)).toHaveText("0");
  } finally {await existing.close();}
  await context.addCookies([{name:"pf-test-selected",value:"conflict-pilot",url:baseURL!}]);
  await page.goto("/play/");
  await ready(page);
  await earnGuestProgress(page);
  await openAccount(page);
  await expect(balance(page)).not.toHaveText("0");
  const guestWallet=await balance(page).innerText();
  await panel(page).getByRole("button",{name:"Sign in with Google"}).click();
  await expect(panel(page)).toHaveAttribute("data-state","conflict");
  await panel(page).screenshot({path:testInfo.outputPath("account-conflict.png")});
  await panel(page).getByRole("button",{name:"Keep guest progress"}).click();
  await expect(panel(page)).toBeHidden();
  await ready(page);
  await openAccount(page);
  await expect(balance(page)).toHaveText(guestWallet);
  await panel(page).getByRole("button",{name:"Sign in with Google"}).click();
  await expect(panel(page)).toHaveAttribute("data-state","conflict");
  const decision=page.waitForResponse(response=>new URL(response.url()).pathname==="/api/account/session"&&
    response.request().postDataJSON()?.choice==="existing");
  await panel(page).getByRole("button",{name:"Use account progress"}).click();
  expect((await decision).status()).toBe(200);
  await signedIn(page);
  await expect(balance(page)).toHaveText("0");
  await panel(page).getByRole("button",{name:"Sign Out",exact:true}).click();
  await expect(balance(page)).toHaveText(guestWallet);
});

test("a rate-limited link retains callback intent across reload and does not repeat OAuth",async({page,context,baseURL})=>{
  await context.addCookies([{name:"pf-test-selected",value:"rate-limit-reload",url:baseURL!}]);
  let starts=0,linkAttempts=0,rejectLinks=true;
  await page.route("**/api/account/start",route=>{starts++;return route.continue();});
  await page.route("**/api/account/session",async route=>{
    if(route.request().postDataJSON()?.choice!=="link"){await route.continue();return;}
    linkAttempts++;
    if(!rejectLinks){await route.continue();return;}
    await route.fulfill({status:429,headers:{"retry-after":"6"},json:{state:"rate-limited"}});
  });
  await page.goto("/play/");
  await ready(page);
  await earnGuestProgress(page);
  await openAccount(page);
  const earned=await balance(page).innerText();
  await expect(balance(page)).not.toHaveText("0");
  await panel(page).getByRole("button",{name:"Sign in with Google"}).click();
  await expect(panel(page)).toContainText("Too many account requests.");
  await expect(panel(page).getByRole("button",{name:"Try again"})).toBeDisabled();
  await expect(panel(page).getByRole("button",{name:"Continue as Guest"})).toBeEnabled();
  expect(starts).toBe(1);
  expect(linkAttempts).toBe(1);

  await page.reload();
  await expect(panel(page)).toContainText("Too many account requests.");
  expect(linkAttempts).toBe(1);
  rejectLinks=false;
  await panel(page).getByRole("button",{name:"Try again"}).click();
  await signedIn(page);
  await expect(balance(page)).toHaveText(earned);
  expect(starts).toBe(1);
  await page.reload();
  await ready(page);
  await openAccount(page);
  await signedIn(page);
  await expect(balance(page)).toHaveText(earned);
  expect(linkAttempts).toBe(2);
});

test("disabled accounts keep guest access and an unsuccessful callback has distinct feedback",async({page})=>{
  await page.route("**/api/account/session",route=>route.fulfill({json:{state:"disabled"}}));
  let starts=0;
  await page.route("**/api/account/start",route=>{starts++;return route.continue();});
  await page.goto("/play/");
  await ready(page);
  await openAccount(page);
  await expect(panel(page)).toContainText("Google sign-in is not enabled here.");
  await expect(panel(page).getByRole("button",{name:"Sign in with Google"})).toBeHidden();
  await panel(page).getByRole("button",{name:"Continue as Guest"}).click();
  await ready(page);
  expect(starts).toBe(0);

  await page.unroute("**/api/account/session");
  const denied=await page.request.get("/api/account/complete",{maxRedirects:0});
  expect(denied.status()).toBe(303);
  expect(denied.headers().location).toBe("/?account=failed");
  await page.goto(denied.headers().location);
  await expect(panel(page)).toContainText("Google sign-in did not complete.");
  await panel(page).getByRole("button",{name:"Try again"}).click();
  await signedIn(page);
  expect(starts).toBe(1);
});

test("two linked pilots opt in, exchange a private message and block further contact",async({page,browser,baseURL},info)=>{
 const second=await browser.newContext({baseURL,viewport:{width:393,height:852},hasTouch:true});
 try{
  const b=await second.newPage();
  async function register(p:Page,name:string){
   await p.context().addCookies([{name:"pf-test-selected",value:name,url:baseURL!}]);
   await p.goto("/play/");await ready(p);
   await expect(p.locator("#social-toggle")).toBeHidden();
   await signIn(p);await p.keyboard.press("Escape");
   await p.locator("#social-toggle").click();
   const dialog=p.locator("dialog.pilot-social");
   await dialog.getByText("Create my code").click();
   const line=dialog.getByText(/^Your code/);
   await expect(line).toBeVisible();
   const code=(await line.innerText()).slice(-10);
   const direct=dialog.getByLabel("Messages from friends");
   await direct.check();
   await expect(dialog.getByText("Updated.")).toBeVisible();
   await expect(direct).toBeChecked();
   await expect(direct).toBeEnabled();
   await dialog.getByRole("button",{name:"Close",exact:true}).click();
   await expect(dialog).toBeHidden();
   await p.locator("#social-toggle").click();
   await expect(direct).toBeChecked();
   await expect(dialog.getByLabel("Show online to friends")).not.toBeChecked();
   return {code,dialog};
  }
  const x=await register(page,"local-social-one"),y=await register(b,"local-social-two");
  await x.dialog.getByPlaceholder("Friend code").fill(y.code);
  await x.dialog.getByText("Send request").click();
  await y.dialog.getByText("Accept",{exact:true}).click();
  await x.dialog.getByText("Message",{exact:true}).click();
  await y.dialog.getByText("Message",{exact:true}).click();
  await x.dialog.getByPlaceholder("Message").fill("<b>Catch you in orbit</b>");
  await x.dialog.getByText("Send",{exact:true}).click();
  await expect(y.dialog.locator("article p")).toHaveText("<b>Catch you in orbit</b>");
  await expect(y.dialog.locator("article b")).toHaveCount(0);
  await y.dialog.screenshot({path:info.outputPath("friends-phone.png")});
  await y.dialog.getByText("Block",{exact:true}).click();
  await expect(x.dialog.getByText(/Enable messages/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(x.dialog).toBeHidden();await ready(page);
 }finally{await second.close();}
});
