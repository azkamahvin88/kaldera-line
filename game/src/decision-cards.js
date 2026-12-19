'use strict';
/* Decision cards: when the ash front threatens the destination the
   pilot must choose — LAND NOW [K], DIVERT [J], or PRESS ON [O] —
   each with real, different consequences for points, fuel, damage
   and which strip the landing leg targets. */
(function () {
  function makeDecision(sortie, weather, currentStrip, altStrip) {
    var closes = weather.ashActive ? weather.fieldClosesIn : 42;
    return {
      active: true, chosen: null, timer: 14,
      closesIn: closes,
      title: 'ASHFALL ' + fmt(closes) + ' — ' + currentStrip.name + ' CLOSING',
      options: [
        { key: 'K', label: 'LAND NOW', detail: currentStrip.name + ' · +150 pts · ash on the strip',
          effect: 'land' },
        { key: 'J', label: 'DIVERT TO ' + altStrip.name.split(' ')[0],
          detail: 'Safe strip · −fuel · +80 pts', effect: 'divert' },
        { key: 'O', label: 'PRESS ON', detail: 'Finish the leg · +300 pts · engine risk',
          effect: 'press' }
      ]
    };
  }
  function fmt(sec) {
    sec = Math.max(0, Math.ceil(sec));
    return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  }
  /* Apply the choice to game state. Returns a radio line. */
  function apply(game, effect) {
    var d = game.decision;
    d.chosen = effect; d.active = false;
    if (effect === 'land') {
      game.score += 150; game.stage = 2;
      return 'Tower: cleared to land NOW, ash on the threshold. Good call.';
    }
    if (effect === 'divert') {
      game.score += 80;
      game.plane.fuel = Math.max(4, game.plane.fuel - 9);
      game.targetStrip = game.altStrip; game.stage = 2;
      return 'Tower: divert approved, ' + game.altStrip.name + ' is clear. Fuel noted.';
    }
    game.score += 300;
    game.pressOnRisk = true;
    return 'Tower: …your funeral, Kaldera. Ash ingestion likely. +300 if you make it.';
  }
  function draw(ctx, W, y, decision, weather) {
    if (!decision || (!decision.active && !decision.chosen)) return;
    var w = 640, x = W / 2 - w / 2;
    var closes = weather.ashActive ? weather.fieldClosesIn : decision.closesIn;
    ctx.fillStyle = 'rgba(60,18,8,0.88)';
    KL.Aircraft.roundRect(ctx, x, y, w, 92, 14); ctx.fill();
    ctx.strokeStyle = '#ff7a1a'; ctx.lineWidth = 3; ctx.stroke();
    KL.HUD.text(ctx, '⚠ ASHFALL ' + fmt(closes) + ' — FIELD CLOSES ' + fmt(closes),
      W / 2, y + 32, 25, '#ffb03a', 'center');
    if (decision.active) {
      var labels = decision.options.map(function (o) { return o.label + ' [' + o.key + ']'; }).join('   /   ');
      KL.HUD.text(ctx, labels, W / 2, y + 64, 19.5, '#ffffff', 'center');
      KL.HUD.text(ctx, 'choose in ' + Math.ceil(decision.timer) + 's — consequences are real',
        W / 2, y + 84, 13.5, '#ffd9b0', 'center', 700);
    } else {
      KL.HUD.text(ctx, 'DECISION: ' + decision.chosen.toUpperCase() + ' — consequences applied',
        W / 2, y + 64, 20, '#7ee787', 'center');
    }
  }
  KL.Decision = { makeDecision: makeDecision, apply: apply, draw: draw, fmt: fmt };
})();
