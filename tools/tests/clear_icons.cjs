const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require('../../../playwright/node_modules/playwright-core');
const base=process.env.KP_BASE||'http://127.0.0.1:19130/',out=process.env.KP_OUT||'../collaboration/clear-icons-20261130/local';fs.mkdirSync(out,{recursive:true});
(async()=>{for(const engine of [chromium,webkit]){const browser=await engine.launch();try{for(const [width,height] of [[390,844],[1024,768],[820,1180]]){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:width===390,reducedMotion:'reduce',serviceWorkers:'block'}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 try{
 await p.goto(base+'gallery.html?cat=Clear&device=iphone-16-pro&motif=flowers');
 await p.locator('#clearIcons').waitFor();assert.equal(await p.locator('#shopTitle').innerText(),'Clear + Icons');
 const counts={};for(const motif of ['all','flowers','botanicals','hearts','playful']){await p.locator('[data-clear-motif="'+motif+'"]').click();const files=await p.locator('#grid .kpCard').evaluateAll(cs=>cs.map(c=>c.dataset.file));assert(files.length>0,motif);counts[motif]=files.length;assert.equal(new URL(p.url()).searchParams.get('device'),'iphone-16-pro');if(motif!=='all')assert.equal(new URL(p.url()).searchParams.get('motif'),motif);}
 assert.equal(counts.all,counts.flowers+counts.botanicals+counts.hearts+counts.playful);assert.equal(counts.all,34);
 await p.locator('[data-clear-motif="flowers"]').click();await p.reload();await p.locator('[data-clear-motif="flowers"][aria-pressed="true"]').waitFor();
 await p.locator('.ks-style-trigger').click();await p.locator('[data-group="0"]').click();await p.locator('#ks-menu-panel a').filter({hasText:'Hearts'}).click();
 assert.equal(new URL(p.url()).searchParams.get('motif'),'hearts');assert.equal(await p.locator('#grid .kpCard').count(),3);
 const card=p.locator('#grid .kpCard[data-file="clear-mini-hearts-transparent.png"]');await card.scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('#grid .kpCard[data-file="clear-mini-hearts-transparent.png"] canvas')?.dataset.renderedPreview);await p.screenshot({path:out+'/'+engine.name()+'-'+width+'-gallery.png'});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'gallery horizontal overflow');
 const href=await card.locator('.h-makeone').getAttribute('href');const url=new URL(href,p.url());assert.equal(url.searchParams.get('model'),'iphone-16-pro');assert.equal(url.searchParams.get('case'),'rated');assert.equal(url.searchParams.get('design'),'clear-mini-hearts-transparent.png');assert(new URL(url.searchParams.get('back'),p.url()).searchParams.get('motif')==='hearts');
 await p.goto(base+'instore/?store=West%20Chester%2C%20PA');await p.locator('[data-series="iPhone 16 series"]').click();await p.locator('[data-series-model="iPhone 16 Pro"]').click();await p.locator('[data-col="CLR"]').click();await p.locator('#clearIcons').waitFor();assert.equal(await p.locator('[data-col="CLR"]').innerText(),'Clear + Icons');
 for(const motif of ['flowers','botanicals','playful','hearts']){await p.locator('[data-clear-motif="'+motif+'"]').click();assert.equal(await p.locator('#grid .tile[data-file]').count(),counts[motif]);}
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'kiosk horizontal overflow');await p.screenshot({path:out+'/'+engine.name()+'-'+width+'-kiosk.png'});
 await p.locator('#grid .tile[data-file="clear-mini-hearts-transparent.png"] .tname').click();await p.waitForFunction(()=>!document.getElementById('showBtn').disabled);
 for(const rim of ['Clear Frost','Smoke Frost']){await p.locator('[data-rim="'+rim+'"]').click();await p.waitForFunction(()=>!document.getElementById('showBtn').disabled);assert.equal(await p.evaluate(()=>__kpInStore.state.design.file),'clear-mini-hearts-transparent.png');assert.equal(await p.evaluate(()=>__kpInStore.state.rim),rim);}
 await p.locator('#showBtn').click();await p.waitForFunction(()=>document.getElementById('code').textContent.includes('CLR'));const code=await p.locator('#code').innerText();assert(code.endsWith('-FS'));await p.screenshot({path:out+'/'+engine.name()+'-'+width+'-counter.png'});
 assert.deepEqual(errors,[]);console.log('PASS',engine.name(),width,JSON.stringify(counts),code);
 }catch(e){await p.screenshot({path:out+'/'+engine.name()+'-'+width+'-failure.png'});throw e;}finally{await ctx.close();}
 }}finally{await browser.close();}}})().catch(e=>{console.error(e);process.exitCode=1;});
