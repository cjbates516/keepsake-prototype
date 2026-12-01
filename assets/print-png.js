/* Preserve the renderer's actual print scale. Legacy callers remain at 300 DPI. */
(function(){
  'use strict';
  function crc(bytes){var n=0xffffffff;for(var i=0;i<bytes.length;i++){n^=bytes[i];for(var j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;}
  function density(buffer,dpi){
    var bytes=new Uint8Array(buffer),view=new DataView(buffer),chunks=[bytes.slice(0,8)],offset=8;
    var ppm=Math.round(dpi/0.0254),chunk=new Uint8Array(21),dv=new DataView(chunk.buffer);dv.setUint32(0,9);chunk.set([112,72,89,115],4);dv.setUint32(8,ppm);dv.setUint32(12,ppm);chunk[16]=1;dv.setUint32(17,crc(chunk.slice(4,17)));
    while(offset+12<=bytes.length){var size=view.getUint32(offset),end=offset+12+size;if(end>bytes.length)throw Error('Incomplete PNG');var type=String.fromCharCode.apply(null,bytes.slice(offset+4,offset+8));if(type!=='pHYs')chunks.push(bytes.slice(offset,end));if(type==='IHDR')chunks.push(chunk);offset=end;}
    return new Blob(chunks,{type:'image/png'});
  }
  window.KPPrintPng={encode:function(canvas,dpi){dpi=dpi||canvas.__kpPrintDpi||300;return new Promise(function(resolve,reject){
    if(!Number.isFinite(dpi)||dpi<=0){reject(Error('Invalid print resolution'));return;}
    // Inspect strips so large slate exports do not allocate a second full-size RGBA buffer.
    var context=canvas.getContext('2d'),ink=false;
    for(var y=0;y<canvas.height&&!ink;y+=128){
      var pixels=context.getImageData(0,y,canvas.width,Math.min(128,canvas.height-y)).data;
      for(var i=3;i<pixels.length;i+=4){if(pixels[i]){ink=true;break;}}
    }
    if(!ink){reject(Error('Print contains no visible artwork. Adjust the image or add a name.'));return;}
    canvas.toBlob(function(blob){if(!blob){reject(Error('Could not build print PNG'));return;}blob.arrayBuffer().then(function(buffer){return density(buffer,dpi);}).then(resolve,reject);},'image/png');
  });}};
})();
