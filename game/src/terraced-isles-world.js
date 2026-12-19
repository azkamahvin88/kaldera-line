'use strict';
/* The Terraced Isles: procedural heightfield with rice terraces,
   a turquoise caldera lake, coastal villages, three strips and one
   smoking volcano. Rendered as a depth-sorted quad mesh through the
   pinhole camera — no library, no textures, all colour bands. */
(function () {
  var STRIPS = [
    { id: 'kala', name: 'KALA COASTAL', x: 0, z: 0, elev: 14, len: 920, wid: 46, heading: 0 },
    { id: 'soro', name: 'SORO VILLAGE', x: -2300, z: -1900, elev: 34, len: 760, wid: 42, heading: 0 },
    { id: 'tera', name: 'TERA TERRACE', x: 2150, z: -1550, elev: 152, len: 820, wid: 44, heading: 0 }
  ];
  var VOLCANO = { x: 950, z: -3600, h: 880, r: 1500 };
  var LAKE = { x: -950, z: -2950, r: 980, elev: 186 };
  var VILLAGES = [
    { x: 330, z: 260, n: 46, name: 'Kala' }, { x: -420, z: -380, n: 30, name: 'Pesisir' },
    { x: -1980, z: -1650, n: 38, name: 'Soro' }, { x: 2480, z: -1250, n: 34, name: 'Tera' },
    { x: 620, z: -1750, n: 26, name: 'Sawah' }, { x: -1500, z: -700, n: 24, name: 'Muara' }
  ];
  // island bumps: [x, z, radius, height]
  var BUMPS = [
    [0, -300, 2100, 150], [1500, -1400, 1900, 330], [-1700, -1600, 1800, 260],
    [-600, -2900, 2100, 420], [2600, -300, 1500, 210], [-2600, -300, 1500, 170],
    [300, -4800, 2400, 300], [-2400, -4200, 1800, 260], [2800, -4200, 1900, 340],
    [900, 900, 1700, 90], [-1400, 800, 1500, 80]
  ];

  function hash(x, z) {
    var n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function smooth(a, b, t) { t = Math.max(0, Math.min(1, t)); return a + (b - a) * t * t * (3 - 2 * t); }

  function heightAt(x, z) {
    var h = -14;
    for (var i = 0; i < BUMPS.length; i++) {
      var b = BUMPS[i], dx = x - b[0], dz = z - b[1];
      var d2 = (dx * dx + dz * dz) / (b[2] * b[2]);
      if (d2 < 4) h += b[3] * Math.exp(-d2 * 1.55);
    }
    // volcano cone with a crater dip
    var vx = x - VOLCANO.x, vz = z - VOLCANO.z;
    var vd = Math.sqrt(vx * vx + vz * vz);
    if (vd < VOLCANO.r * 1.7) {
      var cone = VOLCANO.h * Math.max(0, 1 - vd / VOLCANO.r);
      cone = Math.pow(cone / VOLCANO.h, 1.25) * VOLCANO.h;
      if (vd < 260) cone -= (260 - vd) * 0.55; // crater bowl
      h = Math.max(h, cone + 60);
    }
    // caldera lake basin: flatten to lake level inside, rim around it
    var lx = x - LAKE.x, lz = z - LAKE.z;
    var ld = Math.sqrt(lx * lx + lz * lz);
    if (ld < LAKE.r * 1.45) {
      var rim = LAKE.elev + 150 * Math.exp(-Math.pow((ld - LAKE.r * 1.12) / 300, 2));
      h = Math.max(h, rim * smooth(0, 1, (LAKE.r * 1.45 - ld) / 500));
      if (ld < LAKE.r) h = smooth(h, LAKE.elev - 6, smooth(0, 1, (LAKE.r - ld) / 260));
    }
    // flatten strips + aprons
    for (var s = 0; s < STRIPS.length; s++) {
      var st = STRIPS[s];
      var ax = Math.abs(x - st.x), az = Math.abs(z - st.z);
      if (ax < 430 && az < st.len / 2 + 1250) {
        var t = smooth(0, 1, Math.min((430 - ax) / 330, (st.len / 2 + 1250 - az) / 760));
        var corridor = st.elev + Math.max(0, az - st.len / 2) * 0.035;
        h = smooth(h, corridor, Math.max(0, Math.min(1, t)));
      }
    }
    return h;
  }

  function isWater(x, z, h) {
    var lx = x - LAKE.x, lz = z - LAKE.z;
    if (lx * lx + lz * lz < LAKE.r * LAKE.r * 0.92) return 'lake';
    return h < 2 ? 'sea' : null;
  }

  function groundColor(x, z, h, t) {
    var water = isWater(x, z, h);
    if (water === 'lake') return ((x + z) % 300 < 150) ? '#18b8c4' : '#12a5b8';
    if (water === 'sea') {
      var sparkle = hash(Math.floor(x / 160), Math.floor(z / 160) + Math.floor(t * 0.7));
      return sparkle > 0.86 ? '#3ec6d8' : (h < -9 ? '#0e7ea6' : '#1599b8');
    }
    if (h < 9) return '#e8d29a';                       // sand
    var vd = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    if (vd < 620) return h > 640 ? '#4a423c' : '#6b5d50';       // ash rock
    if (vd < 1050 && hash(Math.floor(x / 200), Math.floor(z / 200)) > 0.45) return '#8a7a63';
    if (h > 520) return '#5d6b52';
    // rice terraces: alternating green bands stepped by height,
    // with flooded paddy mirrors sprinkled by cell hash
    var band = Math.floor(h / 13) % 2;
    var cell = hash(Math.floor(x / 150), Math.floor(z / 150));
    if (h > 26 && h < 330 && cell > 0.80) return '#63c7b2';     // flooded paddy
    if (h > 26 && h < 330 && cell > 0.68) return '#a8d94e';     // young rice
    return band ? '#2f9e44' : '#46b84f';
  }

  function stripAt(x, z) {
    for (var i = 0; i < STRIPS.length; i++) {
      var s = STRIPS[i];
      if (Math.abs(x - s.x) <= s.wid / 2 && Math.abs(z - s.z) <= s.len / 2) return s;
    }
    return null;
  }

  /* ---- drawing ---------------------------------------------------- */
  function drawSky(ctx, W, H, cam, dayFrac) {
    // dayFrac 0=dawn 0.5=noon 1=dusk; keep sky a thin bright band
    var top = dayFrac > 0.82 ? '#3a4a7a' : '#4fb3dd';
    var mid = dayFrac > 0.82 ? '#e8845a' : '#aee6f2';
    var g = ctx.createLinearGradient(0, 0, 0, Math.max(60, cam.horizonY + 90));
    g.addColorStop(0, top); g.addColorStop(0.75, mid); g.addColorStop(1, '#fdf3d8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var gg = ctx.createLinearGradient(0, Math.max(0, cam.horizonY), 0, H);
    gg.addColorStop(0, '#7fc98a'); gg.addColorStop(0.35, '#2f9e44'); gg.addColorStop(1, '#1c6b34');
    ctx.fillStyle = gg;
    ctx.fillRect(0, Math.max(0, cam.horizonY + 26), W, H);
    // sun disc low over the caldera
    var sunX = W * (0.72 - dayFrac * 0.3), sunY = Math.max(38, cam.horizonY - 130 + dayFrac * 90);
    ctx.fillStyle = 'rgba(255,236,170,0.9)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,110,0.35)';
    ctx.beginPath(); ctx.arc(sunX, sunY, 58, 0, Math.PI * 2); ctx.fill();
  }

  function drawTerrain(ctx, cam, t) {
    var step = 118, R = 4600;
    var gx0 = Math.floor((cam.x - R) / step), gx1 = Math.ceil((cam.x + R) / step);
    var gz0 = Math.floor((cam.z - R) / step), gz1 = Math.ceil((cam.z + R) / step);
    var quads = [];
    // cache projected grid points
    var pts = {};
    function P(gx, gz) {
      var k = gx + ',' + gz;
      if (!(k in pts)) {
        var x = gx * step, z = gz * step;
        var h = heightAt(x, z);
        var water = isWater(x, z, h);
        var y = water === 'lake' ? LAKE.elev : (water === 'sea' ? 0 : h);
        pts[k] = { p: cam.project(x, y, z), x: x, z: z, h: h, y: y };
      }
      return pts[k];
    }
    for (var gz = gz0; gz < gz1; gz++) {
      for (var gx = gx0; gx < gx1; gx++) {
        var a = P(gx, gz), b = P(gx + 1, gz), c = P(gx + 1, gz + 1), d = P(gx, gz + 1);
        if (!a.p || !b.p || !c.p || !d.p) continue;
        var depth = (a.p.z + c.p.z) / 2;
        if (depth > 6200) continue;
        // skip quads entirely off-screen
        var minX = Math.min(a.p.x, b.p.x, c.p.x, d.p.x), maxX = Math.max(a.p.x, b.p.x, c.p.x, d.p.x);
        var minY = Math.min(a.p.y, b.p.y, c.p.y, d.p.y), maxY = Math.max(a.p.y, b.p.y, c.p.y, d.p.y);
        if (maxX < -80 || minX > cam.W + 80 || maxY < -40 || minY > cam.H + 80) continue;
        quads.push({ a: a, b: b, c: c, d: d, depth: depth });
      }
    }
    quads.sort(function (p, q) { return q.depth - p.depth; });
    for (var i = 0; i < quads.length; i++) {
      var q = quads[i];
      var mx = (q.a.x + q.c.x) / 2, mz = (q.a.z + q.c.z) / 2;
      var mh = (q.a.h + q.b.h + q.c.h + q.d.h) / 4;
      ctx.fillStyle = groundColor(mx, mz, mh, t);
      ctx.beginPath();
      ctx.moveTo(q.a.p.x, q.a.p.y); ctx.lineTo(q.b.p.x, q.b.p.y);
      ctx.lineTo(q.c.p.x, q.c.p.y); ctx.lineTo(q.d.p.x, q.d.p.y);
      ctx.closePath(); ctx.fill();
      // terrace riser line on the downhill edge of each band
      if (mh > 26 && mh < 340 && q.depth < 3200) {
        ctx.strokeStyle = 'rgba(20,80,30,0.35)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(q.d.p.x, q.d.p.y); ctx.lineTo(q.c.p.x, q.c.p.y); ctx.stroke();
      }
    }
  }

  function drawStrip(ctx, cam, s, t, active) {
    var hw = s.wid / 2, hl = s.len / 2, y = s.elev + 0.6;
    // drawn in segments: corners behind the camera must not kill the strip
    for (var seg = 0; seg < 14; seg++) {
      var za = s.z - hl + seg * s.len / 14, zb = s.z - hl + (seg + 1) * s.len / 14;
      var corners = [[s.x - hw, za], [s.x + hw, za], [s.x + hw, zb], [s.x - hw, zb]]
        .map(function (c) { return cam.project(c[0], y, c[1]); });
      if (corners.some(function (p) { return !p; })) continue;
      ctx.beginPath();
      corners.forEach(function (p, i) { i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); });
      ctx.closePath();
      ctx.fillStyle = seg % 2 ? '#45433e' : '#4c4a44'; ctx.fill();
      ctx.strokeStyle = active ? 'rgba(255,210,62,0.8)' : 'rgba(242,234,210,0.75)';
      ctx.lineWidth = 2.4; ctx.stroke();
    }
    // centreline dashes + threshold bars
    ctx.fillStyle = '#ffffff';
    for (var d = -hl + 60; d < hl - 40; d += 110) {
      var p1 = cam.project(s.x - 2.2, y, s.z + d), p2 = cam.project(s.x + 2.2, y, s.z + d + 52);
      if (p1 && p2) ctx.fillRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y),
        Math.max(2, Math.abs(p2.x - p1.x)), Math.max(2, Math.abs(p2.y - p1.y)));
    }
    for (var bI = -3; bI <= 3; bI++) {
      var bp = cam.project(s.x + bI * 6, y, s.z + hl - 26);
      if (bp) ctx.fillRect(bp.x - bp.s * 2, bp.y - bp.s * 8, Math.max(2, bp.s * 4), Math.max(3, bp.s * 16));
    }
    // edge lights
    for (var e = -hl; e <= hl; e += 115) {
      [-hw - 4, hw + 4].forEach(function (off) {
        var lp = cam.project(s.x + off, y + 1, s.z + e);
        if (lp) {
          ctx.fillStyle = active && Math.floor(t * 2 + e) % 2 ? '#ffe66e' : '#fff6c9';
          ctx.beginPath(); ctx.arc(lp.x, lp.y, Math.max(1.6, lp.s * 1.5), 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    // name board
    var np = cam.project(s.x + hw + 60, y + 6, s.z + hl - 60);
    if (np && np.z < 2600) {
      ctx.font = '900 ' + Math.max(11, Math.min(21, np.s * 20)) + 'px Arial';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(10,26,20,0.75)';
      var w = ctx.measureText(s.name).width;
      ctx.fillRect(np.x - 6, np.y - Math.max(14, np.s * 30), w + 12, Math.max(18, np.s * 36));
      ctx.fillStyle = '#ffd23e'; ctx.fillText(s.name, np.x, np.y);
    }
    drawWindsock(ctx, cam, s.x + hw + 34, y, s.z + hl - 120, t);
    drawPapi(ctx, cam, s);
  }

  function drawWindsock(ctx, cam, x, y, z, t) {
    var base = cam.project(x, y, z), top = cam.project(x, y + 11, z);
    if (!base || !top) return;
    ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = Math.max(1.5, top.s * 1.6);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    var flap = Math.sin(t * 6 + x) * 0.18;
    var len = Math.max(10, top.s * 17);
    for (var i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#ff7a1a';
      var x0 = top.x + i * len / 4, y0 = top.y + flap * i * 4 + i * 1.6;
      var hh = Math.max(3, top.s * (5.5 - i * 0.9));
      ctx.beginPath();
      ctx.moveTo(x0, y0 - hh / 2); ctx.lineTo(x0 + len / 4, y0 + flap * 4 - hh / 2 + 1.6);
      ctx.lineTo(x0 + len / 4, y0 + flap * 4 + hh / 2 + 1.6); ctx.lineTo(x0, y0 + hh / 2);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawPapi(ctx, cam, s) {
    // 4 PAPI boxes left of threshold: 2 white / 2 red = on glidepath
    for (var i = 0; i < 4; i++) {
      var p = cam.project(s.x - s.wid / 2 - 16 - i * 9, s.elev + 2.5, s.z + s.len / 2 - 90);
      if (!p) continue;
      var sz = Math.max(3, p.s * 5);
      ctx.fillStyle = '#222'; ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff2e2e';
      ctx.beginPath(); ctx.arc(p.x, p.y, sz * 0.34, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawVillages(ctx, cam, t) {
    var items = [];
    VILLAGES.forEach(function (v) {
      for (var i = 0; i < v.n; i++) {
        var hx = v.x + (hash(v.x + i * 3, v.z) - 0.5) * 560;
        var hz = v.z + (hash(v.x, v.z + i * 7) - 0.5) * 560;
        var hh = heightAt(hx, hz);
        if (hh < 4) continue;
        var p = cam.project(hx, hh, hz);
        if (p && p.z < 3400) items.push({ p: p, i: i, hx: hx, hz: hz, hh: hh });
      }
    });
    items.sort(function (a, b) { return b.p.z - a.p.z; });
    items.forEach(function (it) {
      var p = it.p, w = Math.max(3, p.s * 13), hgt = Math.max(3, p.s * 8.5);
      var wall = ['#fdf6e3', '#ffe3b3', '#d9ecff', '#ffd9d2'][it.i % 4];
      var roof = ['#c0392b', '#8a4b2a', '#38618c', '#b3541e'][it.i % 4];
      ctx.fillStyle = wall; ctx.fillRect(p.x - w / 2, p.y - hgt, w, hgt);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(p.x - w * 0.62, p.y - hgt); ctx.lineTo(p.x, p.y - hgt * 1.75);
      ctx.lineTo(p.x + w * 0.62, p.y - hgt); ctx.closePath(); ctx.fill();
      if (p.z < 1500) { // lit windows at dusk / always a warm dot
        ctx.fillStyle = '#ffd76e';
        ctx.fillRect(p.x - w * 0.22, p.y - hgt * 0.62, Math.max(1.5, w * 0.16), Math.max(1.5, hgt * 0.3));
      }
    });
    // palm / tree cones scattered on the lowlands
    for (var i = 0; i < 130; i++) {
      var tx = (hash(i * 13, 7) - 0.5) * 7200, tz = -hash(3, i * 17) * 5600 + 900;
      var th = heightAt(tx, tz);
      if (th < 6 || th > 380) continue;
      var tp = cam.project(tx, th, tz);
      if (!tp || tp.z > 3000) continue;
      var tw = Math.max(2.5, tp.s * 13), thh = Math.max(4, tp.s * 24);
      ctx.fillStyle = '#1e7a34';
      ctx.beginPath();
      ctx.moveTo(tp.x - tw / 2, tp.y); ctx.lineTo(tp.x, tp.y - thh); ctx.lineTo(tp.x + tw / 2, tp.y);
      ctx.closePath(); ctx.fill();
    }
  }

  function drawVolcanoGlow(ctx, cam, t) {
    var crater = cam.project(VOLCANO.x, VOLCANO.h + 62, VOLCANO.z);
    if (!crater) return;
    var r = Math.max(6, crater.s * 130);
    var pulse = 0.75 + Math.sin(t * 2.2) * 0.25;
    var g = ctx.createRadialGradient(crater.x, crater.y, 0, crater.x, crater.y, r * 2.4);
    g.addColorStop(0, 'rgba(255,120,20,' + (0.85 * pulse) + ')');
    g.addColorStop(0.4, 'rgba(255,70,10,' + (0.4 * pulse) + ')');
    g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(crater.x, crater.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb03a';
    ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r * 0.72, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawRing(ctx, cam, ring, t, isNext, done) {
    var p = cam.project(ring.x, ring.y, ring.z);
    if (!p) return;
    var r = ring.r * p.s;
    if (r < 4) r = 4;
    // support glow disc
    ctx.fillStyle = done ? 'rgba(90,220,120,0.16)' : (isNext ? 'rgba(255,210,62,0.20)' : 'rgba(255,255,255,0.10)');
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.13);
    ctx.strokeStyle = done ? '#57d977' : (isNext ? '#ffd23e' : 'rgba(240,244,246,0.85)');
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, r * 0.045);
    ctx.strokeStyle = isNext ? '#fff3b0' : 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.stroke();
    // rotating chevrons on the next gate
    if (isNext) {
      for (var i = 0; i < 4; i++) {
        var a = t * 1.6 + i * Math.PI / 2;
        var cxp = p.x + Math.cos(a) * r, cyp = p.y + Math.sin(a) * r;
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath(); ctx.arc(cxp, cyp, Math.max(3, r * 0.09), 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = '900 ' + Math.max(13, Math.min(40, r * 0.42)) + 'px Arial';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#173f5f';
      ctx.fillText(String(ring.n), p.x + 2, p.y + Math.max(5, r * 0.15) + 2);
      ctx.fillStyle = '#ffd23e';
      ctx.fillText(String(ring.n), p.x, p.y + Math.max(5, r * 0.15));
    }
  }

  function drawDropTarget(ctx, cam, target, t) {
    var p = cam.project(target.x, heightAt(target.x, target.z) + 1, target.z);
    if (!p) return;
    var r = Math.max(8, 90 * p.s);
    ctx.strokeStyle = '#ff2e63'; ctx.lineWidth = Math.max(3, r * 0.08);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r * 0.55, r * 0.23, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '900 ' + Math.max(12, Math.min(28, r * 0.4)) + 'px Arial';
    ctx.textAlign = 'center'; ctx.fillStyle = '#ff2e63';
    ctx.fillText('DROP', p.x, p.y - r * 0.55 - 4 + Math.sin(t * 3) * 3);
  }

  KL.World = {
    STRIPS: STRIPS, VOLCANO: VOLCANO, LAKE: LAKE, VILLAGES: VILLAGES,
    heightAt: heightAt, isWater: isWater, stripAt: stripAt, hash: hash,
    drawSky: drawSky, drawTerrain: drawTerrain, drawStrip: drawStrip,
    drawVillages: drawVillages, drawVolcanoGlow: drawVolcanoGlow,
    drawRing: drawRing, drawDropTarget: drawDropTarget
  };
})();
