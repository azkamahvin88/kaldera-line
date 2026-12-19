'use strict';
/* Meta layer: 3 airframes, 18 refits (6 per airframe — engine, flap,
   tank, ash filter, lights, cargo) bought with credits and with real
   effects, 24 feats that unlock for real, season log + recorder. */
(function () {
  var REFIT_KINDS = [
    { kind: 'engine', name: 'Turbo Engine', desc: '+14% power', cost: 420 },
    { kind: 'flap', name: 'Slotted Flaps', desc: '−6 kt stall', cost: 300 },
    { kind: 'tank', name: 'Long Tank', desc: '−22% fuel burn', cost: 340 },
    { kind: 'filter', name: 'Ash Filter', desc: 'Ash damage −75%', cost: 380 },
    { kind: 'lights', name: 'Beacon Lights', desc: 'Dusk gates +50%', cost: 260 },
    { kind: 'cargo', name: 'Cargo Pod', desc: 'Drop pay +40%', cost: 320 }
  ];
  var REFITS = [];
  KL.Aircraft.AIRFRAMES.forEach(function (af) {
    REFIT_KINDS.forEach(function (k) {
      REFITS.push({
        id: af.id + '-' + k.kind, airframe: af.id, kind: k.kind,
        name: af.name.split(' ')[0] + ' ' + k.name, desc: k.desc, cost: k.cost
      });
    });
  });

  var FEATS = [
    ['first-flight', 'First Flight', 'Take off for the first time'],
    ['first-ring', 'Gate Threader', 'Fly through your first gold ring'],
    ['combo-3', 'Triple Thread', 'Chain a ×3 ring combo'],
    ['combo-5', 'Combo ×5', 'Chain a ×5 ring combo'],
    ['smooth-1', 'Greased It', 'Land SMOOTH (under 260 fpm)'],
    ['smooth-5', 'Silk Hands', 'Five SMOOTH landings'],
    ['centreline', 'On The Numbers', 'Touch down within 3 m of centreline'],
    ['mail-1', 'Postie', 'Complete a mail sortie'],
    ['medevac-1', 'Gentle Hands', 'Complete a medevac under the g limit'],
    ['supply-1', 'Sky Grocer', 'Land a supply drop in the target'],
    ['ash-escape', 'Ash Runner', 'Land before the field closes'],
    ['divert', 'Good Judgement', 'Choose DIVERT on a decision card'],
    ['press-on', 'Press On!', 'Choose PRESS ON and survive the leg'],
    ['land-now', 'Beat The Ash', 'Choose LAND NOW and make it'],
    ['bingo', 'On Fumes', 'Land with under 10% fuel'],
    ['crosswind', 'Crab Artist', 'Land in 15 kt+ crosswind'],
    ['bird', 'Bird Strike Survivor', 'Take a bird strike and land'],
    ['dusk', 'Dusk Pilot', 'Complete a beacon sortie'],
    ['volcano', 'Rim Runner', 'Complete the Volcano Rim Rings'],
    ['campaign-6', 'Half The Line', 'Complete 6 sorties'],
    ['campaign-12', 'The Kaldera Line', 'Complete all 12 sorties'],
    ['rich', 'Credits 5000', 'Hold 5,000 credits at once'],
    ['refit-6', 'Fully Kitted', 'Own all 6 refits on one airframe'],
    ['medal', 'Medal Flight', 'Earn a gold medal on any sortie']
  ].map(function (f) { return { id: f[0], name: f[1], desc: f[2] }; });

  function modsFor(game) {
    var owned = game.ownedRefits, af = game.airframe.id;
    function has(kind) { return !!owned[af + '-' + kind]; }
    return {
      powerMul: has('engine') ? 1.14 : 1,
      stallBonus: has('flap') ? 6 : 0,
      fuelMul: has('tank') ? 0.78 : 1,
      ashFilter: has('filter'),
      lights: has('lights'),
      cargoMul: has('cargo') ? 1.4 : 1
    };
  }
  function unlock(game, id) {
    if (game.feats[id]) return false;
    var feat = FEATS.filter(function (f) { return f.id === id; })[0];
    if (!feat) return false;
    game.feats[id] = true;
    game.banner = { text: '★ FEAT: ' + feat.name.toUpperCase(), sub: feat.desc + ' · +100 PTS', t: 3.4, color: '#7ee787' };
    game.score += 100;
    KL.Radio.say(game, 'Kaldera ops: feat logged — ' + feat.name + '.');
    return true;
  }
  function featCount(game) { return Object.keys(game.feats).length; }

  /* Hangar panel: airframes, refits for the selected airframe, feats. */
  function drawHangar(ctx, W, H, game) {
    var x = W - 628, y = 64, w = 604, h = H - 128;
    KL.HUD.panel(ctx, x, y, w, h, 0.92);
    KL.HUD.text(ctx, 'HANGAR · ' + game.credits + '◉', x + 24, y + 44, 32, '#ffd23e');
    KL.HUD.text(ctx, '3 AIRFRAMES · 18 REFITS · 24 FEATS (' + featCount(game) + ' UNLOCKED)',
      x + 24, y + 70, 15, '#9fd8e8', 'left', 800);
    game.clickZones = (game.clickZones || []).filter(function (z) { return z.panel !== 'hangar'; });
    KL.Aircraft.AIRFRAMES.forEach(function (af, i) {
      var ax = x + 24 + i * 188, ay = y + 88;
      var sel = game.airframe.id === af.id;
      var ownedAf = game.ownedAirframes[af.id];
      ctx.fillStyle = sel ? '#173f5f' : 'rgba(255,255,255,0.07)';
      KL.Aircraft.roundRect(ctx, ax, ay, 176, 118, 10); ctx.fill();
      ctx.strokeStyle = sel ? '#ffd23e' : 'rgba(159,216,232,0.4)'; ctx.lineWidth = sel ? 3 : 1.5; ctx.stroke();
      KL.Aircraft.drawPlane(ctx, ax + 88, ay + 44, 150, 0, 0, 30, af, { gear: true, noShadow: true });
      KL.HUD.text(ctx, af.name, ax + 88, ay + 94, 16, '#ffffff', 'center');
      KL.HUD.text(ctx, ownedAf ? af.role.split('·')[0] : 'BUY ' + af.price + '◉',
        ax + 88, ay + 112, 13, ownedAf ? '#9fd8e8' : '#ffb03a', 'center', 800);
      game.clickZones.push({ x: ax, y: ay, w: 176, h: 118, action: 'airframe', idx: i, panel: 'hangar' });
    });
    KL.HUD.text(ctx, 'REFITS — ' + game.airframe.name, x + 24, y + 238, 19, '#ffffff');
    REFITS.filter(function (r) { return r.airframe === game.airframe.id; }).forEach(function (r, i) {
      var ry = y + 252 + i * 40;
      var owned = game.ownedRefits[r.id];
      ctx.fillStyle = owned ? 'rgba(87,217,119,0.16)' : 'rgba(255,255,255,0.06)';
      KL.Aircraft.roundRect(ctx, x + 24, ry, w - 48, 34, 8); ctx.fill();
      KL.HUD.text(ctx, (owned ? '✓ ' : '') + r.name, x + 38, ry + 23, 17, owned ? '#7ee787' : '#ffffff');
      KL.HUD.text(ctx, r.desc, x + 300, ry + 23, 15, '#9fd8e8', 'left', 700);
      KL.HUD.text(ctx, owned ? 'FITTED' : r.cost + '◉ BUY', x + w - 38, ry + 23, 16,
        owned ? '#7ee787' : '#ffd23e', 'right');
      if (!owned) game.clickZones.push({ x: x + 24, y: ry, w: w - 48, h: 34, action: 'refit', id: r.id, panel: 'hangar' });
    });
    var fy = y + 252 + 6 * 40 + 14;
    KL.HUD.text(ctx, 'FEATS', x + 24, fy, 17, '#ffffff');
    FEATS.slice(0, 12).forEach(function (f, i) {
      var col = i % 2, row = Math.floor(i / 2);
      var fx = x + 24 + col * 284, fyy = fy + 24 + row * 22;
      KL.HUD.text(ctx, (game.feats[f.id] ? '★ ' : '☆ ') + f.name, fx, fyy, 14.5,
        game.feats[f.id] ? '#ffd23e' : '#7d929e', 'left', 700);
    });
    KL.HUD.text(ctx, '+12 more feats in the season log · H to close', x + 24, fy + 24 + 6 * 22 + 6, 13.5, '#a9bcc6', 'left', 700);
  }

  /* Career panel: season log + flight recorder trace + feats/refits. */
  function drawCareer(ctx, W, H, game) {
    var w = 430, h = 470, x = W - w - 18, y = 196;
    KL.HUD.panel(ctx, x, y, w, h, 0.9);
    KL.HUD.text(ctx, 'SEASON LOG', x + 20, y + 36, 26, '#ffd23e');
    KL.HUD.text(ctx, game.credits + '◉ · ★' + game.medals + ' · FEATS ' + featCount(game) + '/24',
      x + w - 20, y + 36, 17, '#ffffff', 'right');
    var log = game.seasonLog.slice(-6);
    if (!log.length) KL.HUD.text(ctx, 'No sorties logged yet — fly one!', x + 20, y + 68, 16, '#a9bcc6', 'left', 700);
    log.forEach(function (entry, i) {
      KL.HUD.text(ctx, entry, x + 20, y + 68 + i * 26, 16.5, i === log.length - 1 ? '#ffffff' : '#b9cdd6', 'left', 700);
    });
    var ry = y + 68 + Math.max(1, log.length) * 26 + 18;
    KL.HUD.text(ctx, 'FLIGHT RECORDER', x + 20, ry, 17, '#9fd8e8');
    // altitude trace
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    KL.Aircraft.roundRect(ctx, x + 20, ry + 10, w - 40, 74, 8); ctx.fill();
    var trace = game.recorder;
    if (trace.length > 1) {
      ctx.strokeStyle = '#57d977'; ctx.lineWidth = 2.6; ctx.beginPath();
      trace.forEach(function (v, i) {
        var px = x + 26 + i / (trace.length - 1) * (w - 52);
        var py = ry + 78 - Math.min(1, v / 3200) * 62;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      });
      ctx.stroke();
    }
    KL.HUD.text(ctx, 'ALT TRACE · ' + game.stats.rings + ' GATES · ' + game.stats.smooth + ' SMOOTH · ' +
      game.stats.landings + ' LANDINGS', x + 20, ry + 106, 14.5, '#a9bcc6', 'left', 700);
    var fy = ry + 140;
    KL.HUD.text(ctx, 'REFITS FITTED: ' + Object.keys(game.ownedRefits).length + '/18', x + 20, fy, 16, '#ffffff');
    FEATS.slice(0, 8).forEach(function (f, i) {
      var col = i % 2, row = Math.floor(i / 2);
      KL.HUD.text(ctx, (game.feats[f.id] ? '★ ' : '☆ ') + f.name,
        x + 20 + col * 205, fy + 28 + row * 24, 14.5,
        game.feats[f.id] ? '#ffd23e' : '#7d929e', 'left', 700);
    });
  }

  KL.Meta = {
    REFITS: REFITS, FEATS: FEATS, modsFor: modsFor, unlock: unlock,
    featCount: featCount, drawHangar: drawHangar, drawCareer: drawCareer
  };
})();
