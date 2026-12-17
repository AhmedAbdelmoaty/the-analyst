/* Preserve object identity: current path, reveal tree and fault paths share nodes. */
(function (global) {
  'use strict';
  var prefix = 'the-analyst:problem-decomposition:v1:' + encodeURIComponent(global.name || 'standalone') + ':';
  function pack(value) {
    var seen = new Map(), nodes = [];
    function visit(item) {
      if (item === null || typeof item !== 'object') return item;
      if (seen.has(item)) return { ref: seen.get(item) };
      var id = nodes.length, node = { array: Array.isArray(item), entries: {} };
      seen.set(item, id); nodes.push(node);
      Object.keys(item).forEach(function (key) { node.entries[key] = visit(item[key]); });
      return { ref: id };
    }
    return { root: visit(value), nodes: nodes };
  }
  function unpack(data) {
    if (!data || !Array.isArray(data.nodes) || data.nodes.length > 20000) throw new Error('Invalid snapshot');
    var nodes = data.nodes.map(function (node) { return node.array ? [] : {}; });
    function visit(item) {
      if (item === null || typeof item !== 'object') return item;
      if (!Number.isInteger(item.ref) || item.ref < 0 || item.ref >= nodes.length) throw new Error('Invalid reference');
      return nodes[item.ref];
    }
    data.nodes.forEach(function (node, i) {
      Object.keys(node.entries).forEach(function (key) {
        if (key !== '__proto__' && key !== 'constructor' && key !== 'prototype') nodes[i][key] = visit(node.entries[key]);
      });
    });
    return visit(data.root);
  }
  global.DCPersistence = { prefix: prefix, pack: pack, unpack: unpack };
})(window);