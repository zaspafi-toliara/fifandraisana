/* transcribe.js — sing a melody, get the sol-fa automatically (one voice at a time) */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const M = SF.music, A = SF.audio, U = SF.ui;
  let el, ctrl = null, stopL = null, readings = [], result = null, recUrl = null;

  U.register('hiraho', {
    init(e) { el = e; build(); },
    show() { },
    hide() { stopAll(); }
  });

  function stopAll() {
    if (stopL) stopL(); stopL = null;
    if (ctrl) ctrl.stop(); ctrl = null;
    SF.pitch.stop();
  }

  function build() {
    el.innerHTML = `
      <div class="card"><h2>🎙 Hirao → Solfa</h2>
        <p class="muted">Hirao moramora sy mazava ny feo <b>iray</b> (ohatra: ny Soprano), miaraka amin'ny métronome.
        Tsara kokoa ny mihira amin'ny «la» na «dô» mba hisaraka tsara ny feo tsirairay.
        Avy eo dia azonao henoina, ahitsy ary alefa ao amin'ny «Hira» ilay solfa.</p>
        <div class="row">
          <label class="f">Dô dia<select id="t-key"><option value="auto">Fantarina ho azy</option>${U.keyOptions('')}</select></label>
          <label class="f">Mesure<select id="t-beats"><option value="2">2/4</option><option value="3">3/4</option><option value="4" selected>4/4</option><option value="6">6/8</option></select></label>
          <label class="f">Tempo<input type="number" id="t-tempo" value="72" min="30" max="200" style="width:76px"></label>
          <label class="f">Feo<select id="t-voice"><option value="0">Soprano</option><option value="1">Alto</option><option value="2">Ténor</option><option value="3">Basse</option></select></label>
          <label class="f">Fizarana kely indrindra<select id="t-grid"><option value="1">1 temps</option><option value="0.5" selected>½ temps</option><option value="0.25">¼ temps</option></select></label>
        </div>
        <div class="row" style="margin-top:8px"><button id="t-keyplay">🎹 Henoy ny clef</button>
          <button class="pri" id="t-go">🔴 Manomboka mandrakitra</button></div>
        <div class="exwrap" style="margin-top:10px"><div>
          <div class="score mono" id="t-now">–</div><div class="feedback" id="t-fb">&nbsp;</div>
          <div class="muted" id="t-time"></div></div>
          <canvas class="ladder" id="t-lad" style="height:220px"></canvas></div>
      </div>
      <div class="card"><h2>📂 Rakitra feo → Solfa</h2>
        <p class="muted">Ampidiro hira efa voarakitra (mp3, m4a, wav, ogg, feo WhatsApp…). Tsara indrindra: feo <b>iray</b> ihany, mazava,
        tsy misy zavamaneno na amboarampeo miaraka aminy, ary tempo tsy miova. Ampiasaina ny «Dô dia», «Mesure», «Feo» ary «Fizarana» etsy ambony.</p>
        <div class="row"><label class="btn">📂 Misafidy rakitra<input type="file" id="f-file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.aac,.webm,.amr" style="display:none"></label>
          <span id="f-name" class="muted"></span></div>
        <div class="row" style="margin-top:8px">
          <button id="f-tap" disabled>👆 Henoy ary tsindrio isaky ny temps</button>
          <button id="f-tapstop" style="display:none">⏹ Vita</button>
          <span id="f-tapinfo" class="muted"></span></div>
        <p class="muted" style="margin:6px 0 0;font-size:13px">Tsy voatery: raha tsindrianao isaky ny temps (8 farafahakeliny) mandritra ny fihainoana dia fantatry ny app ny tempo sy ny fiandohan'ny mesure.
          Manomboka amin'ny temps voalohany amin'ny mesure (6/8: tsindrio isaky ny ♩., indroa isaky ny mesure). Raha tsy manindry ianao dia ny «Tempo» etsy ambony no ampiasaina, ary ny feo voalohany no fiandohana.</p>
        <div class="row" style="margin-top:8px">
          <label class="f">Ny feo voalohany dia amin'ny temps<select id="f-pick"></select></label>
          <button class="pri" id="f-go" disabled>🎼 Avadika ho solfa</button></div>
        <div class="muted" id="f-prog" style="margin-top:6px"></div>
      </div>
      <div id="t-res"></div>`;
    U.$('#t-keyplay', el).onclick = () => {
      const k = U.$('#t-key', el).value;
      A.playKey(M.doMidi(k === 'auto' ? 'C' : k) + SF.settings.voiceShift());
    };
    U.$('#t-go', el).onclick = toggle;
    buildFile();
  }

  // ---------- from an audio file (same analysis as live singing) ----------
  let fileData = null, fileUrl = null, taps = [], tapAu = null, tapFit = null;
  function buildFile() {
    const $ = s => U.$(s, el);
    const pickOpts = () => {
      const n = +$('#t-beats').value;
      $('#f-pick').innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}">${i + 1}${i ? '' : ' (fiandohan\'ny mesure)'}</option>`).join('');
    };
    pickOpts(); $('#t-beats').addEventListener('change', pickOpts);
    $('#f-file').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      fileData = null; taps = []; tapFit = null;
      $('#f-go').disabled = $('#f-tap').disabled = true; $('#f-tapinfo').textContent = '';
      $('#f-name').textContent = f.name + ' — vakiana…';
      try {
        fileData = await decodeFile(f);
        if (fileData.dur > 600) { fileData = null; $('#f-name').textContent = f.name + ': lava loatra (10 min farafahabetsany).'; return; }
        if (fileUrl) URL.revokeObjectURL(fileUrl);
        fileUrl = URL.createObjectURL(f);
        $('#f-name').textContent = `${f.name} — ${Math.floor(fileData.dur / 60)}:${String(Math.round(fileData.dur % 60)).padStart(2, '0')}`;
        $('#f-go').disabled = $('#f-tap').disabled = false;
      } catch (err) {
        $('#f-name').textContent = f.name + ': tsy voavaky io rakitra io. Andramo mp3, m4a na wav.';
      }
    };
    // tap along while listening: gives tempo and where the beats are
    $('#f-tap').onclick = () => {
      if (!fileUrl) return;
      if (!tapAu) {
        tapAu = new Audio(fileUrl); taps = []; tapFit = null;
        tapAu.onended = endTap;
        tapAu.play().catch(() => { });
        $('#f-tap').textContent = '👆 TSINDRIO (isaky ny temps)'; $('#f-tap').className = 'pri';
        $('#f-tapstop').style.display = '';
        $('#f-tapinfo').textContent = 'Tsindry: 0';
        return;
      }
      taps.push(tapAu.currentTime);
      $('#f-tapinfo').textContent = 'Tsindry: ' + taps.length;
    };
    $('#f-tapstop').onclick = endTap;
    function endTap() {
      if (tapAu) { tapAu.pause(); tapAu = null; }
      $('#f-tap').textContent = '👆 Henoy ary tsindrio isaky ny temps'; $('#f-tap').className = '';
      $('#f-tapstop').style.display = 'none';
      tapFit = fitTaps(taps);
      if (!tapFit) { $('#f-tapinfo').textContent = taps.length ? 'Tsindry vitsy loatra (8 farafahakeliny).' : ''; return; }
      const beats = +$('#t-beats').value, perTap = beats === 6 ? 3 : 1;
      const tempo = Math.round(60 / (tapFit.period / perTap));
      $('#t-tempo').value = tempo;
      $('#f-tapinfo').textContent = `✔ Tempo ${tempo}${beats === 6 ? ' (♪)' : ''} — tsindry ${taps.length}`;
    }
    $('#f-go').onclick = async () => {
      if (!fileData) return;
      stopAll();
      const beats = +$('#t-beats').value, tempo = +$('#t-tempo').value || 72, spb = 60 / tempo;
      const pick = +$('#f-pick').value || 1;
      $('#f-go').disabled = true;
      const prog = x => { $('#f-prog').textContent = `Mihaino ny feo… ${Math.round(x * 100)}%`; };
      const fr = await frames(fileData, prog);
      // where beat 1 of measure 1 is
      let t0;
      if (tapFit) t0 = tapFit.t0 - (pick - 1) * (beats === 6 ? tapFit.period / 3 : tapFit.period);
      else {
        const first = fr.findIndex((f, i) => f.midi != null && fr.slice(i, i + 4).every(g => g.midi != null));
        if (first < 0) { $('#f-prog').textContent = 'Tsy nisy feo re tao amin\'io rakitra io.'; $('#f-go').disabled = false; return; }
        t0 = fr[first].t - (pick - 1) * spb;
      }
      t0 = refineStart(fr, t0, spb);
      readings = fr.map(f => ({ b: (f.t - t0) / spb, midi: f.midi, rms: f.rms })).filter(r => r.b >= 0);
      recUrl = fileUrl;
      $('#f-prog').textContent = '';
      $('#f-go').disabled = false;
      analyse();
      U.$('#t-res', el).scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
  }
  async function decodeFile(file) {
    const ab = await file.arrayBuffer();
    const ctx = SF.audio.ensure();
    const buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); });
    // one channel at 22 050 Hz: enough for singing voices and much faster to analyse
    const SR = 22050, Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const off = new Off(1, Math.max(1, Math.ceil(buf.duration * SR)), SR);
    const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start(0);
    const out = await off.startRendering();
    return { data: out.getChannelData(0), sr: SR, dur: buf.duration };
  }
  /** pitch every 25 ms: [{t, midi|null, rms}] */
  async function frames(d, prog) {
    const { data, sr } = d, W = 1024, hop = Math.round(sr * 0.025);
    const n = Math.max(0, Math.floor((data.length - W) / hop));
    const rmsA = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0; const o = i * hop;
      for (let j = 0; j < W; j++) s += data[o + j] * data[o + j];
      rmsA[i] = Math.sqrt(s / W);
    }
    const sorted = Array.from(rmsA).sort((a, b) => a - b);
    const thr = Math.max(0.003, (sorted[Math.floor(n * 0.9)] || 0) * 0.12);   // quiet parts = silence, whatever the recording level
    const out = [];
    for (let i = 0; i < n; i++) {
      if (i % 300 === 0) { prog(i / n); await new Promise(r => setTimeout(r, 0)); }
      let midi = null;
      if (rmsA[i] > thr) {
        const r = SF.pitch.detect(data.subarray(i * hop, i * hop + W), sr);
        if (r && r.clarity > 0.8 && r.freq >= 65 && r.freq <= 1100) midi = M.freqToMidi(r.freq);
      }
      out.push({ t: (i * hop + W / 2) / sr, midi, rms: rmsA[i] });
    }
    prog(1);
    return out;
  }
  /** taps (seconds) -> {period, t0 = time of the first beat}; missed or extra taps are tolerated */
  function fitTaps(t) {
    if (t.length < 8) return null;
    const d = t.slice(1).map((x, i) => x - t[i]).filter(x => x > 0.2 && x < 2).sort((a, b) => a - b);
    if (d.length < 4) return null;
    const p0 = d[Math.floor(d.length / 2)];
    const k = t.map(x => Math.round((x - t[0]) / p0));
    const n = t.length, mk = k.reduce((a, b) => a + b) / n, mt = t.reduce((a, b) => a + b) / n;
    let sxy = 0, sxx = 0; k.forEach((ki, i) => { sxy += (ki - mk) * (t[i] - mt); sxx += (ki - mk) ** 2; });
    const period = sxx ? sxy / sxx : p0;
    return { period, t0: mt - period * mk };
  }
  /** nudge the start (±0.15 beat) so that note beginnings fall on half beats */
  function refineStart(fr, t0, spb) {
    const on = [];
    for (let i = 1; i < fr.length; i++) {
      const a = fr[i - 1].midi, b = fr[i].midi;
      if (b != null && (a == null || Math.abs(a - b) > 0.7)) on.push(fr[i].t);
    }
    if (on.length < 4) return t0;
    let best = t0, bs = -Infinity;
    for (let d = -0.15; d <= 0.1501; d += 0.01) {
      const tt = t0 + d * spb;
      const sc = on.reduce((s, x) => s + Math.cos(2 * Math.PI * ((x - tt) / spb) * 2), 0);
      if (sc > bs) { bs = sc; best = tt; }
    }
    return best;
  }

  async function toggle() {
    const btn = U.$('#t-go', el);
    if (ctrl) { ctrl.stop(); return; }
    if (!(await U.needMic())) return;
    readings = [];
    U.$('#t-res', el).innerHTML = '';
    const beats = +U.$('#t-beats', el).value, tempo = +U.$('#t-tempo', el).value || 72;
    btn.textContent = '⏹ Vita'; btn.className = 'bad';
    SF.pitch.startRecording();
    const cv = U.$('#t-lad', el), trail = [];
    const k = U.$('#t-key', el).value;
    const refBase = M.doMidi(k === 'auto' ? 'C' : k) + SF.settings.voiceShift();
    ctrl = A.play({
      events: [], tempo, beatsPerMeasure: beats, countIn: beats, metronome: true, minLength: 100000,
      onTick: b => {
        U.$('#t-time', el).textContent = b < 0 ? 'Isao: ' + (Math.floor(b) + beats + 1) : `Mesure ${Math.floor(b / beats) + 1} · temps ${Math.floor(b) % beats + 1}`;
      },
      onEnd: () => {
        if (stopL) stopL(); stopL = null; ctrl = null;
        btn.textContent = '🔴 Manomboka mandrakitra'; btn.className = 'pri';
        SF.pitch.stopRecording().then(blob => { if (blob) { if (recUrl) URL.revokeObjectURL(recUrl); recUrl = URL.createObjectURL(blob); } analyse(); });
      }
    });
    const c0 = ctrl;
    stopL = SF.pitch.listen(r => {
      const b = c0.beatAt(r.time - SF.settings.get('latency'));
      const midi = r.freq ? M.freqToMidi(r.freq) : null;
      if (b >= 0) readings.push({ b, midi, rms: r.rms });
      const rel = midi == null ? null : midi - refBase;
      trail.push(rel); if (trail.length > 60) trail.shift();
      if (rel != null) U.$('#t-now', el).textContent = M.relToName(Math.round(rel));
      SF.staff.ladder(cv, { lo: -6, hi: 13, sung: rel, ok: rel != null && Math.abs(rel - Math.round(rel)) < 0.25, trail });
    });
  }

  /** readings -> cells (core algorithm, also used by tests) */
  function transcribe(rd, o) {
    const beats = o.beats, grid = o.grid;
    const voiced = rd.filter(r => r.midi != null);
    if (voiced.length < 5) return null;
    const lastB = Math.max(...voiced.map(r => r.b));
    const nMeas = Math.max(1, Math.ceil((lastB + 0.01) / beats));
    const nSlots = Math.round(nMeas * beats / grid);
    // global tuning offset (singer may be a bit sharp/flat overall)
    const fr = voiced.map(r => r.midi - Math.round(r.midi)).sort((a, b) => a - b);
    const tune = o.tuneFix === false ? 0 : fr[Math.floor(fr.length / 2)];
    // slots
    const slots = [];
    for (let k = 0; k < nSlots; k++) {
      const a = k * grid, z = a + grid;
      const fs = rd.filter(r => r.b >= a && r.b < z);
      const vs = fs.filter(r => r.midi != null).map(r => r.midi - tune).sort((x, y) => x - y);
      if (!fs.length || vs.length / fs.length < 0.4) { slots.push(null); continue; }
      const p = vs[Math.floor(vs.length / 2)];
      // re-articulation: silence or energy dip near the slot start
      const edge = rd.filter(r => r.b >= a - grid * 0.2 && r.b < a + grid * 0.25);
      const unv = edge.filter(r => r.midi == null).length;
      const rmsMed = fs.map(r => r.rms).sort((x, y) => x - y)[Math.floor(fs.length / 2)];
      const dip = edge.length && Math.min(...edge.map(r => r.rms)) < rmsMed * 0.45;
      slots.push({ p, onset: unv >= 2 || dip });
    }
    // key
    let key = o.key;
    if (!key || key === 'auto') {
      const ms = slots.filter(Boolean).map(s => s.p);
      key = M.guessKey(ms);
    }
    let base = M.doMidi(key) + (o.shift || 0);
    // put the melody in a sensible octave around d
    const rels = slots.filter(Boolean).map(s => Math.round(s.p - base)).sort((a, b) => a - b);
    const med = rels[Math.floor(rels.length / 2)];
    if (med >= 10) base += 12; else if (med <= -8) base -= 12;
    // tokens per slot
    const toks = [];
    let prev = null;
    slots.forEach(s => {
      if (!s) { toks.push(''); prev = null; return; }
      const rel = Math.round(s.p - base);
      if (prev != null && rel === prev && !s.onset) toks.push('-');
      else toks.push(M.relToName(rel));
      prev = rel;
    });
    // slots -> beat cells
    const per = Math.round(1 / grid);
    const cells = [];
    for (let b = 0; b < nMeas * beats; b++) {
      const t = toks.slice(b * per, b * per + per);
      cells.push(beatCell(t));
    }
    // trim empty trailing measures
    while (cells.length > beats && cells.slice(-beats).every(c => c === '')) cells.length -= beats;
    return { cells, key, base, tune };
  }

  function beatCell(t) {
    if (t.length === 1) return t[0];
    if (t.every(x => x === '-')) return '-';
    if (t.every(x => x === '')) return '';
    if (t[0] !== '' && t[0] !== '-' && t.slice(1).every(x => x === '-')) return t[0];
    if (t.length === 4) {
      // try halves first
      const h1 = t.slice(0, 2), h2 = t.slice(2);
      const half = h => (h[1] === '-' ? h[0] : (h[0] === '' && h[1] === '' ? '' : null));
      const a = half(h1), b = half(h2);
      if (a != null && b != null) return a + '.' + b;
      if (t[1] === '-' && t[2] === '-' && t[3] !== '-' && t[0] !== '') return t[0] + '.,' + t[3];
    }
    return t.join('.');
  }

  function analyse() {
    const beats = +U.$('#t-beats', el).value, grid = +U.$('#t-grid', el).value;
    const vi = +U.$('#t-voice', el).value;
    const shift = M.VOICE_DEFS[vi].shift;
    const tempo = +U.$('#t-tempo', el).value || 72;
    const r = transcribe(readings, { beats, grid, key: U.$('#t-key', el).value, shift });
    const box = U.$('#t-res', el);
    if (!r) { box.innerHTML = '<div class="card"><p>Tsy nisy feo re. Akaikezo kokoa ny telefaonina na ambanio ny «Fahatsapan\'ny mikrô» ao amin\'ny ⚙️.</p></div>'; return; }
    result = { cells: r.cells, key: r.key, beats, tempo, vi, shift };
    const list = SF.takelaka.sheetList().filter(s => SF.takelaka.tsBeats(s.ts) === beats);
    box.innerHTML = `<div class="card"><h2>Vokatra</h2>
      <p class="muted">Dô dia <b>${M.keyLabel(r.key)}</b> · ${beats}/${beats === 6 ? 8 : 4}.
      ${Math.abs(r.tune) > 0.15 ? `Ny feonao dia ${r.tune > 0 ? 'avo' : 'ambany'} kely (${Math.round(r.tune * 100)} cents) amin'ny ankapobeny — voahitsy.` : ''}
      Tsindrio ny toerana iray raha hanitsy azy.</p>
      <div class="staff" id="r-staff"></div>
      <div class="row" style="margin-top:8px">
        <label class="f">Dô dia<select id="r-key">${U.keyOptions(r.key)}</select></label>
        <button class="pri" id="r-play">▶ Henoy ny solfa</button>
        <button id="r-rec">🎧 Henoy ny feonao</button>
      </div>
      <canvas class="curve" id="r-curve" style="margin-top:10px"></canvas>
      <h3 style="margin-top:12px">Alefaso ao amin'ny «Fanoratana solfa»</h3>
      <div class="row"><select id="r-target"><option value="new">Hira vaovao</option>
        ${list.map(s => `<option value="${s.id}">${U.esc(s.title)}</option>`).join('')}</select>
        <select id="r-voice">${SF.takelaka.VOICES.map(v => `<option value="${v.id}"${v.id === M.VOICE_DEFS[vi].name ? ' selected' : ''}>${v.name}</option>`).join('')}</select>
        <button class="ok" id="r-send">➡ Alefaso</button></div>
      <audio id="r-audio" style="display:none"></audio></div>`;
    const staffBox = U.$('#r-staff', box);
    let st;
    const redraw = () => {
      st = SF.staff.render(staffBox, {
        beats, rows: [{ label: M.VOICE_DEFS[vi].name, cells: result.cells }],
        onCell: (ri, i) => {
          const v = prompt('Soraty ny solfa ho an\'ity temps ity (ohatra: d, s, , d.r, -):', result.cells[i]);
          if (v != null) { result.cells[i] = v.trim(); redraw(); }
        }
      });
    };
    redraw();
    U.$('#r-key', box).onchange = e => { result.key = e.target.value; };
    U.$('#r-play', box).onclick = () => {
      if (ctrl) { ctrl.stop(); return; }
      const base = M.doMidi(result.key) + shift;
      const evs = M.cellsToEvents(result.cells).map(e => ({ midi: base + e.rel, start: e.start, dur: e.dur, voice: 0 }));
      ctrl = A.play({ events: evs, tempo, beatsPerMeasure: beats, metronome: false, minLength: result.cells.length,
        onTick: b => st.highlight(Math.floor(b)), onEnd: () => { st.highlight(null); ctrl = null; } });
    };
    const au = U.$('#r-audio', box);
    U.$('#r-rec', box).onclick = () => { if (recUrl) { au.src = recUrl; au.play(); } };
    U.$('#r-send', box).onclick = () => {
      // if the user changed the key, keep the same sounding pitches? No: the key is only the "do" label we write.
      SF.takelaka.addVoiceCells(U.$('#r-target', box).value, U.$('#r-voice', box).value, result.cells,
        { key: result.key, beats, tempo, title: 'Hira nohiraina ' + new Date().toLocaleDateString() });
    };
    drawCurve(U.$('#r-curve', box), r.base, r.tune);
  }

  function drawCurve(cv, base, tune) {
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pts = readings.filter(r => r.midi != null).map(r => ({ b: r.b, v: r.midi - tune - base }));
    if (!pts.length) return;
    const lo = Math.floor(Math.min(...pts.map(p => p.v))) - 1, hi = Math.ceil(Math.max(...pts.map(p => p.v))) + 1;
    const maxB = result.cells.length;
    const X = b => 30 + (W - 36) * b / maxB, Y = v => H - 8 - (v - lo) / Math.max(1, hi - lo) * (H - 16);
    g.font = '11px monospace';
    for (let r = lo; r <= hi; r++) {
      const n = M.relToName(r); if (!/^[drmfslt][',]*$/.test(n)) continue;
      g.strokeStyle = '#eee'; g.beginPath(); g.moveTo(28, Y(r)); g.lineTo(W, Y(r)); g.stroke();
      g.fillStyle = '#888'; g.fillText(n, 2, Y(r) + 4);
    }
    g.strokeStyle = '#ddd';
    for (let b = 0; b <= maxB; b += result.beats) { g.beginPath(); g.moveTo(X(b), 0); g.lineTo(X(b), H); g.stroke(); }
    g.fillStyle = '#2f6db5';
    pts.forEach(p => { if (p.b <= maxB) g.fillRect(X(p.b) - 1, Y(p.v) - 1, 2.5, 2.5); });
  }

  SF.transcribe = transcribe;
})(window.SF);
