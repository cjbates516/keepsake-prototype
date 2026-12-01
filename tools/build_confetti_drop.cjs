// Encode the four approved original paintings; never inset or recolor them.
// Rebuild previews alone with --thumbnails-only; this leaves all masters and metadata intact.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {chromium}=require('../../playwright/node_modules/playwright-core');
const args=process.argv.slice(2),thumbnailsOnly=args.includes('--thumbnails-only');
const sourceArg=args.find(arg=>!arg.startsWith('--'));
if(!thumbnailsOnly&&!sourceArg)throw new Error('Usage: node tools/build_confetti_drop.cjs <approved-artwork-directory> | --thumbnails-only');
const root=path.resolve(__dirname,'..'),source=sourceArg&&path.resolve(sourceArg),dir=path.join(root,'assets/designs');
const rows=[['01-ocean-confetti','Ocean Confetti','#36a9b8'],['02-confetti-party','Confetti Party','#ee6397'],['03-pastel-confetti','Pastel Confetti','#c9b3df'],['04-jewel-confetti','Jewel Confetti','#554298']];
const canonicalFile='kp-confetti-party.png';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,12);
(async()=>{const browser=await chromium.launch();try{const page=await browser.newPage(),outputs=[];
for(const [id,title,color] of rows){
 const file='kp-'+id.slice(3)+'.png',variantFile=file.replace('.png','.webp');
 const original=fs.readFileSync(thumbnailsOnly?path.join(dir,file):path.join(source,id+'.png'));
 const encoded=await page.evaluate(async ({data,thumbnailsOnly})=>{const im=new Image();im.src='data:image/png;base64,'+data;await im.decode();
 // Keep the full frame available for case previews; crop to the picker only at render time.
 const thumb=document.createElement('canvas');thumb.width=Math.min(640,im.naturalWidth);thumb.height=Math.round(thumb.width*im.naturalHeight/im.naturalWidth);
 const tx=thumb.getContext('2d');tx.imageSmoothingEnabled=true;tx.imageSmoothingQuality='high';tx.drawImage(im,0,0,thumb.width,thumb.height);
 let full=null,legacyThumb=null;
 if(!thumbnailsOnly){
  const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext('2d').drawImage(im,0,0);full=cv.toDataURL('image/webp',.97).split(',')[1];
  // Preserve the established PNG fallback for callers without thumbnail_file support.
  const fallback=document.createElement('canvas');fallback.width=Math.min(320,im.naturalWidth);fallback.height=Math.round(fallback.width*im.naturalHeight/im.naturalWidth);fallback.getContext('2d').drawImage(im,0,0,fallback.width,fallback.height);legacyThumb=fallback.toDataURL('image/png').split(',')[1];
 }
 return {width:im.naturalWidth,height:im.naturalHeight,full,legacyThumb,thumbnailWidth:thumb.width,thumbnailHeight:thumb.height,thumb:thumb.toDataURL('image/webp',.94).split(',')[1]};},{data:original.toString('base64'),thumbnailsOnly});
 const bytes=thumbnailsOnly?fs.readFileSync(path.join(dir,'colorways',variantFile)):Buffer.from(encoded.full,'base64'),small=Buffer.from(encoded.thumb,'base64');
 if(!thumbnailsOnly){fs.writeFileSync(path.join(dir,file),original);fs.writeFileSync(path.join(dir,'thumbs',file),Buffer.from(encoded.legacyThumb,'base64'));fs.writeFileSync(path.join(dir,'colorways',variantFile),bytes);}
 fs.writeFileSync(path.join(dir,'thumbs',variantFile),small);fs.writeFileSync(path.join(dir,'colorways/thumbs',variantFile),small);
 outputs.push({file,variantFile,variantHash:hash(bytes),title,color,hash:hash(original),sourceSha256:crypto.createHash('sha256').update(original).digest('hex'),width:encoded.width,height:encoded.height,thumbnail_file:variantFile,thumbnail_version:hash(small),variantThumbnailHash:hash(small),thumbnailWidth:encoded.thumbnailWidth,thumbnailHeight:encoded.thumbnailHeight,thumbnailBytes:small.length});
}
if(thumbnailsOnly){console.log(JSON.stringify(outputs,null,2));return;}
const catalogPath=path.join(root,'assets/colorway-catalog.js'),raw=fs.readFileSync(catalogPath,'utf8'),profiles=JSON.parse(raw.slice(raw.indexOf('=')+1).trim().replace(/;$/,''));
let designs=JSON.parse(fs.readFileSync(path.join(dir,'designs.json')));designs=designs.filter(d=>!outputs.some(o=>o.file===d.file));
for(const row of outputs){const siblings=outputs.filter(o=>o.file!==row.file);
 profiles[row.file]={method:'assets',label:'Color variation',variantCount:3,originalColor:[row.title,row.color],background:{transparent:false},group:'bright',hash:row.hash,preparedHash:row.hash,colors:siblings.map(o=>[o.title,o.color]),variants:siblings.map(o=>o.variantFile),variantHashes:siblings.map(o=>o.variantHash),variantThumbnailHashes:siblings.map(o=>o.variantThumbnailHash)};
}
designs.unshift(...outputs.map(o=>({file:o.file,title:o.file===canonicalFile?'Confetti Paint':o.title,category:'Paint Party',collection:'Confetti Paint',color:['Blue','Pink','Purple','Green'],hash:o.hash,thumbnail_file:o.thumbnail_file,thumbnail_version:o.thumbnail_version,...(o.file===canonicalFile?{search_terms:'Confetti Party Ocean Confetti Pastel Confetti Jewel Confetti'}:{browse_alias_of:canonicalFile}),kind:'original AI-assisted illustration',credit:'Keepsake · original AI-assisted artwork',license:'Original artwork',active:true,added:'2026-11-27'})));
fs.writeFileSync(path.join(dir,'designs.json'),JSON.stringify(designs,null,1).split('\n').map(l=>l.trimStart()).join('\n')+'\n');
fs.writeFileSync(catalogPath,raw.slice(0,raw.indexOf('=')+1)+JSON.stringify(profiles)+';\n');
fs.writeFileSync(path.join(root,'assets/confetti-paint-20261127.json'),JSON.stringify(outputs,null,2)+'\n');
console.log('Prepared four approved paintings as one gallery design with four full-bleed color choices and 640px previews.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
