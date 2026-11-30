/* Presentation-only groups. Keep category Clear and counter code CLR stable. */
(function () {
  'use strict';
  var groups = [
    {id:'all', label:'All icons'},
    {id:'flowers', label:'Flowers'},
    {id:'botanicals', label:'Botanicals & butterflies'},
    {id:'hearts', label:'Hearts'},
    {id:'playful', label:'Playful icons'}
  ];
  function normalize(id) { return groups.some(function(g){return g.id===id;}) ? id : 'all'; }
  function group(file) {
    if (/hearts|valentine/.test(file)) return 'hearts';
    if (/meadow|stems|wildflower|butterfl/.test(file)) return 'botanicals';
    if (/dais|sunflower|groovy-flowers|watercolor-blooms/.test(file)) return 'flowers';
    return 'playful';
  }
  function matches(design, id) { return design.category==='Clear' && (normalize(id)==='all' || (design.clearMotif || group(design.file))===id); }
  function render(host, selected, designs) {
    var counts={}; groups.forEach(function(g){counts[g.id]=designs.filter(function(d){return matches(d,g.id);}).length;});
    host.innerHTML='<p class="clear-icons-note"><strong>A little art. Your phone still shows.</strong> Flowers, hearts and playful details with clear space between them. Printed in store.</p>'+
      '<div class="clear-icons-options" role="group" aria-label="Clear icon styles">'+groups.map(function(g){return '<button type="button" data-clear-motif="'+g.id+'" aria-pressed="'+(selected===g.id)+'"'+(!counts[g.id]?' disabled':'')+'>'+g.label+' <span>'+counts[g.id]+'</span></button>';}).join('')+'</div>';
  }
  window.KPClearIcons={groups:groups,normalize:normalize,group:group,matches:matches,render:render};
})();
