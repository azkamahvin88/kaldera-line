'use strict';
/* Keyboard + mouse. Arrows / A,D pitch+roll, W/S + Shift/Ctrl
   throttle, Q/E yaw, F flap, G gear, B brake, C camera, Space drop,
   K/J/O decision, M campaign, H hangar, L season log, R restart,
   Esc pause. Mouse: hold + drag to steer, wheel = throttle, click UI. */
(function () {
  function makeInput(canvas, game) {
    var inp = {
      keys: {}, pitch: 0, roll: 0, yaw: 0,
      throttleUp: false, throttleDown: false, throttleSet: null,
      brake: false, mouseSteer: false, mouseX: 0, mouseY: 0,
      pressed: {}
    };
    window.addEventListener('keydown', function (e) {
      var k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) e.preventDefault();
      if (!inp.keys[k]) inp.pressed[k] = true;
      inp.keys[k] = true;
      if (KL.Audio) KL.Audio.unlock();
    });
    window.addEventListener('keyup', function (e) { inp.keys[e.key.toLowerCase()] = false; });
    canvas.addEventListener('mousedown', function (e) {
      var r = canvas.getBoundingClientRect();
      var mx = (e.clientX - r.left) * canvas.width / r.width;
      var my = (e.clientY - r.top) * canvas.height / r.height;
      inp.mouseSteer = true; inp.mouseX = mx; inp.mouseY = my;
      if (KL.Audio) KL.Audio.unlock();
      if (game.onClick) game.onClick(mx, my);
    });
    window.addEventListener('mouseup', function () { inp.mouseSteer = false; });
    canvas.addEventListener('mousemove', function (e) {
      var r = canvas.getBoundingClientRect();
      inp.mouseX = (e.clientX - r.left) * canvas.width / r.width;
      inp.mouseY = (e.clientY - r.top) * canvas.height / r.height;
    });
    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      inp.throttleSet = Math.max(0, Math.min(1,
        game.plane.throttle + (e.deltaY < 0 ? 0.08 : -0.08)));
    }, { passive: false });

    inp.poll = function () {
      var k = inp.keys;
      inp.pitch = (k['arrowup'] ? 1 : 0) + (k['arrowdown'] ? -1 : 0);
      inp.roll = (k['arrowleft'] || k['a'] ? -1 : 0) + (k['arrowright'] || k['d'] ? 1 : 0);
      inp.yaw = (k['q'] ? -1 : 0) + (k['e'] ? 1 : 0);
      inp.throttleUp = !!(k['shift'] || k['w'] || k['='] || k['+']);
      inp.throttleDown = !!(k['control'] || k['s'] || k['-']);
      inp.brake = !!k['b'];
      if (inp.mouseSteer && game.mode === 'fly') {
        var dx = (inp.mouseX - canvas.width / 2) / (canvas.width / 2);
        var dy = (inp.mouseY - canvas.height / 2) / (canvas.height / 2);
        if (Math.abs(dx) > 0.08) inp.roll = Math.max(-1, Math.min(1, dx * 1.6));
        if (Math.abs(dy) > 0.08) inp.pitch = Math.max(-1, Math.min(1, -dy * 1.6));
      }
      return inp;
    };
    inp.consume = function (key) {
      if (inp.pressed[key]) { inp.pressed[key] = false; return true; }
      return false;
    };
    inp.clearPressed = function () { inp.pressed = {}; inp.throttleSet = null; };
    return inp;
  }
  var HELP = 'W/S throttle · ←→↑↓/A,D fly · Q/E yaw · F flap · G gear · B brake · SPACE drop · C camera · K/J/O decision · M campaign · H hangar · L log · R restart · ESC pause · mouse drag steer, wheel throttle';
  KL.Input = { makeInput: makeInput, HELP: HELP };
})();
