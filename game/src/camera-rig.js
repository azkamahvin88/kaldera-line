'use strict';
/* Pinhole camera: world -> screen for the hand-rolled renderer.
   Chase sits behind/above the plane looking along its heading with a
   downward tilt (terrain fills the frame, almost no empty sky);
   cockpit looks straight along the nose. */
(function () {
  var D2R = Math.PI / 180;
  function makeCamera(state, mode, W, H) {
    var heading = state.heading, pitch;
    var cx = state.x, cy = state.y, cz = state.z;
    if (mode === 'cockpit') {
      pitch = state.pitch - 2;
      cy += 2.2;
    } else {
      pitch = state.pitch * 0.55 - 13;         // tilt down onto the isles
      var back = 46, up = 17;
      var h = heading * D2R;
      cx -= Math.sin(h) * back; cz += Math.cos(h) * back; cy += up;
    }
    var hh = heading * D2R, pp = pitch * D2R;
    var fwd = { x: Math.sin(hh) * Math.cos(pp), y: Math.sin(pp), z: -Math.cos(hh) * Math.cos(pp) };
    var right = { x: Math.cos(hh), y: 0, z: Math.sin(hh) };
    var upv = {
      x: right.y * fwd.z - right.z * fwd.y,
      y: right.z * fwd.x - right.x * fwd.z,
      z: right.x * fwd.y - right.y * fwd.x
    };
    var focal = H * 1.28;
    var horizonY = H / 2 - Math.tan(pp) * focal * 0.55;
    return {
      x: cx, y: cy, z: cz, heading: heading, pitch: pitch, focal: focal,
      horizonY: horizonY, W: W, H: H,
      project: function (x, y, z) {
        var dx = x - cx, dy = y - cy, dz = z - cz;
        var zf = dx * fwd.x + dy * fwd.y + dz * fwd.z;
        if (zf < 4) return null;
        var xr = dx * right.x + dy * right.y + dz * right.z;
        var yu = dx * upv.x + dy * upv.y + dz * upv.z;
        return { x: W / 2 + (state.viewOffsetX || 0) + xr / zf * focal, y: H / 2 - yu / zf * focal, z: zf, s: focal / zf };
      },
      distTo: function (x, y, z) {
        var dx = x - cx, dy = y - cy, dz = z - cz;
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
      }
    };
  }
  KL.Camera = { makeCamera: makeCamera };
})();
