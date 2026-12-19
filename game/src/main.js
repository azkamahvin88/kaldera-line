'use strict';
/* KALDERA LINE — main loop and game state.
   Bush-plane relief mail over terraced isles while an ash front
   closes the strips. 12 sorties x 3 stages, 3 airframes, 18 refits,
   24 feats. Hand-rolled canvas renderer, generated audio, no network. */
(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var W = canvas.width, H = canvas.height;
  var clamp = KL.Flight.clamp;

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    canvas.style.width = Math.floor(W * scale) + 'px';
    canvas.style.height = Math.floor(H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas); fitCanvas();

  var game = {
    mode: 'menu', panel: null, paused: false, shotFreeze: false,
    time: 0, frame: 0, sortieIdx: 0, sortie: KL.Campaign.SORTIES[0],
    airframe: KL.Aircraft.AIRFRAMES[0],
    ownedAirframes: { kestrel: true }, ownedRefits: {}, feats: {},
    credits: 650, medals: 0, score: 0, completed: {}, seasonLog: [],
    recorder: [], clickZones: [], cameraMode: 'chase', camOffsetX: 0,
    planeSpan: 540, stats: { rings: 0, smooth: 0, landings: 0, birdStrikes: 0 },
    banner: null, radio: null, decision: null, checklistOverride: null
  };
  game.mods = KL.Meta.modsFor(game);

  function freshPlane(strip) {
    return {
      x: strip.x, y: strip.elev + 1.7, z: strip.z + strip.len / 2 - 110,
      heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0, rpm: 620,
      vspeed: 0, fuel: 100, flap: 0, flapJammed: false, gear: true,
      onGround: true, stalled: false, bingo: false, inAsh: false,
      gLoad: 1, flightTime: 0, damage: KL.Damage.freshDamage()
    };
  }

  game.startSortie = function (idx) {
    game.sortieIdx = clamp(idx, 0, KL.Campaign.SORTIES.length - 1);
    game.sortie = KL.Campaign.SORTIES[game.sortieIdx];
    game.homeStrip = KL.Campaign.stripById(game.sortie.from);
    game.targetStrip = KL.Campaign.stripById(game.sortie.to);
    game.altStrip = KL.World.STRIPS.filter(function (s) {
      return s.id !== game.targetStrip.id && s.id !== game.homeStrip.id;
    })[0] || KL.World.STRIPS[0];
    game.plane = freshPlane(game.homeStrip);
    game.weather = KL.Weather.makeWeather(game.sortie);
    KL.Weather.initClouds(game.weather);
    game.rings = KL.Campaign.buildRings(game.sortie);
    game.nextRing = 0; game.combo = 0; game.lastRingAt = -99;
    game.dropTarget = KL.Campaign.dropTarget(game.sortie);
    game.cargo = null; game.cratesLeft = 2; game.dropped = false;
    game.stage = 0; game.stageTime = 0; game.decision = null;
    game.decisionAt = 16; game.pressOnRisk = false;
    game.crashed = false; game.finished = false; game.tookOff = false;
    game.sortieScore0 = game.score; game.maxG = 1; game.gWarned = false;
    game.checklistOverride = null; game.camOffsetX = 0; game.planeSpan = 540; game.plane.viewOffsetX = 0; game.hideChecklist = false;
    game.cameraMode = 'chase'; game.panel = null; game.mode = 'fly';
    game.paused = false; game.shotFreeze = false;
    game.mods = KL.Meta.modsFor(game);
    game.dayFrac = game.sortie.type === 'beacon' ? 0.88
      : (game.sortie.n === 10 ? 0.84 : 0.34 + (game.sortie.n % 4) * 0.09);
    game.banner = {
      text: 'SORTIE ' + game.sortie.n + ': ' + game.sortie.title.toUpperCase(),
      sub: KL.Campaign.TYPE_LABEL[game.sortie.type] + ' · ' + game.homeStrip.name +
        ' → ' + game.targetStrip.name + ' · ' + game.sortie.pay + '◉',
      t: 4.2, color: '#ffd23e'
    };
    KL.Radio.towerLine(game, 'start');
  };

  function checklistItems() {
    if (game.checklistOverride) return game.checklistOverride;
    var s = game.sortie;
    var items = [
      { label: 'Takeoff ' + game.homeStrip.name, done: game.tookOff, active: game.stage === 0, pts: 50 },
      { label: (s.type === 'supply' || s.type === 'mail')
          ? 'Drop over target' + (game.dropped ? ' ✓' : '')
          : 'Gates ' + game.nextRing + '/' + game.rings.length + ' threaded',
        done: game.stage > 1 || game.dropped, active: game.stage === 1, pts: 100 },
      { label: s.type === 'medevac' ? 'Stay under ' + (s.n === 10 ? '1.6' : '1.8') + ' g (max ' + game.maxG.toFixed(1) + ')'
          : game.weather.ashActive ? 'Beat the ash front' : 'Decision card',
        done: !!(game.decision && game.decision.chosen), active: game.stage === 1, pts: 150 },
      { label: 'Land ' + game.targetStrip.name, done: game.finished, active: game.stage === 2, pts: 300 }
    ];
    return items;
  }

  function addScore(pts, label) {
    game.score += pts;
    if (label) game.banner = { text: label + '  +' + pts, sub: '', t: 2.8, color: '#ffd23e' };
  }

  function completeSortie(grade, strip) {
    game.finished = true; game.mode = 'done';
    var pay = Math.round(game.sortie.pay * (game.dropped ? game.mods.cargoMul : 1));
    if (strip.id !== game.targetStrip.id) pay = Math.floor(pay / 2);
    game.credits += pay;
    var sortiePts = game.score - game.sortieScore0;
    var gold = grade.verdict === 'SMOOTH' && sortiePts >= 700;
    if (gold) { game.medals++; KL.Meta.unlock(game, 'medal'); }
    game.completed[game.sortie.n] = true;
    game.seasonLog.push('S' + game.sortie.n + ' ' + game.sortie.title + ' — ' +
      grade.verdict + ' ' + grade.fpm + 'fpm +' + pay + '◉' + (gold ? ' ★' : ''));
    game.banner = {
      text: 'TOUCHDOWN ' + grade.fpm + ' FPM — ' + grade.verdict + ' +' + grade.pts,
      sub: grade.cause + ' · PAY ' + pay + '◉' + (gold ? ' · ★ GOLD MEDAL' : ''),
      t: 99, color: grade.verdict === 'SMOOTH' ? '#7ee787' : '#ffd23e'
    };
    KL.Audio.fanfare();
    // feats
    if (game.sortie.type === 'mail') KL.Meta.unlock(game, 'mail-1');
    if (game.sortie.type === 'beacon') KL.Meta.unlock(game, 'dusk');
    if (game.sortie.n === 8) KL.Meta.unlock(game, 'volcano');
    if (game.sortie.type === 'medevac' && game.maxG <= (game.sortie.n === 10 ? 1.6 : 1.8)) KL.Meta.unlock(game, 'medevac-1');
    if (game.plane.fuel < 10) KL.Meta.unlock(game, 'bingo');
    var cw = KL.Flight.crosswind(game.weather.windDir, game.weather.windSpeed, 0);
    if (Math.abs(cw.cross) >= 15) KL.Meta.unlock(game, 'crosswind');
    if (game.stats.birdStrikes > 0) KL.Meta.unlock(game, 'bird');
    if (game.weather.ashActive && game.weather.fieldClosesIn > 0) KL.Meta.unlock(game, 'ash-escape');
    var doneCount = Object.keys(game.completed).length;
    if (doneCount >= 6) KL.Meta.unlock(game, 'campaign-6');
    if (doneCount >= 12) KL.Meta.unlock(game, 'campaign-12');
    if (game.credits >= 5000) KL.Meta.unlock(game, 'rich');
  }

  function crash(cause) {
    if (game.crashed) return;
    game.crashed = true; game.mode = 'crashed';
    game.plane.speed = 0; game.plane.throttle = 0;
    game.seasonLog.push('S' + game.sortie.n + ' ' + game.sortie.title + ' — CRASH: ' + cause);
    game.banner = { text: 'CRASH — ' + cause.toUpperCase(), sub: 'Press R to fly it again · M campaign', t: 99, color: '#ff5a4e' };
    KL.Audio.warning(); KL.Audio.thump();
    KL.Radio.say(game, 'Ops: we see smoke. Rescue boat / truck rolling, Kaldera.');
  }

  function touchdown(strip, groundY) {
    var s = game.plane;
    var fpm = -s.vspeed * 196.85;
    var wasAirborne = !s.onGround && s.flightTime > 4 && game.tookOff;
    s.y = groundY + 1.7;
    if (!wasAirborne) { s.vspeed = 0; s.onGround = true; return; }
    s.onGround = true;
    var grade = KL.Damage.gradeLanding({
      fpm: fpm, centreline: strip ? s.x - strip.x : 99, speed: s.speed,
      gearDown: s.gear, ashOnStrip: !!(strip && KL.Weather.stripClosed(game.weather, strip)),
      medevac: game.sortie.type === 'medevac'
    });
    KL.Audio.thump();
    game.stats.landings++;
    if (grade.verdict === 'CRASH') {
      s.damage.lwing = Math.max(0, s.damage.lwing - 55);
      s.damage.rwing = Math.max(0, s.damage.rwing - 48);
      s.damage.engine = Math.max(0, s.damage.engine - 60);
      crash(grade.cause);
      return;
    }
    if (!s.gear) { s.damage.tail = Math.max(0, s.damage.tail - 30); s.damage.flap = Math.max(0, s.damage.flap - 25); }
    if (grade.verdict === 'ROUGH') KL.Damage.hurt(s, 'lwing', 12, 'ROUGH ARRIVAL', game);
    game.score += grade.pts;
    if (grade.verdict === 'SMOOTH') {
      game.stats.smooth++; KL.Meta.unlock(game, 'smooth-1');
      if (game.stats.smooth >= 5) KL.Meta.unlock(game, 'smooth-5');
      if (strip && Math.abs(s.x - strip.x) <= 3) KL.Meta.unlock(game, 'centreline');
    }
    s.vspeed = 0;
    if (game.stage === 2 && strip) completeSortie(grade, strip);
    else if (strip) {
      game.banner = { text: 'TOUCHDOWN ' + grade.fpm + ' FPM — ' + grade.verdict + ' +' + grade.pts,
        sub: grade.cause, t: 3.6, color: '#7ee787' };
    }
  }

  function update(dt) {
    game.time += dt; game.stageTime += dt;
    var s = game.plane, inp = input.poll();
    // ---- global keys
    if (input.consume('escape')) game.paused = !game.paused;
    if (input.consume('c')) game.cameraMode = game.cameraMode === 'chase' ? 'cockpit' : 'chase';
    if (input.consume('m')) { game.panel = game.panel === 'campaign' ? null : 'campaign'; if (game.mode !== 'fly') game.mode = 'menu'; }
    if (input.consume('h')) game.panel = game.panel === 'hangar' ? null : 'hangar';
    if (input.consume('l')) game.panel = game.panel === 'career' ? null : 'career';
    if (input.consume('r') && game.mode !== 'menu') game.startSortie(game.sortieIdx);
    if (input.consume('enter')) {
      if (game.mode === 'menu') game.startSortie(game.sortieIdx);
      else if (game.mode === 'done') game.startSortie(Math.min(11, game.sortieIdx + 1));
    }
    if (game.mode === 'menu' || game.paused) { input.clearPressed(); return; }

    if (input.consume('f')) {
      if (s.flapJammed) { game.banner = { text: 'FLAP JAMMED!', sub: 'Damage ' + Math.round(s.damage.flap) + '% — land fast, land long', t: 2.4, color: '#ff7a1a' }; KL.Audio.warning(); }
      else { s.flap = (s.flap + 1) % 3; KL.Radio.say(game, 'Flap ' + ['UP', 'T/O', 'LAND'][s.flap] + '.'); }
    }
    if (input.consume('g')) { s.gear = !s.gear; KL.Radio.say(game, s.gear ? 'Gear down, three greens.' : 'Gear up.'); }
    if (input.consume(' ') && game.cratesLeft > 0 && !s.onGround) {
      game.cratesLeft--;
      game.cargo = { x: s.x, y: s.y - 3, z: s.z, vy: 0, vx: Math.sin(s.heading * Math.PI / 180) * s.speed * 0.4, vz: -Math.cos(s.heading * Math.PI / 180) * s.speed * 0.4 };
      KL.Audio.drop();
      KL.Radio.say(game, 'Cargo away! Watch the chute drift with the wind.');
    }
    // decision keys
    if (game.decision && game.decision.active) {
      game.decision.timer -= dt;
      game.decision.closesIn = Math.max(0, game.decision.closesIn - dt);
      var choice = input.consume('k') ? 'land' : input.consume('j') ? 'divert' : input.consume('o') ? 'press' : null;
      if (!choice && game.decision.timer <= 0) choice = 'press';
      if (choice) {
        KL.Radio.say(game, KL.Decision.apply(game, choice));
        KL.Meta.unlock(game, choice === 'divert' ? 'divert' : choice === 'press' ? 'press-on' : 'land-now');
        if (choice === 'land') KL.Radio.towerLine(game, 'final');
      }
    } else { input.consume('k'); input.consume('j'); input.consume('o'); }

    if (game.crashed || game.mode === 'done') {
      s.speed = Math.max(0, s.speed - dt * 22);
      s.x += Math.sin(s.heading * Math.PI / 180) * s.speed * 0.514 * dt;
      s.z -= Math.cos(s.heading * Math.PI / 180) * s.speed * 0.514 * dt;
      KL.Weather.update(game.weather, dt, game.time, s);
      input.clearPressed(); return;
    }

    // ---- weather + flight
    var gust = KL.Weather.update(game.weather, dt, game.time, s);
    game.gust = gust;
    s.inAsh = KL.Weather.inPlume(game.weather, s);
    var stats = Object.assign({}, game.airframe, { stall: game.airframe.stall - game.mods.stallBonus });
    KL.Flight.step(s, inp, {
      stats: stats, windDir: game.weather.windDir,
      windSpeed: game.weather.windSpeed, gust: gust,
      powerMul: game.mods.powerMul, fuelMul: game.mods.fuelMul,
      groundY: groundHeight(s.x, s.z)
    }, dt);
    KL.Audio.update(s);
    KL.Damage.hazards(game, dt);
    game.maxG = Math.max(game.maxG, s.gLoad);
    if (game.sortie.type === 'medevac' && s.gLoad > (game.sortie.n === 10 ? 1.6 : 1.8) && !game.gWarned) {
      game.gWarned = true; game.score = Math.max(0, game.score - 120);
      game.banner = { text: '⚠ G LIMIT — PATIENT ABOARD', sub: s.gLoad.toFixed(1) + 'g · −120 PTS · EASE THE TURNS', t: 3, color: '#ff7a1a' };
      KL.Audio.warning();
    }
    if (s.bingo && !game.bingoWarned) { game.bingoWarned = true; KL.Radio.towerLine(game, 'bingo'); }
    if (!s.bingo) game.bingoWarned = false;

    // ---- ground contact
    var gy = groundHeight(s.x, s.z);
    var strip = KL.World.stripAt(s.x, s.z);
    var water = KL.World.isWater(s.x, s.z, KL.World.heightAt(s.x, s.z));
    if (s.y <= gy + 1.7 && s.vspeed <= 0.25) {
      if (water && !strip) {
        if (game.airframe.gearType === 'float' && s.vspeed > -3.4 && s.speed < 78) {
          s.y = gy + 1.7; s.onGround = true; s.vspeed = 0;
          if (game.stage === 2) completeSortie({ verdict: 'SMOOTH', pts: 220, fpm: 140, cause: 'Alighted on the caldera lake.' }, game.targetStrip);
        } else if (!s.onGround && game.tookOff) crash(water === 'lake' ? 'ditched in the caldera lake' : 'ditched in the sea');
        else { s.y = gy + 1.7; s.onGround = true; }
      } else if (!strip && game.tookOff && !s.onGround && (s.speed > 58 || s.vspeed < -4.6)) {
        crash('flew into the terraces');
      } else {
        touchdown(strip, gy);
      }
    } else if (s.y > gy + 6) {
      if ((s.onGround || !game.tookOff) && s.speed > game.airframe.rotate - 6) {
        s.onGround = false;
        if (!game.tookOff) {
          game.tookOff = true; addScore(50);
          KL.Meta.unlock(game, 'first-flight');
          KL.Radio.say(game, 'Airborne! Climb through 800 ft for stage two.');
        }
      }
    }
    // world bounds: gentle turn-back warning
    if (Math.abs(s.x) > 5200 || s.z < -6800 || s.z > 2600) {
      s.heading = (s.heading + 180) % 360;
      s.x = clamp(s.x, -5000, 5000); s.z = clamp(s.z, -6600, 2400);
      KL.Radio.say(game, 'Ops: edge of the isles, Kaldera — turning you home.');
    }

    // ---- stages
    if (game.stage === 0 && game.tookOff && s.y > game.homeStrip.elev + 244) {
      game.stage = 1; game.stageTime = 0;
      addScore(50, 'STAGE 2: ' + game.sortie.stages[1].name);
      KL.Radio.towerLine(game, 'stage2');
      if (game.weather.ashActive) KL.Radio.towerLine(game, 'ash');
    }
    // rings
    if (game.stage >= 1 && game.nextRing < game.rings.length && !s.onGround) {
      var ring = game.rings[game.nextRing];
      var d = Math.hypot(s.x - ring.x, s.y - ring.y, s.z - ring.z);
      if (d < ring.r + 22) {
        var chained = game.time - game.lastRingAt < 16;
        game.combo = chained ? game.combo + 1 : 1;
        game.lastRingAt = game.time;
        var pts = Math.round((100 + (game.combo - 1) * 25) * (game.mods.lights && game.dayFrac > 0.8 ? 1.5 : 1));
        game.nextRing++; game.stats.rings++;
        addScore(pts, 'GATE ' + ring.n + ' CLEAN ×' + game.combo);
        KL.Audio.chime();
        KL.Meta.unlock(game, 'first-ring');
        if (game.combo >= 3) KL.Meta.unlock(game, 'combo-3');
        if (game.combo >= 5) KL.Meta.unlock(game, 'combo-5');
      }
    }
    // cargo fall
    if (game.cargo) {
      var c = game.cargo;
      c.vy = Math.min(9, c.vy + dt * 7);
      c.x += (c.vx + Math.sin((game.weather.windDir + 180) * Math.PI / 180) * game.weather.windSpeed * 0.3) * dt;
      c.z += c.vz * dt; c.y -= c.vy * dt;
      c.vx *= (1 - dt * 0.8); c.vz *= (1 - dt * 0.8);
      if (c.y <= groundHeight(c.x, c.z) + 1) {
        var dd = Math.hypot(c.x - game.dropTarget.x, c.z - game.dropTarget.z);
        if (dd < 150) {
          game.dropped = true;
          addScore(Math.round(250 * game.mods.cargoMul), 'DROP ON TARGET');
          KL.Meta.unlock(game, 'supply-1');
          if (game.stage === 1 && (game.sortie.type === 'supply' || game.sortie.type === 'mail')) {
            game.stage = 2; KL.Radio.towerLine(game, 'final');
          }
        } else {
          addScore(40, 'DROP ' + Math.round(dd) + 'M OFF TARGET');
          KL.Radio.say(game, 'Ops: drop ' + Math.round(dd) + ' m off. ' + game.cratesLeft + ' crate(s) left.');
        }
        game.cargo = null;
      }
    }
    if (game.stage === 1 && game.nextRing >= game.rings.length &&
        !(game.sortie.type === 'supply' && !game.dropped)) {
      game.stage = 2;
      var timeBonus = game.sortie.type === 'ring' ? Math.max(0, Math.round(240 - game.stageTime)) : 0;
      addScore(100 + timeBonus, 'STAGE 3: LANDING LEG');
      KL.Radio.towerLine(game, 'final');
    }
    // decision card trigger: every sortie, mid leg
    if (game.stage === 1 && !game.decision && game.stageTime > game.decisionAt) {
      game.decision = KL.Decision.makeDecision(game.sortie, game.weather,
        game.targetStrip, game.altStrip);
      KL.Audio.warning();
      KL.Radio.say(game, 'Ops: ash front update — decision card, Kaldera. K, J or O.');
    }
    // ash closed the target while pressing on
    if (game.weather.ashActive && game.weather.fieldClosesIn <= 0 && !game.ashClosedWarned) {
      game.ashClosedWarned = true;
      game.banner = { text: 'FIELD CLOSED — ASH ON THE STRIP', sub: 'Divert or land in ash for +60 and damage', t: 3.6, color: '#ff7a1a' };
      KL.Radio.say(game, 'Tower: field closed, ash on the strip. Your call, Kaldera.');
    }
    // recorder
    game.recTimer = (game.recTimer || 0) - dt;
    if (game.recTimer <= 0) {
      game.recTimer = 0.5;
      game.recorder.push(Math.max(0, s.y * 3.281));
      if (game.recorder.length > 220) game.recorder.shift();
    }
    if (game.banner && game.banner.t < 90) game.banner.t -= dt;
    if (game.radio) game.radio.t -= dt;
    input.clearPressed();
  }

  function groundHeight(x, z) {
    var strip = KL.World.stripAt(x, z);
    if (strip) return strip.elev;
    var h = KL.World.heightAt(x, z);
    var water = KL.World.isWater(x, z, h);
    if (water === 'lake') return KL.World.LAKE.elev;
    if (water === 'sea') return 0;
    return h;
  }

  game.onClick = function (mx, my) {
    var zones = game.clickZones || [];
    for (var i = zones.length - 1; i >= 0; i--) {
      var z = zones[i];
      if (mx >= z.x && mx <= z.x + z.w && my >= z.y && my <= z.y + z.h) {
        if (z.action === 'sortie') { game.sortieIdx = z.idx; KL.Audio.blip(); }
        else if (z.action === 'start') game.startSortie(game.sortieIdx);
        else if (z.action === 'airframe') {
          var af = KL.Aircraft.AIRFRAMES[z.idx];
          if (game.ownedAirframes[af.id]) { game.airframe = af; game.mods = KL.Meta.modsFor(game); }
          else if (game.credits >= af.price) {
            game.credits -= af.price; game.ownedAirframes[af.id] = true;
            game.airframe = af; game.mods = KL.Meta.modsFor(game);
            KL.Radio.say(game, 'Hangar: ' + af.name + ' is yours. Mind the paint.');
          } else KL.Radio.say(game, 'Hangar: ' + af.name + ' needs ' + af.price + '◉.');
        } else if (z.action === 'refit') {
          var r = KL.Meta.REFITS.filter(function (q) { return q.id === z.id; })[0];
          if (r && game.credits >= r.cost) {
            game.credits -= r.cost; game.ownedRefits[r.id] = true;
            game.mods = KL.Meta.modsFor(game);
            KL.Audio.chime();
            var fitted = Object.keys(game.ownedRefits).filter(function (id) {
              return id.indexOf(game.airframe.id) === 0;
            }).length;
            if (fitted >= 6) KL.Meta.unlock(game, 'refit-6');
          }
        }
        return;
      }
    }
  };

  var input = KL.Input.makeInput(canvas, game);

  function render() {
    var s = game.plane;
    var cam = KL.Camera.makeCamera(s, game.cameraMode, W, H);
    KL.World.drawSky(ctx, W, H, cam, game.dayFrac);
    KL.Weather.drawClouds(ctx, cam, game.weather);
    KL.World.drawTerrain(ctx, cam, game.time);
    KL.World.drawVolcanoGlow(ctx, cam, game.time);
    KL.World.STRIPS.forEach(function (strip) {
      KL.World.drawStrip(ctx, cam, strip, game.time,
        game.targetStrip && strip.id === game.targetStrip.id && game.stage === 2);
    });
    KL.World.drawVillages(ctx, cam, game.time);
    if ((game.sortie.type === 'supply' || game.sortie.type === 'mail') && !game.dropped) {
      KL.World.drawDropTarget(ctx, cam, game.dropTarget, game.time);
    }
    // rings far -> near
    var ringOrder = game.rings.map(function (r, i) { return { r: r, i: i, d: cam.distTo(r.x, r.y, r.z) }; })
      .sort(function (a, b) { return b.d - a.d; });
    ringOrder.forEach(function (o) {
      KL.World.drawRing(ctx, cam, o.r, game.time, o.i === game.nextRing, o.i < game.nextRing);
    });
    // cargo crate under chute
    if (game.cargo) {
      var cp = cam.project(game.cargo.x, game.cargo.y, game.cargo.z);
      if (cp) {
        var cs = Math.max(4, cp.s * 9);
        ctx.fillStyle = '#ff2e63';
        ctx.beginPath(); ctx.arc(cp.x, cp.y - cs * 1.6, cs * 1.5, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#8a5a2a'; ctx.fillRect(cp.x - cs / 2, cp.y - cs / 2, cs, cs);
      }
    }
    KL.Weather.drawPlume(ctx, cam, game.weather, game.time);
    // ash vignette when inside the plume
    if (s.inAsh) {
      ctx.fillStyle = 'rgba(74,70,72,0.17)'; ctx.fillRect(0, 0, W, H);
      for (var i = 0; i < 60; i++) {
        ctx.fillStyle = 'rgba(220,216,210,' + (0.25 + KL.World.hash(i, game.frame) * 0.4) + ')';
        ctx.fillRect(KL.World.hash(i * 3, Math.floor(game.frame / 3)) * W,
          KL.World.hash(i * 7, Math.floor(game.frame / 3)) * H, 3, 3);
      }
    }

    if (game.cameraMode === 'cockpit' && game.mode !== 'menu') {
      KL.Gauges.drawCockpit(ctx, W, H, s, game.frame, game.airframe);
    } else {
      var smoke = s.damage.engine < 62 || game.crashed ? 1 : 0;
      KL.Aircraft.drawPlane(ctx, W / 2 + game.camOffsetX, H * 0.615, game.planeSpan,
        s.roll, s.pitch, game.frame, game.airframe,
        { flap: s.flap, gear: s.gear, smoke: smoke, fire: game.crashed });
    }

    // ---------- HUD ----------
    if (!game.hideChecklist) KL.HUD.checklist(ctx, 12, 12,
      'S' + game.sortie.n + ' ' + game.sortie.title.toUpperCase(),
      checklistItems(), game.score);
    KL.HUD.headingTape(ctx, W / 2, 10, s.heading, 440);
    KL.HUD.minimap(ctx, W - 268, 12, 256, 182, s, game.weather, game.rings, game.nextRing, game.targetStrip);
    if (game.cameraMode !== 'cockpit') {
      KL.HUD.bigNumbers(ctx, s, W, H, game.panel === 'career');
      KL.Gauges.gaugeRow(ctx, s, W / 2, H - 56, 42);
    }
    if (game.cameraMode !== 'cockpit') {
      KL.HUD.fuelDamage(ctx, 12, H - 176, s);
      if (game.panel === 'career') {
        KL.HUD.windBox(ctx, 12, H - 286, game.weather, game.gust || 0, s.heading);
      } else if (game.panel !== 'hangar') {
        KL.HUD.windBox(ctx, W - 264, H - 110, game.weather, game.gust || 0, s.heading);
      }
    }
    KL.Decision.draw(ctx, W, 86, game.decision, game.weather);
    if (game.banner && game.banner.t > 0) {
      KL.HUD.banner(ctx, W, game.decision && game.decision.active ? 196 : 150,
        game.banner.text, game.banner.sub, game.banner.color,
        game.panel === 'career' ? 470 : W / 2);
    }
    KL.Radio.draw(ctx, W, H, game);
    if (game.mode === 'fly' && game.stage === 0 && s.onGround && !game.shotFreeze) {
      KL.Radio.drawPlanner(ctx, W, H, game);
    }
    // stage / credits strip, top-left under checklist
    if (!game.hideChecklist) KL.HUD.text(ctx, 'STAGE ' + (game.stage + 1) + '/3 · ' +
      game.sortie.stages[game.stage].name + ' · ' + game.credits + '◉ · ★' + game.medals,
      14, 226, 16, '#ffffff', 'left', 800);

    if (game.mode === 'menu' || game.panel === 'campaign') {
      KL.Campaign.drawCampaign(ctx, W, H, game);
    }
    if (game.panel === 'hangar') KL.Meta.drawHangar(ctx, W, H, game);
    if (game.panel === 'career') KL.Meta.drawCareer(ctx, W, H, game);
    if (game.paused) {
      ctx.fillStyle = 'rgba(6,18,24,0.66)'; ctx.fillRect(0, 0, W, H);
      KL.HUD.text(ctx, 'PAUSED', W / 2, H / 2 - 30, 64, '#ffd23e', 'center');
      KL.HUD.text(ctx, KL.Input.HELP, W / 2, H / 2 + 24, 17, '#ffffff', 'center', 700);
      KL.HUD.text(ctx, 'ESC resume · R restart sortie · M campaign', W / 2, H / 2 + 56, 17, '#9fd8e8', 'center', 700);
    }
    if (game.mode === 'done') {
      KL.HUD.text(ctx, 'ENTER next sortie · R refly · M campaign · H hangar', W / 2, H - 196, 19, '#ffffff', 'center');
    }
    if (game.mode === 'menu') {
      KL.HUD.text(ctx, KL.Input.HELP, W / 2, H - 18, 15, '#dfe9ee', 'center', 700);
    }
    window.__shotReady = true;
  }

  // boot: menu over the home strip, or a staged screenshot
  game.startSortie(0);
  game.mode = 'menu';
  var shotParam = /[?&]shot=([1-4])/.exec(window.location.search);
  if (shotParam) KL.Shots.applyShot(game, parseInt(shotParam[1], 10));
  window.KALDERA = game;
  window.KALDERA_COUNTS = {
    sorties: KL.Campaign.SORTIES.length,
    stages: KL.Campaign.SORTIES.reduce(function (a, s) { return a + s.stages.length; }, 0),
    airframes: KL.Aircraft.AIRFRAMES.length,
    refits: KL.Meta.REFITS.length,
    feats: KL.Meta.FEATS.length
  };

  var last = performance.now();
  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.frame++;
    if (!game.shotFreeze) update(dt);
    else { if (game.radio) game.radio.t = 99; }
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
