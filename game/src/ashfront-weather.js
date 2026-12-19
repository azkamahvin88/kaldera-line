'use strict';
/* Weather: the ash plume off the volcano, the moving ash front that
   closes strips on a countdown, crosswind + gusts, drifting cloud. */
(function () {
  function makeWeather(sortie) {
    return {
      windDir: sortie.windDir, windSpeed: sortie.windSpeed,
      gustPhase: Math.random() * 10,
      plume: [], ashFrontZ: -5200, ashSpeed: sortie.ashSpeed || 9,
      fieldClosesIn: sortie.ashTimer || 240, ashActive: !!sortie.ashTimer,
      clouds: []
    };
  }
  function initClouds(w) {
    w.clouds = [];
    for (var i = 0; i < 26; i++) {
      w.clouds.push({
        x: (KL.World.hash(i, 31) - 0.5) * 9000,
        y: 760 + KL.World.hash(i, 47) * 420,
        z: -KL.World.hash(i, 59) * 7000 + 1200,
        r: 190 + KL.World.hash(i, 71) * 320
      });
    }
  }
  function gustAt(w, t) {
    return Math.sin(t * 0.9 + w.gustPhase) * 4.5 + Math.sin(t * 2.7 + w.gustPhase * 2) * 2.4;
  }
  function update(w, dt, t, plane) {
    // plume particles rise from the crater and drift with the wind
    var V = KL.World.VOLCANO;
    if (w.plume.length < 240) {
      for (var i = 0; i < 3; i++) {
        w.plume.push({
          x: V.x + (Math.random() - 0.5) * 260, y: V.h + 90,
          z: V.z + (Math.random() - 0.5) * 260,
          vx: -14 - Math.random() * 16, vy: 26 + Math.random() * 30,
          vz: 10 + Math.random() * 14, life: 0, max: 16 + Math.random() * 14,
          r: 60 + Math.random() * 90
        });
      }
    }
    for (var j = w.plume.length - 1; j >= 0; j--) {
      var p = w.plume[j];
      p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt * (1 - p.life / p.max * 0.6);
      p.z += p.vz * dt; p.r += dt * 16;
      if (p.life > p.max) w.plume.splice(j, 1);
    }
    // ash front marches south, closing strips as it passes them
    if (w.ashActive) {
      w.fieldClosesIn = Math.max(0, w.fieldClosesIn - dt);
      w.ashFrontZ += w.ashSpeed * dt;
    }
    // clouds drift slowly east
    w.clouds.forEach(function (c) { c.x += dt * 6; if (c.x > 5200) c.x = -5200; });
    return gustAt(w, t);
  }
  function inPlume(w, plane) {
    var V = KL.World.VOLCANO;
    var d = Math.hypot(plane.x - (V.x - 420), plane.z - (V.z + 320));
    return plane.y > 420 && d < 1150;
  }
  function stripClosed(w, strip) {
    return w.ashActive && w.ashFrontZ > strip.z + strip.len / 2;
  }
  function drawPlume(ctx, cam, w, t) {
    var items = [];
    w.plume.forEach(function (p) {
      var pr = cam.project(p.x, p.y, p.z);
      if (pr && pr.z < 7000) items.push({ pr: pr, p: p });
    });
    items.sort(function (a, b) { return b.pr.z - a.pr.z; });
    items.forEach(function (it) {
      var r = Math.max(6, it.p.r * it.pr.s);
      var a = 0.52 * (1 - it.p.life / it.p.max) + 0.14;
      var g = ctx.createRadialGradient(it.pr.x, it.pr.y, 0, it.pr.x, it.pr.y, r);
      g.addColorStop(0, 'rgba(74,70,72,' + a + ')');
      g.addColorStop(0.65, 'rgba(96,92,96,' + (a * 0.7) + ')');
      g.addColorStop(1, 'rgba(110,106,110,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(it.pr.x, it.pr.y, r, 0, Math.PI * 2); ctx.fill();
    });
    // ash front wall: a translucent grey curtain across the isles
    if (w.ashActive) {
      for (var x = -3600; x <= 3600; x += 420) {
        var base = cam.project(x, 60, w.ashFrontZ);
        var top = cam.project(x, 980, w.ashFrontZ);
        if (!base || !top) continue;
        var wdt = Math.max(30, 460 * base.s);
        var gg = ctx.createLinearGradient(0, top.y, 0, base.y);
        gg.addColorStop(0, 'rgba(70,66,70,0.05)');
        gg.addColorStop(1, 'rgba(70,66,70,0.42)');
        ctx.fillStyle = gg;
        ctx.fillRect(base.x - wdt / 2, top.y, wdt, base.y - top.y);
      }
    }
  }
  function drawClouds(ctx, cam, w) {
    w.clouds.forEach(function (c) {
      var p = cam.project(c.x, c.y, c.z);
      if (!p || p.z > 7500) return;
      var r = c.r * p.s;
      if (r < 8) return;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      [[0, 0, 1], [-0.55, 0.14, 0.68], [0.55, 0.12, 0.74], [0.1, -0.24, 0.6]].forEach(function (o) {
        ctx.beginPath();
        ctx.ellipse(p.x + o[0] * r, p.y + o[1] * r * 0.4, r * o[2], r * 0.34 * o[2], 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(190,220,235,0.55)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + r * 0.2, r * 0.92, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
    });
  }
  KL.Weather = {
    makeWeather: makeWeather, initClouds: initClouds, update: update,
    gustAt: gustAt, inPlume: inPlume, stripClosed: stripClosed,
    drawPlume: drawPlume, drawClouds: drawClouds
  };
})();
