/* No browser or network needed: verify current catalog IDs, legacy palette remapping,
   fail-closed registries and the copy fallback. Run: node tools/tests/print_id_helper.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const source = name => fs.readFileSync(path.join(root, name), 'utf8');
const manifest = JSON.parse(source('assets/designs/designs.json'));
const codes = JSON.parse(source('instore/codes.json'));
const clone = value => JSON.parse(JSON.stringify(value));

function harness(options = {}) {
  const calls = [], handlers = {}, timers = [], copyCalls = [], selection = {removeAllRanges(){},addRange(){this.selected=true;}};
  const data = [clone(manifest), clone(codes)];
  if (options.mutate) options.mutate(data);
  const document = {
    currentScript:{src:'https://example.test/shop/assets/print-id.js?v=qa'},
    addEventListener(type, handler, capture){handlers[type]=handler;assert.equal(capture,true);},
    createRange(){return {selectNodeContents(node){selection.node=node;}};}
  };
  const context = {
    document, URL, AbortController, Promise, Map, Set, console,
    setTimeout:options.stall ? fn => (timers.push(fn),timers.length) : setTimeout,
    clearTimeout:options.stall ? () => {} : clearTimeout,
    navigator:{clipboard:options.clipboard === false ? undefined : {writeText(value){copyCalls.push(value);return options.copyReject ? Promise.reject(new Error('denied')) : Promise.resolve();}}},
    getSelection:() => selection,
    fetch(url){
      calls.push(url);
      if (options.stall) return new Promise(()=>{});
      if (options.fail) return Promise.reject(new Error('network unavailable'));
      return Promise.resolve({ok:true,json:()=>Promise.resolve(data[url.endsWith('codes.json') ? 1 : 0])});
    }
  };
  context.window=context;vm.createContext(context);
  for (const file of ['assets/colorway-catalog.js','assets/design-colorways.js','assets/slate-products.js','assets/print-id.js']) vm.runInContext(source(file),context,{filename:file});
  return {api:context.KPPrintId, context, calls, handlers, timers, copyCalls, selection};
}
function clickCopy(h) {
  const status={textContent:''},code={textContent:'PAI-002-C1',focus(){this.focused=true;}};
  const host={isConnected:true,querySelector(selector){return selector==='code'?code:status;}};
  const button={closest(){return host;}};
  const event={target:{closest(){return button;}},preventDefault(){this.prevented=true;},stopPropagation(){this.stopped=true;}};
  h.handlers.click(event);
  return {status,code,host,event};
}

(async()=>{
  let checks=0,aliasSelections=0;const h=harness(),api=h.api;
  assert.equal(api.get('kp-confetti-party.png'),null);checks++;
  const first=api.ready();assert.equal(first,api.ready());assert.equal(await first,true);checks++;
  assert.deepEqual(h.calls,['https://example.test/shop/assets/designs/designs.json','https://example.test/shop/instore/codes.json']);checks++;
  const expected={'Confetti Party':'PAI-002','Ocean Confetti':'PAI-002-C1','Pastel Confetti':'PAI-002-C2','Jewel Confetti':'PAI-002-C3'};
  for(const file of ['kp-confetti-party.png','kp-ocean-confetti.png','kp-pastel-confetti.png','kp-jewel-confetti.png']){
    for(const choice of h.context.KPDesignColorways.choicesFor({__kpDesignFile:file})){
      const result=api.get(file,choice.id);
      assert.equal(result.code,expected[choice.name],file+' '+choice.id);assert.equal(result.color,choice.name);assert.equal(result.file,'kp-confetti-party.png');checks++;aliasSelections++;
    }
  }
  assert.equal(api.get('modern-yosemite-national-park-logo-for-mug.jpg','artwork-only').code.endsWith('-C6'),true);checks++;
  for(const [file,variant] of [[null,'original'],['data:image/png;base64,private','original'],['unknown.jpg','original'],['kp-confetti-party.png','c6'],['kp-confetti-party.png','c9'],['kp-confetti-party.png',null]]){assert.equal(api.get(file,variant),null);checks++;}
  const allCodes=new Set();let looks=0;
  for(const design of manifest.filter(d=>!d.hidden&&d.active!==false&&!d.browse_alias_of)){
    for(const choice of h.context.KPDesignColorways.choicesFor({__kpDesignFile:design.file})){
      const result=api.get(design.file,choice.id);assert.ok(result,design.file);assert.equal(allCodes.has(result.code),false,result.code+' collision');allCodes.add(result.code);looks++;
    }
  }checks++;
  assert.match(api.markup('kp-confetti-party.png','c2'),/aria-label="Copy Print ID PAI-002-C2"/);checks++;
  const container={innerHTML:'stale'};api.refresh(container,null);assert.equal(container.innerHTML,'');checks++;
  for(const product of Object.values(h.context.KPSlates.products)){
    const result=api.getSlate(product);assert.equal(!!result,!!product.artwork);if(result)assert.equal(result.code,product.code);checks++;
  }
  assert.equal(api.getSlate({code:'SL-810-YOS',artwork:'private.jpg'}),null);checks++;
  const beforeLoad=harness();assert.match(beforeLoad.api.markupSlate(beforeLoad.context.KPSlates.products.yosemite),/SL-810-YOS/);assert.equal(beforeLoad.calls.length,0);checks++;
  for(const bad of [harness({fail:true}),harness({mutate:d=>{d[1].codes=[];}}),harness({mutate:d=>d[0].push(d[0][0])})]){
    assert.equal(await bad.api.ready(),false);assert.equal(bad.api.markup('kp-confetti-party.png'),'');checks++;
  }
  const duplicate=harness({mutate:d=>{d[1].codes['collision.png']={c:'PAI',n:2};}});await duplicate.api.ready();assert.equal(duplicate.api.get('kp-confetti-party.png'),null);checks++;
  const missing=harness({mutate:d=>{delete d[1].codes['kp-confetti-party.png'];}});await missing.api.ready();assert.equal(missing.api.get('kp-jewel-confetti.png'),null);checks++;
  const stalled=harness({stall:true}),stalledResult=stalled.api.ready();stalled.timers.forEach(fn=>fn());assert.equal(await stalledResult,false);checks++;
  const copied=clickCopy(h);await new Promise(setImmediate);assert.deepEqual(h.copyCalls,['PAI-002-C1']);assert.equal(copied.status.textContent,'Copied PAI-002-C1');assert.ok(copied.event.prevented&&copied.event.stopped);checks++;
  for(const manual of [harness({clipboard:false}),harness({copyReject:true})]){
    const result=clickCopy(manual);await new Promise(setImmediate);assert.equal(result.status.textContent,'ID selected. Press ⌘/Ctrl+C, or touch and hold to copy.');assert.equal(result.code.focused,true);assert.equal(manual.selection.selected,true);checks++;
  }
  console.log(JSON.stringify({status:'PASS',checks,registeredCaseLooksIncludingSeasonal:looks,fetches:h.calls.length,legacyAliasSelections:aliasSelections,customerFilesFetched:0}));
})().catch(error=>{console.error(error);process.exitCode=1;});
