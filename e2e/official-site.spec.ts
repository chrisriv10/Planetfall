import { expect, test } from "@playwright/test";

test("marketing pages load and refresh without initializing the game", async ({ page, baseURL }, info) => {
  const unexpected: string[] = [];
  page.on("pageerror", (error) => unexpected.push(error.message));
  page.on("websocket", (socket) => unexpected.push(socket.url()));
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.origin !== new URL(baseURL!).origin || /\/(?:socket\.io|api\/account|src\/main\.ts|audio)\b/.test(url.pathname)) {
      unexpected.push(request.url());
    }
  });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("heading", { name: /Tiny planets.*Big chaos/ })).toBeVisible();
  for (const viewport of [
    { width: 1920, height: 1080 }, { width: 1440, height: 900 }, { width: 1280, height: 720 },
    { width: 768, height: 1024 }, { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator("main img").evaluateAll(async (images) => {
      await Promise.all(images.map(async (node) => {
        const image = node as HTMLImageElement;
        image.loading = "eager";
        await image.decode();
      }));
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: info.outputPath(`home-${viewport.width}.png`), fullPage: true });
  }
  const navigation = page.getByRole("navigation", { name: "Main navigation" });
  await navigation.getByRole("link", { name: "News" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "A new route through Nova Block" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Offline play comes to Windows" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Beyond the Launch + Windows" })).toBeVisible();
  await page.locator("main img").first().evaluate((image: HTMLImageElement) => image.decode());
  await page.screenshot({ path: info.outputPath("news.png"), fullPage: true });
  await navigation.getByRole("link", { name: "Download", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("link", { name: "Download Windows Installer" })).toHaveAttribute("href", /v0\.4\.0\/Planetfall-0\.4\.0-Setup-x64\.exe$/);
  await expect(page.getByRole("link", { name: "Download Portable App" })).toHaveAttribute("href", /v0\.4\.0\/Planetfall-0\.4\.0-Portable-x64\.exe$/);
  await expect(page.getByRole("link", { name: "Release notes", exact: true })).toHaveAttribute("href", "https://github.com/chrisriv10/Planetfall/releases/tag/v0.4.0");
  await expect(page.getByText(/Choose Play Offline for local bot matches/)).toBeVisible();
  await expect(page.getByRole("link", { name: "SHA-256 checksums" })).toHaveAttribute("href", /v0\.4\.0\/SHA256SUMS-v0\.4\.0\.txt$/);
  await page.locator("main img").first().evaluate((image: HTMLImageElement) => image.decode());
  await page.screenshot({ path: info.outputPath("download.png"), fullPage: true });
  await expect(page.locator("#game-canvas")).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("Play Now opens the real game and guest identity survives the move", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Play Now" }).click();
  await expect(page).toHaveURL(/\/play\/$/);
  await expect(page.locator("#create-room")).toBeEnabled();
  const guest = () => page.evaluate(() => localStorage.getItem("planetfall:profile-token"));
  await expect.poll(async () => Boolean(await guest())).toBe(true);
  const token = await guest();
  await page.goto("/");
  await page.goto("/play/");
  await expect(page.locator("#create-room")).toBeEnabled();
  expect(await guest() === token).toBe(true);
});

test("desktop finishes the launcher navigation before opening the game", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "planetfallDesktop", {
      value: Object.freeze({ platform: "win32", guestOnly: true }),
    });
    if (location.pathname === "/") {
      window.addEventListener("beforeunload", () => {
        const timing = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
        sessionStorage.setItem("desktop-root-loaded", String(timing.loadEventEnd > 0));
      });
    }
  });
  await page.goto("/?family=planetfall#desktop", { waitUntil: "commit" });
  await expect(page).toHaveURL(/\/play\/\?family=planetfall#desktop$/);
  expect(await page.evaluate(() => sessionStorage.getItem("desktop-root-loaded"))).toBe("true");
  await expect(page.locator("#create-room")).toBeEnabled();
  await page.locator("#account-home").click();
  const panel = page.getByRole("dialog", { name: "Account", exact: true });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("button", { name: "Sign in with Google", exact: true })).toBeHidden();
  await expect(panel.getByRole("button", { name: "Continue as Guest", exact: true })).toBeVisible();
});

test("legacy invites and account returns open the game", async ({ page }) => {
  await page.goto("/?family=planetfall&room=ABC234&source=legacy#invite");
  await expect(page).toHaveURL(/\/play\/\?family=planetfall&room=ABC234&source=legacy#invite$/);
  await expect(page.locator("#room-code")).toHaveValue("ABC234");
  await expect(page.locator("#lobby-screen")).toBeHidden();
  await page.reload();
  await expect(page.locator("#room-code")).toHaveValue("ABC234");
  await page.goto("/?account=failed#return");
  await expect(page).toHaveURL(/\/play\/#return$/);
  await expect(page.getByRole("dialog", { name: "Account", exact: true })).toBeVisible();
  await expect(page.locator("#account-overlay")).toContainText("Google sign-in did not complete");
});

for (const javaScriptEnabled of [true, false]) {
  test.describe(javaScriptEnabled ? "Live news" : "Static news fallback", () => {
    test.use({ javaScriptEnabled });
    test("release artwork and clean page titles on desktop and phone", async ({page}, info) => {
      for (const width of [1440, 390]) {
        await page.setViewportSize({width, height: width === 390 ? 844 : 900});
        await page.emulateMedia({reducedMotion:"reduce"});
        for (const path of ["/", "/news/", "/download/"]) {
          await page.goto(path);
          const name = path.split("/")[1] || "home";
          await expect(page).not.toHaveTitle(/—/);
          await expect(page.locator('meta[property="og:title"]')).not.toHaveAttribute("content", /—/);
          await expect(page.locator("h1,h2,h3").filter({hasText:/—/})).toHaveCount(0);
          await expect(page.locator(".hero-caption,figure figcaption,.footer-bottom")).toHaveCount(0);
          await expect(page.locator("body")).not.toContainText(/promotional render|actual game models|rendered with (actual )?game assets|an independent game|presentation may change during development/i);
          expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
          if (name !== "download") {
            const cards=page.locator("[data-news-list] article");
            await expect(cards).toHaveCount(3);
            for (const [i,title,art] of [
              [0,"A new route through Nova Block",/nova-clock-exchange(-[\w-]+)?\.jpg/],
              [1,"Offline play comes to Windows",/offline-concourse(-[\w-]+)?\.png/],
              [2,"Beyond the Launch + Windows",/hero(-[\w-]+)?\.webp/],
            ] as const) {
              const card=cards.nth(i),image=card.locator("img");
              await expect(card.getByRole("heading")).toHaveText(title);
              await expect(image).toHaveAttribute("src",art);
              await image.scrollIntoViewIfNeeded();
              await image.evaluate((img:HTMLImageElement)=>img.decode());
              expect(await image.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
            }
            expect(new Set(await cards.locator("img").evaluateAll(images=>images.map(img=>img.getAttribute("src")))).size).toBe(3);
            expect(await cards.first().locator("img").getAttribute("src")).not.toBe(await cards.last().locator("img").getAttribute("src"));
          }
          await page.locator("main img").evaluateAll(async images=>{
            await Promise.all(images.map(async node=>{
              const img=node as HTMLImageElement;
              img.loading="eager";
              await img.decode();
            }));
          });
          await page.evaluate(()=>window.scrollTo({top:0,behavior:"instant"}));
          if(javaScriptEnabled)await page.screenshot({path:info.outputPath(name+"-"+width+".png"),fullPage:true});
        }
      }
    });
  });
}
