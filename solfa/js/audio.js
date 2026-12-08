/* audio.js — small offline synthesiser + scheduler (no sound files needed) */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  let ctx = null, master = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
      master = ctx.createGain();
      master.gain.value = 0.8;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp);
      comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  /** seconds between «played» and «heard» (phone output delay; large on many Android phones) */
  function outLat() {
    ensure();
    const l = (ctx.outputLatency || 0) > 0 ? ctx.outputLatency : (ctx.baseLatency || 0);
    return Math.min(0.5, Math.max(0, l || 0));
  }

  /** Play one note. inst: 'piano' | 'organ' | 'voice' */
  function note(midi, when, dur, opts) {
    opts = opts || {};
    ensure();
    const dest = opts.dest || master;
    const vol = opts.vol == null ? 0.25 : opts.vol;
    const inst = opts.inst || SF.settings && SF.settings.get('inst') || 'piano';
    const f = mtof(midi);
    const g = ctx.createGain();
    g.connect(dest);
    const t0 = when, t1 = when + Math.max(0.05, dur);
    const oscs = [];
    if (inst === 'organ') {
      [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1]].forEach(([h, a]) => {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * h;
        const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); oscs.push(o);
      });
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol * 0.7, t0 + 0.03);
      g.gain.setValueAtTime(vol * 0.7, t1 - 0.03);
      g.gain.linearRampToValueAtTime(0, t1);
    } else if (inst === 'voice') {
      // choir «aa»: 3 slightly out-of-tune singers, vowel formants, gentle vibrato
      const vib = ctx.createOscillator(); vib.frequency.value = 5;
      const vg = ctx.createGain(); vg.gain.value = f * 0.007; vib.connect(vg);
      const mix = ctx.createGain(); mix.gain.value = 0.33;
      [-7, 0, 6].forEach(cents => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = cents;
        vg.connect(o.frequency); o.connect(mix); oscs.push(o);
      });
      oscs.push(vib);
      const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = Math.min(3200, f * 6); low.Q.value = 0.5;
      mix.connect(low);
      const body = ctx.createGain(); body.gain.value = 0.35; low.connect(body); body.connect(g);   // some of the plain tone
      [[730, 6, 1], [1090, 7, 0.55], [2440, 9, 0.25]].forEach(([fq, q, a]) => {                   // vowel «a»
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q;
        const ag = ctx.createGain(); ag.gain.value = a * 2.2; low.connect(bp); bp.connect(ag); ag.connect(g);
      });
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol * 0.75, t0 + 0.12);
      g.gain.setValueAtTime(vol * 0.75, Math.max(t0 + 0.12, t1 - 0.08));
      g.gain.linearRampToValueAtTime(0, t1 + 0.04);
    } else { // piano-like
      [[1, 1, 'triangle'], [2, 0.25, 'sine'], [3, 0.08, 'sine']].forEach(([h, a, type]) => {
        const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * h;
        const og = ctx.createGain(); og.gain.value = a; o.connect(og); og.connect(g); oscs.push(o);
      });
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(vol * 0.35, t0 + Math.min(0.6, dur));
      g.gain.setValueAtTime(vol * 0.35, Math.max(t0 + 0.02, t1 - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, t1 + 0.05);
    }
    oscs.forEach(o => { o.start(t0); o.stop(t1 + 0.1); });
    oscs[0].onended = () => { try { g.disconnect(); } catch (e) { } };
  }

  function click(when, accent, dest) {
    ensure();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = accent ? 1500 : 1000;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g); g.connect(dest || master);
    o.start(when); o.stop(when + 0.06);
  }

  /** Quick helper: play a list of midi notes one after another */
  function seq(midis, noteDur, gap, opts) {
    ensure();
    let t = ctx.currentTime + 0.08;
    midis.forEach(m => {
      if (Array.isArray(m)) m.forEach(x => note(x, t, noteDur, opts));
      else if (m != null) note(m, t, noteDur, opts);
      t += noteDur + (gap || 0);
    });
    return t - ctx.currentTime;
  }

  /** The key ("clef"): d m s d' one after another, then d held longer (no chord) */
  function playKey(doMidi, opts) {
    ensure();
    const d = doMidi, step = 0.34, held = 1.1;
    let t = ctx.currentTime + 0.08;
    [d, d + 4, d + 7, d + 12].forEach(m => { note(m, t, 0.32, opts); t += step; });
    note(d, t, held, opts);
    return t + held - ctx.currentTime;
  }

  /**
   * Play events with a lookahead scheduler.
   * opts: {events:[{midi,start,dur,voice}], tempo, beatsPerMeasure, countIn (beats),
   *        metronome, voiceVol:[...], inst, onTick(beat), onEnd(), loop:false, from: beat}
   * Returns controller {stop(), t0, beatAt(time)}
   */
  function play(opts) {
    ensure();
    const spb = 60 / (opts.tempo || 80);
    const bpm = opts.beatsPerMeasure || 4;
    const countIn = opts.countIn || 0;
    const from = opts.from || 0;
    const bus = ctx.createGain(); bus.connect(master);
    const evs = (opts.events || []).filter(e => e.start + e.dur > from).slice().sort((a, b) => a.start - b.start);
    const end = Math.max(from, ...evs.map(e => e.start + e.dur), opts.minLength || 0);
    const t0 = ctx.currentTime + 0.15 + countIn * spb; // time of beat "from"
    let idx = 0, nextClick = Math.ceil(from - countIn - 1e-6), stopped = false, raf = null, timer = null;
    const tAt = b => t0 + (b - from) * spb;

    function schedule() {
      const horizon = ctx.currentTime + 0.35;
      while (idx < evs.length && tAt(evs[idx].start) < horizon) {
        const e = evs[idx++];
        const vol = (opts.voiceVol ? opts.voiceVol[e.voice] : 1) * (e.vol == null ? 1 : e.vol);
        if (vol > 0) {
          const st = Math.max(e.start, from);
          note(e.midi, tAt(st), (e.start + e.dur - st) * spb * 0.97, { dest: bus, vol: 0.22 * vol, inst: opts.inst });
        }
      }
      while (tAt(nextClick) < horizon && nextClick < end) {
        if (opts.metronome || nextClick < from) {
          click(tAt(nextClick), ((nextClick % bpm) + bpm) % bpm === 0, bus);
        }
        nextClick++;
      }
    }
    function tick() {
      if (stopped) return;
      const b = from + (ctx.currentTime - outLat() - t0) / spb;   // the beat being heard now
      if (opts.onTick) opts.onTick(b);
      if (b >= end + 0.05) { finish(); return; }
      raf = requestAnimationFrame(tick);
    }
    function finish() {
      if (stopped) return;
      stopped = true;
      clearInterval(timer); cancelAnimationFrame(raf);
      if (opts.onEnd) opts.onEnd();
    }
    schedule();
    timer = setInterval(schedule, 60);
    raf = requestAnimationFrame(tick);
    return {
      t0: t0, spb: spb, end: end,
      beatAt: time => from + (time - t0) / spb,
      heardBeatAt: time => from + (time - outLat() - t0) / spb,
      stop: function () {
        bus.gain.cancelScheduledValues(ctx.currentTime);
        bus.gain.setValueAtTime(bus.gain.value, ctx.currentTime);
        bus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
        setTimeout(() => { try { bus.disconnect(); } catch (e) { } }, 300);
        finish();
      }
    };
  }

  SF.audio = {
    ensure, note, click, seq, playKey, play, mtof, outLat,
    get ctx() { return ensure(); },
    now: () => ensure().currentTime
  };
})(window.SF);
