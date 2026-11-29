const {test, expect} = require('@playwright/test');
const fs = require('node:fs');
const http = require('node:http');

test.use({timezoneId:'UTC'});
const nav = (page, tab) => page.locator(`.bottom-nav [data-tab=${tab}]`);
const step = (page, id) => page.locator(`#ed .ed-item[data-id="${id}"]`);
const row = (page, id) => page.locator(`#ol-${id.slice(0,2)} li[data-id="${id}"]`);
const select = editor => editor.getByLabel('Периодичность');
async function openSettings(page) {
 await nav(page,'more').click();
 for (const id of ['all-settings','steps']) {
  const trigger = page.locator(`#${id}-card > .settings-card-trigger`);
  if (await trigger.getAttribute('aria-expanded') !== 'true') await trigger.click();
 }
}
async function edit(page, id) {
 await openSettings(page);
 const editor = step(page,id);
 if (await editor.locator('.ed-form').isHidden()) await editor.locator('[data-ed=open]').click();
 return editor;
}
async function showPeriod(page, period) {
 await nav(page,'today').click();
 await page.locator(`#care-tabs [data-period="${period}"]`).click();
}
async function advance(page, time) {
 await page.clock.setSystemTime(new Date(time));
 await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}
const progress = page => page.locator('#care-progress');

test('weekly and alternate steps affect progress, next step and calendar across month boundaries', async ({page}) => {
 await page.clock.install({time:new Date('2026-11-29T09:00:00Z')});
 await page.goto('/');
 const wash = await edit(page,'am-wash');
 await expect(select(wash)).toHaveValue('daily');
 await select(wash).selectOption('weekly');
 await expect(wash.getByRole('button',{name:'Вс',exact:true})).toHaveAttribute('aria-pressed','true');
 await wash.getByRole('button',{name:'Вт',exact:true}).click();
 const cream = await edit(page,'pm-cream');
 await select(cream).selectOption('alternate');
 await cream.getByLabel('Дата начала').fill('2026-11-30');
 await expect(progress(page)).toHaveText('0 из 3');
 await showPeriod(page,'am');
 await page.locator('#am-wash').check();
 await page.locator('#am-cream').check();
 await showPeriod(page,'pm');
 await expect(row(page,'pm-cream')).toBeHidden();
 await page.locator('#pm-wash').check();
 await expect(progress(page)).toHaveText('3 из 3');

 await advance(page,'2026-11-30T09:00:00Z');
 await showPeriod(page,'am');
 await expect(row(page,'am-wash')).toBeHidden();
 await page.locator('#jump-next').click();
 await expect(row(page,'am-cream')).toHaveClass(/step-spotlight/);
 await showPeriod(page,'pm');
 await expect(row(page,'pm-cream')).toBeVisible();
 await expect(page.locator('#pm-cream')).not.toBeChecked();
 await advance(page,'2026-12-01T09:00:00Z');
 await expect(row(page,'pm-cream')).toBeHidden();
 await showPeriod(page,'am');
 await expect(row(page,'am-wash')).toBeVisible();
 await expect(page.locator('#am-wash')).not.toBeChecked();

 await select(await edit(page,'am-wash')).selectOption('daily');
 await step(page,'am-wash').locator('[data-f=show]').uncheck();
 await showPeriod(page,'am');
 await expect(row(page,'am-wash')).toBeHidden();
 await expect(progress(page)).toHaveText('0 из 2');
 await nav(page,'calendar').click();
 await page.locator('#cal-tabs [data-m=care]').click();
 await page.locator('#cal-prev').click();
 await expect(page.locator('#days .day').filter({has:page.locator('.dot.on:text-is("29")')})).toHaveCount(1);
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ananas:2026-11-29'))['am-wash'])).toBe(true);
 await nav(page,'analysis').click();
 await expect(page.locator('#analysis-stats')).toContainText('100%');
 await advance(page,'2026-12-02T09:00:00Z');
 await showPeriod(page,'pm');
 await expect(row(page,'pm-cream')).toBeVisible();
 await expect(progress(page)).toHaveText('0 из 3');
});

test('irritation shortcuts and the azelaic course honor the schedule', async ({page}) => {
 await page.clock.install({time:new Date('2026-11-28T20:00:00Z')});
 await page.addInitScript(() => {
  localStorage.setItem('ananas:start','"2026-11-20"');
  localStorage.setItem('ananas:2026-11-27','{"pm-az":true}');
 });
 await page.goto('/');
 const az = await edit(page,'pm-az');
 await select(az).selectOption('weekly');
 await az.getByRole('button',{name:'Пн',exact:true}).click();
 const wash = await edit(page,'pm-wash');
 await select(wash).selectOption('alternate');
 await wash.getByLabel('Дата начала').fill('2026-11-30');
 await page.locator('#care-mode-card > .settings-card-trigger').click();
 await page.locator('#calm-toggle').check();
 await showPeriod(page,'pm');
 await expect(row(page,'pm-az')).toBeVisible();
 await expect(page.locator('#pm-az')).toBeDisabled();
 await expect(page.locator('[data-calm-step=pm-wash]')).toHaveCount(0);
 await expect(page.locator('[data-calm-step=pm-cream]')).toBeVisible();
 await advance(page,'2026-11-29T20:00:00Z');
 await expect(row(page,'pm-az')).toBeHidden();
 await advance(page,'2026-11-30T20:00:00Z');
 await expect(page.locator('#pm-az')).toBeEnabled();
 await expect(row(page,'pm-az')).toHaveClass(/potential-irritant/);
 await expect(page.locator('[data-calm-step=pm-wash]')).toBeVisible();
});

test('file backup restores frequency and history, then an old copy defaults to daily', async ({page}) => {
 await page.clock.install({time:new Date('2026-11-29T09:00:00Z')});
 await page.goto('/');
 const wash = await edit(page,'am-wash');
 await select(wash).selectOption('weekly');
 await showPeriod(page,'am');
 await page.locator('#am-wash').check();

 await nav(page,'more').click();
 const download = page.waitForEvent('download');
 await page.locator('#bk-save').click();
 const file = await download;
 const backup = JSON.parse(fs.readFileSync(await file.path(),'utf8'));
 const cfg = JSON.parse(backup.data['ananas:cfg']);
 expect(cfg.steps['am-wash'].frequency).toEqual({mode:'weekly',days:[7]});
 expect(cfg.carePlans['2026-11-29'].steps['am-wash'].frequency).toEqual(cfg.steps['am-wash'].frequency);

 await advance(page,'2026-11-30T09:00:00Z');
 await select(await edit(page,'am-wash')).selectOption('daily');
 page.on('dialog',dialog=>dialog.accept());
 await page.evaluate(j=>Asya2.importBackup(j,'replace'),backup);
 await showPeriod(page,'am');
 await expect(row(page,'am-wash')).toBeHidden();
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ananas:2026-11-29'))['am-wash'])).toBe(true);

 const old = {app:'asya-uhod',v:1,data:{
  'ananas:prod':'{"cleanser":"Свой гель","creamAm":""}',
  'ananas:2026-11-29':'{"am-wash":true,"am-cream":true}'
 }};
 await page.evaluate(j=>Asya2.importBackup(j,'merge'),old);
 await expect(row(page,'am-wash')).toBeHidden();
 await page.evaluate(j=>Asya2.importBackup(j,'replace'),old);
 await expect(row(page,'am-wash')).toBeVisible();
 await expect(row(page,'am-wash').locator('.prod')).toHaveText('Свой гель');
 await expect(select(await edit(page,'am-wash'))).toHaveValue('daily');
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ananas:2026-11-29'))['am-wash'])).toBe(true);
});

test('frequency controls fit iPhone WebKit and persist in an offline standalone session', async ({page, context, browserName}) => {
 test.skip(browserName!=='webkit','Mobile WebKit project');
 await page.clock.install({time:new Date('2026-11-29T09:00:00Z')});
 await page.addInitScript(() => Object.defineProperty(navigator,'standalone',{get:()=>true}));
 await page.goto('/');
 const timer = await edit(page,'pm-wait');
 await select(timer).selectOption('weekly');
 await timer.getByRole('button',{name:'Пн',exact:true}).click();
 for(const width of [320,360,390]){
  await page.setViewportSize({width,height:720});
  for(const theme of ['light','dark']){
   await page.evaluate(value=>document.documentElement.dataset.theme=value,theme);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   const buttons = await timer.getByRole('group',{name:'Дни недели'}).getByRole('button').all();
   expect(buttons).toHaveLength(7);
   for(const button of buttons) expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
 }
 await select(timer).selectOption('alternate');
 await timer.getByLabel('Дата начала').fill('2026-11-30');
 expect(await timer.getByLabel('Дата начала').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await context.setOffline(true);
 await page.reload();
 const reopened = await edit(page,'pm-wait');
 await expect(select(reopened)).toHaveValue('alternate');
 await expect(reopened.getByLabel('Дата начала')).toHaveValue('2026-11-30');
 await showPeriod(page,'pm');
 await expect(row(page,'pm-wait')).toBeHidden();
});

test('a scheduled wait timer finishing after 05:00 marks only its original day', async ({page}) => {
 await page.clock.install({time:new Date('2026-11-30T04:58:00Z')});
 await page.goto('/');
 const wait = await edit(page,'pm-wait');
 await select(wait).selectOption('alternate');
 await expect(wait.getByLabel('Дата начала')).toHaveValue('2026-11-29');
 await showPeriod(page,'pm');
 await row(page,'pm-wait').locator('.timer').click();
 await page.clock.fastForward(6*60*1000);
 await expect(row(page,'pm-wait')).toBeHidden();
 expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ananas:2026-11-29'))['pm-wait'])).toBe(true);
 expect(await page.evaluate(() => localStorage.getItem('ananas:2026-11-30'))).toBeNull();
});

test.describe('Yandex schedule sync', () => {
 test.use({serviceWorkers:'block'});
 test('uploads frequency and dated plans and restores them on another device', async ({page, browser}) => {
  let remote;
  // A real request exposes the Blob body in both browser engines.
  const upload = http.createServer((req,res) => {
   res.setHeader('Access-Control-Allow-Origin','*');
   res.setHeader('Access-Control-Allow-Methods','PUT, OPTIONS');
   res.setHeader('Access-Control-Allow-Headers','Content-Type');
   if(req.method==='OPTIONS'){ res.writeHead(204).end(); return; }
   if(req.method!=='PUT'){ res.writeHead(405).end(); return; }
   let data = '';
   req.setEncoding('utf8');
   req.on('data',chunk=>data+=chunk);
   req.on('end',()=>{
    try {
     remote = JSON.parse(data);
     res.writeHead(201).end();
    } catch {
     res.writeHead(400).end();
    }
   });
  });
  await new Promise(resolve=>upload.listen(0,'127.0.0.1',resolve));
  const uploadUrl = `http://127.0.0.1:${upload.address().port}/upload`;
  try {
   const disk = async target => {
    await target.addInitScript(() => {
     if(!localStorage.getItem('yds:asya-uhod')) {
      localStorage.setItem('yds:asya-uhod','{"tok":"fixture-token","dev":"fixture-device"}');
     }
    });
    await target.route('https://cloud-api.yandex.net/**', route => {
     const url = new URL(route.request().url());
     if(url.pathname.endsWith('/upload')) return route.fulfill({json:{href:uploadUrl}});
     if(url.pathname.endsWith('/download')) return route.fulfill({json:{href:'https://example.test/asya-download'}});
     if(remote && url.searchParams.get('path') === 'app:/asya-uhod-data.json') {
      return route.fulfill({json:{modified:'2026-11-29T09:00:00Z'}});
     }
     return route.fulfill({status:404});
    });
    await target.route('https://example.test/asya-download', route => route.fulfill({json:remote}));
   };
   await page.clock.install({time:new Date('2026-11-29T09:00:00Z')});
   await disk(page);
   await page.goto('/');
   await select(await edit(page,'am-wash')).selectOption('weekly');
   await page.locator('[data-yds=now]').click();
   await expect.poll(()=> {
    const cfg = JSON.parse(remote?.data['ananas:cfg'] || '{}');
    return cfg.carePlans?.['2026-11-29'].steps['am-wash'].frequency;
   }).toEqual({mode:'weekly',days:[7]});

   const second = await browser.newPage({timezoneId:'UTC',serviceWorkers:'block'});
   try {
    await second.clock.install({time:new Date('2026-11-30T09:00:00Z')});
    await disk(second);
    await second.goto('/');
    await nav(second,'more').click();
    await expect(second.locator('.ydsync-box')).toContainText('В Диске есть копия');
    second.on('dialog',dialog=>dialog.accept());
    await second.locator('[data-yds=restore]').click();
    await second.locator('[data-choice=replace]').click();
    await expect(second.locator('.import-dialog')).toBeHidden();
    await showPeriod(second,'am');
    await expect(row(second,'am-wash')).toBeHidden();
    await expect(select(await edit(second,'am-wash'))).toHaveValue('weekly');
   } finally {
    await second.close();
   }
  } finally {
   await new Promise(resolve=>upload.close(resolve));
  }
 });
});
