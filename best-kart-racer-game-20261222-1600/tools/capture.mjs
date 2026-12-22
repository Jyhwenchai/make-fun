// Run with Playwright and an installed Chromium, or pass --canvas to render
// the same snapshots offline with the optional node-canvas package.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';

const spec=JSON.parse(readFileSync(new URL('../shots.json',import.meta.url)));
const cap=256*1024;
async function save({name},encode) {
  for (let quality=96;quality>=50;quality-=2) {
    const data=await encode(quality);
    if (data.length>cap) continue;
    writeFileSync(new URL('../screenshots/'+name,import.meta.url),data);
    console.log(name,data.length+' bytes, quality '+quality);
    return;
  }
  throw Error(name+' exceeds the byte limit');
}

async function captureOffline() {
  const {installCanvas}=await import('./canvas-host.mjs');
  const canvas=installCanvas();
  const {snapshot}=await import('../game/src/shots.js');
  const {render}=await import('../game/src/render.js');
  for (const entry of spec) {
    const params=new URLSearchParams(entry.query);
    const w=snapshot(params.get('shot'),Number(params.get('seed')));
    render(w,{buttons:[],hover:'',muted:false});
    await save(entry,q=>canvas.toBuffer('image/jpeg',{
      quality:q/100, progressive:true, chromaSubsampling:false,
    }));
  }
}

async function captureBrowser() {
  const {chromium}=createRequire(import.meta.url)('playwright');
  const {server}=await import('../serve.ts');
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port+'/';
  let browser;
  try {
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined});
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    const errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    page.on('response',r=>{if(!r.ok()) errors.push(r.url());});
    for (const entry of spec) {
      await page.goto(base+entry.query);
      await page.waitForFunction(()=>!!document.querySelector('output').textContent);
      assert.deepEqual(errors,[]);
      await save(entry,q=>page.screenshot({type:'jpeg',quality:q}));
    }
    if (process.argv.includes('--play')) {
      await page.goto(base+'?seed=1');
      const output=page.locator('output');
      await page.mouse.click(475,710);
      await page.waitForFunction(()=>document.querySelector('output').textContent==='3');
      await page.keyboard.down('ArrowUp');
      await page.waitForFunction(()=>document.querySelector('output').textContent.startsWith('Lap 1'));
      await page.keyboard.press('KeyP');
      await page.waitForFunction(()=>document.querySelector('output').textContent==='pause');
      await page.keyboard.press('Escape');
      for(let i=0;i<300;i++) {
        const current=await output.textContent();
        if (current.includes('Finished')) break;
        await page.keyboard.press('KeyE');
        await page.waitForTimeout(750);
      }
      assert.match(await output.textContent(),/Finished/);
      await page.keyboard.up('ArrowUp');
      await page.mouse.click(903,598);
      await page.waitForFunction(()=>document.querySelector('output').textContent==='3');
      console.log('Title to race to results to replay passed');
    }
    assert.deepEqual(errors,[]);
  } finally {
    await browser?.close();
    server.close();
  }
}

if (process.argv.includes('--canvas')) await captureOffline();
else await captureBrowser();
