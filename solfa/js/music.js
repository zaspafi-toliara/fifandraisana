/* music.js — tonic sol-fa theory: parsing, pitches, songs -> events
 * Notation used everywhere in the app:
 *   notes      d r m f s l t      (dièse: di ri fi si — bémol: ta/te)
 *   octave     d' = higher, d, = lower (can repeat: d'' or s,,)
 *   measure    separated by  |
 *   beats      separated by  :   (inside a measure)
 *   half beat  d.r        (beat split in two)   d.r.m.f (split in four)
 *   dotted     d.,r       (3/4 + 1/4 of the beat)
 *   hold       -          (the previous note continues)
 *   rest       empty beat (nothing written)
 *   markers    inside a measure: {R} start repeat, {/R} end repeat, {S} segno, {Fine}, {DC} D.C. al Fine, {DS} D.S. al Fine
 */
window.SF = window.SF || {};
(function (SF) {
  'use strict';

  const SEMI = {
    d: 0, di: 1, ra: 1, r: 2, ri: 3, ma: 3, m: 4, f: 5, fi: 6, fe: 6,
    s: 7, si: 8, se: 8, lo: 8, l: 9, li: 10, ta: 10, te: 10, t: 11
  };
  // Name used when we have to name a semitone (transcription, ear training)
  const PC_NAME = ['d', 'di', 'r', 'ri', 'm', 'f', 'fi', 's', 'si', 'l', 'ta', 't'];
  const DIATONIC = ['d', 'r', 'm', 'f', 's', 'l', 't'];

  const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const KEY_LABEL = { 'C#': 'C♯ / D♭', 'Eb': 'E♭', 'F#': 'F♯ / G♭', 'Ab': 'A♭', 'Bb': 'B♭' };

  // MIDI number of "d" (unmarked) for a key — kept between C4 and B4
  function doMidi(key) {
    const i = KEYS.indexOf(key);
    return 60 + (i < 0 ? 0 : i);
  }

  /** Parse one note token like "s," "d'" "fi" -> {semi, oct, name} or null */
  function parseNote(tok) {
    if (!tok) return null;
    tok = String(tok).trim().toLowerCase().replace(/’|`|´/g, "'");
    const m = tok.match(/^([a-z]{1,2})([',]*)$/);
    if (!m || !(m[1] in SEMI)) return null;
    let oct = 0;
    for (const c of m[2]) oct += (c === "'" ? 1 : -1);
    return { semi: SEMI[m[1]], oct: oct, name: m[1] };
  }

  /** relative semitones from unmarked d */
  function noteRel(tok) {
    const n = typeof tok === 'string' ? parseNote(tok) : tok;
    return n ? n.semi + 12 * n.oct : null;
  }

  /** relative semitones -> sol-fa token */
  function relToName(rel) {
    const oct = Math.floor(rel / 12);
    const pc = ((rel % 12) + 12) % 12;
    return PC_NAME[pc] + (oct > 0 ? "'".repeat(oct) : ','.repeat(-oct));
  }

  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function freqToMidi(f) { return 69 + 12 * Math.log2(f / 440); }

  /** Parse one beat cell -> array of parts {kind:'note'|'hold'|'rest', note, frac, dur, bad} */
  function parseBeat(str) {
    str = (str == null ? '' : String(str)).trim();
    if (str === '') return [{ kind: 'rest', frac: 0, dur: 1 }];
    let pieces, durs;
    const dot = str.indexOf('.,');
    if (dot >= 0) {
      pieces = [str.slice(0, dot), str.slice(dot + 2)];
      durs = [0.75, 0.25];
    } else {
      pieces = str.split('.');
      durs = pieces.map(() => 1 / pieces.length);
    }
    const out = [];
    let frac = 0;
    pieces.forEach((p, i) => {
      p = p.trim();
      const part = { frac: frac, dur: durs[i] };
      if (p === '') part.kind = 'rest';
      else if (p === '-' || p === '–') part.kind = 'hold';
      else {
        const n = parseNote(p);
        if (n) { part.kind = 'note'; part.note = n; part.tok = p; }
        else { part.kind = 'rest'; part.bad = true; part.tok = p; }
      }
      out.push(part);
      frac += durs[i];
    });
    return out;
  }

  function cellIsValid(str) {
    return !parseBeat(str).some(p => p.bad);
  }

  /** Parse a text line like "d . d : m . m | r : d |" -> {cells, beats, measures, marks}
   * beats = beats per measure detected (max count). Short measures are padded.
   * marks[m] = {repStart, repEnd, segno, fine, dc, ds} */
  function parseLine(text, beatsHint) {
    const measures = String(text || '')
      .replace(/\|\|/g, '|')
      .split('|')
      .map(s => s.trim())
      .filter((s, i, a) => !(s === '' && (i === 0 || i === a.length - 1)));
    const marks = [];
    const split = measures.map(ms => {
      const mk = {};
      ms = ms.replace(/\{([^}]*)\}/g, (all, t) => {
        t = t.trim().toLowerCase();
        if (t === 'r') mk.repStart = true; else if (t === '/r') mk.repEnd = true;
        else if (t === 's') mk.segno = true; else if (t === 'fine') mk.fine = true;
        else if (t === 'dc') mk.dc = true; else if (t === 'ds') mk.ds = true;
        return '';
      });
      marks.push(mk);
      return ms.split(/[:¦!]/).map(c => c.trim());
    });
    let beats = beatsHint || 0;
    split.forEach(b => { if (!beatsHint && b.length > beats) beats = b.length; });
    const cells = [];
    split.forEach(b => {
      for (let i = 0; i < beats; i++) cells.push(b[i] != null ? b[i] : '');
    });
    return { cells: cells, beats: beats || 1, measures: split.length, marks: marks };
  }

  /** Performance order (repeats, D.C., D.S., Fine) -> {cells, map: perfCell -> writtenCell} */
  function expand(parsed) {
    const n = parsed.measures, B = parsed.beats, mk = parsed.marks || [];
    const order = [];
    let i = 0, jumped = false, repStart = 0, guard = 0;
    const done = new Set();
    const segno = Math.max(0, mk.findIndex(m => m.segno));
    while (i < n && guard++ < 1000) {
      const m = mk[i] || {};
      if (m.repStart) repStart = i;
      order.push(i);
      if (m.fine && jumped) break;
      if (m.repEnd && !done.has(i)) { done.add(i); i = repStart; continue; }
      if (m.dc && !jumped) { jumped = true; i = 0; continue; }
      if (m.ds && !jumped) { jumped = true; i = segno; continue; }
      i++;
    }
    const cells = [], map = [];
    order.forEach(mi => { for (let b = 0; b < B; b++) { cells.push(parsed.cells[mi * B + b]); map.push(mi * B + b); } });
    return { cells, map, order };
  }

  /** cells -> text line */
  function cellsToLine(cells, beats) {
    const parts = [];
    for (let i = 0; i < cells.length; i += beats) {
      parts.push(cells.slice(i, i + beats).map(c => c || ' ').join(' : '));
    }
    return '| ' + parts.join(' | ') + ' |';
  }

  /** Simple melody string (pitch only) "d r m f s" -> array of rel semitones */
  function parseSeq(text) {
    return String(text).trim().split(/\s+/).filter(Boolean).map(t => ({ tok: t, rel: noteRel(t) }));
  }

  /** cells (one voice) -> events [{rel, start, dur, cell}] in beats */
  function cellsToEvents(cells) {
    const ev = [];
    let cur = null;
    cells.forEach((c, i) => {
      parseBeat(c).forEach(p => {
        const start = i + p.frac;
        if (p.kind === 'note') {
          cur = { rel: noteRel(p.note), tok: p.tok, start: start, dur: p.dur, cell: i };
          ev.push(cur);
        } else if (p.kind === 'hold') {
          if (cur) cur.dur += p.dur;
        } else {
          cur = null;
        }
      });
    });
    return ev;
  }

  const VOICE_DEFS = [
    { name: 'S', label: 'Soprano', shift: 0 },
    { name: 'A', label: 'Alto', shift: 0 },
    { name: 'T', label: 'Ténor', shift: -12 },
    { name: 'B', label: 'Basse', shift: -12 }
  ];

  function newSong(opts) {
    opts = opts || {};
    const beats = opts.beats || 4;
    const measures = opts.measures || 8;
    const nv = opts.nVoices || 4;
    return {
      id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      title: opts.title || 'Hira vaovao',
      author: '',
      key: opts.key || 'C',
      beats: beats,
      unit: opts.unit || 4,
      tempo: opts.tempo || 80,
      measures: measures,
      voices: VOICE_DEFS.slice(0, nv).map(v => ({
        name: v.name, label: v.label, shift: v.shift,
        cells: new Array(measures * beats).fill('')
      })),
      lyrics: new Array(measures * beats).fill(''),
      updated: Date.now()
    };
  }

  /** whole song -> flat events with absolute midi */
  function songEvents(song, opts) {
    opts = opts || {};
    const base = doMidi(song.key) + (opts.transpose || 0);
    const out = [];
    song.voices.forEach((v, vi) => {
      cellsToEvents(v.cells).forEach(e => {
        out.push({ midi: base + e.rel + (v.shift || 0), start: e.start, dur: e.dur, voice: vi, cell: e.cell, rel: e.rel });
      });
    });
    return out;
  }

  // Krumhansl–Kessler major profile, for key guessing
  const KK_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  /** midiList (floats ok, weights optional) -> best key name */
  function guessKey(midis, weights) {
    const hist = new Array(12).fill(0);
    midis.forEach((m, i) => { hist[((Math.round(m) % 12) + 12) % 12] += weights ? weights[i] : 1; });
    let best = 0, bestScore = -Infinity;
    for (let k = 0; k < 12; k++) {
      let s = 0;
      for (let i = 0; i < 12; i++) s += hist[(i + k) % 12] * KK_MAJOR[i];
      if (s > bestScore) { bestScore = s; best = k; }
    }
    return KEYS[best];
  }

  function keyLabel(k) { return KEY_LABEL[k] || k; }

  SF.music = {
    SEMI, PC_NAME, DIATONIC, KEYS, VOICE_DEFS, keyLabel,
    doMidi, parseNote, noteRel, relToName, midiToFreq, freqToMidi,
    parseBeat, cellIsValid, parseLine, expand, cellsToLine, parseSeq, cellsToEvents,
    newSong, songEvents, guessKey
  };
})(window.SF);
