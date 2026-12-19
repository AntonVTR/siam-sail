/* SIAM Skiff hull — wire model on a transparent canvas.
 *
 * No backdrop: the canvas is cleared, never filled, so the page's own
 * background (paper or tint band, light or dark) shows straight through.
 * Geometry is assets/boat-wire.json — the same jittered CAD outlines the
 * CNC kit viewer serves: one closed line per flat panel, outer contour
 * only (no holes, no second skin, no thickness). No dependencies.
 *
 * Until the first frame is drawn (and for good, if the view cannot run:
 * no JS, no canvas, geometry unreachable) the static SVG picture from
 * assets/style.css — wire-light.svg / wire-dark.svg — is what the visitor
 * sees; this script only adds .is-3d to the frame once it has drawn.
 */
(function () {
  var canvas = document.getElementById("wireCanvas");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var dataUrl = (document.currentScript && document.currentScript.src || "")
    .replace(/wire\.js(?:\?.*)?$/, "boat-wire.json") || "assets/boat-wire.json";

  var parts = [], centre = [0, 0, 0];
  var yaw = Math.atan2(3.8, 3.6);          // same start angle as the kit viewer
  var pitch = 0.42;
  var w = 0, h = 0, dpr = 1, dragging = false, px = 0, py = 0;

  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; };
  var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
  var cross = function (a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]];
  };
  var norm = function (a) {
    var m = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / m, a[1] / m, a[2] / m];
  };

  function isDark() {
    var t = document.documentElement.getAttribute("data-theme");
    return t === "dark" ||
      (!t && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }

  var radius = 1;

  function measure() {
    var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      for (var j = 0; j < p.length; j += 3) {
        for (var k = 0; k < 3; k++) {
          if (p[j + k] < mn[k]) mn[k] = p[j + k];
          if (p[j + k] > mx[k]) mx[k] = p[j + k];
        }
      }
    }
    var sq = 0;
    for (var k = 0; k < 3; k++) {
      centre[k] = (mn[k] + mx[k]) / 2;
      var half = (mx[k] - mn[k]) / 2;
      sq += half * half;
    }
    radius = Math.sqrt(sq) || 1;          // bounding-sphere safety net
  }

  function resize() {
    var r = canvas.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    draw();
  }

  function draw() {
    if (!parts.length || !w || !h) return;
    var vfov = 45 * Math.PI / 180;
    var tanV = Math.tan(vfov / 2);

    // view basis: eye orbits the model centre at yaw/pitch, Z is up
    var cp = Math.cos(pitch), sp = Math.sin(pitch);
    var dir = [cp * Math.cos(yaw), cp * Math.sin(yaw), sp];
    var f = [-dir[0], -dir[1], -dir[2]];              // centre - eye, unit
    var rt = norm(cross(f, [0, 0, 1]));
    var up = cross(rt, f);
    var focal = (h / 2) / tanV;
    var i, j;

    // project every panel at a given distance; also returns the screen box,
    // because perspective makes the near end of a 4.4 m hull grow fast
    function project(d) {
      var eye = [centre[0] + dir[0] * d, centre[1] + dir[1] * d,
                 centre[2] + dir[2] * d];
      var list = [], zmin = Infinity, zmax = -Infinity;
      var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (var a = 0; a < parts.length; a++) {
        var q = parts[a], n = q.length / 3;
        var sx = new Float64Array(n), sy = new Float64Array(n);
        var zs = new Float64Array(n), zsum = 0, behind = false;
        for (var b = 0; b < n; b++) {
          var u = sub([q[3 * b], q[3 * b + 1], q[3 * b + 2]], eye);
          var z = dot(u, f);
          if (z <= 0.05) { behind = true; break; }
          zs[b] = z; zsum += z;
          sx[b] = w / 2 + dot(u, rt) * focal / z;
          sy[b] = h / 2 - dot(u, up) * focal / z;
          if (sx[b] < x0) x0 = sx[b];
          if (sx[b] > x1) x1 = sx[b];
          if (sy[b] < y0) y0 = sy[b];
          if (sy[b] > y1) y1 = sy[b];
        }
        if (behind) return null;                      // eye inside the hull
        var zm = zsum / n;
        if (zm < zmin) zmin = zm;
        if (zm > zmax) zmax = zm;
        list.push({ sx: sx, sy: sy, zs: zs, z: zm, n: n });
      }
      return { list: list, zmin: zmin, zmax: zmax, bw: x1 - x0, bh: y1 - y0,
               x0: x0, x1: x1, y0: y0, y1: y1 };
    }

    // Bisect the camera distance: the projected box shrinks monotonically as
    // the eye pulls back, so the smallest distance that fits the frame (with
    // margin) is found exactly — a plain multiplier oscillates on a hull this
    // long, whose near end is twice as close as its centre.
    var availW = w * 0.9, availH = h * 0.9;
    var lo = radius * 1.02, hi = radius * 8, res = null;
    for (var pass = 0; pass < 22; pass++) {
      var mid = (lo + hi) / 2;
      var pr = project(mid);
      if (!pr) { lo = mid; continue; }               // eye inside the hull
      if (pr.bw <= availW && pr.bh <= availH) { hi = mid; res = pr; }
      else lo = mid;
    }
    if (!res) res = project(hi);
    if (!res) return;
    var list = res.list;
    // the silhouette is not symmetric about the look-at point — perspective
    // magnifies the near end — so re-centre the projected box in the frame
    var dx = w / 2 - (res.x0 + res.x1) / 2;
    var dy = h / 2 - (res.y0 + res.y1) / 2;
    for (i = 0; i < list.length; i++) {
      var q = list[i];
      for (j = 0; j < q.n; j++) { q.sx[j] += dx; q.sy[j] += dy; }
    }
    list.sort(function (a, b) { return b.z - a.z; });   // far panels first

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);                          // transparent, no fill
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = isDark() ? "#e9edf3" : "#14324f";
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      var t = res.zmax > res.zmin ? (it.z - res.zmin) / (res.zmax - res.zmin) : 0;
      ctx.globalAlpha = 1 - 0.5 * t;                // near panels solid, far faded
      ctx.beginPath();
      ctx.moveTo(it.sx[0], it.sy[0]);
      for (j = 1; j < it.n; j++) ctx.lineTo(it.sx[j], it.sy[j]);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  canvas.addEventListener("pointerdown", function (e) {
    dragging = true; px = e.clientX; py = e.clientY;
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    yaw += (e.clientX - px) * 0.008;
    pitch = Math.max(-0.2, Math.min(1.25, pitch + (e.clientY - py) * 0.006));
    px = e.clientX; py = e.clientY;
    draw();
  });
  ["pointerup", "pointercancel"].forEach(function (t) {
    canvas.addEventListener(t, function () { dragging = false; });
  });

  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize", resize);
  new MutationObserver(draw).observe(document.documentElement,
    { attributes: true, attributeFilter: ["data-theme"] });

  fetch(dataUrl)
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      parts = (d && d.parts) || [];
      if (!parts.length) throw new Error("no panels");
      measure();
      resize();                    // first frame drawn — swap the picture out
      document.getElementById("wire").classList.add("is-3d");
    })
    .catch(function () { /* keep the static wire picture */ });
})();
