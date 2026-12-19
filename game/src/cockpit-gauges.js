'use strict';
/* Analogue instrument row: seven lit gauges that always ride along
   the bottom of the frame (chase) or fill the cockpit panel.
   RPM · ASI · ALT · VSI · HDG · FUEL · EGT — needles, ticks, red arcs. */
(function () {
  function gauge(ctx, cx, cy, r, label, value01, text, redFrom) {
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = '#141a1e'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#8fa3ad'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    var g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#2c3a42'); g.addColorStop(1, '#10161a');
    ctx.fillStyle = g; ctx.fill();
    var a0 = Math.PI * 0.78, a1 = Math.PI * 2.22;
    if (redFrom !== undefined) {
      ctx.beginPath();
      ctx.arc(cx, cy, r - 5, a0 + (a1 - a0) * redFrom, a1);
      ctx.strokeStyle = '#ff3b30'; ctx.lineWidth = 4; ctx.stroke();
    }
    ctx.strokeStyle = '#dfe9ee'; ctx.fillStyle = '#dfe9ee';
    for (var i = 0; i <= 10; i++) {
      var a = a0 + (a1 - a0) * i / 10;
      var long = i % 5 === 0;
      ctx.lineWidth = long ? 2.6 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - (long ? 11 : 7)), cy + Math.sin(a) * (r - (long ? 11 : 7)));
      ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    var v = Math.max(0, Math.min(1, value01));
    var na = a0 + (a1 - a0) * v;
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(na) * r * 0.18, cy - Math.sin(na) * r * 0.18);
    ctx.lineTo(cx + Math.cos(na) * (r - 9), cy + Math.sin(na) * (r - 9));
    ctx.stroke();
    ctx.fillStyle = '#e8eef2';
    ctx.beginPath(); ctx.arc(cx, cy, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '900 ' + Math.round(r * 0.34) + 'px Arial';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, cx, cy + r * 0.62);
    ctx.font = '800 ' + Math.round(r * 0.27) + 'px Arial';
    ctx.fillStyle = '#9fd8e8';
    ctx.fillText(label, cx, cy - r * 0.42);
    ctx.restore();
  }

  function gaugeRow(ctx, s, cx, cy, r) {
    var gap = r * 2.22, x0 = cx - gap * 3;
    var altFt = Math.max(0, Math.round(s.y * 3.281));
    var vsiFpm = Math.round(s.vspeed * 196.85);
    gauge(ctx, x0, cy, r, 'RPM', s.rpm / 2800, String(Math.round(s.rpm / 10) * 10), 0.88);
    gauge(ctx, x0 + gap, cy, r, 'KT', s.speed / 180, String(Math.round(s.speed)), 0.9);
    gauge(ctx, x0 + gap * 2, cy, r, 'ALT FT', (altFt % 10000) / 10000, String(altFt));
    gauge(ctx, x0 + gap * 3, cy, r, 'VSI', 0.5 + vsiFpm / 4000, (vsiFpm > 0 ? '+' : '') + vsiFpm);
    gauge(ctx, x0 + gap * 4, cy, r, 'HDG', s.heading / 360, String(Math.round(s.heading)).padStart(3, '0') + '°');
    gauge(ctx, x0 + gap * 5, cy, r, 'FUEL', s.fuel / 100, Math.round(s.fuel) + '%', undefined);
    var egt = 380 + s.throttle * 420 + (100 - s.damage.engine) * 1.6;
    gauge(ctx, x0 + gap * 6, cy, r, 'EGT', egt / 1000, String(Math.round(egt)), 0.86);
    return { x: x0 - r - 8, w: gap * 6 + r * 2 + 16 };
  }

  /* Full cockpit: glareshield, panel, yoke, nose + prop in the glass. */
  function drawCockpit(ctx, W, H, s, frame, airframe) {
    // nose + cowling bottom-centre of the windscreen
    ctx.fillStyle = airframe.accent;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 86, H * 0.66); ctx.lineTo(W / 2 - 40, H * 0.535);
    ctx.lineTo(W / 2 + 40, H * 0.535); ctx.lineTo(W / 2 + 86, H * 0.66);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(W / 2 - 40, H * 0.535); ctx.lineTo(W / 2, H * 0.535);
    ctx.lineTo(W / 2 - 8, H * 0.66); ctx.lineTo(W / 2 - 86, H * 0.66);
    ctx.closePath(); ctx.fill();
    // prop disc
    ctx.strokeStyle = 'rgba(30,36,40,0.35)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.51, 152, 23, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(240,246,248,0.20)';
    ctx.beginPath(); ctx.ellipse(W / 2, H * 0.51, 152, 23, 0, 0, Math.PI * 2); ctx.fill();
    var pa = frame * 0.95;
    ctx.strokeStyle = 'rgba(24,28,32,0.42)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W / 2 - Math.cos(pa) * 112, H * 0.51 - Math.sin(pa) * 16);
    ctx.lineTo(W / 2 + Math.cos(pa) * 112, H * 0.51 + Math.sin(pa) * 16);
    ctx.stroke();
    // windscreen pillars
    ctx.fillStyle = '#1b2329';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(44, 0); ctx.lineTo(118, H * 0.68); ctx.lineTo(0, H * 0.68); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W - 44, 0); ctx.lineTo(W - 118, H * 0.68); ctx.lineTo(W, H * 0.68); ctx.closePath(); ctx.fill();
    ctx.fillRect(0, 0, W, 34);
    // panel
    var py = H * 0.655;
    var g = ctx.createLinearGradient(0, py, 0, H);
    g.addColorStop(0, '#39454d'); g.addColorStop(0.12, '#232d33'); g.addColorStop(1, '#12181c');
    ctx.fillStyle = g; ctx.fillRect(0, py, W, H - py);
    ctx.fillStyle = '#0d1114'; ctx.fillRect(0, py, W, 16);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 17px Arial'; ctx.textAlign = 'left';
    ctx.fillText('KALDERA LINE · ' + airframe.name, 26, py + 40);
    ctx.fillStyle = '#9fd8e8'; ctx.font = '700 14px Arial';
    ctx.fillText(s.gear ? 'GEAR DOWN ●●●' : 'GEAR UP ○○○', 26, py + 64);
    ctx.fillText('FLAP ' + ['UP', 'T/O', 'LAND'][s.flap], 26, py + 86);
    ctx.fillText('THR ' + Math.round(s.throttle * 100) + '%', 26, py + 108);
    // warning lamps right side
    var lamps = [
      ['STALL', s.stalled, '#ff3b30'], ['BINGO FUEL', s.bingo, '#ffb03a'],
      ['ASH', s.inAsh, '#ff7a1a'], ['GEAR', !s.gear && s.y < 160, '#ff3b30']
    ];
    lamps.forEach(function (L, i) {
      var lx = W - 196, ly = py + 30 + i * 34;
      ctx.fillStyle = L[1] ? L[2] : '#26313a';
      KL.Aircraft.roundRect(ctx, lx, ly, 168, 27, 6); ctx.fill();
      ctx.fillStyle = L[1] ? '#14100a' : '#6d7f8a';
      ctx.font = '900 15px Arial'; ctx.textAlign = 'center';
      ctx.fillText(L[0], lx + 84, ly + 19);
    });
    gaugeRow(ctx, s, W / 2, py + 128, 56);
    // yoke
    ctx.save();
    ctx.translate(W / 2, H + 18); ctx.rotate(s.roll * Math.PI / 180 * 0.55);
    ctx.strokeStyle = '#0c0f12'; ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 26, 96, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, -52); ctx.stroke();
    ctx.fillStyle = airframe.accent;
    ctx.beginPath(); ctx.arc(0, -56, 17, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  KL.Gauges = { gauge: gauge, gaugeRow: gaugeRow, drawCockpit: drawCockpit };
})();
