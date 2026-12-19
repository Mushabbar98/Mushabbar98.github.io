// MHN.ENG — small, dependency-free SVG charts with hover tooltips.
// Markup: <figure class="mx-chart" data-chart='{...spec...}' data-source="id-of-json-script">
//   spec: { x, y, xLabel, yLabel, xUnit, fit:{pts:[[x,y]..], label}, zero:true,
//           mark:{x, text}, tip:[[key,label,digits]...], pathByX:true }
(function () {
  if (window.__mhnCharts) return;
  window.__mhnCharts = true;
  var NS = 'http://www.w3.org/2000/svg';

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceStep(span, n) {
    var raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / mag;
    return (r < 1.5 ? 1 : r < 3 ? 2 : r < 7 ? 5 : 10) * mag;
  }
  function ticks(min, max, n) {
    var st = niceStep(max - min, n), a = Math.floor(min / st) * st, b = Math.ceil(max / st) * st, out = [];
    for (var v = a; v <= b + st * 1e-6; v += st) out.push(+v.toFixed(10));
    return out;
  }
  function fmt(v, d) {
    if (d == null) d = Math.abs(v) < 0.1 ? 3 : Math.abs(v) < 10 ? 2 : 1;
    return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  }

  function render(fig) {
    var spec = JSON.parse(fig.getAttribute('data-chart'));
    var rows = JSON.parse(document.getElementById(fig.getAttribute('data-source')).textContent);
    var pts = rows.map(function (r) { return { x: r[spec.x], y: r[spec.y], r: r }; });
    var host = fig.querySelector('.mx-chart__plot');
    host.innerHTML = '';
    var W = 640, H = 380, m = { l: 64, r: 24, t: 20, b: 52 };
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    if (spec.fit) spec.fit.pts.forEach(function (q) { xs.push(q[0]); ys.push(q[1]); });
    if (spec.zero) ys.push(0);
    var xt = ticks(Math.min.apply(0, xs), Math.max.apply(0, xs), 6), yt = ticks(Math.min.apply(0, ys), Math.max.apply(0, ys), 5);
    var x0 = xt[0], x1 = xt[xt.length - 1], y0 = yt[0], y1 = yt[yt.length - 1];
    function X(v) { return m.l + (v - x0) / (x1 - x0) * (W - m.l - m.r); }
    function Y(v) { return H - m.b - (v - y0) / (y1 - y0) * (H - m.t - m.b); }

    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': fig.getAttribute('aria-label') || '' }, host);
    var g = el('g', { 'class': 'mxc-grid' }, svg);
    yt.forEach(function (v) {
      el('line', { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, g);
      var t = el('text', { x: m.l - 10, y: Y(v) + 4, 'text-anchor': 'end', 'class': 'mxc-tick' }, svg); t.textContent = fmt(v, spec.yDigits);
    });
    xt.forEach(function (v) {
      var t = el('text', { x: X(v), y: H - m.b + 20, 'text-anchor': 'middle', 'class': 'mxc-tick' }, svg); t.textContent = fmt(v, spec.xDigits);
    });
    el('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, 'class': 'mxc-axis' }, svg);
    el('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, 'class': 'mxc-axis' }, svg);
    if (spec.zero && y0 < 0 && y1 > 0) el('line', { x1: m.l, x2: W - m.r, y1: Y(0), y2: Y(0), 'class': 'mxc-zero' }, svg);
    var xl = el('text', { x: (m.l + W - m.r) / 2, y: H - 10, 'text-anchor': 'middle', 'class': 'mxc-label' }, svg); xl.textContent = spec.xLabel;
    var yl = el('text', { x: 16, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', 'class': 'mxc-label', transform: 'rotate(-90 16 ' + (m.t + H - m.b) / 2 + ')' }, svg); yl.textContent = spec.yLabel;

    if (spec.fit) {
      var d = spec.fit.pts.map(function (q, i) { return (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + Y(q[1]).toFixed(1); }).join('');
      el('path', { d: d, 'class': 'mxc-fit' }, svg);
      var last = spec.fit.pts[spec.fit.labelAt == null ? spec.fit.pts.length - 1 : spec.fit.labelAt];
      if (spec.fit.label) { var ft = el('text', { x: X(last[0]) + (spec.fit.dx || 0), y: Y(last[1]) + (spec.fit.dy || -8), 'text-anchor': spec.fit.anchor || 'end', 'class': 'mxc-note' }, svg);
      ft.textContent = spec.fit.label; }
    }
    var sorted = pts.slice();
    if (spec.pathByX !== false) sorted.sort(function (a, b) { return a.x - b.x; });
    el('path', { d: sorted.map(function (p, i) { return (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1); }).join(''), 'class': 'mxc-line' }, svg);
    var dots = pts.map(function (p) { return el('circle', { cx: X(p.x), cy: Y(p.y), r: 4.5, 'class': 'mxc-dot' }, svg); });
    if (spec.mark) {
      var mp = pts.filter(function (p) { return p.x === spec.mark.x; })[0];
      if (mp) {
        var mt = el('text', { x: X(mp.x) + (spec.mark.dx || 0), y: Y(mp.y) + (spec.mark.dy || -14), 'text-anchor': spec.mark.anchor || 'middle', 'class': 'mxc-mark' }, svg);
        mt.textContent = spec.mark.text;
      }
    }

    // hover layer
    var cross = el('line', { y1: m.t, y2: H - m.b, 'class': 'mxc-cross', visibility: 'hidden' }, svg);
    var tip = fig.querySelector('.mx-chart__tip');
    var hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    function show(evt) {
      var b = svg.getBoundingClientRect(), sx = (evt.clientX - b.left) * W / b.width, sy = (evt.clientY - b.top) * H / b.height;
      var best = 0, bd = 1e9;
      pts.forEach(function (p, i) {
        var dd = spec.nearest === 'xy' ? Math.hypot(X(p.x) - sx, Y(p.y) - sy) : Math.abs(X(p.x) - sx);
        if (dd < bd) { bd = dd; best = i; }
      });
      var p = pts[best];
      dots.forEach(function (c, i) { c.setAttribute('r', i === best ? 6.5 : 4.5); });
      cross.setAttribute('x1', X(p.x)); cross.setAttribute('x2', X(p.x)); cross.setAttribute('visibility', 'visible');
      tip.innerHTML = spec.tip.map(function (t) {
        return '<span><b>' + t[1] + '</b> ' + fmt(p.r[t[0]], t[2]) + (t[3] || '') + '</span>';
      }).join('');
      tip.hidden = false;
      var px = X(p.x) / W * b.width, py = Y(p.y) / H * b.height;
      tip.style.left = Math.min(Math.max(px, 70), b.width - 70) + 'px';
      tip.style.top = Math.max(py - 12, 0) + 'px';
    }
    function hide() { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); dots.forEach(function (c) { c.setAttribute('r', 4.5); }); }
    hit.addEventListener('pointermove', show);
    hit.addEventListener('pointerdown', show);
    hit.addEventListener('pointerleave', hide);
  }

  function init() {
    document.querySelectorAll('.mx-chart[data-chart]').forEach(function (f) {
      if (f.__done) return; f.__done = true;
      try { render(f); } catch (e) { if (window.console) console.error(e); }
    });
  }
  if (document.readyState !== 'loading') init();
  document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('load', init);
})();
