import { chromium } from 'playwright-core';
import { fileURLToPath } from 'node:url';
export async function launch({ touch = false, live = false, world = 'heaven', width = 860, height = 484 } = {}) {
  const browser = await chromium.launch({
    channel: 'chrome', headless: true, args: ['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-background-networking']
  });
  const page = await browser.newPage({ viewport: {width,height}, offline: true, hasTouch: touch, isMobile: touch });
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); console.error(m.text().slice(0,1000)); } });
  page.on('pageerror', e => {errors.push(e.message);console.error(e.stack?.slice(0,1200))});
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url().slice(0,120)); });
  await page.addInitScript(({ world, live }) => {
    if (!live) window.TEST = true;
    if (world) localStorage.setItem('oblivion.opt', JSON.stringify({ world, q: 'low' }));
  }, { world, live });
  try {
    await page.goto(new URL('../Oblivion Line.html', import.meta.url).href, { timeout: 90000 });
    await page.waitForFunction(() => window.READY || /failed|needs WebGL|did not load/.test(document.getElementById('lmsg')?.textContent), null, {timeout: 120000});
    if (!await page.evaluate(()=>window.READY)) throw Error(await page.locator('#lmsg').textContent());
    console.log('Offline WebGL ready',await page.evaluate(()=>[GAME.cur.biome,GAME.fit,document.body.className]));
    return {browser, page, errors};
  } catch(e) {await browser.close();throw e}
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {browser, page, errors} = await launch();
  console.log(await page.evaluate(()=>({casters:GAME.cur.casters.map(c=>[c.x,c.z]), lanes:GAME.cur.lanes.map(l=>l.kind)})));
  await browser.close();
  if (errors.length) process.exitCode=1;
}
