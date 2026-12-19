'use strict';
/* Damage per surface + landing judgement. Wings, flap jam, engine
   ash ingestion, bird strikes, belly landings — each leaves a mark
   on the panel and on how the plane flies. */
(function () {
  function freshDamage() {
    return { lwing: 100, rwing: 100, flap: 100, engine: 100, tail: 100 };
  }
  function hurt(s, surface, amount, cause, game) {
    s.damage[surface] = Math.max(0, s.damage[surface] - amount);
    if (game) {
      game.banner = { text: cause, sub: surface.toUpperCase() + ' ' + Math.round(s.damage[surface]) + '%', t: 3.2, color: '#ff7a1a' };
      KL.Radio.say(game, 'Mayday traffic: ' + cause.toLowerCase() + ', Kaldera continuing.');
      if (KL.Audio) KL.Audio.warning();
    }
    // flap jam: a wrecked flap stops responding
    if (surface === 'flap' && s.damage.flap < 35) s.flapJammed = true;
    return s.damage[surface];
  }
  /* Grade a touchdown. fpm + centreline + speed -> verdict + points. */
  function gradeLanding(opts) {
    var fpm = Math.abs(opts.fpm), off = Math.abs(opts.centreline), kt = opts.speed;
    var verdict, pts, cause = '';
    if (!opts.gearDown) { verdict = 'BELLY LANDING'; pts = 40; cause = 'Gear was up — sparks, shame, survival.'; }
    else if (fpm > 820 || kt > 112 || off > 30) {
      verdict = 'CRASH'; pts = 0;
      cause = fpm > 820 ? 'Slammed in at ' + Math.round(fpm) + ' fpm — gear collapsed.'
        : kt > 112 ? 'Touched down at ' + Math.round(kt) + ' kt — ran out of strip.'
        : 'Off the strip edge — cartwheeled into the terraces.';
    } else if (fpm <= 260 && off <= 9 && kt <= 86) {
      verdict = 'SMOOTH'; pts = 300; cause = 'Greased it. The village kids applaud.';
    } else if (fpm <= 520 && off <= 18) {
      verdict = 'FIRM'; pts = 180; cause = 'Firm but honest. Mail intact.';
    } else {
      verdict = 'ROUGH'; pts = 90; cause = 'Bounced twice, bent something, walked away.';
    }
    if (opts.ashOnStrip && verdict !== 'CRASH') { pts += 60; cause += ' Ash on the strip: +60.'; }
    if (opts.medevac && fpm > 320 && verdict !== 'CRASH') { pts = Math.floor(pts / 2); cause += ' Patient felt that — half points.'; }
    return { verdict: verdict, pts: pts, cause: cause, fpm: Math.round(fpm) };
  }
  /* Random-ish hazards checked each second of flight. */
  function hazards(game, dt) {
    var s = game.plane;
    game.hazardTimer = (game.hazardTimer || 0) - dt;
    if (game.hazardTimer > 0 || s.onGround || game.crashed) return;
    game.hazardTimer = 1;
    // bird strike low over the coast / villages
    if (s.y < 190 && s.speed > 62 && Math.random() < 0.012) {
      hurt(s, Math.random() < 0.5 ? 'lwing' : 'rwing', 9 + Math.random() * 8, 'BIRD STRIKE!', game);
      game.stats.birdStrikes++;
    }
    // ash ingestion inside the plume (filter refit softens it)
    if (s.inAsh) {
      var rate = game.mods.ashFilter ? 0.35 : 1.5;
      if (game.pressOnRisk) rate *= 1.8;
      s.damage.engine = Math.max(18, s.damage.engine - rate);
      if (Math.floor(game.time) % 4 === 0) {
        game.banner = {
          text: 'ASH INGESTION — ENGINE ' + Math.round(s.damage.engine) + '%',
          sub: 'POWER -' + Math.round(100 - s.damage.engine) + '% · EGT CLIMBING',
          t: 2.6, color: '#ff7a1a'
        };
      }
    }
    // wing damage pulls the plane toward the hurt side
    if (s.damage.lwing < 55) s.roll -= dt * 2.2;
    if (s.damage.rwing < 55) s.roll += dt * 2.2;
  }
  KL.Damage = { freshDamage: freshDamage, hurt: hurt, gradeLanding: gradeLanding, hazards: hazards };
})();
