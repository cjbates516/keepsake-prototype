// Clear gaps must match the underlying phone, without a white panel or shading tint.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require('../../../playwright/node_modules/playwright-core');
const base=process.env.KP_BASE||'http://127.0.0.1:19130/',out=process.env.KP_OUT||'../collaboration/clear-icons-20261130/local';fs.mkdirSync(out,{recursive:true});
(async()=>{const results=[];for(const engine of [chromium,webkit]){const browser=await engine.launch();try{const p=await browser.newPage({viewport:{width:1024,height:768},reducedMotion:'reduce'});
 await p.goto(base+'gallery.html?cat=Clear&motif=hearts&device=iphone-16-pro');const card=p.locator('.kpCard[data-file="clear-mini-hearts-transparent.png"]');await card.scrollIntoViewIfNeeded();await card.locator('canvas[data-rendered-preview]').waitFor();
 const checks=await card.locator('canvas').evaluate(async cv=>{
  const prep=await KPFrostSamples.prepare('iPhone 16 Pro','clear-mini-hearts-transparent.png','assets/cases/i16p-black.webp',cv.width,cv.height);
  const im=new Image();im.src='assets/designs/thumbs/clear-mini-hearts-transparent.png';await im.decode();
  const art=document.createElement('canvas');art.width=cv.width;art.height=cv.height;const x=art.getContext('2d');
  const layout=KP_PRINT_LAYOUTS['iPhone 16 Pro'],b=layout.ratedBox,k=cv.width/2500,rx=layout.rx;
  const bw=(b[2]-b[0])*k,bh=(b[3]-b[1])*k,scale=Math.max((bw+2*layout.bleedX*k)/rx/im.width,(bh+2*layout.bleedY*k)/im.height),w=im.width*scale*rx,h=im.height*scale;
  x.drawImage(im,b[0]*k+(bw-w)/2,b[1]*k+(bh-h)/2,w,h);
  const a=x.getImageData(0,0,cv.width,cv.height).data,actual=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,expected=prep.base.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
  let n=0,max=0;for(let y=Math.ceil(b[1]*k+10);y<b[3]*k-10;y+=3)for(let px=Math.ceil(b[0]*k+10);px<b[2]*k-10;px+=3){const i=(y*cv.width+px)*4;if(a[i+3]===0&&expected[i+3]===255){n++;for(let c=0;c<4;c++)max=Math.max(max,Math.abs(actual[i+c]-expected[i+c]));}}
  return {n,max};
 });assert(checks.n>100);assert(checks.max<=1,JSON.stringify(checks));results.push({engine:engine.name(),gallery:checks});
 // All active clear artworks contain both genuine transparent gaps and printed marks.
 const source=await p.evaluate(async()=>{const raw=await(await fetch('assets/designs/designs.json')).json(),items=(Array.isArray(raw)?raw:raw.designs).filter(d=>!d.hidden&&d.active!==false&&d.category==='Clear');const rows=[];for(const d of items)for(const folder of ['', 'thumbs/']){const i=new Image();i.src='assets/designs/'+folder+d.file;await i.decode();const c=document.createElement('canvas');c.width=100;c.height=150;const x=c.getContext('2d');x.drawImage(i,0,0,100,150);const pixels=x.getImageData(0,0,100,150).data;let clear=0,ink=0;for(let p=3;p<pixels.length;p+=4){if(pixels[p]===0)clear++;if(pixels[p]>200)ink++;}rows.push({file:folder+d.file,clear,ink});}return rows;});source.forEach(d=>assert(d.clear>100&&d.ink>30,JSON.stringify(d)));assert.equal(source.length,68);
 await card.locator('.cdot').nth(3).click();await p.waitForFunction(()=>JSON.parse(document.querySelector('.kpCard[data-file="clear-mini-hearts-transparent.png"] canvas').dataset.renderedPreview)[2]===3);await card.locator('.h-makeone').click();await p.waitForFunction(()=>window.KPStudioCore?.info().previewReady&&!KPStudioCore.info().loading);
 assert.equal(await p.evaluate(()=>KPStudioCore.info().finish),'Desert Titanium');const snapshot=await p.evaluate(()=>KPStudioCore.snapshot());
 for(const rim of ['Clear Frost','Smoke Frost']){await p.evaluate(rim=>KPStudioCore.setRim(rim),rim);await p.waitForFunction(rim=>KPStudioCore.info().previewReady&&KPStudioCore.info().rim===rim,rim);assert.equal(await p.evaluate(()=>KPStudioCore.info().finish),'Desert Titanium');await p.screenshot({path:out+'/'+engine.name()+'-'+rim.replace(' ','-')+'-editor.png'});}
 await p.locator('#studioNext').click();await p.locator('#studioNext').click();const store=p.locator('#accessoryStore');if(await store.isVisible())await store.selectOption({label:'West Chester, PA'});await p.locator('#studioNext').click();await p.locator('#counterReview[open]').waitFor();await p.waitForFunction(()=>document.getElementById('reviewCode').textContent.includes('CLR'));assert.match(await p.locator('#reviewCode').innerText(),/CLR/);assert.equal(await p.evaluate(()=>KPStudioCore.info().finish),'Desert Titanium');assert.deepEqual(await p.evaluate(()=>KPStudioCore.snapshot()),snapshot);
 console.log('PASS',engine.name(),'transparent gaps',JSON.stringify(checks),'34 source PNGs and 34 thumbnails, both rims, Desert Titanium, counter');
 }finally{await browser.close();}}fs.writeFileSync(out+'/alpha-results.json',JSON.stringify(results,null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
