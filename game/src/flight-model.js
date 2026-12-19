'use strict';
/* KALDERA LINE flight model.
   Arcade-but-honest: energy, stall, flap/gear drag, crosswind drift,
   ground roll, g-load for the medevac sorties. Units: metres, knots
   for the pilot-facing speed, degrees for attitude. World axes:
   x = east, y = up, z = south (so north is -z, heading 0 = north). */
(function () {
  var D2R = Math.PI / 180;
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function forwardVec(headingDeg, pitchDeg) {
    var h = headingDeg * D2R, p = pitchDeg * D2R;
    return { x: Math.sin(h) * Math.cos(p), y: Math.sin(p), z: -Math.cos(h) * Math.cos(p) };
  }

  /* One physics step. `s` is the plane state, `inp` the pilot input,
     `env` carries wind, airframe stats, refit modifiers and ground. */
  function step(s, inp, env, dt) {
    var st = env.stats;
    // --- throttle -------------------------------------------------
    if (inp.throttleUp) s.throttle = clamp(s.throttle + dt * 0.55, 0, 1);
    if (inp.throttleDown) s.throttle = clamp(s.throttle - dt * 0.55, 0, 1);
    if (inp.throttleSet !== null && inp.throttleSet !== undefined) {
      s.throttle = clamp(inp.throttleSet, 0, 1);
    }
    var engineHealth = clamp(s.damage.engine / 100, 0, 1);
    var power = s.fuel > 0 ? s.throttle * engineHealth * env.powerMul : 0;
    s.rpm = lerp(s.rpm, 620 + power * 2050, 1 - Math.exp(-dt * 3.2));

    // --- attitude -------------------------------------------------
    var authority = clamp(s.speed / 70, 0.25, 1.15); // controls bite with speed
    if (s.stalled) authority *= 0.45;
    var targetRoll = clamp(inp.roll * 62, -68, 68);
    s.roll = lerp(s.roll, targetRoll, 1 - Math.exp(-dt * 3.4 * authority));
    if (inp.pitch !== 0) {
      s.pitch = clamp(s.pitch + inp.pitch * 34 * authority * dt, -34, 30);
    } else {
      s.pitch = lerp(s.pitch, s.onGround ? 0 : 2.5, 1 - Math.exp(-dt * 0.7));
    }
    // banked turn + rudder yaw
    var turnRate = Math.tan(s.roll * D2R) * 9.81 / Math.max(18, s.speed * 0.514) / D2R;
    s.heading = (s.heading + clamp(turnRate, -26, 26) * dt + inp.yaw * 14 * authority * dt + 360) % 360;
    s.gLoad = 1 / Math.max(0.42, Math.cos(s.roll * D2R)) + Math.max(0, inp.pitch) * 0.35;

    // --- speed / energy -------------------------------------------
    var flapDrag = s.flap * 7.5, gearDrag = s.gear ? 5 : 0;
    var drag = 14 + flapDrag + gearDrag + Math.abs(s.roll) * 0.10;
    var thrust = power * st.power;
    var gravityAlongPath = -Math.sin(s.pitch * D2R) * 118;
    var dragTerm = drag * Math.pow(s.speed / st.cruise, 2) * 2.2;
    var accel = (thrust - dragTerm) * 0.5 + gravityAlongPath * 0.42;
    if (s.onGround) {
      accel -= inp.brake ? 46 : 7;                 // rolling resistance / brakes
      if (s.speed < 2 && s.throttle < 0.08) accel = Math.min(accel, 0);
    }
    s.speed = clamp(s.speed + accel * dt, 0, st.vne);

    // stall: below stall speed (flaps lower it) the nose drops, lift fades
    var stallSpeed = st.stall - s.flap * 7;
    s.stalled = !s.onGround && s.speed < stallSpeed;
    if (s.stalled) s.pitch = lerp(s.pitch, -13, 1 - Math.exp(-dt * 2.4));

    // --- vertical + horizontal motion ------------------------------
    var fwd = forwardVec(s.heading, s.pitch);
    var speedMs = s.speed * 0.514;
    var liftFactor = clamp(s.speed / (stallSpeed + 16), 0, 1.12);
    var climb = fwd.y * speedMs * liftFactor;
    if (!s.onGround && s.speed < stallSpeed + 6) climb -= (stallSpeed + 6 - s.speed) * 0.55;
    if (s.onGround) climb = s.speed > st.rotate && s.pitch > 5 ? 1.2 + (s.speed - st.rotate) * 0.30 : 0;
    s.vspeed = lerp(s.vspeed, climb, 1 - Math.exp(-dt * 2.6)); // m/s, + up

    var windMs = env.windSpeed * 0.514;
    var windTo = (env.windDir + 180) * D2R; // windDir = where it blows FROM
    var gust = env.gust * 0.514;
    s.x += (fwd.x * speedMs * Math.cos(s.pitch * D2R) + Math.sin(windTo) * windMs + gust * 0.6) * dt;
    s.z += (fwd.z * speedMs * Math.cos(s.pitch * D2R) - Math.cos(windTo) * windMs) * dt;
    s.y += s.vspeed * dt;
    if (s.onGround && s.vspeed > 0.4 && s.y > env.groundY + 1.2) s.onGround = false;

    // --- fuel -------------------------------------------------------
    var burn = (0.22 + s.throttle * 1.55) * env.fuelMul;
    s.fuel = clamp(s.fuel - burn * dt, 0, 100);
    s.bingo = s.fuel <= 25 && s.fuel > 0;
    s.flightTime += dt;
    return s;
  }

  /* Crosswind component (kt) for a runway heading; + = from the right. */
  function crosswind(windDir, windSpeed, runwayHeading) {
    var rel = (windDir - runwayHeading) * D2R;
    return { cross: Math.sin(rel) * windSpeed, head: Math.cos(rel) * windSpeed };
  }

  KL.Flight = { step: step, forwardVec: forwardVec, crosswind: crosswind, clamp: clamp, lerp: lerp, D2R: D2R };
})();
