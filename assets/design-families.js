/* Curated sibling artworks. Switching colors selects the existing file and Print ID. */
(function () {
  'use strict';
  var groups = [
    {label:'Camo colors', items:[
      ['kp-camo-blaze.jpg','Blaze Camo','Blaze','716315fc6611'],
      ['kp-camo-woodland.jpg','Woodland Camo','Woodland','d79de7c54784'],
      ['kp-camo-snow.jpg','Snow Camo','Snow','abe6eb6650c4'],
      ['kp-camo-desert.jpg','Desert Camo','Desert','5a158806a080'],
      ['kp-camo-midnight.jpg','Midnight Camo','Midnight','f4db672cf8f8']
    ]},
    {label:'Tackle Box colors', items:[
      ['kp-tackle-navy.jpg','Tackle Box Navy','Navy','345f85923c3d'],
      ['kp-tackle-olive.jpg','Tackle Box Olive','Olive','5540b434972f']
    ]},
    {label:'Topo colors', items:[
      ['kp-topo-forest.jpg','Topo Forest','Forest','db309a9cba4f'],
      ['kp-topo-sand.jpg','Topo Sand','Sand','a49c83c261c4'],
      ['kp-topo-blaze.jpg','Topo Blaze','Blaze','3ff40a6ddada'],
      ['kp-topo-navy.jpg','Topo Navy','Navy','259c8217a381']
    ]},
    {label:'Ticking Stripe colors', items:[
      ['kp-ticking-olive.jpg','Ticking Stripe Olive','Olive','2a89058d0889'],
      ['kp-ticking-navy.jpg','Ticking Stripe Navy','Navy','4c6c91011640'],
      ['kp-ticking-forest.jpg','Ticking Stripe Forest','Forest','e5444d4e40df'],
      ['kp-ticking-saddle.jpg','Ticking Stripe Saddle','Saddle','355329bc7e07']
    ]}
  ];
  function group(file) {
    return groups.find(function (g) { return g.items.some(function (item) { return item[0] === file; }); });
  }
  function options(file) {
    var g = group(file);
    return g ? g.items.map(function (item) { return {file:item[0], name:item[1], label:item[2], hash:item[3]}; }) : [];
  }
  function label(file) { var g = group(file); return g ? g.label : ''; }
  function escape(value) {
    return String(value).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; });
  }
  function markup(file, basePath) {
    var items = options(file), title = label(file);
    if (!items.length) return '';
    var base = typeof basePath === 'string' ? basePath : 'assets/designs/';
    if (!base.endsWith('/')) base += '/';
    return '<div class="kp-family-picker"><strong class="kp-family-label">'+escape(title)+'</strong>' +
      '<div class="kp-family-options" role="group" aria-label="'+escape(title)+'">' + items.map(function (item) {
        return '<button type="button" class="kp-family-choice" data-family-file="'+escape(item.file)+'" aria-label="'+escape(item.name)+'" aria-pressed="'+String(item.file===file)+'">' +
          '<img src="'+escape(base+encodeURIComponent(item.file)+'?v='+item.hash)+'" width="96" height="72" loading="lazy" decoding="async" alt=""><span>'+escape(item.label)+'</span></button>';
      }).join('') + '</div></div>';
  }
  window.KPDesignFamilies = Object.freeze({options:options, label:label, markup:markup});
})();
