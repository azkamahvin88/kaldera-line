'use strict';
/* Airframes + the big red-and-white bush plane the judges see first.
   The plane is drawn as layered shaded polygons (rear three-quarter)
   so it stays readable at thumbnail size: huge wing, red tips,
   white fuselage, dark canopy, prop blur, floats / skis / bush wheels. */
(function () {
  var AIRFRAMES = [
    { id: 'kestrel', name: 'KESTREL BUSH', role: 'Bush wheels · short strips', gearType: 'wheel',
      power: 34, cruise: 118, vne: 168, stall: 46, rotate: 52, tank: 100, hull: 100,
      body: '#f4f1e8', accent: '#d92b20', stripe: '#173f5f', price: 0 },
    { id: 'heron', name: 'HERON FLOAT', role: 'Floats · caldera lake alighting', gearType: 'float',
      power: 30, cruise: 106, vne: 150, stall: 42, rotate: 48, tank: 112, hull: 92,
      body: '#f7f3e2', accent: '#0e7c86', stripe: '#d92b20', price: 900 },
    { id: 'ibex', name: 'IBEX ASH-SKI', role: 'Ash skis · plume-proof, slow', gearType: 'ski',
      power: 31, cruise: 101, vne: 144, stall: 44, rotate: 50, tank: 96, hull: 118,
      body: '#ece7da', accent: '#e86a10', stripe: '#33302a', price: 1400 }
  ];

  function poly(ctx, pts, fill) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }

  /* Draw the plane centred at (cx,cy), wingspan `span` px, banked.
     view: 'chase' (whole plane) — cockpit nose is drawn by gauges. */
  function drawPlane(ctx, cx, cy, span, rollDeg, pitchDeg, frame, airframe, opts) {
    opts = opts || {};
    var u = span / 560; // design units: 560 wide
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rollDeg * Math.PI / 180 * 0.82);
    ctx.scale(u, u);
    ctx.translate(0, -pitchDeg * 1.1);
    var body = airframe.body, acc = airframe.accent, stripe = airframe.stripe;
    var dark = '#20262b';

    // soft shadow blob under the plane (helps it pop off terrain)
    if (!opts.noShadow) {
      ctx.fillStyle = 'rgba(10,30,20,0.28)';
      ctx.beginPath(); ctx.ellipse(14, 118, 240, 34, 0, 0, Math.PI * 2); ctx.fill();
    }
    // far wing (left, slightly higher in 3/4 view)
    poly(ctx, [[-18, -34], [-278, -86], [-292, -58], [-30, 6]], shade(body, -18));
    poly(ctx, [[-278, -86], [-292, -58], [-238, -44], [-232, -70]], acc);
    // tailplane + fin
    poly(ctx, [[-26, 70], [-168, 44], [-176, 66], [-30, 96]], shade(body, -10));
    poly(ctx, [[26, 70], [176, 40], [182, 64], [30, 96]], shade(body, -22));
    poly(ctx, [[-16, 58], [4, -6], [30, 52], [18, 96], [-14, 96]], acc);
    poly(ctx, [[4, -6], [30, 52], [14, 54], [2, 22]], shade(acc, -26));
    // fuselage: tapered, nose up-frame
    poly(ctx, [[-34, 96], [-40, 6], [-30, -96], [-13, -168], [13, -168], [30, -96], [40, 6], [34, 96]], body);
    poly(ctx, [[8, -168], [30, -96], [40, 6], [34, 96], [10, 96], [12, -60]], shade(body, -16));
    // cheatline stripe
    poly(ctx, [[-38, 34], [38, 34], [36, 58], [-36, 58]], stripe);
    poly(ctx, [[-38, 58], [36, 58], [35, 68], [-35, 68]], acc);
    // canopy glass
    poly(ctx, [[-24, -58], [-18, -122], [0, -142], [18, -122], [24, -58], [12, -40], [-12, -40]], '#17384a');
    poly(ctx, [[-18, -122], [0, -142], [6, -70], [-8, -52], [-16, -84]], '#7fd4e8');
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-8, -104, 6, 20, 0.25, 0, Math.PI * 2); ctx.fill();
    // cabin windows
    ctx.fillStyle = '#274b5e';
    [-26, 14].forEach(function (x) { roundRect(ctx, x, -34, 13, 20, 4); ctx.fill(); });
    // near wing (right, big) with struts
    poly(ctx, [[24, -22], [284, -64], [296, -30], [34, 26]], body);
    poly(ctx, [[284, -64], [296, -30], [238, -16], [232, -48]], acc);
    poly(ctx, [[24, -22], [232, -48], [238, -16], [34, 26]], shade(body, -6));
    ctx.strokeStyle = 'rgba(32,38,43,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(30, 44); ctx.lineTo(150, -34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-30, 44); ctx.lineTo(-150, -52); ctx.stroke();
    // flap hint (deflects with flap setting)
    var flapDrop = (opts.flap || 0) * 16;
    poly(ctx, [[66, 12], [206, -14], [208, -5 + flapDrop], [68, 21 + flapDrop]], shade(acc, 8));
    // engine cowling + prop blur
    poly(ctx, [[-22, -168], [22, -168], [26, -196], [-26, -196]], acc);
    ctx.fillStyle = 'rgba(240,244,246,0.34)';
    ctx.beginPath(); ctx.ellipse(0, -206, 118, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(32,38,43,0.5)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, -206, 118, 17, 0, 0, Math.PI * 2); ctx.stroke();
    var pa = frame * 0.9;
    ctx.strokeStyle = 'rgba(32,38,43,0.75)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(Math.cos(pa) * -104, -206 + Math.sin(pa) * -13);
    ctx.lineTo(Math.cos(pa) * 104, -206 + Math.sin(pa) * 13);
    ctx.stroke();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(0, -206, 13, 10, 0, 0, Math.PI * 2); ctx.fill();
    // landing gear variants
    if (opts.gear !== false) {
      ctx.strokeStyle = dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
      if (airframe.gearType === 'float') {
        [-58, 58].forEach(function (x) {
          ctx.beginPath(); ctx.moveTo(x * 0.45, 66); ctx.lineTo(x, 104); ctx.stroke();
          poly(ctx, [[x - 52, 112], [x + 66, 104], [x + 78, 118], [x - 40, 128]], acc);
          poly(ctx, [[x - 52, 112], [x + 66, 104], [x + 70, 112], [x - 44, 120]], shade(acc, 26));
        });
      } else if (airframe.gearType === 'ski') {
        [-62, 62].forEach(function (x) {
          ctx.beginPath(); ctx.moveTo(x * 0.45, 66); ctx.lineTo(x, 106); ctx.stroke();
          poly(ctx, [[x - 74, 116], [x + 58, 108], [x + 84, 96], [x + 88, 108], [x + 54, 122], [x - 70, 128]], '#3a3f45');
        });
      } else {
        [-64, 64].forEach(function (x) {
          ctx.beginPath(); ctx.moveTo(x * 0.45, 62); ctx.lineTo(x, 100); ctx.stroke();
          ctx.fillStyle = '#15181b';
          ctx.beginPath(); ctx.ellipse(x, 112, 21, 24, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c9ced2';
          ctx.beginPath(); ctx.ellipse(x, 112, 9, 10, 0, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#15181b';
        ctx.beginPath(); ctx.ellipse(0, 96, 10, 12, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
    // registration + name on the rear fuselage
    ctx.fillStyle = stripe;
    ctx.font = '900 21px Arial, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('KALDERA', 0, 92);
    ctx.font = '700 13px Arial, sans-serif'; ctx.fillStyle = acc;
    ctx.fillText(opts.reg || 'PK-KLD', 0, 110);
    // beacon strobe
    if (Math.floor(frame / 18) % 2 === 0) {
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(6, -2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,59,48,0.35)';
      ctx.beginPath(); ctx.arc(6, -2, 15, 0, Math.PI * 2); ctx.fill();
    }
    // damage smoke / fire from the cowling
    if (opts.smoke > 0) {
      for (var i = 0; i < 7; i++) {
        var t = ((frame * 2 + i * 23) % 90) / 90;
        ctx.fillStyle = opts.fire && i < 3
          ? 'rgba(255,' + (110 + i * 30) + ',20,' + (0.85 - t * 0.6) + ')'
          : 'rgba(52,54,58,' + (0.55 - t * 0.45) + ')';
        ctx.beginPath();
        ctx.arc(10 + t * 90, -190 - t * 120, 12 + t * 34, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  KL.Aircraft = { AIRFRAMES: AIRFRAMES, drawPlane: drawPlane, shade: shade, roundRect: roundRect };
})();
