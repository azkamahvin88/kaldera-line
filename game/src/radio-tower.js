'use strict';
/* Radio tower chatter: queued lines with a blip, drawn as a tower
   strip. Also the pre-takeoff wind planner card. */
(function () {
  function say(game, line) {
    game.radio = { line: line, t: 5.5 };
    if (KL.Audio) KL.Audio.blip();
  }
  function towerLine(game, event) {
    var s = game.sortie;
    var lines = {
      start: 'Kala Tower: Kaldera, wind ' + s.windDir + ' at ' + s.windSpeed +
        ', runway 36, cleared for takeoff. Ash plume north, mind it.',
      stage2: 'Tower: airborne, contact Kaldera ops. Gates are lit gold.',
      final: 'Tower: ' + game.targetStrip.name + ' final, wind ' + game.weather.windDir +
        ' at ' + game.weather.windSpeed + ', PAPI two-and-two is the path.',
      bingo: 'Ops: bingo fuel, Kaldera. Nearest strip, no heroics.',
      ash: 'Ops: ash front moving south — field closure clock is running!'
    };
    if (lines[event]) say(game, lines[event]);
  }
  function draw(ctx, W, H, game) {
    if (!game.radio || game.radio.t <= 0) return;
    var w = Math.min(760, 120 + game.radio.line.length * 8.6);
    var x = W / 2 - w / 2, y = game.cameraMode === 'cockpit' ? H - 302 : H - 178;
    ctx.fillStyle = 'rgba(8,24,32,0.82)';
    KL.Aircraft.roundRect(ctx, x, y, w, 40, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,62,0.6)'; ctx.lineWidth = 1.6; ctx.stroke();
    KL.HUD.text(ctx, '📻 ' + game.radio.line, W / 2, y + 27, 17.5, '#ffe9a8', 'center', 800);
  }
  /* Wind planner shown on the ground before takeoff. */
  function drawPlanner(ctx, W, H, game) {
    var strip = game.homeStrip, wthr = game.weather;
    var cw = KL.Flight.crosswind(wthr.windDir, wthr.windSpeed, strip.heading);
    var w = 470, h = 196, x = W / 2 - w / 2, y = 168;
    KL.HUD.panel(ctx, x, y, w, h, 0.9);
    KL.HUD.text(ctx, 'WIND PLANNER — ' + strip.name + ' RWY 36', x + 22, y + 38, 21, '#ffd23e');
    KL.HUD.text(ctx, 'Wind ' + wthr.windDir + '° / ' + wthr.windSpeed + ' kt gusting +' +
      Math.abs(Math.round(KL.Weather.gustAt(wthr, game.time))), x + 22, y + 70, 19, '#ffffff', 'left', 800);
    KL.HUD.text(ctx, 'Headwind ' + Math.round(cw.head) + ' kt · Crosswind ' +
      Math.abs(Math.round(cw.cross)) + ' kt from the ' + (cw.cross >= 0 ? 'right' : 'left'),
      x + 22, y + 100, 19, Math.abs(cw.cross) > 15 ? '#ff7a1a' : '#7ee787', 'left', 800);
    KL.HUD.text(ctx, Math.abs(cw.cross) > 15
      ? '⚠ Strong crosswind: crab into it, land wing-low.'
      : '✓ Within limits. Rotate at ' + game.airframe.rotate + ' kt, climb 800 ft.',
      x + 22, y + 130, 17, '#ffffff', 'left', 700);
    if (wthr.ashActive) {
      KL.HUD.text(ctx, '⚠ ASH: field closes in ' + KL.Decision.fmt(wthr.fieldClosesIn) +
        ' — decision card en route.', x + 22, y + 160, 17, '#ffb03a', 'left', 800);
    } else {
      KL.HUD.text(ctx, 'Flap T/O (F) · throttle W · steer ←→↑↓ or mouse drag', x + 22, y + 160, 16, '#9fd8e8', 'left', 700);
    }
    KL.HUD.text(ctx, 'SORTIE ' + game.sortie.n + ': ' + game.sortie.title.toUpperCase() +
      ' · ' + KL.Campaign.TYPE_LABEL[game.sortie.type], x + 22, y + 186, 15, '#ffd23e', 'left', 800);
  }
  KL.Radio = { say: say, towerLine: towerLine, draw: draw, drawPlanner: drawPlanner };
})();
