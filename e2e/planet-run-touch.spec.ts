import {expect,test} from "@playwright/test";
import {openLobbyConfiguration,selectExperimentalFamily} from "./select-family";

test.use({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});

test("a touch jump earns one nonblocking PlanetRun lesson across reloads",async({page})=>{
 await page.goto("/play/");
 await page.getByLabel("Name",{exact:true}).fill("Jump Pilot");
 await selectExperimentalFamily(page,"planet-run");
 await page.locator("#create-room").tap();
 await openLobbyConfiguration(page);
 await page.locator("#pr-target").selectOption("10");
 await page.locator("#pr-ready").tap();
 await page.locator("#pr-start").tap();
 const jump=page.locator('#touch-pad [data-touch-action="jump"]');
 const lesson=page.locator(".experience-first-action");
 await expect(jump).toBeVisible();
 await expect(lesson).toHaveText("Tap Jump just before the edge.");
 await jump.tap();
 await expect(lesson).toHaveText("Nice jump!");
 await expect(lesson).toBeHidden();
 expect(await page.evaluate(()=>document.pointerLockElement===null)).toBe(true);
 await page.locator('#touch-pad [data-touch-action="pause"]').tap();
 await expect(jump).toBeHidden();
 await page.locator("#pause-leave").tap();
 await expect(page.locator("#home-screen")).toBeVisible();
 await page.reload();
 await expect(page.locator("#home-screen")).toBeVisible();
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem("planetfall.player-guide.v1")??"{}").completed?.["planet-run"])).toBe(true);
});