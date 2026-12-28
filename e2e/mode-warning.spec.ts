import {expect,test} from "@playwright/test";
test("experimental family warnings announce the stage without blocking keyboard navigation or game entry",async({page})=>{
  await page.goto("/play/");await page.getByLabel("Name",{exact:true}).fill("Warning Pilot");await expect(page.locator("#family-planetfall")).toBeEnabled();
  await page.locator("#family-planetfall").click();await expect(page.locator("#mode-warning")).toBeHidden();
  for(const [id,stage]of [["br","LATE ALPHA"],["pr","ALPHA"],["pg","PROTOTYPE"]]){
    await page.locator(`#family-${id}`).click();await expect(page.locator("#mode-warning")).toBeVisible();
    await expect(page.locator("#mode-warning")).toContainText(stage);
    await expect(page.locator("#mode-warning")).toHaveAttribute("role","status");
    await expect(page.locator("#mode-warning")).toHaveCSS("pointer-events","none");
    await page.keyboard.press("Tab");
    await expect(page.locator("#mode-warning :focus")).toHaveCount(0);
    await expect(page.locator(`#family-${id}`)).toHaveClass(/selected/);
    await page.locator("#create-room").click();await page.locator(id==="br"?"#br-leave-lobby":id==="pr"?"#pr-leave-lobby":"#pg-leave-lobby").click();
    await expect(page.locator("#home-screen")).toBeVisible();await expect(page.locator("#mode-warning[role=dialog]")).toHaveCount(0);
    expect(await page.evaluate(()=>document.pointerLockElement)).toBeNull();
    await page.locator("#family-planetfall").click();await expect(page.locator("#mode-warning")).toBeHidden();
  }
});
