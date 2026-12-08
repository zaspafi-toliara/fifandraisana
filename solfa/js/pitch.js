/* pitch.js — microphone + pitch detection (McLeod Pitch Method), works offline */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  let stream = null, src = null, analyser = null, buf = null, recorder = null, chunks = [];
  const MIN_F = 65, MAX_F = 1100;

  /** MPM pitch detection on a Float32Array. Returns {freq, clarity} or null */
  function detect(x, sr) {
    const W = x.length;
    const maxTau = Math.min(Math.floor(sr / MIN_F), W - 1);
    const minTau = Math.floor(sr / MAX_F);
    const nsdf = new Float32Array(maxTau + 1);
    let m = 0;
    for (let i = 0; i < W; i++) m += 2 * x[i] * x[i];
    for (let tau = 0; tau <= maxTau; tau++) {
      let acf = 0;
      for (let i = 0; i < W - tau; i++) acf += x[i] * x[i + tau];
      nsdf[tau] = m > 0 ? 2 * acf / m : 0;
      m -= x[tau] * x[tau] + x[W - 1 - tau] * x[W - 1 - tau];
    }
    // key maxima between positive zero crossings
    const peaks = [];
    let tau = 1;
    while (tau < maxTau && nsdf[tau] > 0) tau++; // skip first lobe
    while (tau < maxTau) {
      while (tau < maxTau && nsdf[tau] <= 0) tau++;
      let best = -1, bt = -1;
      while (tau < maxTau && nsdf[tau] > 0) {
        if (nsdf[tau] > best) { best = nsdf[tau]; bt = tau; }
        tau++;
      }
      if (bt > 0) peaks.push(bt);
    }
    if (!peaks.length) return null;
    let highest = 0;
    peaks.forEach(p => { if (p >= minTau && nsdf[p] > highest) highest = nsdf[p]; });
    if (highest <= 0) return null;
    const thr = 0.9 * highest;
    const p = peaks.find(t => t >= minTau && nsdf[t] >= thr);
    if (!p) return null;
    // parabolic interpolation
    const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1] || b;
    const den = a - 2 * b + c;
    const shift = den !== 0 ? 0.5 * (a - c) / den : 0;
    const T = p + shift;
    return { freq: sr / T, clarity: b };
  }

  async function start() {
    if (analyser) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('nomic');
    }
    const ctx = SF.audio.ensure();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    src = ctx.createMediaStreamSource(stream);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    src.connect(analyser);
    buf = new Float32Array(analyser.fftSize);
    return true;
  }

  function stop() {
    stopRecording();
    if (stream) stream.getTracks().forEach(t => t.stop());
    try { if (src) src.disconnect(); } catch (e) { }
    stream = src = analyser = null;
  }

  /** Current reading: {freq|null, clarity, rms, time} */
  function read() {
    if (!analyser) return null;
    analyser.getFloatTimeDomainData(buf);
    let s = 0;
    for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i];
    const rms = Math.sqrt(s / buf.length);
    const ctx = SF.audio.ensure();
    const sens = SF.settings ? SF.settings.get('sens') : 0.012;
    let r = null;
    if (rms > sens) r = detect(buf, ctx.sampleRate);
    const ok = r && r.clarity > 0.8 && r.freq >= MIN_F && r.freq <= MAX_F;
    return { freq: ok ? r.freq : null, clarity: r ? r.clarity : 0, rms: rms, time: ctx.currentTime };
  }

  /** Calls cb(reading) about 30 times / second. Returns stop function. */
  function listen(cb) {
    let on = true;
    const iv = setInterval(() => { if (on) { const r = read(); if (r) cb(r); } }, 33);
    return () => { on = false; clearInterval(iv); };
  }

  function startRecording() {
    if (!stream || !window.MediaRecorder) return false;
    chunks = [];
    try { recorder = new MediaRecorder(stream); } catch (e) { return false; }
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.start();
    return true;
  }
  function stopRecording() {
    return new Promise(res => {
      if (!recorder || recorder.state === 'inactive') { res(chunks.length ? new Blob(chunks) : null); return; }
      recorder.onstop = () => res(new Blob(chunks, { type: recorder.mimeType }));
      recorder.stop();
    });
  }

  SF.pitch = { detect, start, stop, read, listen, startRecording, stopRecording, get active() { return !!analyser; } };
})(window.SF);
