'use strict';
/* The dense HUD the thumbnail is judged on: heading tape, giant
   speed / altitude, mission checklist with ticks + points, minimap
   with the ash front, fuel + per-surface damage, wind readout. */
(function () {
  var RR = function (ctx, x, y, w, h, r) { KL.Aircraft.roundRect(ctx, x, y, w, h, r); };
  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(8,24,32,' + (alpha || 0.78) + ')';
    RR(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(159,216,232,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  function text(ctx, str, x, y, size, color, align, weight) {
    ctx.font = (weight || 900) + ' ' + size + 'px Arial, sans-serif';
    ctx.textAlign = align || 'left'; ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function headingTape(ctx, cx, y, heading, w) {
    panel(ctx, cx - w / 2, y, w, 44, 0.72);
    ctx.save();
    ctx.beginPath(); ctx.rect(cx - w / 2 + 4, y + 2, w - 8, 40); ctx.clip();
    var pxPerDeg = 4.4;
    for (var d = -50; d <= 50; d += 5) {
      var hd = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
      var x = cx + (d - (heading - Math.round(heading / 5) * 5)) * pxPerDeg;
      var major = hd % 30 === 0;
      ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = major ? 2.6 : 1.4;
      ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.lineTo(x, y + (major ? 14 : 21)); ctx.stroke();
      if (major) {
        var label = hd === 0 ? 'N' : hd === 90 ? 'E' : hd === 180 ? 'S' : hd === 270 ? 'W' : String(hd / 10);
        text(ctx, label, x, y + 13, 14, hd === 0 ? '#ffd23e' : '#ffffff', 'center');
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(cx - 9, y + 44); ctx.lineTo(cx + 9, y + 44); ctx.lineTo(cx, y + 32); ctx.closePath(); ctx.fill();
    text(ctx, String(Math.round(heading)).padStart(3, '0') + '°', cx, y + 62, 19, '#ffd23e', 'center');
  }

  function bigNumbers(ctx, s, W, H, hideAlt) {
    // speed, giant, left
    panel(ctx, 12, H * 0.40, 168, 118, 0.66);
    text(ctx, String(Math.round(s.speed)), 30, H * 0.40 + 76, 76, s.stalled ? '#ff5a4e' : '#ffffff');
    text(ctx, s.stalled ? '⚠ STALL' : 'AIRSPEED KT', 30, H * 0.40 + 104, 17, s.stalled ? '#ff5a4e' : '#9fd8e8');
    // altitude, giant, right
    if (hideAlt) return;
    var altFt = Math.max(0, Math.round(s.y * 3.281));
    panel(ctx, W - 196, H * 0.40, 184, 118, 0.66);
    text(ctx, String(altFt), W - 28, H * 0.40 + 76, 64, '#ffffff', 'right');
    text(ctx, 'ALT FT', W - 28, H * 0.40 + 104, 17, '#9fd8e8', 'right');
    var vsi = Math.round(s.vspeed * 196.85);
    text(ctx, (vsi >= 0 ? '▲ +' : '▼ ') + vsi + ' FPM', W - 28, H * 0.40 + 30, 18,
      vsi < -650 ? '#ff5a4e' : '#7ee787', 'right');
  }

  function checklist(ctx, x, y, title, items, score) {
    var h = 52 + items.length * 27;
    panel(ctx, x, y, 292, h, 0.82);
    ctx.fillStyle = '#d92b20'; RR(ctx, x, y, 292, 40, 12); ctx.fill();
    ctx.fillRect(x, y + 26, 292, 14);
    var tSize = 18; ctx.font = '900 ' + tSize + 'px Arial';
    while (ctx.measureText(title).width > 196 && tSize > 11) { tSize -= 1; ctx.font = '900 ' + tSize + 'px Arial'; }
    text(ctx, title, x + 14, y + 28, tSize, '#ffffff');
    text(ctx, score + ' PTS', x + 278, y + 28, 15, '#ffd23e', 'right');
    items.forEach(function (it, i) {
      var iy = y + 68 + i * 27;
      ctx.strokeStyle = it.done ? '#57d977' : '#8fa3ad'; ctx.lineWidth = 2.2;
      RR(ctx, x + 14, iy - 15, 18, 18, 4); ctx.stroke();
      if (it.done) {
        ctx.strokeStyle = '#57d977'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + 17, iy - 6); ctx.lineTo(x + 22, iy - 1); ctx.lineTo(x + 31, iy - 14); ctx.stroke();
      }
      text(ctx, it.label, x + 42, iy, 17, it.done ? '#b9f4c6' : (it.active ? '#ffffff' : '#a9bcc6'), 'left', it.active ? 900 : 700);
      if (it.pts) text(ctx, '+' + it.pts, x + 278, iy, 16, '#ffd23e', 'right');
    });
    return h;
  }

  function minimap(ctx, x, y, w, h, s, weather, rings, nextRing, targetStrip) {
    panel(ctx, x, y, w, h, 0.84);
    text(ctx, 'TERRACED ISLES', x + 12, y + 22, 15, '#9fd8e8');
    var mx = x + 8, my = y + 28, mw = w - 16, mh = h - 38;
    // sea + island blobs
    ctx.save(); RR(ctx, mx, my, mw, mh, 8); ctx.clip();
    ctx.fillStyle = '#0e6e94'; ctx.fillRect(mx, my, mw, mh);
    function mp(wx, wz) {
      return [mx + (wx + 4200) / 8400 * mw, my + (wz + 5600) / 7000 * mh];
    }
    [[0, -300, 95], [1500, -1400, 82], [-1700, -1600, 78], [-600, -2900, 92],
     [2600, -300, 62], [-2600, -300, 60], [300, -4800, 96], [2800, -4200, 76]].forEach(function (b) {
      var p = mp(b[0], b[1]);
      ctx.fillStyle = '#2f9e44';
      ctx.beginPath(); ctx.ellipse(p[0], p[1], b[2] * mw / 460, b[2] * mh / 390, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#46b84f';
      ctx.beginPath(); ctx.ellipse(p[0] - 4, p[1] - 3, b[2] * mw / 640, b[2] * mh / 540, 0, 0, Math.PI * 2); ctx.fill();
    });
    var lake = mp(KL.World.LAKE.x, KL.World.LAKE.z);
    ctx.fillStyle = '#18b8c4';
    ctx.beginPath(); ctx.arc(lake[0], lake[1], 26, 0, Math.PI * 2); ctx.fill();
    var volc = mp(KL.World.VOLCANO.x, KL.World.VOLCANO.z);
    ctx.fillStyle = '#5a4a3e';
    ctx.beginPath(); ctx.moveTo(volc[0] - 17, volc[1] + 12); ctx.lineTo(volc[0], volc[1] - 18); ctx.lineTo(volc[0] + 17, volc[1] + 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.arc(volc[0], volc[1] - 13, 5, 0, Math.PI * 2); ctx.fill();
    // ash front: hatched grey band eating southward
    if (weather.ashActive) {
      var af = mp(0, weather.ashFrontZ);
      ctx.fillStyle = 'rgba(70,66,72,0.72)';
      ctx.fillRect(mx, my, mw, Math.max(0, af[1] - my));
      ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = 2.6; ctx.setLineDash([7, 5]);
      ctx.beginPath(); ctx.moveTo(mx, af[1]); ctx.lineTo(mx + mw, af[1]); ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'ASH FRONT', mx + 6, af[1] + 17, 13, '#ffb03a', 'left');
    }
    // rings
    (rings || []).forEach(function (r, i) {
      var p = mp(r.x, r.z);
      ctx.strokeStyle = i === nextRing ? '#ffd23e' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = i === nextRing ? 3 : 1.8;
      ctx.beginPath(); ctx.arc(p[0], p[1], i === nextRing ? 7 : 5, 0, Math.PI * 2); ctx.stroke();
    });
    // strips
    KL.World.STRIPS.forEach(function (st) {
      var p = mp(st.x, st.z);
      ctx.fillStyle = targetStrip && st.id === targetStrip.id ? '#ffd23e' : '#ffffff';
      ctx.fillRect(p[0] - 3, p[1] - 11, 6, 22);
      text(ctx, st.name.split(' ')[0], p[0] + 8, p[1] + 4, 12, '#ffffff');
    });
    // plane arrow
    var pp = mp(s.x, s.z);
    ctx.save(); ctx.translate(pp[0], pp[1]); ctx.rotate(s.heading * Math.PI / 180);
    ctx.fillStyle = '#ff3b30'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 9); ctx.lineTo(0, 4); ctx.lineTo(-8, 9); ctx.closePath();
    ctx.fill(); ctx.stroke(); ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(159,216,232,0.5)'; RR(ctx, mx, my, mw, mh, 8); ctx.stroke();
  }

  function fuelDamage(ctx, x, y, s) {
    panel(ctx, x, y, 252, 158, 0.82);
    text(ctx, 'FUEL', x + 14, y + 26, 16, '#9fd8e8');
    text(ctx, Math.round(s.fuel) + '%', x + 238, y + 26, 19, s.bingo ? '#ffb03a' : '#ffffff', 'right');
    ctx.fillStyle = '#26313a'; RR(ctx, x + 14, y + 34, 224, 15, 7); ctx.fill();
    ctx.fillStyle = s.fuel <= 25 ? '#ff7a1a' : '#57d977';
    if (s.fuel > 1) { RR(ctx, x + 14, y + 34, 224 * s.fuel / 100, 15, 7); ctx.fill(); }
    if (s.bingo) text(ctx, '⚠ BINGO — LAND SOON', x + 14, y + 68, 15, '#ffb03a');
    var rows = [['L WING', s.damage.lwing], ['R WING', s.damage.rwing],
                ['FLAP', s.damage.flap], ['ENGINE', s.damage.engine], ['TAIL', s.damage.tail]];
    rows.forEach(function (r, i) {
      var ry = y + 84 + i * 15;
      if (s.bingo) ry += 4;
      text(ctx, r[0], x + 14, ry + 4, 12.5, '#a9bcc6', 'left', 800);
      ctx.fillStyle = '#26313a'; RR(ctx, x + 86, ry - 6, 104, 9, 4); ctx.fill();
      ctx.fillStyle = r[1] > 70 ? '#57d977' : (r[1] > 40 ? '#ffb03a' : '#ff3b30');
      if (r[1] > 1) { RR(ctx, x + 86, ry - 6, 104 * r[1] / 100, 9, 4); ctx.fill(); }
      text(ctx, Math.round(r[1]) + '%', x + 238, ry + 4, 12.5, '#ffffff', 'right', 800);
    });
  }

  function windBox(ctx, x, y, weather, gust, heading) {
    panel(ctx, x, y, 252, 92, 0.82);
    var eff = Math.round(weather.windSpeed + gust);
    text(ctx, 'WIND ' + String(weather.windDir).padStart(3, '0') + '° / ' + eff + ' KT', x + 14, y + 28, 19, '#ffffff');
    var cw = KL.Flight.crosswind(weather.windDir, eff, heading);
    var cross = Math.round(Math.abs(cw.cross));
    text(ctx, 'CROSSWIND ' + cross + ' KT ' + (cw.cross >= 0 ? '→ R' : '← L'),
      x + 14, y + 56, 18, cross > 15 ? '#ff7a1a' : '#7ee787');
    text(ctx, (cw.head >= 0 ? 'HEAD ' : 'TAIL ') + Math.abs(Math.round(cw.head)) + ' KT · GUST ' +
      (gust >= 0 ? '+' : '') + gust.toFixed(0), x + 14, y + 80, 15, '#9fd8e8', 'left', 800);
    // wind arrow
    var ax = x + 216, ay = y + 30;
    ctx.save(); ctx.translate(ax, ay); ctx.rotate((weather.windDir + 180) * Math.PI / 180);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 13); ctx.lineTo(0, -13); ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(6, -8); ctx.lineTo(-6, -8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function banner(ctx, W, y, str, sub, color, cx) {
    cx = cx || W / 2;
    var size = 40;
    ctx.font = '900 ' + size + 'px Arial'; ctx.textAlign = 'center';
    while (ctx.measureText(str).width > 720 && size > 22) { size -= 2; ctx.font = '900 ' + size + 'px Arial'; }
    var w = Math.max(ctx.measureText(str).width + 56, 380);
    panel(ctx, cx - w / 2, y, w, sub ? 86 : 62, 0.8);
    text(ctx, str, cx, y + 44, size, color || '#ffd23e', 'center');
    if (sub) text(ctx, sub, cx, y + 72, 19, '#ffffff', 'center', 800);
  }

  KL.HUD = {
    panel: panel, text: text, headingTape: headingTape, bigNumbers: bigNumbers,
    checklist: checklist, minimap: minimap, fuelDamage: fuelDamage,
    windBox: windBox, banner: banner
  };
})();
