/* Original, editable vector icon artwork. No stock motifs, external images, or fonts.
   Each palette shares identical geometry/alpha. Run from the repository root. */
const fs=require('node:fs');
const {chromium}=require('../../playwright/node_modules/playwright-core');
const rows=[
 {id:'petal-parade',file:'kp-clear-petal-flowers.png',name:'Petal Parade',group:'flowers',shape:'petal',seed:113,palettes:[['Cherry Blossom',['#EB6785','#F7BBCB','#D74465','#F6D481','#668B6D']],['Cornflower',['#559AC9','#BCDDEA','#406FB4','#F0CE6E','#789C91']],['Golden Hour',['#EEAC54','#F8D992','#D77750','#FAECCA','#79926A']]]},
 {id:'wildflower-waltz',file:'kp-clear-wildflower-waltz.png',name:'Wildflower Waltz',group:'flowers',shape:'sprig',seed:349,palettes:[['Lavender Meadow',['#A989CD','#D7C5EA','#8261A9','#F0D98A','#71917A']],['Peach Garden',['#ED9D82','#F8CEB6','#D87969','#F4DB97','#729780']],['Bluebell Garden',['#6A9FD1','#BBD8EC','#547CB6','#EBCB71','#779C86']]]},
 {id:'butterfly-drift',file:'kp-clear-butterfly-drift.png',name:'Butterfly Drift',group:'botanicals',shape:'butterfly',seed:632,palettes:[['Lilac Wings',['#A18AC9','#D6C4EC','#70549C','#F0DDA4','#8997B6']],['Blue Morpho',['#408EB9','#9CD4E4','#235F8F','#D2F0EE','#759DB2']],['Sunset Wings',['#E68574','#F4BD9E','#B95863','#F9DEA0','#D0A77B']]]},
 {id:'meadow-wings',file:'kp-clear-butterfly-meadow.png',name:'Meadow Wings',group:'botanicals',shape:'wings',seed:925,palettes:[['Mint & Peach',['#7AAE9C','#EFB6A1','#467F75','#F5DCC6','#6B9B8A']],['Rose & Honey',['#D7879D','#EAC266','#AD5F7A','#F4D4DE','#AE9365']],['Blue & Lavender',['#76A9CB','#BAA4D4','#577AA8','#E1D5EE','#929AC4']]]},
 {id:'heart-confetti',file:'kp-clear-hearts-confetti.png',name:'Heart Confetti',group:'hearts',shape:'heart',seed:1468,palettes:[['Cherry Crush',['#D93358','#EF6B8C','#A8274E','#F8BBCC','#EE916D']],['Candy Pastel',['#D99BB8','#A49ACF','#BC739B','#B5D4DF','#EAC496']],['Ocean Hearts',['#328BA1','#76BBC2','#265C82','#B5DFDB','#8496C2']]]},
 {id:'sweetheart-sketch',file:'kp-clear-hearts-sketch.png',name:'Sweetheart Sketch',group:'hearts',shape:'sketch',seed:2283,palettes:[['Rose Ink',['#C95C7D','#EDACC2','#963D61','#F4D1DE','#D985A2']],['Violet Ink',['#9674B5','#C7B1E0','#6D4E92','#E3D2F0','#AC97CD']],['Sea Glass',['#448D93','#91C8C2','#2C646F','#C4E5DE','#6CA9B7']]]}
];
function rng(seed){return()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};}
function flower(c,round=false){let s='';const n=round?5:8;for(let i=0;i<n;i++){const a=i*360/n;s+=round?`<path transform="rotate(${a})" d="M0 6 C-24 -6 -25 -43 -6 -48 C14 -55 30 -28 0 6Z" fill="${i%2?c[1]:c[0]}"/>`:`<ellipse transform="rotate(${a})" cx="0" cy="-24" rx="10" ry="25" fill="${i%2?c[1]:c[0]}"/>`;}
return s+`<circle r="10" fill="${c[3]}"/><circle cx="-3" cy="-2" r="1.8" fill="${c[2]}"/><circle cx="4" cy="1" r="1.7" fill="${c[2]}"/><circle cx="0" cy="5" r="1.5" fill="${c[2]}"/>`;}
function leaf(color){return `<path d="M0 0 C-32 -4 -37 -28 -32 -40 C-9 -37 2 -21 0 0Z" fill="${color}"/><path d="M-1 -2 L-25 -31" fill="none" stroke="#FFFFFF" stroke-opacity=".3" stroke-width="1.7"/>`;}
function sprig(c){return `<path d="M0 84 Q10 24 -8 -45 M2 41 Q-25 20 -35 2 M2 20 Q24 -4 35 -19" fill="none" stroke="${c[4]}" stroke-width="4.5" stroke-linecap="round"/><g transform="translate(4 59) rotate(22)">${leaf(c[4])}</g><g transform="translate(4 39) scale(-.75 .75) rotate(10)">${leaf(c[4])}</g><g transform="translate(-9 -45) scale(.72)">${flower(c)}</g><g transform="translate(-36 0) rotate(-22) scale(.43)">${flower(c)}</g><g transform="translate(36 -20) rotate(18) scale(.5)">${flower(c)}</g>`;}
function butterfly(c,airy=false){const wing=`<path d="M0 2 C-14 -38 -55 -62 -61 -29 C-66 -6 -40 10 -9 14 C-43 9 -53 33 -34 47 C-14 61 -2 29 0 2Z" fill="${c[0]}" stroke="${c[2]}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-6 -3 C-20 -26 -47 -43 -48 -24 C-48 -12 -26 -1 -10 6 M-10 19 C-30 16 -39 30 -29 36 C-19 43 -11 29 -8 20" fill="${c[1]}"/><path d="M-4 5 L-39 -23 M-5 12 L-36 0 M-6 20 L-26 31" fill="none" stroke="${c[2]}" stroke-width="1.8"/><circle cx="-44" cy="-25" r="3.5" fill="${c[3]}"/><circle cx="-36" cy="-35" r="2.3" fill="${c[3]}"/><circle cx="-34" cy="32" r="2.7" fill="${c[3]}"/>`;
if(airy)return `<g fill="none" stroke="${c[2]}" stroke-width="3.8" stroke-linecap="round"><path d="M0 0 C-24 -49 -64 -48 -59 -21 C-54 0 -25 12 -5 10 C-39 9 -48 40 -26 43 C-10 46 -2 18 0 0Z" fill="${c[0]}"/><path d="M0 0 C24 -49 64 -48 59 -21 C54 0 25 12 5 10 C39 9 48 40 26 43 C10 46 2 18 0 0Z" fill="${c[1]}"/><path d="M-4 -7 L-16 -25 M4 -7 L16 -25 M0 -9 L0 26"/><path d="M-6 5 Q-21 -11 -42 -22 M6 5 Q21 -11 42 -22" stroke="#FFFFFF" stroke-opacity=".6" stroke-width="2.5"/></g>`;
return wing+`<g transform="scale(-1 1)">${wing}</g><path d="M-2 -10 Q-8 -23 -15 -24 M2 -10 Q8 -23 15 -24" fill="none" stroke="${c[2]}" stroke-width="2.7" stroke-linecap="round"/><ellipse cy="10" rx="4" ry="23" fill="${c[2]}"/>`;}
const heart='M0 40 C-16 27 -50 3 -48 -21 C-46 -49 -15 -50 0 -28 C15 -50 46 -49 48 -21 C50 3 16 27 0 40Z';
function motif(type,c,i){
 if(type==='petal')return flower(c,true);
 if(type==='sprig')return sprig(c);
 if(type==='butterfly')return butterfly(c);
 if(type==='wings')return butterfly(c,true);
 if(type==='heart')return `<path d="${heart}" fill="${i%4===0?'none':c[i%5]}" stroke="${c[i%3]}" stroke-width="${i%4===0?6:1}" stroke-linejoin="round"/>`;
 return `<path d="M0 37 C-17 24 -46 0 -45 -20 C-43 -46 -11 -44 0 -24 C14 -46 45 -46 46 -20 C48 0 18 26 0 37Z" fill="${i%4===0?c[1]:'none'}" stroke="${c[i%3]}" stroke-width="4.6" stroke-linecap="round"/><path d="M-22 -23 Q-15 -27 -9 -18" fill="none" stroke="${c[i%3]}" stroke-width="2.6" stroke-linecap="round"/>`;
}
function svg(row,palette){const r=rng(row.seed),c=palette[1],parts=[];const cols=row.shape==='sprig'?5:6,rowsCount=row.shape==='sprig'?10:12;
 for(let y=0;y<rowsCount;y++)for(let x=0;x<cols;x++){
 const px=(x+.45+(y%2)*.45)*1000/cols+(r()-.5)*65,py=(y+.5)*2000/rowsCount+(r()-.5)*55;
 // Open intervals and occasional missing marks keep the pattern light and organic.
 if(r()<.14)continue;
 const scale=(row.shape==='sprig'?.69:row.shape==='butterfly'||row.shape==='wings'?.78:.85)+r()*.3;
 const angle=(r()-.5)*(row.shape==='sprig'?44:75),i=y*cols+x;
 const colors=i%3===1?[c[1],c[0],c[2],c[3],c[4]]:c;
 parts.push(`<g transform="translate(${px.toFixed(2)} ${py.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${scale.toFixed(3)})">${motif(row.shape,colors,i)}</g>`);
 }
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="3200" viewBox="0 0 1000 2000"><title>${row.name} — ${palette[0].replaceAll('&','&amp;')}</title>${parts.join('')}</svg>`;
}
(async()=>{const browser=await chromium.launch();try{const p=await browser.newPage();for(const row of rows){row.sources=[];row.outputs=[];for(let i=0;i<row.palettes.length;i++){
 const file=i===0?row.file:row.file.replace('.png','-c'+i+'.png'),rel=i===0?'assets/designs/':'assets/designs/colorways/',source='assets/designs/source/clear-icons-20261130/'+file.replace('.png','.svg');
 fs.mkdirSync(rel+'thumbs',{recursive:true});const s=svg(row,row.palettes[i]);fs.writeFileSync(source,s);row.sources.push(source);row.outputs.push(rel+file);
 for(const [width,height,folder] of [[1600,3200,rel],[320,640,rel+'thumbs/']]){const b64=await p.evaluate(async({s,width,height})=>{const im=new Image();im.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(s)));await im.decode();const c=document.createElement('canvas');c.width=width;c.height=height;c.getContext('2d').drawImage(im,0,0,width,height);return c.toDataURL('image/png').split(',')[1];},{s,width,height});fs.writeFileSync(folder+file,Buffer.from(b64,'base64'));}
 console.log(row.name,row.palettes[i][0]);
 }}fs.writeFileSync('assets/clear-blooms-20261130.json',JSON.stringify(rows,null,2)+'\n');}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
