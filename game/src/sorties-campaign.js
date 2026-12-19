'use strict';
/* Campaign: 12 sorties x 3 stages (takeoff leg, ring/drop leg,
   landing leg). Types rotate through mail, medevac g-limit, timed
   ring tour, village supply drop, ash-escape divert, dusk beacons. */
(function () {
  // type, title, from, to, windDir, windKt, ashTimer(s,0=none), rings, pay, blurb
  var RAW = [
    ['mail',    'First Post to Soro',      'kala', 'soro', 320, 9,  0,   4, 220, 'Mail sacks for the Soro school. Easy morning air.'],
    ['ring',    'Terrace Ring Tour',       'kala', 'tera', 300, 11, 0,   6, 300, 'Thread the gold gates over the rice terraces.'],
    ['supply',  'Sawah Supply Drop',       'kala', 'kala', 285, 13, 0,   3, 320, 'Drop rice + medicine on the Sawah target.'],
    ['medevac', 'Medevac: Gentle Hands',   'soro', 'kala', 330, 10, 0,   4, 420, 'Patient aboard — keep it under 1.8 g, land soft.'],
    ['ash',     'Ashfall Post Run',        'kala', 'tera', 310, 16, 300, 6, 520, 'The plume is coming. Beat the field closure.'],
    ['beacon',  'Dusk Beacon Leg',         'tera', 'kala', 295, 8,  0,   5, 460, 'Follow the lit gates home through the dusk.'],
    ['mail',    'Caldera Lake Mail',       'kala', 'soro', 340, 14, 0,   6, 540, 'Skim the turquoise lake, deliver to Soro.'],
    ['ring',    'Volcano Rim Rings',       'tera', 'tera', 275, 18, 360, 7, 640, 'Gates along the rim. Ash in the air — watch EGT.'],
    ['supply',  'Muara Flood Relief',       'kala', 'soro', 305, 15, 0,   4, 600, 'Two drops for Muara, then land at Soro.'],
    ['medevac', 'Night Medevac',           'tera', 'kala', 325, 12, 0,   5, 760, 'Dusk medevac off the terrace strip. 1.6 g max.'],
    ['ash',     'Ash Escape: Divert!',     'soro', 'kala', 290, 20, 240, 5, 880, 'Soro closes in minutes. Land, divert, or press on?'],
    ['beacon',  'The Kaldera Line',        'kala', 'tera', 315, 17, 300, 8, 1200, 'The full line at dusk, ash behind you. For the medal.']
  ];
  var TYPE_LABEL = {
    mail: 'MAIL DROP', ring: 'RING TOUR · TIMED', supply: 'SUPPLY DROP',
    medevac: 'MEDEVAC · G-LIMIT', ash: 'ASH-ESCAPE', beacon: 'DUSK BEACONS'
  };
  var SORTIES = RAW.map(function (r, i) {
    return {
      n: i + 1, type: r[0], title: r[1], from: r[2], to: r[3],
      windDir: r[4], windSpeed: r[5], ashTimer: r[6], ashSpeed: r[6] ? 13 : 0,
      ringCount: r[7], pay: r[8], blurb: r[9],
      stages: [
        { name: 'TAKEOFF LEG', goal: 'Rotate, climb through 800 ft, clean up' },
        { name: r[0] === 'supply' || r[0] === 'mail' ? 'DROP LEG' : 'RING LEG',
          goal: r[0] === 'medevac' ? 'Gentle gates — stay under the g limit'
            : r[0] === 'supply' || r[0] === 'mail' ? 'Line up the drop, release over the target'
            : 'Thread every gold gate in order' },
        { name: 'LANDING LEG', goal: 'Touch down smooth, on the centreline' }
      ]
    };
  });

  function stripById(id) {
    return KL.World.STRIPS.filter(function (s) { return s.id === id; })[0];
  }
  /* Ring course from A to B with a scenic bow toward the lake/volcano. */
  function buildRings(sortie) {
    var a = stripById(sortie.from), b = stripById(sortie.to);
    var rings = [], n = sortie.ringCount;
    for (var i = 0; i < n; i++) {
      var t = (i + 1) / (n + 1);
      var bow = Math.sin(t * Math.PI) * 620;
      var x = a.x + (b.x - a.x) * t + bow * 0.55;
      var z = a.z + (b.z - a.z) * t - bow * 0.4 - 500 * t;
      if (sortie.from === sortie.to) { // loop course out and back
        var ang = t * Math.PI * 1.55;
        x = a.x + Math.sin(ang) * 1500 + 500;
        z = a.z - 900 - Math.cos(ang) * 1250 + 900;
      }
      var ground = KL.World.heightAt(x, z);
      rings.push({ n: i + 1, x: x, z: z, y: Math.max(ground + 210, 330) + (i % 3) * 55, r: 62 });
    }
    return rings;
  }
  function dropTarget(sortie) {
    var v = sortie.type === 'supply' && sortie.n === 9
      ? { x: -1500, z: -700 } : { x: 620, z: -1750 };
    if (sortie.type === 'mail') v = { x: stripById(sortie.to).x + 420, z: stripById(sortie.to).z + 200 };
    return v;
  }

  /* Campaign panel: pick a sortie, see stages, pay, wind, ash timer. */
  function drawCampaign(ctx, W, H, game) {
    var x = 56, y = 64, w = 620, h = H - 128;
    KL.HUD.panel(ctx, x, y, w, h, 0.9);
    KL.HUD.text(ctx, 'KALDERA LINE', x + 26, y + 52, 44, '#ffd23e');
    KL.HUD.text(ctx, 'ASHFALL OVER THE TERRACED ISLES · 12 SORTIES × 3 STAGES', x + 26, y + 80, 16, '#9fd8e8', 'left', 800);
    KL.HUD.text(ctx, '◉ ' + game.credits + ' CREDITS   ★ ' + game.medals + ' MEDALS   SCORE ' + game.score,
      x + 26, y + 108, 19, '#ffffff');
    var rowH = 34.5, listY = y + 126;
    game.clickZones = [];
    SORTIES.forEach(function (s, i) {
      var ry = listY + i * rowH;
      var sel = game.sortieIdx === i;
      var done = game.completed[s.n];
      if (sel) { ctx.fillStyle = '#d92b20'; KL.Aircraft.roundRect(ctx, x + 16, ry - 24, w - 32, 32, 8); ctx.fill(); }
      KL.HUD.text(ctx, (done ? '✓ ' : '') + s.n + '. ' + s.title, x + 30, ry, 19,
        sel ? '#ffffff' : (done ? '#7ee787' : '#e8f2f6'));
      KL.HUD.text(ctx, TYPE_LABEL[s.type] + ' · ' + s.pay + '◉' + (s.ashTimer ? ' · ASH ' + Math.floor(s.ashTimer / 60) + ':00' : ''),
        x + w - 30, ry, 15, sel ? '#ffe9a8' : '#9fd8e8', 'right', 800);
      game.clickZones.push({ x: x + 16, y: ry - 24, w: w - 32, h: 32, action: 'sortie', idx: i });
    });
    var s = SORTIES[game.sortieIdx];
    var by = listY + 12 * rowH + 16;
    KL.HUD.text(ctx, s.blurb, x + 26, by, 17, '#ffffff', 'left', 700);
    KL.HUD.text(ctx, 'STAGES: ① ' + s.stages[0].name + '  ② ' + s.stages[1].name + '  ③ ' + s.stages[2].name,
      x + 26, by + 26, 15.5, '#ffd23e', 'left', 800);
    KL.HUD.text(ctx, 'WIND ' + s.windDir + '°/' + s.windSpeed + 'KT · ' + stripById(s.from).name + ' → ' + stripById(s.to).name,
      x + 26, by + 50, 15.5, '#9fd8e8', 'left', 800);
    // start button
    var bw = 300, bh = 52, bx = x + 26, byy = y + h - bh - 22;
    ctx.fillStyle = '#57d977'; KL.Aircraft.roundRect(ctx, bx, byy, bw, bh, 12); ctx.fill();
    KL.HUD.text(ctx, '▶  FLY SORTIE ' + s.n, bx + bw / 2, byy + 36, 24, '#0c2412', 'center');
    game.clickZones.push({ x: bx, y: byy, w: bw, h: bh, action: 'start' });
    KL.HUD.text(ctx, 'Click a sortie · H hangar/refits · Enter to fly', bx + bw + 20, byy + 34, 15, '#a9bcc6', 'left', 700);
  }

  KL.Campaign = {
    SORTIES: SORTIES, TYPE_LABEL: TYPE_LABEL, stripById: stripById,
    buildRings: buildRings, dropTarget: dropTarget, drawCampaign: drawCampaign
  };
})();
