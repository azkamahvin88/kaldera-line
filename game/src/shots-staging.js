'use strict';
/* Deterministic staging for the four store screenshots (?shot=1..4).
   Each shot puts the REAL game into a real moment — same renderer,
   same HUD, same physics state — just placed at the good second:
   cover bank toward a gold gate, cockpit final, ash ingestion,
   touchdown on the terrace strip with the career panel open. */
(function () {
  function seedPlume(game, cx, cy, cz, spread, count) {
    game.weather.plume = [];
    for (var i = 0; i < count; i++) {
      var a = KL.World.hash(i, 91) * Math.PI * 2;
      var d = KL.World.hash(i, 97) * spread;
      game.weather.plume.push({
        x: cx + Math.cos(a) * d, y: cy + (KL.World.hash(i, 101) - 0.35) * spread * 0.55,
        z: cz + Math.sin(a) * d, vx: -14, vy: 18, vz: 10,
        life: KL.World.hash(i, 103) * 8, max: 22, r: 90 + KL.World.hash(i, 107) * 150
      });
    }
  }
  function base(game, sortieIdx) {
    game.startSortie(sortieIdx);
    game.mode = 'fly'; game.panel = null; game.shotFreeze = true;
    game.credits = 3840; game.medals = 3; game.score = 2450;
    game.completed = { 1: true, 2: true, 3: true, 4: true };
    game.feats = { 'first-flight': true, 'first-ring': true, 'combo-3': true, 'combo-5': true, 'smooth-1': true, 'mail-1': true };
    game.ownedRefits = { 'kestrel-engine': true, 'kestrel-filter': true, 'kestrel-lights': true };
    game.seasonLog = [
      'S1 First Post to Soro — SMOOTH +220◉ ★',
      'S2 Terrace Ring Tour — 6/6 gates +300◉',
      'S3 Sawah Supply Drop — on target +320◉',
      'S4 Medevac Gentle Hands — 1.4g max +420◉ ★',
      'S5 Ashfall Post Run — in progress…'
    ];
    game.recorder = [];
    for (var i = 0; i < 90; i++) game.recorder.push(300 + Math.sin(i / 9) * 700 + i * 16);
    game.radio = null;
  }
  function applyShot(game, n) {
    var s;
    if (n === 1) {
      base(game, 4); // Ashfall Post Run
      s = game.plane;
      s.x = 300; s.y = 520; s.z = 1300; s.heading = 356; s.pitch = 6; s.roll = -27;
      s.speed = 118; s.throttle = 0.78; s.rpm = 2280; s.vspeed = 2.4;
      s.fuel = 68; s.gear = false; s.flap = 0; s.onGround = false;
      s.damage = { lwing: 92, rwing: 100, flap: 100, engine: 88, tail: 100 };
      game.stage = 1; game.combo = 5; game.nextRing = 5;
      // gold gate dead ahead of the nose, course bending to the volcano
      var f = KL.Flight.forwardVec(s.heading, 0);
      game.rings = [];
      for (var i = 0; i < 6; i++) {
        var d = 340 + i * 620;
        game.rings.push({
          n: i + 1, r: 66,
          x: s.x + f.x * d + i * i * 26, z: s.z + f.z * d,
          y: s.y + 14 + i * 46
        });
      }
      game.nextRing = 0; game.rings[0].n = 6;
      game.weather.ashActive = true; game.weather.fieldClosesIn = 42;
      game.weather.ashFrontZ = -1750;
      game.decision = KL.Decision.makeDecision(game.sortie, game.weather,
        KL.Campaign.stripById('tera'), KL.Campaign.stripById('soro'));
      game.banner = { text: 'GATE 6 CLEAN ×5  +200', sub: 'COMBO ×5 · NEXT GATE LIT GOLD', t: 99, color: '#ffd23e' };
      game.checklistOverride = [
        { label: 'Takeoff Kala Coastal', done: true, pts: 50 },
        { label: 'Gates 5/6 threaded', done: true, pts: 650 },
        { label: 'Mail sacks aboard', done: true, pts: 100 },
        { label: 'Beat the ash front', done: false, active: true, pts: 300 },
        { label: 'Land Tera Terrace', done: false, pts: 300 }
      ];
      seedPlume(game, KL.World.VOLCANO.x - 720, 980, KL.World.VOLCANO.z + 520, 640, 110);
    } else if (n === 2) {
      base(game, 4);
      s = game.plane;
      var kala = KL.Campaign.stripById('kala');
      s.x = 22; s.y = kala.elev + 64; s.z = 780; s.heading = 1; s.pitch = -7; s.roll = 4;
      s.speed = 74; s.throttle = 0.34; s.rpm = 1420; s.vspeed = -3.4;
      s.fuel = 41; s.gear = true; s.flap = 2; s.onGround = false;
      game.cameraMode = 'cockpit'; game.stage = 2;
      game.targetStrip = kala;
      game.weather.ashActive = true; game.weather.fieldClosesIn = 95;
      game.weather.ashFrontZ = -2300;
      game.decision = KL.Decision.makeDecision(game.sortie, game.weather, kala,
        KL.Campaign.stripById('soro'));
      game.banner = null;
      game.radio = { line: 'Kala Tower: Kaldera, final 36, wind 310 at 16, PAPI two-and-two, ash behind you.', t: 99 };
      game.checklistOverride = [
        { label: 'Takeoff + climb 800 ft', done: true, pts: 50 },
        { label: 'Gates 6/6 threaded', done: true, pts: 800 },
        { label: 'Decision: land now', done: true, pts: 150 },
        { label: 'Gear down · flap LAND', done: true, pts: 50 },
        { label: 'Touch down smooth', done: false, active: true, pts: 300 }
      ];
      seedPlume(game, KL.World.VOLCANO.x - 500, 1050, KL.World.VOLCANO.z + 300, 620, 70);
    } else if (n === 3) {
      base(game, 7); // Volcano Rim Rings
      s = game.plane;
      s.x = -650; s.y = 520; s.z = -1500; s.heading = 35; s.pitch = 2; s.roll = 19;
      s.speed = 104; s.throttle = 0.92; s.rpm = 2480; s.vspeed = 0.8;
      s.fuel = 52; s.gear = false; s.flap = 0; s.onGround = false; s.inAsh = true;
      s.damage = { lwing: 84, rwing: 71, flap: 63, engine: 74, tail: 90 };
      game.stage = 1; game.combo = 3;
      var f3 = KL.Flight.forwardVec(s.heading, 0);
      game.rings = [0, 1, 2].map(function (i) {
        var d = 520 + i * 700;
        var right = 150 + i * 60;
        return { n: 5 + i, r: 66,
          x: s.x + f3.x * d + Math.cos(s.heading * Math.PI / 180) * right,
          z: s.z + f3.z * d + Math.sin(s.heading * Math.PI / 180) * right,
          y: s.y - 72 + i * 46 };
      });
      game.nextRing = 0;
      game.weather.ashActive = true; game.weather.fieldClosesIn = 138;
      game.weather.ashFrontZ = -1200;
      game.decision = null;
      game.banner = { text: 'ASH INGESTION — ENGINE 74%', sub: 'POWER −18% · EGT CLIMBING · FIELD CLOSES 2:18', t: 99, color: '#ff7a1a' };
      game.radio = { line: 'Ops: ash front swallowing Tera strip — divert window closing!', t: 99 };
      game.checklistOverride = [
        { label: 'Takeoff Tera Terrace', done: true, pts: 50 },
        { label: 'Rim gates 4/7', done: true, pts: 520 },
        { label: 'Survive the plume', done: false, active: true, pts: 250 },
        { label: 'Divert before closure', done: false, pts: 300 },
        { label: 'Land Soro Village', done: false, pts: 300 }
      ];
      seedPlume(game, s.x + 520, s.y + 190, s.z - 760, 680, 110);
    } else if (n === 4) {
      base(game, 1); // Terrace Ring Tour, touchdown at Tera
      s = game.plane;
      var tera = KL.Campaign.stripById('tera');
      s.x = tera.x + 7; s.y = tera.elev + 2; s.z = tera.z + 120; s.viewOffsetX = -230;
      s.heading = 0; s.pitch = 1; s.roll = -3;
      s.speed = 49; s.throttle = 0.08; s.rpm = 840; s.vspeed = 0;
      s.fuel = 37; s.gear = true; s.flap = 2; s.onGround = true;
      game.stage = 2; game.targetStrip = tera; game.panel = 'career';
      game.camOffsetX = -230; game.planeSpan = 500; game.hideChecklist = true;
      game.weather.windDir = 285; game.weather.windSpeed = 15;
      game.banner = { text: 'TOUCHDOWN 182 FPM — SMOOTH +300', sub: 'CENTRELINE 7 M · CROSSWIND 14 KT · ★ GOLD', t: 99, color: '#7ee787' };
      game.radio = { line: 'Tera: welcome home, Kaldera. Mail cart is rolling.', t: 99 };
      game.checklistOverride = [
        { label: 'Takeoff Kala Coastal', done: true, pts: 50 },
        { label: 'Gates 6/6 · combo ×5', done: true, pts: 800 },
        { label: 'Decision: press on', done: true, pts: 300 },
        { label: 'Crosswind landing', done: true, pts: 150 },
        { label: 'SMOOTH touchdown', done: true, pts: 300 }
      ];
      seedPlume(game, KL.World.VOLCANO.x - 500, 1050, KL.World.VOLCANO.z + 300, 620, 60);
    }
    game.score = 2450;
    return game;
  }
  KL.Shots = { applyShot: applyShot };
})();
