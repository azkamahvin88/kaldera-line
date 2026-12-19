'use strict';
/* Generated WebAudio: engine drone tied to RPM, wind rush tied to
   speed, ring chime, radio blip, warning buzz, touchdown thump.
   No audio files, no network. Starts on first user gesture. */
(function () {
  var ctx = null, engineOsc = null, engineGain = null, windSrc = null, windGain = null;
  function unlock() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
      var engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass'; engineFilter.frequency.value = 520;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engineOsc.connect(engineFilter); engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination); engineOsc.start();
      // wind: looped filtered noise
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource(); windSrc.buffer = buf; windSrc.loop = true;
      var windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
      windGain = ctx.createGain(); windGain.gain.value = 0.0;
      windSrc.connect(windFilter); windFilter.connect(windGain);
      windGain.connect(ctx.destination); windSrc.start();
    } catch (e) { ctx = null; }
  }
  function update(plane) {
    if (!ctx) return;
    var t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(38 + plane.rpm * 0.045, t, 0.08);
    engineGain.gain.setTargetAtTime(0.015 + plane.throttle * 0.05, t, 0.1);
    windGain.gain.setTargetAtTime(Math.min(0.09, plane.speed / 180 * 0.09), t, 0.15);
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + dur);
  }
  KL.Audio = {
    unlock: unlock, update: update,
    chime: function () { tone(880, 0.22, 'sine', 0.14); setTimeout(function () { tone(1318, 0.3, 'sine', 0.12); }, 90); },
    blip: function () { tone(1240, 0.07, 'square', 0.045); },
    warning: function () { tone(392, 0.18, 'square', 0.09); setTimeout(function () { tone(392, 0.18, 'square', 0.09); }, 200); },
    thump: function () { tone(82, 0.28, 'sine', 0.3, 44); },
    drop: function () { tone(660, 0.4, 'sine', 0.1, 220); },
    fanfare: function () { [523, 659, 784, 1046].forEach(function (f, i) { setTimeout(function () { tone(f, 0.32, 'triangle', 0.13); }, i * 130); }); }
  };
})();
