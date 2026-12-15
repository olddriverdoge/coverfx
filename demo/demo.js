/* CoverFX — 专辑封面音频驱动动效
 * Copyright (c) 2026 olddriverdoge. All rights reserved.
 * 商业使用需事先书面授权，见仓库根目录 LICENSE / NOTICE.md。
 * SPDX-License-Identifier: LicenseRef-Proprietary
 */
/* 独立演示：把 Scene2D 需要的东西凑齐——
 *   1) 一份 scene.json（python/scene_gen.py 生成的：分层、文字框、粒子层）
 *   2) 封面图
 *   3) 每帧送一次 {bass, mid, high, onset}
 * 真实 App 里第 3 步来自原生 AAudio 电平；浏览器里用 AnalyserNode 近似。 */
(function () {
  'use strict';

  var cv = document.getElementById('cv');
  var scene = null;
  var s = null;
  var audio = document.getElementById('audio');
  var ctx2 = null, analyser = null, freq = null;
  var synthetic = true;
  var playing = true;
  var t0 = performance.now();

  function api(url) { return fetch(url).then(function (r) { return r.json(); }); }

  /* ---- 场景 + 封面 ---- */
  Promise.all([api('sample-scene.json'), new Promise(function (res, rej) {
    var im = new Image();
    im.onload = function () { res(im); };
    im.onerror = rej;
    im.src = 'cover.jpg';
  })]).then(function (out) {
    scene = out[0];
    s = new Scene2D(cv);
    return s.load(scene, 'cover.jpg', {seed: 7}).then(function () {
      window.__demo = {scene: scene, scene2d: s};
      s.start();
      loop();
    });
  }).catch(function (e) {
    document.querySelector('.note').textContent = '加载失败：' + e.message;
  });

  /* ---- 音频：用户选文件才走真解码，否则合成包络 ---- */
  document.getElementById('file').addEventListener('change', function (ev) {
    var f = ev.target.files && ev.target.files[0];
    if (!f) return;
    if (!audio) {
      audio = document.createElement('audio');
      audio.loop = true;
      document.body.appendChild(audio);
      audio.style.display = 'none';
    }
    audio.src = URL.createObjectURL(f);
    audio.play().catch(function () {});
    if (!ctx2) {
      var AC = window.AudioContext || window.webkitAudioContext;
      ctx2 = new AC();
      analyser = ctx2.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.55;
      freq = new Uint8Array(analyser.frequencyBinCount);
      var src = ctx2.createMediaElementSource(audio);
      src.connect(analyser);
      analyser.connect(ctx2.destination);
    }
    if (ctx2.state === 'suspended') ctx2.resume();
    synthetic = false;
    document.getElementById('mode').textContent = '当前：' + f.name.slice(0, 12);
  });

  document.getElementById('play').addEventListener('click', function () {
    playing = !playing;
    if (s) s.pause(!playing);
    if (audio) { playing ? audio.play().catch(function () {}) : audio.pause(); }
  });

  document.getElementById('mode').addEventListener('click', function () {
    synthetic = !synthetic;
    if (audio) audio.pause();
    this.textContent = synthetic ? '当前：演示节拍' : '当前：选择的音频';
  });

  /* ---- 合成节拍：120BPM，8 小节一循环，第 7 小节抬一次高潮 ---- */
  function fake(now) {
    var t = (now - t0) / 1000;
    var beat = t * 2;                       // 120 BPM = 2 拍/秒
    var phase = beat - Math.floor(beat);
    var bar = Math.floor(beat / 4) % 8;
    var build = bar >= 5 ? (bar - 4) / 3 : 0;      // 后 3 小节渐强
    var kick = Math.exp(-phase * 9) * (0.55 + 0.45 * build);
    var hat = Math.exp(-((beat * 2) % 1) * 14) * (bar % 2 ? 0.55 : 0.3);
    var pad = 0.28 + 0.22 * Math.sin(t * 0.7) + 0.2 * build;
    return {
      bass: Math.min(1, kick * 0.85 + pad * 0.35),
      mid: Math.min(1, pad * 0.8 + hat * 0.2),
      high: Math.min(1, hat * 0.75 + 0.08),
      onset: Math.exp(-phase * 12) * (0.6 + 0.4 * build)
    };
  }

  /* ---- 真实频谱 → bass/mid/high/onset ---- */
  var prevLow = 0, onset = 0, lastMs = 0;
  function real(now) {
    analyser.getByteFrequencyData(freq);
    var n = freq.length;                    // 512 bins @ 48k ≈ 46Hz/bin
    function avg(a, b) {
      var s2 = 0, c = 0;
      for (var i = a; i < b && i < n; i++) { s2 += freq[i]; c++; }
      return c ? (s2 / c) / 255 : 0;
    }
    var lo = avg(1, 8), mi = avg(8, 40), hi = avg(40, 140);
    var dt = lastMs ? Math.min(0.25, (now - lastMs) / 1000) : 0.05;
    lastMs = now;
    var rise = Math.max(0, lo - prevLow);
    prevLow = prevLow + (lo - prevLow) * Math.min(1, dt * 8);
    onset = Math.max(onset * Math.pow(0.5, dt / 0.12), Math.min(1, rise * 6));
    return {bass: lo, mid: mi, high: hi, onset: onset};
  }

  function loop() {
    requestAnimationFrame(loop);
    if (!s) return;
    var now = performance.now();
    var a = (!synthetic && analyser && !audio.paused) ? real(now) : fake(now);
    s.setAudio(a);
    document.getElementById('mb').style.width = (a.bass * 100).toFixed(0) + '%';
    document.getElementById('mm').style.width = (a.mid * 100).toFixed(0) + '%';
    document.getElementById('mh').style.width = (a.high * 100).toFixed(0) + '%';
    document.getElementById('mo').style.width = (a.onset * 100).toFixed(0) + '%';
  }
})();