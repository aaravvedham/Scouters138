/* The arena picture and the "Where it played" map: a 12 x 12 grid over the field that scouts paint by dragging.
   Used by Home (picture only), Match (painting) and the War Room (team maps). Plain ES5 for old Android phones. */
(function (N) {
  'use strict';

  var T = 320 / 6, X0 = 40, G = 12, CELL = 320 / G, NS = 'http://www.w3.org/2000/svg';
  var VB0 = 34, VBW = 332;   // the cropped view used by the map: the field plus a thin edge
  function p(i) { return X0 + i * T; }

  N.HM_N = G;
  /* The three pens. Each is saved as its own field, so the colours can mean different things later. */
  N.HM_COLORS = [
    { k: 'g', f: 'hmg', l: 'Green', c: '#3DDC97' },
    { k: 'r', f: 'hmr', l: 'Red', c: '#FF4D5E' },
    { k: 'b', f: 'hmb', l: 'Blue', c: '#4FA0FF' }
  ];
  function colorOf(k) { for (var i = 0; i < N.HM_COLORS.length; i++) if (N.HM_COLORS[i].k === k) return N.HM_COLORS[i].c; return '#FFFFFF'; }

  /* Top view of the HYPERDRIVE field (Game Manual fig. 3.1), drawn simply.
     o.crop: just the field; o.still: no pulsing rings; o.grid: show the 12 x 12 map tiles; o.inner: extra SVG on top. */
  N.arenaSvg = function (o) {
    o = o || {};
    var g = '', i, R = '#F0444C', B = '#3D8BFF';
    function dot(x, y, c, r) { return '<circle cx="' + p(x) + '" cy="' + p(y) + '" r="' + (r || 6) + '" fill="' + c + '"/>'; }
    function ring(x, y, c) { return '<circle cx="' + p(x) + '" cy="' + p(y) + '" r="5" fill="none" stroke="' + c + '" stroke-width="3"/>'; }
    for (i = 1; i < 6; i++) g += '<line x1="' + p(i) + '" y1="' + p(0) + '" x2="' + p(i) + '" y2="' + p(6) + '"/><line x1="' + p(0) + '" y1="' + p(i) + '" x2="' + p(6) + '" y2="' + p(i) + '"/>';
    var fine = '';
    if (o.grid) for (i = 1; i < G; i++) if (i % 2) fine += '<line x1="' + (X0 + i * CELL) + '" y1="' + X0 + '" x2="' + (X0 + i * CELL) + '" y2="' + (X0 + 320) + '"/><line x1="' + X0 + '" y1="' + (X0 + i * CELL) + '" x2="' + (X0 + 320) + '" y2="' + (X0 + i * CELL) + '"/>';
    return '<svg class="' + (o.cls || 'arena') + '" viewBox="' + (o.crop ? VB0 + ' ' + VB0 + ' ' + VBW + ' ' + VBW : '0 0 400 400') + '" role="img" aria-label="' + (o.label || 'Top view of the HYPERDRIVE field') + '">' +
      (o.crop ? '' : '<defs><radialGradient id="glow" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#2A3A9A" stop-opacity=".55"/><stop offset="1" stop-color="#0B1236" stop-opacity="0"/></radialGradient></defs>' +
        '<rect x="0" y="0" width="400" height="400" fill="url(#glow)"/>') +
      '<g' + (o.grid ? ' opacity=".72"' : '') + '>' +
      '<rect x="' + p(0) + '" y="' + p(0) + '" width="320" height="320" rx="6" fill="#1A2160" stroke="#5A6AC0" stroke-width="3"/>' +
      '<g stroke="#2E3A86" stroke-width="1.5">' + g + '</g>' +
      (fine ? '<g stroke="#2E3A86" stroke-width=".8" stroke-dasharray="3 3">' + fine + '</g>' : '') +
      '<path d="M' + p(0) + ' ' + p(0) + 'H' + p(1) + 'L' + p(0) + ' ' + p(1) + 'Z" fill="' + R + '" opacity=".85"/>' +
      '<path d="M' + p(6) + ' ' + p(6) + 'H' + p(5) + 'L' + p(6) + ' ' + p(5) + 'Z" fill="' + B + '" opacity=".85"/>' +
      '<rect x="' + p(2) + '" y="' + p(0) + '" width="' + 2 * T + '" height="' + T + '" fill="' + R + '" opacity=".7"/>' +
      '<rect x="' + p(2) + '" y="' + p(5) + '" width="' + 2 * T + '" height="' + T + '" fill="' + B + '" opacity=".7"/>' +
      '<rect x="' + (p(0) + 6) + '" y="' + p(2) + '" width="' + (T - 10) + '" height="' + 2 * T + '" rx="6" fill="' + R + '" opacity=".55" stroke="#FFB0B4" stroke-width="2"/>' +
      '<rect x="' + (p(5) + 4) + '" y="' + p(2) + '" width="' + (T - 10) + '" height="' + 2 * T + '" rx="6" fill="' + B + '" opacity=".55" stroke="#B0CCFF" stroke-width="2"/>' +
      '<line x1="' + p(5) + '" y1="' + p(0) + '" x2="' + p(6) + '" y2="' + p(1) + '" stroke="' + B + '" stroke-width="3"/>' +
      '<line x1="' + p(0) + '" y1="' + p(5) + '" x2="' + p(1) + '" y2="' + p(6) + '" stroke="' + R + '" stroke-width="3"/>' +
      '<line x1="' + p(2) + '" y1="' + p(2) + '" x2="' + p(4) + '" y2="' + p(2) + '" stroke="' + R + '" stroke-width="4"/>' +
      '<line x1="' + p(2) + '" y1="' + p(4) + '" x2="' + p(4) + '" y2="' + p(4) + '" stroke="' + B + '" stroke-width="4"/>' +
      dot(2, 2, R, 8) + dot(3, 2, R, 8) + dot(4, 2, R, 8) + dot(2, 4, B, 8) + dot(3, 4, B, 8) + dot(4, 4, B, 8) +
      ring(2, 2.33, B) + ring(4, 2.33, B) + ring(2, 3.67, R) + ring(4, 3.67, R) + ring(3, 2.83, B) + ring(3, 3.17, R) +
      ring(2, 0.5, '#FFD0D2') + ring(4, 0.5, '#FFD0D2') + ring(2, 5.5, '#D0E0FF') + ring(4, 5.5, '#D0E0FF') +
      '</g>' +
      (o.still ? '' : '<circle class="pulse" cx="' + p(3) + '" cy="' + p(2) + '" r="16" fill="none" stroke="#FFE07A" stroke-width="3"/>' +
        '<circle class="pulse" cx="' + p(3) + '" cy="' + p(4) + '" r="16" fill="none" stroke="#FF8A1F" stroke-width="3"/>') +
      (o.inner || '') + '</svg>';
  };

  /* ---------- saved form: one 144-character string of digits (0-9) per pen ---------- */
  function zeros() { var a = [], i; for (i = 0; i < G * G; i++) a.push(0); return a; }
  N.hmZeros = zeros;
  N.hmDecode = function (s) { var a = zeros(), i; s = s ? String(s) : ''; for (i = 0; i < G * G && i < s.length; i++) a[i] = N.num(s.charAt(i)); return a; };
  N.hmEncode = function (a) { var s = '', any = false, i, n; for (i = 0; i < G * G; i++) { n = Math.max(0, Math.min(9, a[i] || 0)); if (n) any = true; s += n; } return any ? s : ''; };
  N.hmLayers = function (e) { var L = {}; N.each(N.HM_COLORS, function (c) { L[c.k] = N.hmDecode(e[c.f]); }); return L; };
  N.hmHas = function (e) { return !!(e && (e.hmg || e.hmr || e.hmb)); };

  function cx(i) { return X0 + (i % G) * CELL; }
  function cy(i) { return X0 + Math.floor(i / G) * CELL; }
  /* Paint strength: while drawing, each pass makes a tile darker; on team maps it is scaled to the busiest tile. */
  function op(n, max) { return (max ? 0.14 + 0.62 * Math.min(1, n / max) : Math.min(0.78, 0.24 + 0.14 * n)).toFixed(2); }

  /* Read-only tiles for the War Room. L = { g: [...], r: [...], b: [...] }, show = { g: true, ... } */
  N.hmRects = function (L, max, show) {
    var h = '';
    N.each(N.HM_COLORS, function (c) {
      var a = L[c.k], i;
      if (!a || (show && !show[c.k])) return;
      for (i = 0; i < a.length; i++) if (a[i] > 0) h += '<rect x="' + cx(i).toFixed(1) + '" y="' + cy(i).toFixed(1) + '" width="' + CELL.toFixed(1) + '" height="' + CELL.toFixed(1) + '" fill="' + c.c + '" fill-opacity="' + op(a[i], max) + '"/>';
    });
    return h;
  };
  N.hmView = function (L, max, show, cls) { return N.arenaSvg({ cls: 'arena hm ' + (cls || ''), crop: true, still: true, grid: true, label: 'Where the robot played', inner: N.hmRects(L, max, show) }); };

  /* ---------- the drawing pad ----------
     box: an empty element. strokes: the caller's array (kept in the draft so the drawing survives a reload).
     Each stroke is { c: pen, p: [x, y, x, y, ...], cells: [tiles it entered, in order] }.
     onDone(L) runs after every stroke, undo and clear with the tile counts per pen. */
  N.HeatPad = function (box, strokes, onDone) {
    var pen = 'g', L, rects = {}, cur = null, curG = null, last = -1, svg, cells, pens;
    box.innerHTML = N.arenaSvg({ cls: 'arena hm draw', crop: true, still: true, grid: true, label: 'Drag over the tiles where the robot played',
      inner: '<g class="hm-cells"></g><g class="hm-pens" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>' });
    svg = box.getElementsByTagName('svg')[0];
    cells = svg.querySelector('.hm-cells'); pens = svg.querySelector('.hm-pens');

    function make(tag, attrs) { var el = document.createElementNS(NS, tag); for (var k in attrs) if (attrs.hasOwnProperty(k)) el.setAttribute(k, attrs[k]); return el; }
    function empty(el) { while (el.firstChild) el.removeChild(el.firstChild); }
    function count() { L = { g: zeros(), r: zeros(), b: zeros() }; N.each(strokes, function (s) { if (!L[s.c]) return; N.each(s.cells, function (i) { L[s.c][i]++; }); }); }
    function paintCell(k, i) {
      var id = k + i, r = rects[id], n = L[k][i];
      if (!n) { if (r) { cells.removeChild(r); delete rects[id]; } return; }
      if (!r) { r = make('rect', { x: cx(i), y: cy(i), width: CELL, height: CELL, fill: colorOf(k) }); cells.appendChild(r); rects[id] = r; }
      r.setAttribute('fill-opacity', op(n));
    }
    function pts(s) { var a = [], i; for (i = 0; i + 1 < s.p.length; i += 2) a.push(s.p[i] + ',' + s.p[i + 1]); if (a.length === 1) a.push(a[0]); return a.join(' '); }
    function strokeG(s) {
      var g = make('g', {});
      g.appendChild(make('polyline', { points: '', stroke: '#070B22', 'stroke-width': 7, 'stroke-opacity': '.55' }));
      g.appendChild(make('polyline', { points: '', stroke: colorOf(s.c), 'stroke-width': 3.6 }));
      pens.appendChild(g);
      return g;
    }
    function drawStroke(g, s) { var v = pts(s); g.childNodes[0].setAttribute('points', v); g.childNodes[1].setAttribute('points', v); }
    function paintAll() {
      empty(cells); empty(pens); rects = {}; count();
      N.each(N.HM_COLORS, function (c) { for (var i = 0; i < G * G; i++) if (L[c.k][i]) paintCell(c.k, i); });
      N.each(strokes, function (s) { drawStroke(strokeG(s), s); });
    }
    function at(ev) {
      var t = ev.touches ? (ev.touches[0] || ev.changedTouches[0]) : ev, b = svg.getBoundingClientRect();
      return [VB0 + (t.clientX - b.left) / b.width * VBW, VB0 + (t.clientY - b.top) / b.height * VBW];
    }
    function cellAt(x, y) { var c = Math.floor((x - X0) / CELL), r = Math.floor((y - X0) / CELL); return (c < 0 || r < 0 || c >= G || r >= G) ? -1 : r * G + c; }
    function visit(x, y) {
      var i = cellAt(x, y);
      if (i === last) return;
      last = i;
      if (i >= 0) { cur.cells.push(i); L[cur.c][i]++; paintCell(cur.c, i); }
    }
    function add(q) {
      var n = cur.p.length, x = Math.round(q[0]), y = Math.round(q[1]), d, steps, s, px, py;
      if (n) {
        px = cur.p[n - 2]; py = cur.p[n - 1]; d = Math.abs(px - x) + Math.abs(py - y);
        if (d < 3) return;
        steps = Math.ceil(d / 6);   // fill in the tiles between two far-apart touch points
        for (s = 1; s <= steps; s++) visit(px + (x - px) * s / steps, py + (y - py) * s / steps);
      } else visit(x, y);
      if (n < 1600) { cur.p.push(x, y); drawStroke(curG, cur); }
    }
    function start(ev) {
      if (ev.touches && ev.touches.length > 1) { end(); return; }   // a second finger: stop drawing
      if (ev.cancelable) ev.preventDefault();
      cur = { c: pen, p: [], cells: [] }; last = -1; strokes.push(cur); curG = strokeG(cur);
      add(at(ev));
    }
    function move(ev) { if (!cur) return; if (ev.cancelable) ev.preventDefault(); add(at(ev)); }
    function end() { if (!cur) return; cur = null; curG = null; last = -1; onDone(L); }

    var opt = false;
    try { var o = Object.defineProperty({}, 'passive', { get: function () { opt = { passive: false }; return false; } }); window.addEventListener('nrltest', null, o); window.removeEventListener('nrltest', null, o); } catch (e) { opt = false; }
    svg.addEventListener('touchstart', start, opt);
    svg.addEventListener('touchmove', move, opt);
    svg.addEventListener('touchend', end, false);
    svg.addEventListener('touchcancel', end, false);
    function mmove(ev) { move(ev); }
    function mup() { window.removeEventListener('mousemove', mmove, false); window.removeEventListener('mouseup', mup, false); end(); }
    svg.addEventListener('mousedown', function (ev) {
      if (ev.button !== 0) return;
      start(ev);
      window.addEventListener('mousemove', mmove, false);
      window.addEventListener('mouseup', mup, false);
    }, false);

    paintAll();
    return {
      setPen: function (k) { pen = k; },
      undo: function () { if (!strokes.length) return false; strokes.pop(); paintAll(); onDone(L); return true; },
      clear: function () { strokes.length = 0; paintAll(); onDone(L); }
    };
  };
})(window.NRL);
