import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, firefox } from 'playwright-core';
import { createServer, preview } from 'vite';

const port = 4407;
const binding = {host:'127.0.0.1', port, strictPort:true};
const dev = process.argv.includes('--dev');
const server = dev ? await createServer({server:{...binding, watch:null}}) : await preview({preview:binding});
if (dev) await server.listen();
const screenshots = process.env.FORGE_SCREENSHOT_DIR;
if (screenshots) await mkdir(screenshots, {recursive:true});
const engines = {
  chromium: () => chromium.launch({channel:'chrome', args:['--no-proxy-server','--enable-unsafe-swiftshader']}),
  ...(process.env.FORGE_FIREFOX ? {firefox: () => firefox.launch({
    executablePath:resolve(process.env.FORGE_FIREFOX), firefoxUserPrefs:{'network.proxy.type':0},
  })} : {}),
};
const origin = 'http://127.0.0.1:' + port;

async function check(browser, name) {
  const page = await browser.newPage({locale:'en-US', viewport:{width:1440,height:900}});
  page.setDefaultTimeout(45000);
  const errors = [];
  const received = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /shader error|invalid program/i.test(message.text())) errors.push(message.text());
  });
  page.on('response', response => {
    if (response.ok() && response.url().includes('loadout.nyan.cafe/')) received.add(new URL(response.url()).pathname);
  });
  const btn = name => page.getByRole('button', {name,exact:true});
  const combo = name => page.getByRole('combobox', {name,exact:true});
  const ready = () => page.locator('.df-bottombar .df-primary:not(:disabled)').waitFor();
  const menu = page.locator(':popover-open');
  const viewport = page.locator('.df-viewport');
  const screenshot = async label => {
    if (!screenshots) return;
    await page.locator('.df-slot-picture img').first().evaluate(image => image.decode()).catch(() => {});
    await page.screenshot({path:resolve(screenshots,name+'-'+label+'.png')});
  };
  const go = async look => {
    await page.goto(origin+'/?view='+encodeURIComponent(look)+'#'+look,{waitUntil:'domcontentloaded'});
    await ready();
  };
  async function checkToggle(trigger) {
    await trigger.click();
    await menu.waitFor();
    await trigger.click();
    await menu.waitFor({state:'hidden'});
    await trigger.click();
    await menu.waitFor();
    await page.locator('.df-stage h1').click();
    await menu.waitFor({state:'hidden'});
  }

  await go('juggernaut');
  await page.waitForFunction(() => [...document.querySelectorAll('.df-slot-picture img')].filter(img => img.naturalWidth).length >= 5);
  assert(received.has('/heroes/juggernaut/models/hero.glb'), 'The 3D model came from the upstream pack');
  for (const label of ['Camera','Animation','Scene backdrop','Language','Rarity']) await checkToggle(combo(label));
  await combo('Scene backdrop').click();
  await menu.getByRole('option',{name:'Studio backdrop',exact:true}).click();
  const stage = page.locator('.df-stage');
  assert.deepEqual(await stage.locator('.df-stage-light').boundingBox(), await stage.boundingBox());
  assert.deepEqual(await viewport.locator('canvas').boundingBox(), await stage.boundingBox());
  const sceneHit = await viewport.evaluate(el => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.className;
  });
  assert.equal(sceneHit, 'df-scene-interaction');
  const favorite = await btn('Favorite hero').boundingBox();
  assert.equal(favorite.width, favorite.height);
  assert(await stage.locator('h1').evaluate(el => getComputedStyle(el).userSelect === 'none'));
  await screenshot('full-stage-background');
  await combo('Scene backdrop').click();
  await menu.getByRole('option',{name:'Studio',exact:true}).click();
  await checkToggle(btn('Lighting and pedestal'));
  await checkToggle(btn('About Dota Forge'));
  await btn('About Dota Forge').click();
  assert.equal(await menu.innerText(), 'Game assets belong to Valve.');
  await page.locator('.df-stage h1').click();
  await combo('Animation').click();
  const search = page.getByRole('searchbox',{name:'Find animation'});
  assert.equal(await search.evaluate(el=>getComputedStyle(el).outlineStyle), 'none');
  await search.fill('idle');
  assert(await menu.getByRole('option').count() > 0);
  await search.press('Escape');
  assert.equal(await btn('Graphics settings').count(), 1);
  await btn('Graphics settings').click();
  await btn('Done').click();
  await page.locator('dialog[open]').waitFor({state:'hidden'});
  console.log(name, 'menus, animation search, graphics dialog');

  const zoom = page.getByRole('slider',{name:'Hero zoom'});
  const initial = Number(await zoom.inputValue());
  await viewport.hover();
  await page.mouse.wheel(0,-400);
  await page.waitForFunction(value => Number(document.querySelector('.df-zoom input').value) > value, initial);
  assert.deepEqual(await viewport.locator('canvas').boundingBox(), await stage.boundingBox());
  await zoom.fill('1');
  const width = (await viewport.boundingBox()).width;
  await btn('Collapse heroes').click();
  await page.waitForFunction(width => document.querySelector('.df-viewport').getBoundingClientRect().width > width+100, width);
  assert(await page.locator('.df-workspace').evaluate(el=>getComputedStyle(el).transitionProperty.includes('grid-template-columns')));
  await btn('Expand heroes').click();
  await btn('Collapse right panel').click();
  await btn('Expand right panel').click();
  await btn('Lighting and pedestal').click();
  const pedestal = page.getByRole('switch',{name:'Show pedestal'});
  await pedestal.check();
  await page.locator('.df-stage h1').click();
  await screenshot('juggernaut-pedestal');
  await btn('Lighting and pedestal').click();
  await pedestal.uncheck();
  await page.locator('.df-stage h1').click();
  console.log(name, 'wheel zoom, collapsible panels, pedestal');

  const arms = page.getByRole('group',{name:'Hero equipment'}).getByRole('button',{name:'Arms'});
  await arms.click();
  const bracers = page.getByRole('button',{name:/Isle of Dragons Bracers/}).first();
  await bracers.click();
  await page.waitForURL(/arms=23675/);
  await combo('Style').click();
  await menu.getByRole('option').nth(1).click();
  await page.waitForURL(/arms=23675\.1/);
  assert(received.has('/items/23675/item.json'));
  await screenshot('juggernaut-style');
  await btn('Save').click();
  await page.locator('dialog[open]').getByRole('textbox').fill('Loadout verification');
  await page.locator('dialog[open]').getByRole('button',{name:'Save',exact:true}).click();
  await btn('My builds').click();
  await page.getByText('Loadout verification',{exact:true}).waitFor();
  await btn('Collection').click();
  console.log(name, 'wearable style, saved build, collection');

  for (const hero of ['tiny','bounty_hunter','axe']) {
    await go(hero);
    assert(received.has('/heroes/'+hero+'/models/hero.glb'));
    await screenshot(hero);
  }
  await go('nevermore/hero_base=6996');
  assert([...received].some(path=>path.startsWith('/heroes/nevermore/forms/')));
  assert(received.has('/items/6996/item.json'));
  await combo('Animation').click();
  await menu.getByRole('option',{name:'Idle',exact:true}).click();
  await page.waitForTimeout(1000);
  await screenshot('shadow-fiend-arcana');
  assert.deepEqual(errors, []);
  console.log(name, 'three hero rigs and Demon Eater loaded');
  await page.close();
}

try {
  for (const [name, launch] of Object.entries(engines)) {
    const browser = await launch();
    try { await check(browser,name); }
    finally { await browser.close(); }
  }
} finally { await server.close(); }
