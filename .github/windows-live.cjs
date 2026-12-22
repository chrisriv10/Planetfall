const {_electron,chromium,expect}=require(process.cwd()+'/node_modules/@playwright/test');
let stage='start',app,browser;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const log=s=>{stage=s;console.log(s)};
(async()=>{
 if(process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error();
 app=await _electron.launch({executablePath:process.env.PLANETFALL_DESKTOP_EXE,timeout:60000});
 const launcher=await app.firstWindow();
 const open=async name=>{
  const [p]=await Promise.all([app.waitForEvent('window',{timeout:60000}),launcher.getByRole('button',{name}).click()]);
  p.setDefaultTimeout(60000);return p;
 };
 log('Connecting installed guest');
 const a=await open('Play Online');
 await a.waitForURL('https://planetfall.pages.dev/play/**',{timeout:90000});
 const connected=async p=>expect(p.locator('#create-room')).toBeEnabled({timeout:90000});
 await connected(a);
 log('Connected to hosted game');
 if(!process.env.PUBLIC_LAUNCH_ONLY){
  browser=await chromium.launch({channel:'msedge'});
  const b=await browser.newPage({viewport:{width:1280,height:800}});
  await b.goto('https://planetfall.pages.dev/play/');
  await connected(b);
  await a.getByLabel('Name',{exact:true}).fill('SkyPilot');
  await a.locator('#create-room').click();
  await a.locator('#lobby-screen').waitFor();
  const code=await a.locator('#lobby-code').innerText();
  await b.getByLabel('Name',{exact:true}).fill('SeaPilot');
  await b.locator('#room-code').fill(code);
  await b.locator('#join-room').click();
  await b.locator('#lobby-screen').waitFor();
  await a.locator('#player-list').getByText('SeaPilot',{exact:true}).waitFor();
  log('Private lobby joined');
  const players=[a,b];
  for(const p of [b,a])if(await p.locator('#ready-button').isVisible())await p.locator('#ready-button').click();
  await a.locator('#start-button').click();
  await Promise.all(players.map(p=>p.locator('#timer').waitFor({timeout:60000})));
  log('Hosted match started');
  const end=Date.now()+480000;
  while(Date.now()<end&&!(await a.locator('#results-screen').isVisible())){
   for(const p of players)if(await p.locator('#timer').isVisible()){
    await p.bringToFront();
    await p.mouse.click(480,360);await p.mouse.move(380,310,{steps:4});
    await p.keyboard.down('w');await pause(450);await p.keyboard.press('Space');await p.keyboard.up('w');
    await p.mouse.click(430,350);await p.keyboard.press('e');
   }
   await pause(3500);
  }
  for(const p of players)await expect(p.locator('#results-screen [data-results-confirmation]')).toContainText('Progress saved.',{timeout:30000});
  const [earned,balance]=(await a.locator('#fallbucks-reward').innerText()).match(/\d+/g).map(Number);
  if(!(earned>0&&balance>=earned))throw Error();
  log('Match finished and online rewards saved');
 }
 await app.evaluate(({Menu})=>{Menu.getApplicationMenu().getMenuItemById('desktop-return').click()});
 await expect(launcher.getByRole('heading',{name:'Ready to play'})).toBeVisible({timeout:30000});
 log('Returned to launcher');
 const offline=await open('Play Offline');
 await expect(offline.locator('#play-solo')).toBeEnabled({timeout:60000});
 if(offline.url()!=='planetfall://offline/')throw Error();
 await offline.locator('#shop-home').click();
 await expect(offline.locator('#shop-balance')).toBeVisible();
 await expect(offline.locator('#shop-balance')).toHaveText('0');
 log('Separate local account starts with zero balance');
})().catch(e=>{console.error('Failed after',stage,e.name);process.exitCode=1}).finally(async()=>{await browser?.close();await app?.close()});
