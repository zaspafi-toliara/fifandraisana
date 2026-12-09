/* takelaka.js — «Fanoratana solfa» page: sol-fa sheet by beat boxes (Solo + S A T B + 2 lyric lines), with a per-voice player.
 * Each measure has one box per beat; the separators (: and ¦) are drawn by the page.
 * Inside a box:  d.r = halves · d.,r = 3/4 + 1/4 · -.fm = hold half then f m as quarters · typing ; gives .,
 * Empty box = "-" (hold). A measure left completely empty in a voice = silence. "x" = silent beat.
 */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const M = SF.music, A = SF.audio, U = SF.ui;

  const VOICES = [
    { id: 'Solo', name: 'Solo', oct: 0, col: '#8e44ad' },
    { id: 'S', name: 'Soprano', oct: 0, col: '#c0392b' },
    { id: 'A', name: 'Alto', oct: 0, col: '#c77c02' },
    { id: 'T', name: 'Ténor', oct: -1, col: '#1e8449' },
    { id: 'B', name: 'Basse', oct: -1, col: '#2471a3' }
  ];
  const LYR = [{ id: 'lys', name: 'Solo 1' }, { id: 'lys2', name: 'Solo 2' }, { id: 'lys3', name: 'Solo 3' },
    { id: 'ly1', name: 'Tonon. 1' }, { id: 'ly2', name: 'Tonon. 2' }, { id: 'ly3', name: 'Tonon. 3' }];
  const SOLO_L = ['lys', 'lys2', 'lys3'], CHOIR_L = ['ly1', 'ly2', 'ly3'];
  // order of the lines in each system: solo lyrics right under the Solo line, choir lyrics under the Basse
  // every possible line; the editor shows as many verse lines as chosen (nSolo / nChoir), the reader and the PDF the ones with text
  const ROWS_ALL = [{ v: 'Solo' }, ...SOLO_L.map(l => ({ l })), { v: 'S' }, { v: 'A' }, { v: 'T' }, { v: 'B' }, ...CHOIR_L.map(l => ({ l }))];
  const rowsEdit = () => ROWS_ALL.filter(r => !r.l || (SOLO_L.includes(r.l) ? SOLO_L.indexOf(r.l) < sh.nSolo : CHOIR_L.indexOf(r.l) < sh.nChoir));
  const VBY = Object.fromEntries(VOICES.map(v => [v.id, v])), LBY = Object.fromEntries(LYR.map(l => [l.id, l]));
  const TS = {
    '2/4': { n: 2, seps: [':'], unit: 1 },
    '3/4': { n: 3, seps: [':', ':'], unit: 1 },
    '4/4': { n: 4, seps: [':', '¦', ':'], unit: 1 },
    '6/4': { n: 6, seps: [':', ':', '¦', ':', ':'], unit: 1 },
    '6/8': { n: 6, seps: [':', ':', '¦', ':', ':'], unit: 1 / 3 }
  };
  // measure marks: m.mk = { rs, re, sg, fine, dc, ds, end: true/false, nu: nuance, tx: free text }
  const MKS = [['rs', '‖:', 'Fanombohana reprise'], ['re', ':‖', "Fiafaran'ny reprise"], ['sg', '§', "Segno eo am-piandohan'ny mesure"], ['sge', '§ →', "Segno eo amin'ny faran'ny mesure"], ['fine', 'Fine', 'Fine'],
    ['dc', 'D.C.', 'D.C. al Fine'], ['ds', 'D.S.', 'D.S. al Fine'], ['end', '‖', 'Farany (double barre)']];
  const NUANCES = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'cresc.', 'dim.', 'rit.', 'a tempo'];
  const NVOL = { pp: 0.35, p: 0.5, mp: 0.7, mf: 0.85, f: 1, ff: 1.2 };
  function cleanMk(x) {
    const o = {}; x = x || {};
    MKS.forEach(([k]) => { if (x[k]) o[k] = true; });
    if (NUANCES.includes(x.nu)) o.nu = x.nu;
    if (x.tx && String(x.tx).trim()) o.tx = String(x.tx).trim().slice(0, 40);
    if (Array.isArray(x.fm)) { const f = [...new Set(x.fm.map(Number).filter(b => b >= 0 && b < 8))].sort(); if (f.length) o.fm = f; }
    if (x.ch && typeof x.ch === 'object') {
      const c = {};
      Object.keys(x.ch).forEach(b => { const v = String(x.ch[b] || '').replace(/\s+/g, ''); if (+b >= 0 && +b < 8 && (parseChord(v, 'maj') || v === '*')) c[+b] = v; });
      if (Object.keys(c).length) o.ch = c;
    }
    return o;
  }
  /** chord mark → { n, pc: pitch classes from dô, f: T/S/D }. Roman numerals from dô (or from lâ in a minor song):
   *  I ii iii IV V vi vii° · «m» = minor (VIm = vi) · «7» = with 7th (V7, ii7) · «°» or «dim» = diminished · b/# before = lowered/raised */
  function parseChord(sym, mode) {
    const x = String(sym || '').replace(/\s+/g, '');
    const m = x.match(/^([b#♭♯])?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(m|min|dim|°|o)?(7)?$/);
    if (!m) return null;
    const ROM = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
    const idx = ROM[m[2].toLowerCase()];
    const minor = mode === 'min';
    const scale = minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const root = (minor ? 9 : 0) + scale[idx] + (m[1] === 'b' || m[1] === '♭' ? -1 : m[1] ? 1 : 0);
    const dim = /^(dim|°|o)$/.test(m[3] || ''), low = m[2] === m[2].toLowerCase() || /^m/.test(m[3] || '');
    const iv = dim ? [0, 3, 6] : low ? [0, 3, 7] : [0, 4, 7];
    if (m[4]) iv.push(dim ? 9 : 10);
    const F = ['T', 'S', 'T', 'S', 'D', 'T', 'D'];
    return { n: x, pc: iv.map(v => ((root + v) % 12 + 12) % 12), f: F[idx], c: 0, forced: true };
  }
  const SEMI = { d: 0, di: 1, ra: 1, r: 2, re: 2, ri: 3, ma: 3, me: 3, m: 4, f: 5, fi: 6, fe: 6, s: 7, si: 8, se: 8, lo: 8, l: 9, le: 10, li: 10, ta: 10, te: 10, t: 11 };

  let el, data, sh, ctrl = null, userStop = false, actM = -1, actB = -1;
  let ro = false, elW = null, elR = null, lastPlay = null;     // ro = read-only «Hira» page; elW / elR = the two page elements

  // ---------- storage ----------
  const blank = n => { const m = { mk: {} }; VOICES.forEach(v => m[v.id] = Array(n).fill('')); LYR.forEach(l => m[l.id] = Array(n).fill('')); return m; };
  const newSheet = title => ({
    id: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    title: title || 'Hira vaovao', author: '', mood: '', key: 'D', tempo: 80, ts: '4/4', per: 2, nSolo: 1, nChoir: 2,
    voices: Object.fromEntries(VOICES.map(v => [v.id, { on: true, vol: 0.8, oct: v.oct }])),
    measures: Array.from({ length: 8 }, () => blank(4)), updated: Date.now()
  });
  function fixSheet(s) {
    const d = newSheet(); s = Object.assign(d, s);
    if (!TS[s.ts]) s.ts = '4/4';
    const n = TS[s.ts].n, vs = {};
    VOICES.forEach(v => { vs[v.id] = Object.assign({ on: true, vol: 0.8, oct: v.oct }, (s.voices || {})[v.id] || {}); });
    s.voices = vs;
    s.measures = (s.measures || []).map(m => {
      const o = blank(n);
      VOICES.forEach(v => {
        let x = m[v.id];
        if (typeof x === 'string') x = x.trim() ? x.split(/[:!|¦]/).map(t => t.trim()) : [];
        if (!Array.isArray(x)) x = [];
        o[v.id] = Array.from({ length: n }, (_, i) => normOct(String(x[i] == null ? '' : x[i]).trim()));
      });
      LYR.forEach(l => {
        let x = m[l.id];
        if (typeof x === 'string') x = [x];                      // older sheets: one text per measure
        if (!Array.isArray(x)) x = [];
        o[l.id] = Array.from({ length: n }, (_, i) => String(x[i] == null ? '' : x[i]));
      });
      o.mk = cleanMk(m.mk);
      return o;
    });
    if (!s.measures.length) s.measures = [blank(n)];
    s.author = String(s.author || ''); s.mood = String(s.mood || '');
    const used = ids => ids.reduce((k, id, i) => s.measures.some(m => !isEmpty(m[id])) ? i + 1 : k, 0);
    s.nSolo = Math.min(3, Math.max(+s.nSolo || 1, used(SOLO_L)));
    s.nChoir = Math.min(3, Math.max(+s.nChoir || 2, used(CHOIR_L)));
    return s;
  }
  function load() {
    data = SF.store.get('takelaka', null);
    if (!data || !data.sheets) data = { cur: null, sheets: {} };
    Object.keys(data.sheets).forEach(k => data.sheets[k] = fixSheet(data.sheets[k]));
    const moved = migrateHira();
    if (moved) { SF.store.set('takelaka', data); setTimeout(() => U.toast(`Hira ${moved} avy amin'ny pejy «Hira» taloha no nafindra eto.`, 4000), 300); }
    else if (!data.hiraDone) data.hiraDone = true;
    if (!data.sheets[data.cur]) {
      const ids = Object.keys(data.sheets);
      if (ids.length) data.cur = ids[0]; else { const s = newSheet(); data.sheets[s.id] = s; data.cur = s.id; }
    }
    sh = data.sheets[data.cur];
  }
  let saveT = null;
  function save() { if (ro) { savePrefs(); return; } clearTimeout(saveT); saveT = setTimeout(flush, 300); }
  function flush() { clearTimeout(saveT); saveT = null; if (sh) { sh.updated = Date.now(); SF.store.set('takelaka', data); } }
  const nB = () => TS[sh.ts].n;
  const isEmpty = a => a.every(x => !x.trim());

  // ---------- parser: one beat -> events in [0,1) ----------
  function tokenize(str) {
    const out = [], s = str.toLowerCase().replace(/’|`|´/g, "'"); let bad = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '-' || c === '–') { out.push({ k: 'hold' }); continue; }
      if (c === ' ') continue;
      if (c === 'x' || c === '*') { out.push({ k: 'rest' }); continue; }
      if ('drmfslt'.includes(c)) {
        let name = c; const n = s[i + 1];
        if (n && 'aeio'.includes(n) && SEMI[c + n] !== undefined) { name = c + n; i++; }
        let oct = 0;
        while (i + 1 < s.length && "',_‚₁₂¹²".includes(s[i + 1])) { const o = s[i + 1]; oct += o === '₂' ? -2 : o === '²' ? 2 : ",_‚₁".includes(o) ? -1 : 1; i++; }
        out.push({ k: 'note', semi: SEMI[name] + 12 * oct }); continue;
      }
      bad = true;
    }
    return { toks: out, bad };
  }
  /** canonical low-octave mark: OCT («‚», shown as a heavy Spectral comma). A "," or "_" right after a note becomes OCT;
   *  the "," of «.,» (time) stays a normal comma (shown in Georgia). Older marks ₁ ₂ are converted too. */
  const OCT = '‚';
  const normOct = v => String(v || '').replace(/₂/g, OCT + OCT).replace(/₁/g, OCT)
    .replace(/([drmfslt](?:[aeio])?‚*)([,_]{1,2})/gi, (a, nt, o) => nt + OCT.repeat(o.length));
  function segments(p) {
    const segs = []; let cur = '', sep = null;
    for (let i = 0; i < p.length; i++) {
      if (p[i] === '.') { segs.push({ text: cur, sep }); cur = ''; if (p[i + 1] === ',') { sep = '.,'; i++; } else sep = '.'; }
      else cur += p[i];
    }
    segs.push({ text: cur, sep });
    let starts = segs.map((g, i) => i === 0 ? 0 : g.sep === '.,' ? 0.75 : 0.5);
    const ok = segs.some(g => g.sep === '.,') && starts.every((v, i) => i === 0 || v > starts[i - 1]);
    if (!ok) starts = segs.map((_, i) => i / segs.length);
    return segs.map((g, i) => ({ text: g.text, t: starts[i], d: (i + 1 < segs.length ? starts[i + 1] : 1) - starts[i] }));
  }
  function parseBeat(raw) {
    let b = (raw || '').replace(/\s+/g, '').replace(/;/g, '.,'); if (!b) b = '-';
    const ev = []; let bad = false;
    segments(b).forEach(sg => {
      const r = tokenize(sg.text); bad = bad || r.bad;
      const st = sg.t, sd = sg.d;
      if (!r.toks.length) { ev.push({ k: 'rest', t: st, d: sd }); return; }
      const td = sd / r.toks.length;
      r.toks.forEach((tk, ti) => ev.push(Object.assign({ t: st + ti * td, d: td }, tk)));
    });
    return { ev, bad };
  }
  /** events of the whole sheet, in beats from measure 0 */
  /** performance order of the written measures: repeats ‖: :‖, D.C. / D.S. al Fine, final double bar */
  function perfOrder() {
    const N = sh.measures.length, mk = sh.measures.map(m => m.mk || {}), order = [], done = new Set();
    let segno = mk.findIndex(m => m.sg || m.sge);
    segno = segno < 0 ? 0 : (mk[segno].sg ? segno : Math.min(N - 1, segno + 1));
    let i = 0, jumped = false, rs = 0, guard = 0;
    while (i < N && guard++ < 2000) {
      const m = mk[i];
      if (m.rs) rs = i;
      order.push(i);
      if (m.fine && jumped) break;
      if (m.re && !done.has(i)) { done.add(i); i = rs; continue; }
      if (m.dc && !jumped) { jumped = true; i = 0; continue; }
      if (m.ds && !jumped) { jumped = true; i = segno; continue; }
      if (m.end) break;
      i++;
    }
    return order;
  }
  /** events for a sequence of written measure indices (position p in the sequence = beat p*n) */
  /** fermata beats (positions in the played sequence): each one lasts 2 beats instead of 1 */
  function fermList(seq) { const n = nB(), f = []; seq.forEach((mi, p) => ((sh.measures[mi].mk || {}).fm || []).forEach(b => { if (b < n) f.push(p * n + b); })); return f; }
  const warp = (F, t) => F.reduce((w, fb) => w + Math.min(1, Math.max(0, t - fb)), t);
  function unwarp(F, w) { let lo = w - F.length, hi = w; for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (warp(F, mid) < w) lo = mid; else hi = mid; } return (lo + hi) / 2; }
  function events(seq) {
    const out = [], n = nB(), base = M.doMidi(sh.key);
    const vols = []; let cv = 1;
    seq.forEach((mi, p) => { const nu = (sh.measures[mi].mk || {}).nu; if (NVOL[nu]) cv = NVOL[nu]; vols[p] = cv; });
    VOICES.forEach((v, vi) => {
      const shift = 12 * sh.voices[v.id].oct; let last = null;
      seq.forEach((mi, p) => {
        const arr = sh.measures[mi][v.id];
        if (isEmpty(arr)) { last = null; return; }
        arr.forEach((b, bi) => parseBeat(b).ev.forEach(e => {
          const t = p * n + bi + e.t;
          if (e.k === 'note') { last = { midi: base + shift + e.semi, start: t, dur: e.d, voice: vi, vol: vols[p] }; out.push(last); }
          else if (e.k === 'hold') { if (last && Math.abs(last.start + last.dur - t) < 1e-6) last.dur += e.d; }
          else last = null;
        }));
      });
    });
    const F = fermList(seq);
    if (F.length) out.forEach(e => { const a = warp(F, e.start), z = warp(F, e.start + e.dur); e.start = a; e.dur = z - a; });
    return out;
  }

  // ---------- playback ----------
  function range() {
    const n = sh.measures.length;
    const from = Math.min(Math.max(1, +U.$('#k-from', el).value || 1), n) - 1;
    let to = +U.$('#k-to', el).value;
    to = to ? Math.min(Math.max(to, from + 1), n) - 1 : n - 1;
    return [from, to];
  }
  function play() {
    stop(); userStop = false;
    A.ensure();
    const [from, to] = range(), T = TS[sh.ts], n = T.n;
    const custom = from > 0 || +U.$('#k-to', el).value;
    let seq;
    if (!custom && U.$('#k-rep', el).checked) seq = perfOrder();
    else { seq = []; for (let i = from; i <= to; i++) seq.push(i); }
    lastPlay = events(seq);
    ctrl = A.play({
      events: lastPlay,
      tempo: sh.tempo * (ro ? (sh.speed || 1) : 1) / T.unit, beatsPerMeasure: n,
      countIn: U.$('#k-count', el).checked ? n : 0,
      metronome: U.$('#k-metro', el).checked,
      voiceVol: VOICES.map(v => sh.voices[v.id].on ? sh.voices[v.id].vol : 0),
      from: 0, minLength: warp(fermList(seq), seq.length * n),
      onTick: w => { pnGuide(w < 0 ? null : w); const F = fermList(seq), b = w < 0 ? w : unwarp(F, w), p = Math.floor(b / n); b < 0 || p >= seq.length ? setActive(-1, -1) : setActive(seq[p], Math.floor(b % n)); },
      onEnd: () => { ctrl = null; setActive(-1, -1); playBtn(); if (!userStop && U.$('#k-loop', el) && U.$('#k-loop', el).checked) play(); }
    });
    playBtn();
  }
  function stop() { userStop = true; pnGuide(null); if (ctrl) { const c = ctrl; ctrl = null; c.stop(); } setActive(-1, -1); playBtn(); }
  function playBtn() { const b = el && U.$('#k-play', el); if (b) b.textContent = ctrl ? '▶ Averina' : '▶ Alefa'; const q = el && U.$('#pn-play', el); if (q) q.textContent = ctrl ? '■' : '▶'; if (el) U.$$('[data-lineplay]', el).forEach(x => { x.textContent = ctrl ? '■' : '▶'; x.classList.toggle('on', !!ctrl); }); }
  function setActive(mi, bi) {
    if (mi === actM && bi === actB) return;
    if (mi !== actM) {
      U.$$('.kplay', el).forEach(e => e.classList.remove('kplay'));
      if (mi >= 0) {
        const els = U.$$(`.kmh[data-m="${mi}"],.kmc[data-m="${mi}"],.klyr[data-m="${mi}"]`, el);
        els.forEach(e => e.classList.add('kplay'));
        if (U.$('#k-follow', el).checked && els[0]) els[0].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      }
    }
    U.$$('.kbt.know', el).forEach(e => e.classList.remove('know'));
    if (mi >= 0) U.$$(`.kbt[data-m="${mi}"][data-b="${bi}"]`, el).forEach(e => e.classList.add('know'));
    actM = mi; actB = bi;
  }

  // ---------- page ----------
  U.register('takelaka', {
    init(e) { elW = e; },
    show() { ro = false; el = elW; document.body.classList.add('wide'); load(); page(); },
    hide() { stop(); pnAbort(); if (saveT) flush(); document.body.classList.remove('wide'); elW.classList.remove('printme'); }
  });
  U.register('hira', {
    init(e) { elR = e; },
    show(file) { ro = true; el = elR; document.body.classList.add('wide'); file ? openPub(file) : pubList(); },
    hide() { stop(); document.body.classList.remove('wide'); elR.classList.remove('printme'); }
  });

  // ---------- 📱 compact view (phones): 3 measures per line, folded menus, only the lines in use ----------
  const compact = () => { const v = SF.store.get('compactView', null); return v == null ? !!(window.matchMedia && matchMedia('(max-width: 700px)').matches) : !!v; };
  const perOf = () => compact() ? (+SF.store.get('compactPer', 3) || 3) : sh.per;
  const FROMTO = `<label class="f">Avy amin'ny mesure<input type="number" id="k-from" min="1" value="1" style="width:66px"></label>
          <label class="f">Hatramin'ny<input type="number" id="k-to" min="1" placeholder="farany" style="width:76px"></label>`;
  const SHORT = { Solo: 'So', S: 'S', A: 'A', T: 'T', B: 'B', lys: 's1', lys2: 's2', lys3: 's3', ly1: '1', ly2: '2', ly3: '3' };
  const visBy = {};                                   // per song: line id -> true / false chosen by the user
  const hasRow = r => sh.measures.some(m => !isEmpty(m[r.v || r.l]));
  function rowVisible(r) {
    const o = (visBy[sh.id] || {})[r.v || r.l];
    if (o != null) return o;
    if (hasRow(r)) return true;
    return r.v === 'S' && !ROWS_ALL.some(x => x.v && hasRow(x));   // empty song: show S to start
  }
  const fold = (cls, summary, body, open) => `<details class="${cls} kfold"${open ? ' open' : ''}><summary>${summary}</summary>${body}</details>`;
  function chips() {
    if (!compact() || ro) return '';
    const lines = rowsEdit();
    return `<div class="kchips noprint"><span class="muted">Aseho:</span>${lines.map(r => { const id = r.v || r.l;
      return `<button class="kchip${rowVisible(r) ? ' on' : ''}" data-vis="${id}" title="${r.v ? VBY[r.v].name : LBY[r.l].name}">${SHORT[id]}</button>`; }).join('')}</div>`;
  }
  function measureMenu(i) {
    U.modal(`<h3>Mesure ${i + 1}</h3><div class="row" style="flex-direction:column;align-items:stretch">
      <button id="mm-mk">🏷 Marika (nuance, reprise, point d'orgue…)</button>
      <button id="mm-play">▶ Alefa avy eto</button>
      <button id="mm-ins">+ Mesure vaovao aorian'ity</button>
      <button id="mm-del">× Fafao ity mesure ity</button>
      <button onclick="SF.ui.closeModal()">Hidio</button></div>`, m => {
      U.$('#mm-mk', m).onclick = () => { U.closeModal(); setTimeout(() => markDialog(i), 60); };
      U.$('#mm-play', m).onclick = () => { U.closeModal(); U.$('#k-from', el).value = i + 1; play(); };
      U.$('#mm-ins', m).onclick = () => { U.closeModal(); U.$(`[data-ins="${i}"]`, el).click(); };
      U.$('#mm-del', m).onclick = () => { U.closeModal(); U.$(`[data-del="${i}"]`, el).click(); };
    });
  }

  function page() {
    const list = Object.values(data.sheets).sort((a, b) => b.updated - a.updated);
    const C = compact();
    el.classList.toggle('kc', C);
    el.innerHTML = `
      <div class="card noprint">
        <div class="row"><h2 class="grow" style="margin:0">✍️ Fanoratana solfa</h2>
          <label class="row" style="font-size:14px" title="Fijery mifanaraka amin'ny finday"><input type="checkbox" id="k-compact"${C ? ' checked' : ''}> 📱 Tsotra</label></div>
        <div class="row" style="margin-top:8px">
          <label class="f grow">Hira<select id="k-sheet">${list.map(s => `<option value="${s.id}"${s.id === sh.id ? ' selected' : ''}>${U.esc(s.title)}</option>`).join('')}</select></label>
          <button class="small" id="k-new">➕ Vaovao</button>
          <button class="small" id="k-delsheet" title="Fafao ity hira ity">🗑</button>
        </div>
        <details class="kfold"${C ? '' : ' open'}><summary>⚙ Momba ny hira <span class="muted">· Dô ${U.esc(sh.key)} · ${sh.ts} · ♩${sh.tempo}</span></summary>
        <div class="row" style="margin-top:8px">
          <label class="f grow">Lohateny<input type="text" id="k-title"></label>
          <label class="f">Dô dia<select id="k-key">${U.keyOptions(sh.key)}</select></label>
          <label class="f">Andininy solo<select id="k-nsolo">${[1, 2, 3].map(x => `<option${x === sh.nSolo ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
          <label class="f">Andininy amboarampeo<select id="k-nchoir">${[1, 2, 3].map(x => `<option${x === sh.nChoir ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
          <label class="f">Mesure<select id="k-ts">${Object.keys(TS).map(k => `<option${k === sh.ts ? ' selected' : ''}>${k}</option>`).join('')}</select></label>
          <label class="f"><span id="k-tlab"></span><input type="number" id="k-tempo" min="20" max="240" step="2" style="width:76px"></label>
        </div>
        <div class="row" style="margin-top:8px">
          <label class="f grow">Gadona (ambony ankavia)<input type="text" id="k-mood" list="k-moods" placeholder="ohatra: Milantolanto"></label>
          <label class="f grow">Mpamorona (ambony ankavanana)<input type="text" id="k-author" placeholder="ohatra: T&amp;F Anarana"></label>
          <datalist id="k-moods"><option value="Miadana"><option value="Milantolanto"><option value="Marisika"><option value="Haingana"></datalist>
        </div>
        </details>
      </div>
      <div class="card noprint kbar">
        <div class="row">
          <button class="pri" id="k-play">▶ Alefa</button><button id="k-stop">■ Ajanony</button>
          ${C ? '' : FROMTO}
        </div>
        <details class="kfold"${C ? '' : ' open'}><summary>Safidy famakiana</summary>
        ${C ? `<div class="row" style="margin-top:6px">${FROMTO}</div>` : ''}
        <div class="row" style="margin-top:6px">
          <label class="row"><input type="checkbox" id="k-loop"> Averina foana</label>
          <label class="row"><input type="checkbox" id="k-metro"> Métronome</label>
          <label class="row"><input type="checkbox" id="k-count" checked> Isaina aloha</label>
          <label class="row"><input type="checkbox" id="k-follow" checked> Arahina</label>
          <label class="row" title="Raha tsy misy «Avy amin'ny / Hatramin'ny»"><input type="checkbox" id="k-rep" checked> Araho ny reprise / D.C. / D.S.</label>
        </div>
        <div class="row kinst" style="margin-top:6px">${instPicker()}</div>
        </details>
      </div>
      <details class="kfold kmixf noprint"${C ? '' : ' open'}><summary>🎚 Feo sy hamafiny</summary><div class="kmix" id="k-mix"></div></details>
      <details class="card noprint"><summary><b>❓ Ahoana ny fanoratana?</b></summary>
        <ul class="khelp">
          <li>Safidio indray mandeha ny <b>mesure</b> (2/4, 3/4, 4/4, 6/4, 6/8). Efa misy toerana iray isaky ny temps, ary efa voasoratra ny <code>:</code> sy <code>¦</code>. Ny feo ihany no soratanao.</li>
          <li>Feo: <code>d r m f s l t</code> · ambony <code>d'</code> · ambany <code class="ksf">s‚</code> (faingo kely; soraty <code>s,</code> na <code>s_</code> dia lasa io ho azy; <code class="ksf">s‚‚</code> = octave roa ambany). Ny faingo amin'ny <code class="ksf">.,</code> (fotoana) dia lehibe kokoa. · dièse <code>di ri fi si li</code> · bémol <code>ra ma lo ta</code> (na <code>te</code>). Azo soratana koa <code>fe</code> = fi, <code>se</code> = si, <code>le</code> = li.</li>
          <li>Toerana banga = <code>-</code> (tohizana ny feo teo aloha). <code>x</code> = silence. Mesure banga tanteraka amin'ny feo iray = mangina io feo io (ohatra: ny amboarampeo mandritra ny solo).</li>
          <li><code>d.r</code> = demi-temps · <code>d.,r</code> = ¾ + ¼ · <code>-.,r</code> = tohizana ¾ dia r · <code>.m</code> = silence ½ dia m · <code>-.fm</code> = tohizana ½ dia f sy m (¼ avy). Raha manoratra <code>;</code> ianao dia lasa <code>.,</code> ho azy.</li>
          <li>Fitendry: <code>Espace</code>, <code>:</code> na <code>!</code> = temps manaraka · <code>Entrée</code> = feo manaraka · <code>⌫</code> amin'ny toerana banga = miverina. Mena ny toerana raha misy litera tsy fantatra.</li>
          <li>Marika: tsindrio ny <b>🏷</b> eo amin'ny mesure: nuance (<i>pp p mp mf f ff, cresc., dim., rit.</i>), reprise <b>‖: :‖</b>, <b>§</b> Segno, <b>Fine</b>, <b>D.C.</b>, <b>D.S.</b>, <b>‖</b> farany, <b>𝄐</b> point d'orgue (temps iray avo roa heny ny faharetany). Arahin'ny famakiana ireo (ary ovain'ny nuance ny hamafiny).</li>
          <li>Tononkira: toerana iray isaky ny temps. <code>Tab</code> = temps manaraka (mandeha amin'ny mesure manaraka rehefa tapitra), <code>Maj+Tab</code> = miverina.</li>
          <li>6/8: ny tempo dia isaina amin'ny ♩. (2 isaky ny mesure). Ténor sy Basse: octave iray ambany noho ny voasoratra (azo ovaina eo amin'ny feo tsirairay). Tsindrio ny laharan'ny mesure raha hanomboka eo.</li>
        </ul></details>
      <div id="k-chips"></div>
      <div id="k-score"></div>
      <div class="keypad noprint" id="k-kp" style="display:none"></div>
      <div class="kpiano noprint" id="k-pn" style="display:none"></div>
      <div class="kselbar noprint" id="k-sel" style="display:none"></div>
      <div class="row noprint" style="margin:4px 0 12px">
        <button class="small" id="k-add">+ Mesure 4</button>
        <label class="row" style="font-size:14px"><input type="checkbox" id="k-kpon"> 🔢 Bokotra solfa (finday)</label>
        <label class="row" style="font-size:14px"><input type="checkbox" id="k-pnon"> 🎹 Klavie</label>
        <button class="small" id="k-selon" title="Mifidy mesure hadika, hapetaka, hofafana…">▭ Hifidy mesure</button>
        <button class="small" id="k-harm" title="Mamorona Alto, Ténor, Basse avy amin'ny Soprano">🎼 Harmonisation</button>
        <button class="small" id="k-undo" title="Avereno ny asa farany (mesure / harmonisation)" disabled>↶ Avereno</button>
        <label class="row" style="font-size:14px">Mesure isaky ny andalana<select id="k-per">${[1, 2, 3, 4, 5, 6].map(p => `<option${p === perOf() ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
      </div>
      <div class="card noprint"><div class="row">
        <button class="small pri" id="k-pub" title="Ho hitan'ny amboarampeo rehetra ao amin'ny 📖 Hira">📢 Zarao ao amin'ny Hira</button>
        <button class="small" id="k-exp">📤 Avoaka (.json)</button>
        <label class="btn small">📂 Ampidiro<input type="file" id="k-imp" accept=".json,application/json" style="display:none"></label>
        <button class="small" id="k-txt">📋 Solfa ho soratra</button>
        <button class="small" id="k-pdf">📄 PDF</button>
        <button class="small" id="k-print">🖨 Atontay</button>
        <button class="small" id="k-ex">🎵 Ohatra</button>
        <button class="small" id="k-clr">Fafao ny mesure rehetra</button>
      </div><p class="muted" style="margin:8px 0 0">Voatahiry ao amin'ity finday/solosaina ity ihany ny takelaka. «📢 Zarao ao amin'ny Hira» = hitan'ny amboarampeo rehetra (na tsy misy internet aza rehefa voatahiry ao amin'ny findainy).${sh.pubId ? ' <b>Efa voazara ity hira ity</b>: ny «Zarao» indray dia manavao azy.' : ''}</p></div>`;
    U.$('#k-title', el).value = sh.title;
    U.$('#k-mood', el).value = sh.mood;
    U.$('#k-author', el).value = sh.author;
    U.$('#k-tempo', el).value = sh.tempo;
    tlab();
    mixer(); score(); bind();
  }
  const tlab = () => { U.$('#k-tlab', el).textContent = sh.ts === '6/8' ? 'Tempo ♩.=' : 'Tempo ♩='; };

  function mixer() {
    U.$('#k-mix', el).innerHTML = VOICES.map(v => {
      const vs = sh.voices[v.id];
      return `<div class="kvc" style="--c:${v.col}">
        <label class="row"><input type="checkbox" data-on="${v.id}"${vs.on ? ' checked' : ''}><b>${v.name}</b></label>
        <button class="small" data-only="${v.id}" title="Io feo io ihany no alefa">${compact() ? '🎧' : 'Io ihany'}</button>
        <div class="row ksub"><span class="kvl">Hamafiny</span><input type="range" min="0" max="1" step="0.05" value="${vs.vol}" data-vol="${v.id}" aria-label="${v.name}">
          <select data-oct="${v.id}" aria-label="Octave ${v.name}">${[-2, -1, 0, 1].map(o => `<option value="${o}"${o === vs.oct ? ' selected' : ''}>${o > 0 ? '+' : ''}${o} oct</option>`).join('')}</select></div>
      </div>`;
    }).join('') + `<div class="kvc" style="--c:var(--pri)"><b>Feo rehetra</b><button class="small" id="k-all">Alefa daholo</button>
      <div class="ksub muted">Ahenao ny hamafin'ny hafa mba handrenesana tsara ny anjaranao.</div></div>`;
  }

  // a beat box grows with its text, so «d.r.,m» stays fully visible on a phone
  const fitBeat = inp => { const n = inp.value.length; inp.style.minWidth = n > 1 ? (n * 0.6 + (compact() ? 0.25 : 0.6)) + 'em' : ''; };
  const checkBeat = inp => { const bad = parseBeat(inp.value).bad; inp.classList.toggle('kbad', bad); inp.title = bad ? 'Misy litera tsy fantatra' : ''; };
  const mkOf = i => (sh.measures[i] && sh.measures[i].mk) || {};
  const bars = i => { const k = mkOf(i); return (k.rs ? ' krs' : '') + (k.re ? ' kre' : '') + (k.end ? ' kend' : ''); };
  function badges(i) {
    const k = mkOf(i); let h = '';
    if (k.rs) h += '<span class="kbg">‖:</span>';
    if (k.sg) h += '<span class="kbg">§</span>';
    if (k.nu) h += `<span class="kbg knu">${U.esc(k.nu)}</span>`;
    if (k.tx) h += `<span class="kbg ktx">${U.esc(k.tx)}</span>`;
    return h;
  }
  const FERM = '<svg viewBox="0 0 20 11" width="18" height="10" aria-label="point d\'orgue"><path d="M2 10 A8 8 0 0 1 18 10" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="8.3" r="1.6" fill="currentColor"/></svg>';
  function fermatas(i) {
    const k = mkOf(i), n = nB();
    return (k.fm || []).filter(b => b < n).map(b => `<span class="kferm" style="left:calc(${(b + 0.5) / n * 100}% - 9px)" title="Point d'orgue, temps ${b + 1}">${FERM}</span>`).join('');
  }
  function chordMarks(i) {
    const k = mkOf(i), n = nB();
    return Object.keys(k.ch || {}).filter(b => +b < n).map(b => `<span class="kchd" style="left:calc(${+b / n * 100}% + 2px)" title="Akôrda (temps ${+b + 1})">${U.esc(k.ch[b] === '*' ? '✱' : k.ch[b])}</span>`).join('');
  }
  function endBadges(i) {
    const k = mkOf(i); let h = '';
    if (k.fine) h += '<span class="kbg">Fine</span>';
    if (k.sge) h += '<span class="kbg">§</span>';
    if (k.dc) h += '<span class="kbg">D.C.</span>';
    if (k.ds) h += '<span class="kbg">D.S.</span>';
    if (k.re) h += '<span class="kbg">:‖</span>';
    if (k.end) h += '<span class="kbg">‖</span>';
    return h;
  }
  function markDialog(i) {
    const k = mkOf(i);
    U.modal(`<h3>🏷 Marika — mesure ${i + 1}</h3>
      <label class="f">Nuance (eo am-piandohan'ny mesure)<select id="mk-nu"><option value="">(tsy misy)</option>${NUANCES.map(x => `<option${x === k.nu ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
      <div class="row" style="flex-direction:column;align-items:flex-start;gap:6px;margin:10px 0">
        ${MKS.map(([key, sym, name]) => `<label class="row"><input type="checkbox" data-k="${key}"${k[key] ? ' checked' : ''}> <b style="min-width:42px;display:inline-block">${sym}</b> ${name}</label>`).join('')}
      </div>
      <div class="row" style="gap:10px;margin:0 0 10px"><b>𝄐 Point d'orgue</b> amin'ny temps:
        ${Array.from({ length: nB() }, (_, b) => `<label class="row"><input type="checkbox" data-fm="${b}"${(k.fm || []).includes(b) ? ' checked' : ''}> ${b + 1}</label>`).join('')}</div>
      <div style="margin:0 0 10px"><b>🎼 Akôrda ho an'ny harmonisation</b> <span class="muted">(I, IV, V, V7, VIm, ii…; mitohy hatramin'ny akôrda manaraka; ✱ = averina ho azy)</span>
        <div class="row" style="gap:6px;margin-top:4px">${Array.from({ length: nB() }, (_, b) => `<label class="f" style="width:58px">${b + 1}<input type="text" data-ch="${b}" list="mk-chl" maxlength="7" autocapitalize="off" autocomplete="off" style="width:56px" value="${U.esc((k.ch || {})[b] || '')}"></label>`).join('')}</div>
        <datalist id="mk-chl">${['I', 'ii', 'iii', 'IV', 'V', 'V7', 'VIm', 'vii°', 'ii7', 'IV7', 'II7', 'III7', 'VI7', 'bVII', '*'].map(v => `<option value="${v}">`).join('')}</datalist>
        <div class="feedback bad" id="mk-chbad" style="font-size:13px"></div></div>
      <label class="f">Soratra hafa (ohatra: Solo, Tutti, Bis)<input type="text" id="mk-tx" maxlength="40"></label>
      <div class="row" style="margin-top:10px"><button class="pri" id="mk-ok">Ekena</button><button id="mk-clr">Fafao ny marika</button><button onclick="SF.ui.closeModal()">Aoka ihany</button></div>`, m => {
      U.$('#mk-tx', m).value = k.tx || '';
      U.$('#mk-ok', m).onclick = () => {
        const o = { nu: U.$('#mk-nu', m).value, tx: U.$('#mk-tx', m).value };
        U.$$('[data-k]', m).forEach(c => { o[c.dataset.k] = c.checked; });
        o.fm = U.$$('[data-fm]', m).filter(c => c.checked).map(c => +c.dataset.fm);
        o.ch = {}; let bad = '';
        U.$$('[data-ch]', m).forEach(c => { const v = c.value.replace(/\s+/g, ''); if (!v) return; if (v === '*' || parseChord(v, 'maj')) o.ch[c.dataset.ch] = v; else bad = v; });
        if (bad) { U.$('#mk-chbad', m).textContent = `Tsy fantatra ny akôrda «${bad}» (ohatra: I, IV, V7, VIm).`; return; }
        sh.measures[i].mk = cleanMk(o); U.closeModal(); stop(); score(); save();
      };
      U.$('#mk-clr', m).onclick = () => { sh.measures[i].mk = {}; U.closeModal(); stop(); score(); save(); };
    });
  }
  function score() {
    const n = sh.measures.length, per = perOf(), T = TS[sh.ts], nb = T.n, C = compact();
    const mw = C ? nb * 21 + (nb - 1) * 5 : ro ? nb * 30 + (nb - 1) * 8 : nb * 40 + (nb - 1) * 10;
    const labW = C ? 24 : ro ? 30 : 64;
    if (!ro) { const ch = U.$('#k-chips', el); if (ch) ch.innerHTML = chips(); }
    let h = `<div class="khead"><span class="kmood">${U.esc(sh.mood)}</span><span class="ktit"><b>${U.esc(sh.title)}</b><small>Dô dia ${M.keyLabel(sh.key)} · ${sh.ts}</small></span><span class="kauth">${U.esc(sh.author)}</span></div>`;
    for (let s = 0; s < n; s += per) {
      h += `<div class="ksys${ro ? ' kro' : ''}" style="grid-template-columns:${labW}px repeat(${per},minmax(min-content,1fr));--mw:${mw}px"><div class="klab"><button class="small klinep noprint" data-lineplay="${s}" title="Alefa avy eto / Ajanony">${ctrl ? '■' : '▶'}</button></div>`;
      const msys = sh.measures.slice(s, s + per);
      const rowsHere = ro ? ROWS_ALL.filter(r => r.v ? msys.some(m => !isEmpty(m[r.v])) : msys.some(m => !isEmpty(m[r.l])))
        : C ? rowsEdit().filter(rowVisible) : rowsEdit();
      for (let i = s; i < s + per; i++) h += i < n ? `<div class="kmh${bars(i)}" data-m="${i}"><button class="small knum" data-play="${i}" title="Alefa avy eto">${i + 1}</button>${badges(i)}<span class="grow"></span>${endBadges(i)}${fermatas(i)}${chordMarks(i)}${ro ? '' : C ? `<button class="small kx noprint" data-mm="${i}" title="Mesure: marika, ampio, fafao">⋯</button><span hidden><button data-ins="${i}"></button><button data-del="${i}"></button></span>` : `<button class="small kx noprint" data-mk="${i}" title="Marika (nuance, reprise, D.C. …)">🏷</button><button class="small kx noprint" data-ins="${i}" title="Mesure vaovao aorian'ity">+</button><button class="small kx noprint" data-del="${i}" title="Fafao ity mesure ity">×</button>`}</div>` : '<div class="kmh"></div>';
      rowsHere.forEach(row => {
        if (row.v) {
          const v = VBY[row.v];
          h += `<div class="klab" style="color:${v.col}">${C || (ro && v.id === 'Solo') ? SHORT[v.id] : v.id}</div>`;
          for (let i = s; i < s + per; i++) {
            if (i >= n) { h += '<div class="kmc"></div>'; continue; }
            if (ro) {
              const empty = isEmpty(sh.measures[i][v.id]);
              h += `<div class="kmc${bars(i)}" data-m="${i}" data-v="${v.id}">` + sh.measures[i][v.id].map((b, bi) => (bi ? `<span class="ksep">${empty ? '' : T.seps[bi - 1]}</span>` : '') +
                `<span class="kbt kro" data-m="${i}" data-r="${v.id}" data-b="${bi}">${U.esc(empty ? '' : (b || '-'))}</span>`).join('') + '</div>';
              continue;
            }
            h += `<div class="kmc${bars(i)}" data-m="${i}" data-v="${v.id}">` + sh.measures[i][v.id].map((b, bi) => (bi ? `<span class="ksep">${T.seps[bi - 1]}</span>` : '') +
              `<input class="kbt" data-m="${i}" data-r="${v.id}" data-b="${bi}"${kpOn() ? ' inputmode="none"' : ''} value="${U.esc(b)}" placeholder="-" aria-label="${v.name} mesure ${i + 1} temps ${bi + 1}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`).join('') + '</div>';
          }
        } else {
          const l = LBY[row.l];
          const solo = SOLO_L.includes(l.id);
          h += `<div class="klab${solo ? ' ksolo' : ''}">${ro ? '' : C ? SHORT[l.id] : l.name}</div>`;
          for (let i = s; i < s + per; i++) {
            if (i >= n) { h += '<div class="klyr"></div>'; continue; }
            if (ro) { h += `<div class="klyr${solo ? ' ksolo' : ''}${bars(i)}" data-m="${i}" data-lr="${l.id}">` + sh.measures[i][l.id].map(t => `<span class="kly kro">${U.esc(t)}</span>`).join('') + '</div>'; continue; }
            h += `<div class="klyr${solo ? ' ksolo' : ''}${bars(i)}" data-m="${i}" data-lr="${l.id}">` + sh.measures[i][l.id].map((t, bi) =>
              `<input class="kly" data-m="${i}" data-l="${l.id}" data-b="${bi}" value="${U.esc(t)}" aria-label="${l.name} mesure ${i + 1} temps ${bi + 1}" autocomplete="off" spellcheck="false">`).join('') + '</div>';
          }
        }
      });
      h += '</div>';
    }
    U.$('#k-score', el).innerHTML = h;
    if (!ro) U.$$('.kbt', el).forEach(i => { checkBeat(i); fitBeat(i); });
    if (!ro) selPaint();
    actM = actB = -1;
  }
  function focusBeat(r, m, b) {
    const n = nB(); if (b >= n) { m++; b = 0; } if (b < 0) { m--; b = n - 1; }
    const e = U.$(`.kbt[data-r="${r}"][data-m="${m}"][data-b="${b}"]`, el);
    if (e) { e.focus(); e.select(); }
  }
  function switchSheet(id) { stop(); undoStack.length = 0; sel = null; data.cur = id; sh = data.sheets[id]; SF.store.set('takelaka', data); page(); }
  function solfaText() {
    const T = TS[sh.ts], n = sh.measures.length, per = sh.per, L = [];
    L.push(`${sh.title}   Dô dia ${sh.key}   ${sh.ts}`); if (sh.mood || sh.author) L.push([sh.mood, sh.author].filter(Boolean).join('   —   ')); L.push('');
    for (let s = 0; s < n; s += per) {
      const ms = sh.measures.slice(s, s + per);
      L.push(`Mesure ${s + 1}–${s + ms.length}`);
      if (ms.some(m => Object.keys(m.mk || {}).length)) L.push('Marika'.padEnd(11) + '| ' + ms.map(m => { const k = m.mk || {};
        return [k.rs && '‖:', k.sg && '§', k.nu, k.tx, k.fine && 'Fine', k.dc && 'D.C.', k.ds && 'D.S.', k.sge && '§', k.re && ':‖', k.end && '‖', ...(k.fm || []).map(b => '𝄐' + (b + 1))].filter(Boolean).join(' '); }).join(' | ') + ' |');
      ROWS_ALL.forEach(row => {
        if (row.v) {
          if (ms.every(m => isEmpty(m[row.v]))) return;
          L.push(row.v.padEnd(11) + '| ' + ms.map(m => isEmpty(m[row.v]) ? '' : m[row.v].map((b, i) => (i ? ` ${T.seps[i - 1]} ` : '') + (b || '-')).join('')).join(' | ') + ' |');
        } else if (ms.some(m => !isEmpty(m[row.l]))) L.push(LBY[row.l].name.padEnd(11) + '| ' + ms.map(m => m[row.l].map(t => t.trim() || ' ').join(' : ')).join(' | ') + ' |');
      });
      L.push('');
    }
    return L.join('\n');
  }

  // ---------- songs in the old «Hira» format (Hira page removed; Hirao and examples still produce it) ----------
  // Hira format: one cell per beat, empty cell = silence, voices S A T B, lyrics per beat.
  const HTS = { 2: '2/4', 3: '3/4', 4: '4/4' };
  function songToSheet(song) {
    const beats = song.beats || 4;
    const ts = beats === 6 ? (song.unit === 4 ? '6/4' : '6/8') : (HTS[beats] || '4/4');
    const n = TS[ts].n, nMeas = Math.max(1, song.measures || Math.ceil(((song.voices[0] || {}).cells || []).length / beats));
    const s = newSheet(song.title);
    Object.assign(s, { key: song.key || 'C', author: song.author || '', ts, tempo: ts === '6/8' ? Math.max(20, Math.round((song.tempo || 150) / 3)) : (song.tempo || 80) });
    s.measures = Array.from({ length: nMeas }, () => blank(n));
    (song.voices || []).forEach(v => {
      const id = ['S', 'A', 'T', 'B'].includes(v.name) ? v.name : null; if (!id) return;
      for (let mi = 0; mi < nMeas; mi++) {
        const src = (v.cells || []).slice(mi * beats, mi * beats + beats).map(c => String(c || '').replace(/\{([^}]*)\}/g, (all, t) => {
          const k = { r: 'rs', '/r': 're', s: 'sg', fine: 'fine', dc: 'dc', ds: 'ds' }[t.trim().toLowerCase()];
          if (k) s.measures[mi].mk[k] = true; return '';
        }).trim());
        if (src.every(c => !c)) continue;
        s.measures[mi][id] = Array.from({ length: n }, (_, bi) => (src[bi] == null ? '' : src[bi]) || 'x');
      }
    });
    for (let mi = 0; mi < nMeas; mi++) s.measures[mi].ly1 = Array.from({ length: n }, (_, bi) => String((song.lyrics || [])[mi * beats + bi] || ''));
    return fixSheet(s);
  }
  /** one-time copy of the songs saved in the old Hira page, so nobody loses them */
  function migrateHira() {
    if (data.hiraDone) return 0;
    const songs = Object.values(SF.store.get('songs', {}) || {});
    songs.sort((a, b) => (a.updated || 0) - (b.updated || 0)).forEach(song => {
      try { const s = songToSheet(song); s.updated = song.updated || Date.now(); data.sheets[s.id] = s; data.cur = s.id; } catch (e) { }
    });
    data.hiraDone = true;
    return songs.length;
  }
  /** called from «Hirao»: put the sung cells (Hira format, one per beat) into a voice of a song */
  function addVoiceCells(target, voiceId, cells, meta) {
    load();
    const ts = meta.beats === 6 ? '6/8' : (HTS[meta.beats] || '4/4'), n = TS[ts].n;
    let s = data.sheets[target];
    if (!s) {
      s = newSheet(meta.title || 'Hira nohiraina');
      Object.assign(s, { key: meta.key || 'C', ts, tempo: ts === '6/8' ? Math.round((meta.tempo || 150) / 3) : (meta.tempo || 80), measures: [] });
      s = fixSheet(s); s.measures = []; data.sheets[s.id] = s;
    } else if (TS[s.ts].n !== meta.beats) {
      U.toast(`Tsy mitovy ny mesure: ${s.ts} io hira io. Mifidiana «Hira vaovao».`, 4000); return;
    }
    const nMeas = Math.ceil(cells.length / n);
    while (s.measures.length < nMeas) s.measures.push(blank(n));
    for (let mi = 0; mi < nMeas; mi++) {
      const src = cells.slice(mi * n, mi * n + n).map(c => String(c || '').trim());
      s.measures[mi][voiceId] = src.every(c => !c) ? Array(n).fill('') : Array.from({ length: n }, (_, bi) => src[bi] || 'x');
    }
    data.cur = s.id; sh = s; flush();
    U.go('takelaka');
  }
  function sheetList() { load(); return Object.values(data.sheets).sort((a, b) => b.updated - a.updated).map(s => ({ id: s.id, title: s.title, ts: s.ts })); }
  SF.takelaka = { addVoiceCells, sheetList, VOICES, tsBeats: ts => (TS[ts] || TS['4/4']).n };

  // ---------- PDF (jsPDF, loaded only when needed; stored in js/vendor so it works offline) ----------
  const WATERMARK = 'ZA SPaFi Toliara';   // printed on every page of the PDF
  let pdfLib = null;
  function loadPdfLib() {
    if (window.jspdf) return Promise.resolve(window.jspdf.jsPDF);
    if (!pdfLib) pdfLib = new Promise((ok, no) => {
      const sc = document.createElement('script'); sc.src = 'js/vendor/jspdf.umd.min.js';
      sc.onload = () => window.jspdf ? ok(window.jspdf.jsPDF) : no(); sc.onerror = () => { pdfLib = null; no(); };
      document.head.appendChild(sc);
    });
    return pdfLib;
  }
  async function exportPdf() {
    let JsPDF;
    try { JsPDF = await loadPdfLib(); } catch (e) { U.toast('Tsy voasokatra ny fitaovana PDF. Andramo indray rehefa misy internet.'); return; }
    U.toast('Amboarina ny PDF…', 1500);
    const T = TS[sh.ts], nb = T.n, n = sh.measures.length;
    const doc = new JsPDF({ unit: 'mm', format: 'a4' });
    const PW = 210, PH = 297, X0 = 14, USE = PW - 2 * X0, NOTE = 10.5, MAXPER = 5;
    const fit = (txt, w, size) => { let s = size; doc.setFontSize(s); while (s > 5 && doc.getTextWidth(txt) > w) { s -= 0.5; doc.setFontSize(s); } };
    // sol-fa text with octave marks as small figures: s₁ → s + low «1», d¹ → d + high «1»
    const runs = t => { const out = []; for (const ch of t) { const lo = '₁₂'.indexOf(ch), hi = '¹²'.indexOf(ch);
      if (ch === OCT) out.push({ t: ',', sub: 2 });                 // octave comma: small
      else if (ch === ',') out.push({ t: ',', sub: 3 });            // time comma of «.,»: big
      else if (lo >= 0) out.push({ t: String(lo + 1), sub: 1 }); else if (ch === '²' || ch === '¹') out.push({ t: ch === '²' ? '2' : '1', sub: -1 });
      else if (out.length && !out[out.length - 1].sub) out[out.length - 1].t += ch; else out.push({ t: ch, sub: 0 }); } return out; };
    const runFont = (r, size) => {   // octave comma: Times, small · time comma: Times bold, big · figures: small · notes: Courier
      if (r.sub === 2) { doc.setFont('times', 'normal'); doc.setFontSize(size * 0.8); }
      else if (r.sub === 3) { doc.setFont('times', 'bold'); doc.setFontSize(size * 1.35); }
      else { doc.setFont('courier', 'normal'); doc.setFontSize(r.sub ? size * 0.62 : size); }
    };
    const solW = (t, size) => runs(t).reduce((w, r) => { runFont(r, size); return w + doc.getTextWidth(r.t) * (r.sub >= 2 ? 0.9 : 1); }, 0);
    function drawSol(t, cx, yy, maxW) {
      let size = NOTE; while (size > 6 && solW(t, size) > maxW) size -= 0.5;
      let x = cx - solW(t, size) / 2;
      runs(t).forEach(r => { runFont(r, size); doc.text(r.t, x, yy + (r.sub === 1 ? 1.1 : r.sub === -1 ? -1.9 : 0)); x += doc.getTextWidth(r.t) * (r.sub >= 2 ? 0.9 : 1); });
      doc.setFont('courier', 'normal');
    }
    // width each beat needs (notes; lyrics may borrow room from empty beats after them)
    doc.setFont('courier', 'normal');
    const need = sh.measures.map(m => Array.from({ length: nb }, (_, bi) => {
      let w = 0;
      VOICES.forEach(v => { if (!isEmpty(m[v.id])) w = Math.max(w, solW(m[v.id][bi] || '-', NOTE)); });
      doc.setFont('helvetica', 'italic'); doc.setFontSize(8.5);
      LYR.forEach(l => { const t = m[l.id][bi].trim(); if (t) w = Math.max(w, Math.min(doc.getTextWidth(t) - 2, 14)); });
      doc.setFont('courier', 'normal');
      return Math.max(6.5, w + 4.6);
    }));
    // lines of 4–5 measures (fewer only when they would not fit), stretched to the page width
    const lines = [];
    for (let i = 0; i < n;) {
      let j = i, tot = 0;
      while (j < n && j - i < MAXPER) { const w = need[j].reduce((a, b) => a + b, 0); if (j > i && tot + w > USE) break; tot += w; j++; }
      lines.push([i, j, tot]); i = j;
    }

    // header: tempo word (left) · title (centre) · author (right), then key / time / tempo
    let y = 15;
    const side = 52;
    doc.setFont('helvetica', 'italic'); doc.setTextColor(60);
    if (sh.mood.trim()) { fit(sh.mood.trim(), side, 10.5); doc.text(sh.mood.trim(), X0, y); }
    doc.setFont('helvetica', 'normal');
    if (sh.author.trim()) { fit(sh.author.trim(), side, 10); doc.text(sh.author.trim(), PW - X0, y, { align: 'right' }); }
    doc.setTextColor(0); doc.setFont('helvetica', 'bold');
    fit(sh.title || 'Hira', USE - 2 * side - 4, 16); doc.text(sh.title || 'Hira', PW / 2, y, { align: 'center' });
    y += 6;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(90);
    doc.text(`Dô dia ${sh.key}  ·  ${sh.ts}  ·  Tempo ${sh.tempo}`, PW / 2, y, { align: 'center' });
    doc.setTextColor(0); y += 8;

    const fullLine = lines.length > 1 ? Math.max(...lines.slice(0, -1).map(l => l[1] - l[0])) : MAXPER;
    lines.forEach(([s, e, tot], li) => {
      const ms = sh.measures.slice(s, e);
      // stretch to the full width; a short last line keeps the width the other lines give a measure
      let scale = USE / tot;
      if (li === lines.length - 1 && li > 0 && (e - s) < fullLine) scale = Math.min(scale, (USE / fullLine) / (tot / (e - s)));
      const bw = ms.map((_, j) => need[s + j].map(w => w * scale));
      const xs = [X0]; bw.forEach(r => xs.push(xs[xs.length - 1] + r.reduce((a, b) => a + b, 0)));
      const xm = j => xs[j], bx0 = (j, bi) => xs[j] + bw[j].slice(0, bi).reduce((a, b) => a + b, 0);
      let rows = ROWS_ALL.filter(r => r.v ? ms.some(m => !isEmpty(m[r.v])) : ms.some(m => !isEmpty(m[r.l])));
      if (!rows.some(r => r.v)) rows = [{ v: 'S' }].concat(rows);
      const rh = r => r.v ? 6.4 : 5;
      const h = 4 + rows.reduce((a, r) => a + rh(r), 0);
      if (y + h > PH - 14) { doc.addPage(); y = 15; }
      const top = y + 4;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(120);
      ms.forEach((_, j) => doc.text(String(s + j + 1), xm(j) + 1, y + 2.8));
      doc.setTextColor(0);
      // marks above each measure: § nuance text (left), Fine D.C. D.S. § (right)
      ms.forEach((m, j) => {
        const k = m.mk || {}; doc.setFontSize(7); let x = xm(j) + 2.2 + doc.getTextWidth(String(s + j + 1));
        if (k.sg) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('§', x, y + 3); x += 3; }
        if (k.nu) { doc.setFont('times', 'bolditalic'); doc.setFontSize(10.5); doc.text(k.nu, x, y + 3); x += doc.getTextWidth(k.nu) + 1.5; }
        if (k.tx) { doc.setFont('helvetica', 'italic'); doc.setFontSize(8); doc.text(k.tx, x, y + 3); }
        (k.fm || []).filter(b => b < nb).forEach(b => {
          const cx = bx0(j, b) + bw[j][b] / 2, by = y + 3.6;
          doc.setDrawColor(0); doc.setLineWidth(0.3);
          doc.lines([[0, -2.4, 3.6, -2.4, 3.6, 0]], cx - 1.8, by, [1, 1], 'S');
          doc.setFillColor(0); doc.circle(cx, by - 0.5, 0.35, 'F');
        });
        const right = [k.fine && 'Fine', k.dc && 'D.C. al Fine', k.ds && 'D.S. al Fine'].filter(Boolean).join('   ');
        let xr = xm(j + 1) - 1;
        if (k.sge) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text('§', xr, y + 3, { align: 'right' }); xr -= 3.2; }
        if (right) { doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(8.5); doc.text(right, xr, y + 3, { align: 'right' }); }
      });
      doc.setFont('helvetica', 'normal');
      const mids = [];
      let ry = top;
      rows.forEach(r => {
        const H = rh(r), mid = ry + H * 0.68;
        if (r.v) {
          mids.push(ry + H / 2);
          ms.forEach((m, j) => {
            if (isEmpty(m[r.v])) return;
            m[r.v].forEach((b, bi) => {
              const bx = bx0(j, bi), w = bw[j][bi];
              if (bi) { doc.setFont('courier', 'bold'); doc.setFontSize(10); doc.setTextColor(140); doc.text(T.seps[bi - 1], bx, mid, { align: 'center' }); doc.setTextColor(0); }
              doc.setFont('courier', 'normal'); drawSol(b || '-', bx + w / 2, mid, w - 2);
            });
          });
        } else {
          doc.setTextColor(40); doc.setFont('helvetica', 'italic');
          ms.forEach((m, j) => {
            const arr = m[r.l];
            arr.forEach((raw, bi) => {
              const t = raw.trim(); if (!t) return;
              const bx = bx0(j, bi), w = bw[j][bi];
              let room = w; for (let q = bi + 1; q < nb && !arr[q].trim(); q++) room += bw[j][q];   // empty beats after it give room
              doc.setFontSize(8.5);
              if (doc.getTextWidth(t) <= w - 1) doc.text(t, bx + w / 2, mid, { align: 'center' });
              else { fit(t, room - 1, 8.5); doc.text(t, bx + 0.6, mid); }
            });
          });
          doc.setTextColor(0);
        }
        ry += H;
      });
      // bar lines, with repeat signs and the final double bar
      doc.setDrawColor(30); doc.setFillColor(30);
      const vline = (x, w) => { doc.setLineWidth(w); doc.line(x, top, x, ry); };
      const dots = x => mids.forEach(my => { doc.circle(x, my - 1, 0.32, 'F'); doc.circle(x, my + 1, 0.32, 'F'); });
      for (let j = 0; j <= ms.length; j++) {
        const x = xm(j), prev = (ms[j - 1] || {}).mk || {}, nxt = j < ms.length ? (ms[j].mk || {}) : {};
        const endR = prev.re, fin = prev.end, startR = nxt.rs;
        if (!endR && !fin && !startR) { vline(x, 0.35); continue; }
        vline(x, 1);
        if (endR || fin) vline(x - 0.9, 0.25);
        if (startR) vline(x + 0.9, 0.25);
        if (endR) dots(x - 1.75);
        if (startR) dots(x + 1.75);
      }
      doc.setDrawColor(215); doc.setLineWidth(0.15); doc.line(X0, ry + 1.2, xm(ms.length), ry + 1.2);
      y = ry + 4;
    });
    // page numbers
    const np = doc.getNumberOfPages();
    for (let p = 1; p <= np; p++) {
      doc.setPage(p); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(130);
      doc.text(`${sh.title || ''}  —  ${p}/${np}`, PW / 2, PH - 8, { align: 'center' });
      // watermark of the choir, pale and diagonal across the page
      doc.saveGraphicsState();
      if (doc.GState) doc.setGState(new doc.GState({ opacity: 0.09 }));
      doc.setFont('helvetica', 'bold'); doc.setFontSize(54); doc.setTextColor(doc.GState ? 30 : 235);
      { const w = doc.getTextWidth(WATERMARK), c = Math.SQRT1_2, hgt = 54 * 0.3528 * 0.35;   // centre the rotated text on the page
        doc.text(WATERMARK, PW / 2 - (w / 2) * c + hgt * c, PH / 2 + (w / 2) * c + hgt * c, { angle: 45 }); }
      doc.restoreGraphicsState();
      doc.setTextColor(0);
    }
    const name = (sh.title || 'hira').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '.pdf';
    const file = new File([doc.output('blob')], name, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      navigator.share({ files: [file], title: sh.title }).catch(() => doc.save(name));
    } else doc.save(name);
  }

  // ---------- keypad (for phones): acts on the beat box that has the focus ----------
  const kpOn = () => { const v = SF.store.get('takelakaKeypad', null); return v == null ? !!(window.matchMedia && matchMedia('(pointer: coarse)').matches) : !!v; };
  let cur = null, fresh = true, join = false;   // join = next note goes in the same beat, right after the previous one (-.mf)            // cur = {r, m, b} of the selected beat box
  const KP = [
    ['d', 'r', 'm', 'f', 's', 'l', 't', '⌫'],
    ["'", OCT, '.', '.,', '–', '∅', '◀', '▶'],
    ['di', 'ri', 'fi', 'si', 'te', '+', '▲', '▼']
  ];
  const curInp = () => cur && U.$(`.kbt[data-r="${cur.r}"][data-m="${cur.m}"][data-b="${cur.b}"]`, el);
  function setV(v) { const i = curInp(); if (!i) return; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }
  function kpShow() {
    const box = el && U.$('#k-kpcur', el); if (!box) return;
    const i = curInp();
    box.innerHTML = i ? `<b>${cur.r}</b> · mesure ${cur.m + 1} · temps ${cur.b + 1}: <code>${U.esc(i.value || '-')}${join ? '<span class="kjoin">+</span>' : ''}</code>`
      : 'Tsindrio ny toerana hanoratana.';
  }
  function goTo(r, m, b) {
    const n = nB(); if (b >= n) { m++; b = 0; } if (b < 0) { m--; b = n - 1; }
    if (m < 0) return;
    if (m >= sh.measures.length) { sh.measures.push(blank(n)); score(); save(); }
    cur = { r, m, b }; fresh = true;
    const i = curInp(); if (i) { i.focus({ preventScroll: true }); i.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    kpShow();
  }
  function preview() {
    const i = curInp(); if (!i) return;
    const notes = parseBeat(i.value).ev.filter(e => e.k === 'note'); if (!notes.length) return;
    A.ensure();
    A.note(M.doMidi(sh.key) + 12 * sh.voices[cur.r].oct + notes[notes.length - 1].semi, A.now() + 0.01, 0.35);
  }
  function kpPress(k) {
    if (!curInp()) goTo('S', 0, 0);
    if (!curInp()) return;
    const c = curInp().value, ri = VOICES.findIndex(v => v.id === cur.r);
    const putNote = tok => {
      if (join && c && !fresh) setV(c + tok);
      else if (fresh || c === '') setV(tok);
      else if (/\.,?$/.test(c)) setV(c + tok);
      else { goTo(cur.r, cur.m, cur.b + 1); setV(tok); }
      fresh = false; join = false; if (tok !== '-') preview();
    };
    if (k !== '+' && !/^[a-z]+$/.test(k) && k !== '–') join = false;
    switch (k) {
      case "'": if (/[a-z']$/i.test(c)) { setV(c + k); fresh = false; preview(); } break;
      case OCT: if (/[a-z]‚?$/i.test(c)) { setV(c + OCT); fresh = false; preview(); } break;
      case '.': case '.,': setV((fresh && !c ? '' : c) + k); fresh = false; break;
      case '–': putNote('-'); break;
      case '+': if (c && /[a-z'‚\-]$/i.test(c)) { join = true; fresh = false; } break;
      case '∅': setV('x'); goTo(cur.r, cur.m, cur.b + 1); break;
      case '⌫':
        if (c && !fresh) { const mm = c.match(/^(.*?)(\.,|[a-z]{1,2}['‚]*|.)$/i); setV(mm ? mm[1] : ''); }
        else if (c) setV('');
        else { goTo(cur.r, cur.m, cur.b - 1); fresh = false; }
        break;
      case '◀': goTo(cur.r, cur.m, cur.b - 1); break;
      case '▶': goTo(cur.r, cur.m, cur.b + 1); break;
      case '▲': goTo(VOICES[Math.max(0, ri - 1)].id, cur.m, cur.b); break;
      case '▼': goTo(VOICES[Math.min(VOICES.length - 1, ri + 1)].id, cur.m, cur.b); break;
      default: putNote(k);
    }
  }
  function keypadBind() {
    const kp = U.$('#k-kp', el), on = kpOn();
    U.$('#k-kpon', el).checked = on;
    kp.style.display = on && !pnOn() ? '' : 'none';
    kp.innerHTML = `<div class="kpcur" id="k-kpcur"></div><details class="kphintd"${compact() ? '' : ' open'}><summary>❓</summary><div class="kphint">Feo maromaro ao anaty temps iray: tsindrio <b>.</b> (½) na <b>.,</b> (¾ + ¼) eo anelanelany, ohatra <b>d</b> <b>.</b> <b>r</b>. Feo roa mifanila (¼ avy): <b>+</b> eo anelanelany, ohatra <b>–</b> <b>.</b> <b>m</b> <b>+</b> <b>f</b> = <code>-.mf</code>. Raha tsy misy, mandeha any amin'ny temps manaraka ny feo faharoa.</div></details>` + KP.map(row => `<div class="kp">${row.map(k => `<button class="${/^[a-z]+$/.test(k) ? 'n' : ''}" data-k="${k}" title="${k === OCT ? 'octave ambany' : k === '.,' ? '¾ + ¼' : k === '∅' ? 'silence (x)' : k === '–' ? 'tohizana (-)' : k === '+' ? 'Feo manaraka ao amin\'ity temps ity ihany' : ''}">${k}</button>`).join('')}</div>`).join('');
    kp.onpointerdown = e => { if (e.target.closest('button')) e.preventDefault(); };   // keep the focus in the beat box
    kp.onclick = e => { const b = e.target.closest('button'); if (b) { kpPress(b.dataset.k); kpShow(); } };
    kpShow();
    U.$('#k-kpon', el).onchange = e => { SF.store.set('takelakaKeypad', e.target.checked); keypadBind(); score(); };
    const sc = U.$('#k-score', el); if (sc._kp) return; sc._kp = true;
    sc.addEventListener('focusin', e => {
      const t = e.target; if (!t.classList.contains('kbt')) return;
      cur = { r: t.dataset.r, m: +t.dataset.m, b: +t.dataset.b }; fresh = true;
      kpShow();
    });
  }

  // ---------- «Hira» page: shared songs, read-only ----------
  // Songs are .json files (exported from Fanoratana) in the site folder hira/, listed in hira/index.json (made by deploy.R).
  // Each listener's volumes / octaves / speed are remembered per song on the phone (sf.hiraPrefs).
  // ZA SPaFi: songs shared from «Fanoratana» by the Vaomiera Hira sy mozika are kept in the Google Sheet
  // (tab «Hira solfa»). Their list and every song are saved on the phone, so they open without internet.
  let pubIdx = null, pubFile = null, fileIdx = null;
  const SONG_KEY = id => 'pubSong.' + id;
  const pubSheetList = () => SF.store.get('pubSheet', null);
  function mergeIdx() {
    const shared = (pubSheetList() || []).map(x => Object.assign({}, x, { file: 'sid:' + x.id, shared: true }));
    pubIdx = shared.concat(Array.isArray(fileIdx) ? fileIdx : []);
    return pubIdx;
  }
  async function fetchFiles() {
    try { const r = await fetch('hira/index.json', { cache: 'no-cache' }); if (!r.ok) throw new Error(); fileIdx = await r.json(); } catch (e) { }
    return mergeIdx();
  }
  /** newest list from the Sheet; downloads the songs that are new or changed (for offline) */
  async function fetchShared() {
    if (!navigator.onLine || !SF.auth.api) return false;
    try {
      const r = await SF.auth.api('songs');
      if (!r || !r.ok) return false;
      const before = JSON.stringify(pubSheetList());
      SF.store.set('pubSheet', r.songs || []);
      mergeIdx();
      prefetch(r.songs || []);
      return before !== JSON.stringify(r.songs || []);
    } catch (e) { return false; }
  }
  async function prefetch(list) {
    for (const x of list) {
      const c = SF.store.get(SONG_KEY(x.id), null);
      if (c && c.updated === x.updated) continue;
      try { const r = await SF.auth.api('song_get', { id: x.id }); if (r && r.ok && r.song) SF.store.set(SONG_KEY(x.id), { updated: x.updated, song: r.song }); else break; }
      catch (e) { break; }
    }
  }
  async function fetchIdx() { await fetchFiles(); return pubIdx; }
  async function pubList() {
    stop(); pubFile = null;
    el.innerHTML = `<div class="card"><h2>📖 Hira</h2>
      <p class="muted">Hira voatahiry ho an'ny amboarampeo. Sokafy, vakio ny solfa, ary henoy ny feo tianao (azonao ovaina ny hamafin'ny feo tsirairay).</p>
      <input type="search" id="h-q" placeholder="🔍 Hitady (lohateny, mpamorona)" style="width:100%">
      <div id="h-list" style="margin-top:8px"><p class="muted">…</p></div></div>`;
    let idx = await fetchIdx();
    const box = U.$('#h-list', el); if (!box || pubFile) return;
    // the Sheet answers slowly: show the saved list now, refresh it after
    fetchShared().then(changed => { if (changed && !pubFile && U.$('#h-list', el)) { idx = pubIdx; draw((U.$('#h-q', el) || {}).value); } });
    if (!Array.isArray(idx)) {
      box.innerHTML = `<p class="muted">Tsy hita ny lisitry ny hira.${navigator.onLine ? '' : ' Tsy misy internet ary mbola tsy voatahiry ao amin\'ny finday: sokafy indray mandeha rehefa misy internet.'}</p>`;
      return;
    }
    const draw = q => {
      q = (q || '').toLowerCase();
      const L = idx.filter(s => ((s.title || '') + ' ' + (s.author || '')).toLowerCase().includes(q));
      box.innerHTML = L.map(s => `<div class="songitem"><div class="grow"><b>${s.shared ? '🎼 ' : ''}${U.esc(s.title || s.file)}</b>
        <div class="muted">${[s.author, s.key && 'Dô dia ' + s.key, s.ts, s.mood].filter(Boolean).map(U.esc).join(' · ')}</div></div>
        <button class="small pri" data-f="${U.esc(s.file)}">Sokafy</button></div>`).join('') || `<p class="muted">${idx.length ? 'Tsy misy hita.' : 'Mbola tsy misy hira voatahiry.'}</p>`;
    };
    draw('');
    U.$('#h-q', el).oninput = e => draw(e.target.value);
    box.onclick = e => { const b = e.target.closest('[data-f]'); if (b) U.go('hira', b.dataset.f); };
  }
  async function openPub(file) {
    stop(); pubFile = file;
    el.innerHTML = '<div class="card"><p class="muted">…</p></div>';
    let raw = null;
    if (String(file).indexOf('sid:') === 0) {
      const id = file.slice(4), info = (pubSheetList() || []).find(x => x.id === id) || {};
      let c = SF.store.get(SONG_KEY(id), null);
      if ((!c || c.updated !== info.updated) && navigator.onLine) {
        try { const r = await SF.auth.api('song_get', { id }); if (r && r.ok && r.song) { c = { updated: info.updated || r.updated, song: r.song }; SF.store.set(SONG_KEY(id), c); } } catch (e) { }
      }
      raw = c && c.song;
      if (raw) raw = Object.assign({}, raw, { pubId: id });
    } else {
      try { const r = await fetch('hira/' + encodeURIComponent(file)); if (!r.ok) throw new Error(); raw = await r.json(); } catch (e) { }
    }
    if (pubFile !== file) return;
    if (!raw || !raw.measures) {
      el.innerHTML = `<div class="card"><p>Tsy voasokatra ity hira ity.${navigator.onLine ? '' : ' Tsy misy internet ary mbola tsy voatahiry ao amin\'ny finday.'}</p><button id="h-back">← Hira</button></div>`;
      U.$('#h-back', el).onclick = () => U.back(() => U.go('hira'));
      return;
    }
    sh = fixSheet(raw); sh.id = 'pub:' + file;
    const pr = (SF.store.get('hiraPrefs', {}) || {})[file] || {};
    if (pr.voices) VOICES.forEach(v => { if (pr.voices[v.id]) Object.assign(sh.voices[v.id], pr.voices[v.id]); });
    sh.speed = pr.speed || 1;
    if (pr.per) sh.per = pr.per;
    readerPage();
  }
  function savePrefs() {
    if (!pubFile || !sh) return;
    const all = SF.store.get('hiraPrefs', {}) || {};
    all[pubFile] = { voices: sh.voices, speed: sh.speed, per: sh.per };
    SF.store.set('hiraPrefs', all);
  }
  function readerPage() {
    const C = compact();
    el.classList.toggle('kc', C);
    el.innerHTML = `
      <div class="card noprint kbar">
        <div class="row"><button class="small" id="h-back">← Hira</button><div class="grow"></div>
          <label class="row" style="font-size:14px"><input type="checkbox" id="k-compact"${C ? ' checked' : ''}> 📱 Tsotra</label>
          <button class="small" id="k-pdf">📄 PDF</button>
          <button class="small writer-only" id="h-copy" title="Adika azonao ovaina ao amin'ny «Fanoratana solfa»">✍️ ${C ? 'Adikao' : "Adikao ao amin'ny Fanoratana"}</button>
          ${String(pubFile).indexOf('sid:') === 0 ? `<button class="small writer-only" id="h-unpub" title="Esory amin'ny lisitry ny Hira">🗑</button>` : ''}</div>
        <div class="row" style="margin-top:8px">
          <button class="pri" id="k-play">▶ Alefa</button><button id="k-stop">■ Ajanony</button>
          ${C ? '' : FROMTO}
          <label class="f grow" style="min-width:170px">Hafainganana <b id="h-spv"></b><input type="range" id="h-speed" min="0.5" max="1.3" step="0.05"></label>
        </div>
        <details class="kfold"${C ? '' : ' open'}><summary>Safidy famakiana</summary>
        ${C ? `<div class="row" style="margin-top:6px">${FROMTO}</div>` : ''}
        <div class="row" style="margin-top:6px">
          <label class="row"><input type="checkbox" id="k-loop"> Averina foana</label>
          <label class="row"><input type="checkbox" id="k-metro"> Métronome</label>
          <label class="row"><input type="checkbox" id="k-count" checked> Isaina aloha</label>
          <label class="row"><input type="checkbox" id="k-follow" checked> Arahina</label>
          <label class="row"><input type="checkbox" id="k-rep" checked> Araho ny reprise / D.C. / D.S.</label>
        </div>
        <div class="row kinst" style="margin-top:6px">${instPicker()}</div>
        </details>
      </div>
      <details class="kfold kmixf noprint"${C ? '' : ' open'}><summary>🎚 Feo sy hamafiny</summary><div class="kmix" id="k-mix"></div></details>
      <div id="k-score"></div>
      <div class="row noprint" style="margin:4px 0 12px">
        <label class="row" style="font-size:14px">Mesure isaky ny andalana<select id="k-per">${[1, 2, 3, 4, 5, 6].map(p => `<option${p === perOf() ? ' selected' : ''}>${p}</option>`).join('')}</select></label>
      </div>`;
    const $ = s => U.$(s, el);
    const spv = () => { $('#h-spv').textContent = `${Math.round(sh.speed * 100)}% (${sh.ts === '6/8' ? '♩.' : '♩'}=${Math.round(sh.tempo * sh.speed)})`; };
    $('#h-speed').value = sh.speed; spv();
    $('#h-speed').oninput = e => { sh.speed = +e.target.value; spv(); savePrefs(); };
    $('#h-speed').onchange = () => { if (ctrl) play(); };
    $('#h-back').onclick = () => U.back(() => U.go('hira'));
    $('#k-pdf').onclick = () => { stop(); exportPdf(); };
    $('#h-copy').onclick = () => {
      stop();
      const copy = JSON.parse(JSON.stringify(sh));
      load();
      const c = fixSheet(copy); delete c.speed; c.id = newSheet().id; c.updated = Date.now();
      data.sheets[c.id] = c; data.cur = c.id; SF.store.set('takelaka', data);
      U.toast('Voadika ao amin\'ny «Fanoratana solfa»');
      U.go('takelaka');
    };
    $('#k-play').onclick = play; $('#k-stop').onclick = stop;
    if ($('#h-unpub')) $('#h-unpub').onclick = async () => {
      if (!confirm(`Hesorina amin'ny lisitry ny Hira ho an'ny rehetra ve «${sh.title}»?`)) return;
      if (!navigator.onLine) { U.toast('Mila internet'); return; }
      try {
        const id = pubFile.slice(4), r = await SF.auth.api('song_delete', { id });
        if (!r || !r.ok) throw new Error(r && r.error);
        SF.store.set('pubSheet', (pubSheetList() || []).filter(x => x.id !== id));
        try { localStorage.removeItem('sf.' + SONG_KEY(id)); } catch (e) { }
        U.toast('Voaesotra'); U.go('hira');
      } catch (e) { U.toast(e.message === 'forbidden' ? 'Tsy manana alalana' : 'Tsy nety: andramo indray'); }
    };
    $('#k-per').onchange = e => { if (compact()) SF.store.set('compactPer', +e.target.value); else { sh.per = +e.target.value; savePrefs(); } score(); };
    $('#k-compact').onchange = e => { SF.store.set('compactView', e.target.checked); stop(); readerPage(); };
    mixer(); bindMixer(); score();
    $('#k-score').onclick = e => { const lp = e.target.closest('[data-lineplay]'); if (lp) { if (ctrl) stop(); else { $('#k-from').value = +lp.dataset.lineplay + 1; play(); } return; } const b = e.target.closest('[data-play]'); if (b) { $('#k-from').value = +b.dataset.play + 1; play(); } };
  }

  // ---------- 🎹 piano: 2 octaves labelled in sol-fa, sounding in the song's key ----------
  // Without recording: a key writes its note in the selected beat box (like the keypad).
  // ⏺ Raketo: count-in + metronome (and the other voices if wanted); the notes played are rounded to the chosen
  // division and written into the chosen voice from the chosen measure. ↶ undoes the last recording.
  const pnOn = () => !!SF.store.get('takelakaPiano', false);
  const WHITE = [0, 2, 4, 5, 7, 9, 11];
  // computer keyboard: Z S X D C V G B H N J M = lower octave, Q 2 W 3 E R 5 T 6 Y 7 U I = upper octave
  const KEYMAP = { z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11,
    q: 12, '2': 13, w: 14, '3': 15, e: 16, r: 17, '5': 18, t: 19, '6': 20, y: 21, '7': 22, u: 23, i: 24 };
  const pn = { v: null, loBy: {}, rec: null, undo: null, down: new Set(), held: {}, guide: null };
  const pnMode = () => SF.store.get('pianoMode', 'write');          // 'write' = writes notes · 'play' = only plays (chords allowed)
  const pnLatMs = () => +SF.store.get('pianoLat', 0) || 0;           // extra correction, ms (phones that report their delay wrongly)
  // light piano-like sound that starts at once and lasts while the key is held
  function synthOn(r) {
    const ctx = A.ensure(), t = ctx.currentTime;
    const f = A.mtof(M.doMidi(sh.key) + 12 * sh.voices[pnVoice()].oct + r);
    const g = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o1.type = 'triangle'; o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2; g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.32, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.6); g.gain.exponentialRampToValueAtTime(0.05, t + 4);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(ctx.destination);
    o1.start(t); o2.start(t);
    synthOff(r);
    pn.held[r] = { g, o: [o1, o2] };
  }
  function synthOff(r) {
    const h = pn.held[r]; if (!h) return;
    delete pn.held[r];
    const ctx = A.ensure(), t = ctx.currentTime;
    h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(Math.max(0.0001, h.g.gain.value), t);
    h.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    h.o.forEach(o => o.stop(t + 0.2));
  }
  /** the beat the player heard when pressing now (output delay + manual correction removed) */
  const pnBeat = () => pn.rec.ctrl.heardBeatAt(A.now() - pnLatMs() / 1000);
  /** during ▶ playback: light up the key of the followed voice */
  function pnGuide(w) {
    if (!pnOn() || !lastPlay) return;
    const vi = VOICES.findIndex(v => v.id === pnVoice());
    const e = w == null ? null : lastPlay.find(x => x.voice === vi && x.start <= w && w < x.start + x.dur);
    const r = e ? Math.round(e.midi - M.doMidi(sh.key) - 12 * sh.voices[pnVoice()].oct) : null;
    if (r === pn.guide) return;
    if (pn.guide != null) { const k = pnKeyEl(pn.guide); if (k) k.classList.remove('guide'); }
    pn.guide = r;
    if (r != null) { const k = pnKeyEl(r); if (k) k.classList.add('guide'); }
  }
  const pnLabel = r => normOct(M.relToName(r)).replace(/^ta/, 'te');
  const pnVoice = () => pn.v || (cur && cur.r) || 'S';
  const pnLo = v => pn.loBy[v] != null ? pn.loBy[v] : (v === 'B' ? -12 : 0);
  function pianoKeys() {
    const v = pnVoice(), lo = pnLo(v);
    let w = '', bl = '', wi = 0;
    for (let r = lo; r <= lo + 24; r++) {
      const pc = ((r % 12) + 12) % 12;
      if (WHITE.includes(pc)) { w += `<button class="pk w${pc === 0 ? ' dk' : ''}" data-r="${r}"><span>${U.esc(pnLabel(r))}</span></button>`; wi++; }
      else bl += `<button class="pk b" data-r="${r}" style="left:calc(${wi - 0.32} * 100% / 15)"><span>${U.esc(pnLabel(r))}</span></button>`;
    }
    return w + bl;
  }
  function pianoBind() {
    const box = U.$('#k-pn', el), on = pnOn();
    U.$('#k-pnon', el).checked = on;
    box.style.display = on ? '' : 'none';
    U.$('#k-pnon', el).onchange = e => { SF.store.set('takelakaPiano', e.target.checked); if (!e.target.checked) pnAbort(); keypadBind(); pianoBind(); };
    if (!on) return;
    const v = pnVoice();
    box.innerHTML = `
      <details class="pnset"${pn.open ? ' open' : ''}><summary>⚙ Safidy · ❓</summary>
      <div class="row pnrow">
        <label class="f">Feo<select id="pn-v">${VOICES.map(x => `<option value="${x.id}"${x.id === v ? ' selected' : ''}>${x.name}</option>`).join('')}</select></label>
        <label class="f">Avy amin'ny mesure<input type="number" id="pn-m" min="1" value="${cur ? cur.m + 1 : 1}" style="width:62px"></label>
        <label class="f">Fizarana<select id="pn-g"><option value="1">1 temps</option><option value="0.5" selected>½</option><option value="0.25">¼</option></select></label>
        <label class="f">Hafainganana<select id="pn-sp">${[1, 0.9, 0.8, 0.7, 0.6, 0.5].map(x => `<option value="${x}">${Math.round(x * 100)}%</option>`).join('')}</select></label>
        <label class="row"><input type="checkbox" id="pn-acc" checked> Feo hafa</label>
      </div>
      <div class="row pnrow">
        <label class="f">Fomba<select id="pn-mode"><option value="write">✍️ Manoratra</option><option value="play">🎵 Tendry fotsiny</option></select></label>
        <label class="f" title="Raha mbola tara na aloha loatra ny feo voasoratra">Fanitsiana fahatarana<select id="pn-lat">${[-100, -50, 0, 50, 100, 150, 200, 250, 300].map(x => `<option value="${x}"${x === pnLatMs() ? ' selected' : ''}>${x > 0 ? '+' : ''}${x} ms</option>`).join('')}</select></label>
        <span class="muted" style="font-size:12px">Fahatarana refesina amin'ity finday ity: ${Math.round(A.outLat() * 1000)} ms</span>
      </div>
      <div class="kphint">Tsy mandrakitra: tsindrio ny klavie dia voasoratra ao amin'ny toerana voafidy ny feo. <b>⏺ Raketo</b>: isaina aloha mesure iray,
        avy eo tendreo ny hira miaraka amin'ny métronome, ary <b>⏹ Vita</b> rehefa tapitra. <b>🎵 Tendry fotsiny</b>: tsy manoratra na inona na inona; azo atao ny akôrda;
        <b>▶</b> mamaky ny hira ary mirehitra ny klavie amin'ny feon'ny feo voafidy mba hanarahanao azy. Solosaina: <b>Z S X D C V G B H N J M</b> (octave ambany) sy <b>Q 2 W 3 E R 5 T 6 Y 7 U I</b> (octave ambony).</div>
      </details>
      <div class="row pnrow">
        <b id="pn-vname"></b>
        <button class="small" id="pn-dn" title="Octave ambany">◀ oct</button><button class="small" id="pn-up" title="Octave ambony">oct ▶</button>
        <button class="small" id="pn-play" title="Alefaso / ajanony ny hira">▶</button>
        <span id="pn-wr"><button class="pri" id="pn-rec">⏺ Raketo</button><button class="small" id="pn-undo" title="Avereno: fafao ny raketa farany"${pn.undo ? '' : ' disabled'}>↶</button></span>
        <span id="pn-st" class="muted"></span>
      </div>
      <div class="piano" id="pn-keys">${pianoKeys()}</div>`;
    const $ = q => U.$(q, box);
    const keys = () => { $('#pn-keys').innerHTML = pianoKeys(); $('#pn-vname').textContent = VOICES.find(x => x.id === pnVoice()).name; };
    keys();
    $('.pnset').ontoggle = e => { pn.open = e.target.open; };
    $('#pn-v').onchange = e => { pn.v = e.target.value; keys(); };
    $('#pn-dn').onclick = () => { const v2 = pnVoice(); pn.loBy[v2] = Math.max(-24, pnLo(v2) - 12); keys(); };
    $('#pn-up').onclick = () => { const v2 = pnVoice(); pn.loBy[v2] = Math.min(12, pnLo(v2) + 12); keys(); };
    $('#pn-rec').onclick = () => pn.rec ? pnStop() : pnRecord();
    const modeUi = () => { const m = pnMode(); $('#pn-mode').value = m; $('#pn-wr').style.display = m === 'write' ? '' : 'none'; };
    modeUi();
    $('#pn-mode').onchange = e => { pnAbort(); SF.store.set('pianoMode', e.target.value); modeUi(); };
    $('#pn-lat').onchange = e => SF.store.set('pianoLat', +e.target.value);
    $('#pn-play').onclick = () => { if (ctrl) stop(); else { pnAbort(); play(); } };
    $('#pn-undo').onclick = pnUndo;
    const kb = $('#pn-keys');
    kb.onpointerdown = e => {
      const k = e.target.closest('.pk'); if (!k) return;
      e.preventDefault(); try { k.setPointerCapture(e.pointerId); } catch (er) { }
      pnDown(+k.dataset.r);
    };
    const up = e => { const k = e.target.closest('.pk'); if (k) pnUp(+k.dataset.r); };
    kb.onpointerup = up; kb.onpointercancel = up;
    kb.onlostpointercapture = up;
  }
  function pnKeyEl(r) { return U.$(`#pn-keys .pk[data-r="${r}"]`, el); }
  function pnDown(r) {
    if (pn.down.has(r)) return;
    pn.down.add(r);
    const k = pnKeyEl(r); if (k) k.classList.add('on');
    synthOn(r);
    if (pnMode() === 'play') return;                     // 🎵 play only: nothing is written
    if (pn.rec) {
      const b = pnBeat();
      if (pn.rec.cur) pn.rec.notes.push(Object.assign(pn.rec.cur, { b1: b }));
      pn.rec.cur = { r, b0: b };
      return;
    }
    // not recording: write the note in the selected beat box
    if (!curInp()) goTo(pnVoice(), Math.max(0, (+U.$('#pn-m', el).value || 1) - 1), 0);
    const name = pnLabel(r), letters = name.replace(/['‚]/g, '');
    kpPress(letters);
    for (const ch of name.slice(letters.length)) kpPress(ch === "'" ? "'" : OCT);
    kpShow();
  }
  function pnUp(r) {
    pn.down.delete(r);
    const k = pnKeyEl(r); if (k) k.classList.remove('on');
    synthOff(r);
    if (pn.rec && pn.rec.cur && pn.rec.cur.r === r) {
      pn.rec.notes.push(Object.assign(pn.rec.cur, { b1: pnBeat() }));
      pn.rec.cur = null;
    }
  }
  function pnRecord() {
    stop();
    const v = pnVoice(), n = nB(), T = TS[sh.ts];
    const m0 = Math.min(sh.measures.length, Math.max(1, +U.$('#pn-m', el).value || 1)) - 1;
    const speed = +U.$('#pn-sp', el).value || 1;
    const seq = []; for (let i = m0; i < sh.measures.length; i++) seq.push(i);
    const acc = U.$('#pn-acc', el).checked ? events(seq).filter(e => VOICES[e.voice].id !== v) : [];
    A.ensure();
    const st = U.$('#pn-st', el), btn = U.$('#pn-rec', el);
    pn.rec = { v, m0, n, notes: [], cur: null };
    pn.rec.ctrl = A.play({
      events: acc, tempo: sh.tempo * speed / T.unit, beatsPerMeasure: n, countIn: n, metronome: true, minLength: 100000,
      voiceVol: VOICES.map(x => sh.voices[x.id].on ? sh.voices[x.id].vol : 0),
      onTick: b => {
        if (!pn.rec) return;
        if (b < 0) { st.textContent = 'Isao: ' + (Math.floor(b) + n + 1); return; }
        const mi = m0 + Math.floor(b / n);
        st.textContent = `● Mesure ${mi + 1} · temps ${Math.floor(b % n) + 1}`;
        if (mi < sh.measures.length) setActive(mi, Math.floor(b % n));
      },
      onEnd: () => { }
    });
    btn.textContent = '⏹ Vita'; btn.className = 'bad';
  }
  function pnAbort() { if (pn.rec) { const r = pn.rec; pn.rec = null; r.ctrl.stop(); setActive(-1, -1); } }
  function pnStop() {
    const r = pn.rec; if (!r) return;
    pn.rec = null;
    const bEnd = r.ctrl.heardBeatAt(A.now() - pnLatMs() / 1000);
    if (r.cur) r.notes.push(Object.assign(r.cur, { b1: bEnd }));
    r.ctrl.stop(); setActive(-1, -1);
    const btn = U.$('#pn-rec', el), st = U.$('#pn-st', el);
    if (btn) { btn.textContent = '⏺ Raketo'; btn.className = 'pri'; }
    const g = +U.$('#pn-g', el).value || 0.5, per = Math.round(1 / g), n = r.n;
    const notes = r.notes.filter(x => x.b1 > 0)
      .map(x => ({ r: x.r, s: Math.max(0, Math.round(x.b0 / g)), e: Math.round(x.b1 / g) }))
      .sort((a, b) => a.s - b.s);
    if (!notes.length) { if (st) st.textContent = 'Tsy nisy feo voatendry.'; return; }
    notes.forEach(x => { if (x.e <= x.s) x.e = x.s + 1; });
    const nMeas = Math.ceil(Math.max(...notes.map(x => x.e)) / (n * per));
    const slots = Array(nMeas * n * per).fill('x');
    notes.forEach(x => { slots[x.s] = pnLabel(x.r); for (let k = x.s + 1; k < x.e && k < slots.length; k++) slots[k] = '-'; });
    const half = (a, b) => b === '-' || (a === 'x' && b === 'x') ? a : a + b;
    const cell = t => {
      if (t.every(x => x === 'x')) return 'x';
      if (t.length === 1) return t[0];
      if (t.length === 2) return t[1] === '-' ? t[0] : t[0] + '.' + t[1];
      if (t[1] === '-' && t[2] === '-' && t[3] === '-') return t[0];
      if (t[1] === '-' && t[2] === '-') return t[0] + '.,' + t[3];
      return half(t[0], t[1]) + '.' + half(t[2], t[3]);
    };
    // keep what was there, for ↶
    pn.undo = { v: r.v, m0: r.m0, len: sh.measures.length, prev: sh.measures.slice(r.m0, r.m0 + nMeas).map(m => m[r.v].slice()) };
    while (sh.measures.length < r.m0 + nMeas) sh.measures.push(blank(n));
    for (let q = 0; q < nMeas; q++) {
      const sl = slots.slice(q * n * per, (q + 1) * n * per);
      sh.measures[r.m0 + q][r.v] = sl.every(x => x === 'x') ? Array(n).fill('')
        : Array.from({ length: n }, (_, b) => cell(sl.slice(b * per, b * per + per)));
    }
    score(); save();
    const ub = U.$('#pn-undo', el); if (ub) ub.disabled = false;
    if (st) st.textContent = `✔ Voasoratra: ${VOICES.find(x => x.id === r.v).name}, mesure ${r.m0 + 1}–${r.m0 + nMeas}`;
  }
  function pnUndo() {
    const u = pn.undo; if (!u) return;
    u.prev.forEach((arr, q) => { if (sh.measures[u.m0 + q]) sh.measures[u.m0 + q][u.v] = arr; });
    for (let q = u.prev.length; q + u.m0 < sh.measures.length && sh.measures.length > u.len; ) {
      const m = sh.measures[sh.measures.length - 1];
      if (VOICES.some(v => !isEmpty(m[v.id])) || LYR.some(l => !isEmpty(m[l.id]))) break;
      sh.measures.pop();
    }
    pn.undo = null; score(); save();
    const ub = U.$('#pn-undo', el); if (ub) ub.disabled = true;
    const st = U.$('#pn-st', el); if (st) st.textContent = '↶ Naverina';
  }
  // computer keyboard plays the piano when no text box has the focus
  document.addEventListener('keydown', e => {
    if (ro || el !== elW || !pnOn() || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    if (!elW.classList.contains('on') || !U.$('#pn-keys', elW)) return;
    const k = KEYMAP[e.key.toLowerCase()]; if (k == null) return;
    e.preventDefault(); pnDown(pnLo(pnVoice()) + k);
  });
  document.addEventListener('keyup', e => {
    if (ro || el !== elW || !pnOn()) return;
    const k = KEYMAP[(e.key || '').toLowerCase()]; if (k == null) return;
    pnUp(pnLo(pnVoice()) + k);
  });

  // ---------- undo for measure operations and the harmoniser ----------
  const undoStack = [];
  function snap() { undoStack.push(JSON.stringify(sh.measures)); if (undoStack.length > 20) undoStack.shift(); undoBtn(); }
  function undoBtn() { const b = el && !ro && U.$('#k-undo', el); if (b) b.disabled = !undoStack.length; }
  function undo() {
    if (!undoStack.length) return;
    stop(); sh.measures = JSON.parse(undoStack.pop()); score(); save(); undoBtn(); U.toast('↶ Naverina');
  }

  // ---------- ▭ selecting measures: copy, cut, paste, duplicate, clear, delete ----------
  let selMode = false, sel = null;
  const selScope = { v: { Solo: true, S: true, A: true, T: true, B: true }, lyr: true, mk: false };
  const scopeVoices = () => VOICES.map(v => v.id).filter(id => selScope.v[id]);
  const fitN = (arr, n) => Array.from({ length: n }, (_, i) => String((arr || [])[i] || ''));
  function selBind() {
    U.$('#k-selon', el).onclick = () => { selMode = !selMode; sel = null; selUi(); };
    U.$('#k-undo', el).onclick = undo; undoBtn();
    U.$('#k-harm', el).onclick = harmDialog;
    selUi();
  }
  function selInfo() {
    const i = U.$('#ks-info', el); if (!i) return;
    i.textContent = sel ? `Mesure ${sel.a + 1}${sel.b > sel.a ? '–' + (sel.b + 1) : ''} voafidy${sel.done ? '' : ' — tsindrio mesure hafa raha hanitatra'}`
      : "Tsindrio ny laharan'ny mesure hofidiana (mesure faharoa = mesure maromaro)";
  }
  function selUi() {
    const bar = U.$('#k-sel', el), btn = U.$('#k-selon', el); if (!bar) return;
    btn.classList.toggle('pri', selMode);
    bar.style.display = selMode ? '' : 'none';
    if (selMode) {
      bar.innerHTML = `
        <div class="row"><b id="ks-info" style="font-size:14px"></b><span class="grow"></span><button class="small" id="ks-x" title="Hidio">✖</button></div>
        <div class="row ksc">${VOICES.map(v => `<label class="row"><input type="checkbox" data-sv="${v.id}"${selScope.v[v.id] ? ' checked' : ''}> ${v.id}</label>`).join('')}
          <label class="row"><input type="checkbox" id="ks-lyr"${selScope.lyr ? ' checked' : ''}> Tononkira</label>
          <label class="row"><input type="checkbox" id="ks-mk"${selScope.mk ? ' checked' : ''}> Marika</label></div>
        <div class="row ksb">
          <button class="small" id="ks-copy">📋 Adikao</button><button class="small" id="ks-cut">✂ Tapaho</button>
          <button class="small" id="ks-paste">📥 Apetaho</button><button class="small" id="ks-dup">⧉ Avereno indroa</button>
          <button class="small" id="ks-clear">⌫ Fafao ny feo</button><button class="small" id="ks-del">🗑 Esory ny mesure</button></div>`;
      const $ = q => U.$(q, bar);
      $('#ks-x').onclick = () => { selMode = false; sel = null; selUi(); };
      bar.onchange = e => {
        const t = e.target;
        if (t.dataset.sv) selScope.v[t.dataset.sv] = t.checked;
        if (t.id === 'ks-lyr') selScope.lyr = t.checked;
        if (t.id === 'ks-mk') selScope.mk = t.checked;
        selPaint();
      };
      $('#ks-copy').onclick = () => selCopy();
      $('#ks-cut').onclick = () => { if (selCopy()) selClear(); };
      $('#ks-paste').onclick = selPaste;
      $('#ks-dup').onclick = selDup;
      $('#ks-clear').onclick = selClear;
      $('#ks-del').onclick = selDelete;
      selInfo();
    }
    selPaint();
  }
  function selTap(i) {
    if (!sel || sel.done) sel = { a: i, b: i, first: i, done: false };
    else sel = { a: Math.min(sel.first, i), b: Math.max(sel.first, i), first: sel.first, done: true };
    selInfo(); selPaint();
  }
  function selPaint() {
    if (!el || ro) return;
    U.$$('.ksel', el).forEach(e => e.classList.remove('ksel'));
    if (!selMode || !sel) return;
    for (let i = sel.a; i <= sel.b; i++) {
      U.$$(`.kmh[data-m="${i}"]`, el).forEach(e => e.classList.add('ksel'));
      scopeVoices().forEach(v => U.$$(`.kmc[data-m="${i}"][data-v="${v}"]`, el).forEach(e => e.classList.add('ksel')));
      if (selScope.lyr) U.$$(`.klyr[data-m="${i}"]`, el).forEach(e => e.classList.add('ksel'));
    }
  }
  const needSel = () => { if (sel) return true; U.toast('Fidio aloha ny mesure (tsindrio ny laharany).'); return false; };
  function selCopy() {
    if (!needSel()) return false;
    const voices = scopeVoices(), n = nB();
    const clip = { n, voices, lyr: selScope.lyr, mk: selScope.mk, ms: [] };
    for (let i = sel.a; i <= sel.b; i++) {
      const m = sh.measures[i], o = {};
      voices.forEach(v => o[v] = m[v].slice());
      if (clip.lyr) LYR.forEach(l => o[l.id] = m[l.id].slice());
      if (clip.mk) o.mk = JSON.parse(JSON.stringify(m.mk || {}));
      clip.ms.push(o);
    }
    SF.store.set('takelakaClip', clip);
    U.toast(`📋 Mesure ${clip.ms.length} voadika`);
    return true;
  }
  function selPaste() {
    if (!needSel()) return;
    const clip = SF.store.get('takelakaClip', null);
    if (!clip || !clip.ms || !clip.ms.length) { U.toast('Mbola tsy misy voadika.'); return; }
    const n = nB(), dst = scopeVoices();
    // one copied voice into one other chosen voice (e.g. Soprano → Solo)
    const map = clip.voices.length === 1 && dst.length === 1 ? { [clip.voices[0]]: dst[0] } : Object.fromEntries(clip.voices.map(v => [v, v]));
    snap(); stop();
    clip.ms.forEach((cm, k) => {
      const idx = sel.a + k;
      while (sh.measures.length <= idx) sh.measures.push(blank(n));
      const m = sh.measures[idx];
      Object.keys(map).forEach(v => { if (cm[v]) m[map[v]] = fitN(cm[v], n).map(normOct); });
      if (clip.lyr) LYR.forEach(l => { if (cm[l.id]) m[l.id] = fitN(cm[l.id], n); });
      if (clip.mk) m.mk = cleanMk(cm.mk);
    });
    sel = { a: sel.a, b: sel.a + clip.ms.length - 1, first: sel.a, done: true };
    score(); save(); selInfo();
    U.toast(`📥 Mesure ${clip.ms.length} napetaka${clip.n !== n ? ` (temps ${clip.n} → ${n})` : ''}`);
  }
  function selDup() {
    if (!needSel()) return;
    snap(); stop();
    const copies = JSON.parse(JSON.stringify(sh.measures.slice(sel.a, sel.b + 1)));
    sh.measures.splice(sel.b + 1, 0, ...copies);
    score(); save();
    U.toast(`⧉ Mesure ${copies.length} naverina aorian'ny mesure ${sel.b + 1}`);
  }
  function selClear() {
    if (!needSel()) return;
    snap(); stop();
    const n = nB();
    for (let i = sel.a; i <= sel.b; i++) {
      const m = sh.measures[i];
      scopeVoices().forEach(v => m[v] = Array(n).fill(''));
      if (selScope.lyr) LYR.forEach(l => m[l.id] = Array(n).fill(''));
      if (selScope.mk) m.mk = {};
    }
    score(); save();
  }
  function selDelete() {
    if (!needSel()) return;
    const k = sel.b - sel.a + 1;
    if (!confirm(`Hesorina tanteraka ve ny mesure ${sel.a + 1}${k > 1 ? '–' + (sel.b + 1) : ''} (feo rehetra, tononkira, marika)?`)) return;
    snap(); stop();
    sh.measures.splice(sel.a, k);
    if (!sh.measures.length) sh.measures.push(blank(nB()));
    sel = null; score(); save(); selInfo();
  }
  // computer shortcuts while selecting: Ctrl+C / Ctrl+X / Ctrl+V / Delete
  document.addEventListener('keydown', e => {
    if (ro || el !== elW || !selMode || !elW.classList.contains('on')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
    const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (mod && k === 'c') { e.preventDefault(); selCopy(); }
    else if (mod && k === 'x') { e.preventDefault(); if (selCopy()) selClear(); }
    else if (mod && k === 'v') { e.preventDefault(); selPaste(); }
    else if (k === 'delete') { e.preventDefault(); selClear(); }
  });

  // ---------- 🎼 automatic harmonisation: Alto, Tenor, Bass from the Soprano (or Solo) ----------
  // 1. chords: one per slot (beat / half measure / measure), chosen with a Viterbi search over the diatonic chords
  //    (must contain the melody note; usual progressions T→S→D→T; start and end on the tonic, dominant before the end).
  // 2. voicing: every candidate position of A, T, B inside the singers' ranges (sounding MIDI; hard limits and a
  //    comfortable zone), complete chords, spacing ≤ an octave, no crossing; then a second Viterbi for smooth voice
  //    leading (small steps, no parallel fifths/octaves). 3. written with the rhythm of the melody, so the lyrics fit.
  const VRANGE = { A: [55, 72, 57, 69], T: [48, 67, 50, 64], B: [41, 60, 43, 59] };   // hard low, hard high, comfortable low, high
  const CHORDS = {
    maj: [{ n: 'I', pc: [0, 4, 7], f: 'T', c: 0 }, { n: 'ii', pc: [2, 5, 9], f: 'S', c: .7 }, { n: 'iii', pc: [4, 7, 11], f: 'T', c: 1.6 },
      { n: 'IV', pc: [5, 9, 0], f: 'S', c: .2 }, { n: 'V', pc: [7, 11, 2], f: 'D', c: .2 }, { n: 'V7', pc: [7, 11, 2, 5], f: 'D', c: .9 },
      { n: 'vi', pc: [9, 0, 4], f: 'T', c: .7 }],
    min: [{ n: 'i', pc: [9, 0, 4], f: 'T', c: 0 }, { n: 'III', pc: [0, 4, 7], f: 'T', c: 1.2 }, { n: 'iv', pc: [2, 5, 9], f: 'S', c: .2 },
      { n: 'V', pc: [4, 8, 11], f: 'D', c: .2 }, { n: 'V7', pc: [4, 8, 11, 2], f: 'D', c: .9 }, { n: 'VI', pc: [5, 9, 0], f: 'S', c: .6 },
      { n: 'VII', pc: [7, 11, 2], f: 'D', c: 1.2 }]
  };
  const FT = { T: { T: .5, S: 0, D: .1 }, S: { T: .4, S: .3, D: 0 }, D: { T: 0, S: 1.6, D: .3 } };
  const pcOf = x => ((x % 12) + 12) % 12;
  function melodyOf(src, a, b) {          // [{t, d, midi}] in beats from measure a (sounding)
    const n = nB(), base = M.doMidi(sh.key) + 12 * sh.voices[src].oct, out = []; let last = null;
    for (let mi = a; mi <= b; mi++) {
      const arr = sh.measures[mi][src];
      if (isEmpty(arr)) { last = null; continue; }
      arr.forEach((bs, bi) => parseBeat(bs).ev.forEach(e => {
        const t = (mi - a) * n + bi + e.t;
        if (e.k === 'note') { last = { t, d: e.d, midi: base + e.semi }; out.push(last); }
        else if (e.k === 'hold') { if (last && Math.abs(last.t + last.d - t) < 1e-6) last.d += e.d; }
        else last = null;
      }));
    }
    return out;
  }
  function harmonize(o) {
    const n = nB(), R = o.R, nSlots = Math.round((o.b - o.a + 1) * n / R), doM = M.doMidi(sh.key);
    const mel = melodyOf(o.src, o.a, o.b);
    if (!mel.length) return { err: "Tsy misy feo ao amin'ny " + o.src + ' amin\'ireo mesure ireo.' };
    // melody note and onsets of each slot
    const slots = Array.from({ length: nSlots }, (_, k) => {
      const t0 = k * R, t1 = t0 + R;
      const cover = mel.find(x => x.t <= t0 + 1e-6 && t0 < x.t + x.d - 1e-6) || mel.find(x => x.t >= t0 && x.t < t1);
      const inside = mel.filter(x => x.t < t1 - 1e-6 && x.t + x.d > t0 + 1e-6);   // every melody note heard in this slot
      return { s: cover ? cover.midi : null, sEnd: inside.length ? inside[inside.length - 1].midi : null, low: inside.length ? Math.min(...inside.map(x => x.midi)) : null,
        onset: mel.some(x => x.t >= t0 - 1e-6 && x.t < t1 - 1e-6) };
    });
    const mode = o.mode !== 'auto' ? o.mode : (pcOf(mel[mel.length - 1].midi - doM) === 9 ? 'min' : 'maj');
    const C = CHORDS[mode];
    const idx = slots.map((x, k) => x.s != null ? k : -1).filter(k => k >= 0);
    // chords written above the measures (🏷 → Akôrda): each one holds until the next one («*» = automatic again).
    // Numerals count from dô, or from lâ when «Mineur» is chosen.
    const marks = [];
    sh.measures.forEach((mm, mi) => Object.keys((mm.mk || {}).ch || {}).forEach(b => marks.push({ t: mi * n + +b, v: mm.mk.ch[b] })));
    marks.sort((x, y) => x.t - y.t);
    const forcedAt = k => {
      const t = o.a * n + k * R + 1e-6; let f = null;
      for (const mk of marks) { if (mk.t <= t) f = mk.v; else break; }
      return f && f !== '*' ? parseChord(f, o.mode === 'min' ? 'min' : 'maj') : null;
    };
    const cand = idx.map(k => { const f = forcedAt(k); return f ? [f] : C; });
    // --- chords (Viterbi; a written chord is the only choice for its slots)
    let V = [], back = [];
    idx.forEach((k, q) => {
      const sl = slots[k], pc = pcOf(sl.s - doM), last = q === idx.length - 1, pen = q === idx.length - 2, Cq = cand[q];
      const unit = Cq.map(ch => ch.forced ? 0 : ch.c + (ch.pc.includes(pc) ? 0 : 6) + (last ? (ch === C[0] ? 0 : 5) : 0) + (pen ? (ch.f === 'D' ? -0.6 : 0.4) : 0) + (q === 0 ? (ch === C[0] ? 0 : 1.2) : 0));
      if (q === 0) { V = unit.slice(); back.push(Cq.map(() => -1)); return; }
      const hold = !sl.onset && slots[idx[q - 1]].s === sl.s && idx[q - 1] === k - 1;
      const Cp = cand[q - 1], nv = [], bk = [];
      Cq.forEach((cj, j) => {
        let best = Infinity, bi = 0;
        Cp.forEach((ci, i) => {
          const same = ci.n === cj.n;
          const tr = hold && !cj.forced ? (same ? 0 : 99) : FT[ci.f][cj.f] + (same ? .4 : 0) + (ci.n === 'V7' && cj.f !== 'T' ? 1 : 0);
          if (V[i] + tr < best) { best = V[i] + tr; bi = i; }
        });
        nv.push(best + unit[j]); bk.push(bi);
      });
      V = nv; back.push(bk);
    });
    const chordAt = new Array(idx.length);
    let j = V.indexOf(Math.min(...V));
    for (let q = idx.length - 1; q >= 0; q--) { chordAt[q] = cand[q][j]; j = back[q][j]; }
    // --- voicings
    const cands = (v, pcs) => { const r = []; for (let m = VRANGE[v][0]; m <= VRANGE[v][1]; m++) if (pcs.includes(pcOf(m - doM))) r.push(m); return r; };
    const tess = (v, m) => Math.max(0, VRANGE[v][2] - m, m - VRANGE[v][3]) * 0.5;
    // «close» style (choir hymns): Alto = the chord note just below the Soprano, Tenor (as written, it sounds
    // an octave lower) = the chord note just below the Alto. e.g. I: S d' → A s, T m · S m → A d, T s · V: S s → A r, T t
    const below = (x, pcs) => { for (let m = x - 1; m > x - 13; m--) if (pcs.includes(pcOf(m - doM))) return m; return null; };
    const closeCost = (ch, s, A, T) => {
      if (o.style === 'free') return A === s ? 0.8 : 0;
      const tw = T - 12 * sh.voices.T.oct;                                // tenor as written (oct −1 → written an octave higher)
      let c = A === s ? 4 : 0;                                            // unison S–A: almost never
      const a0 = below(s, ch.pc);                                         // next chord note under the melody
      if (A !== a0) c += 3 + (s - A === 12 ? 1.5 : 0);
      const t0 = below(A, ch.pc);
      if (tw !== t0) c += 2;
      return c;
    };
    const voicings = (ch, s, sEnd, low) => {
      const out = [], root = ch.pc[0], third = ch.pc[1], fifth = ch.pc[2], sev = ch.pc[3];
      for (const B of cands('B', ch.pc)) {
        const bp = pcOf(B - doM), inv = bp === root ? 0 : bp === third ? 1.2 : bp === sev ? 2.5 : 3;
        for (const T of cands('T', ch.pc)) {
          if (T < B || T - B > 19) continue;
          for (const A of cands('A', ch.pc)) {
            // close style: the tenor sings an octave below what is written, so Alto–Tenor may exceed an octave
            if (A < T || A > s || s - A > 12 || A - T > (o.style === 'free' ? 12 : 19)) continue;
            const ps = [s, A, T, B].map(m => pcOf(m - doM));
            if (!ps.includes(root) || !ps.includes(third)) continue;
            let c = inv + tess('A', A) + tess('T', T) + tess('B', B) + (A > low ? 3 : 0)   // melody notes inside the slot stay above the alto
              + closeCost(ch, s, A, T);
            if (!ps.includes(fifth)) c += 0.6;
            if (sev != null && !ps.includes(sev)) c += 0.8;
            if (ps.filter(p => p === third).length > 1) c += 1.2;
            out.push({ A, T, B, s, sEnd, c });
          }
        }
      }
      return out;
    };
    const PAIRS = [['s', 'A'], ['s', 'T'], ['s', 'B'], ['A', 'T'], ['A', 'B'], ['T', 'B']];
    const move = (p, x) => {
      let c = Math.abs(x.A - p.A) * .25 + Math.abs(x.T - p.T) * .25 + Math.abs(x.B - p.B) * .12;
      if (Math.abs(x.A - p.A) > 5) c += 1; if (Math.abs(x.T - p.T) > 5) c += 1; if (Math.abs(x.B - p.B) > 9) c += .8;
      const prev = Object.assign({}, p, { s: p.sEnd });   // the melody may have moved inside the previous slot
      for (const [u, w] of PAIRS) {
        const i0 = pcOf(prev[u] - prev[w]), i1 = pcOf(x[u] - x[w]);
        if ((i0 === 0 || i0 === 7) && i0 === i1 && prev[u] !== x[u] && (x[u] - prev[u]) * (x[w] - prev[w]) > 0) c += 25;
      }
      return c;
    };
    const vs = idx.map((k, q) => voicings(chordAt[q], slots[k].s, slots[k].sEnd, slots[k].low));
    if (vs.some(l => !l.length)) return { err: "Avo na ambany loatra ny feo sasany ka tsy hita ny fandaharana mety. Andramo Solo/Soprano hafa na ovay ny «Dô dia»." };
    let W = vs[0].map(x => x.c), bk2 = [vs[0].map(() => -1)];
    for (let q = 1; q < vs.length; q++) {
      const nw = [], bb = [];
      vs[q].forEach(x => {
        let best = Infinity, bi = 0;
        vs[q - 1].forEach((p, i) => { const c = W[i] + move(p, x); if (c < best) { best = c; bi = i; } });
        nw.push(best + x.c); bb.push(bi);
      });
      W = nw; bk2.push(bb);
    }
    const pick = new Array(vs.length);
    let jj = W.indexOf(Math.min(...W));
    for (let q = vs.length - 1; q >= 0; q--) { pick[q] = vs[q][jj]; jj = bk2[q][jj]; }
    const bySlot = {}; idx.forEach((k, q) => bySlot[k] = { v: pick[q], ch: chordAt[q] });
    // --- write, with the rhythm of the melody
    const name = (v, midi) => normOct(M.relToName(midi - doM - 12 * sh.voices[v].oct)).replace(/^ta/, 'te');
    const replaceNotes = (str, fn) => {
      let out = '', i = 0, k = 0;
      while (i < str.length) {
        const c = str[i].toLowerCase();
        if ('drmfslt'.includes(c)) {
          let j2 = i + 1; const n2 = (str[j2] || '').toLowerCase();
          if (n2 && 'aeio'.includes(n2) && SEMI[c + n2] !== undefined) j2++;
          while (j2 < str.length && "',_‚₁₂¹²’".includes(str[j2])) j2++;
          out += fn(k++); i = j2;
        } else { out += str[i]; i++; }
      }
      return out;
    };
    let written = 0;
    o.targets.forEach(v => {
      for (let mi = o.a; mi <= o.b; mi++) {
        const m = sh.measures[mi];
        if (o.keep && !isEmpty(m[v])) continue;
        const src = m[o.src];
        if (isEmpty(src)) { m[v] = Array(n).fill(''); continue; }
        m[v] = src.map((bs, bi) => {
          const times = parseBeat(bs).ev.filter(e => e.k === 'note').map(e => (mi - o.a) * n + bi + e.t);
          return replaceNotes(bs, k => { const sl = bySlot[Math.floor(times[k] / R + 1e-9)]; return sl ? name(v, sl.v[v]) : 'x'; });
        });
        written++;
      }
    });
    const chords = idx.map(k => bySlot[k].ch.n);
    return { written, mode, chords: chords.filter((c, q) => q === 0 || c !== chords[q - 1] || !slots[idx[q]].onset) };
  }
  function harmDialog() {
    if (ro) return;
    const N = sh.measures.length, n = nB();
    const src0 = sh.measures.some(m => !isEmpty(m.S)) ? 'S' : 'Solo';
    U.modal(`<h3>🎼 Harmonisation ho azy</h3>
      <p class="muted">Mamorona Alto, Ténor ary Basse avy amin'ny feo iray, mifanaraka amin'ny akôrda sy ny fetran'ny feon'olombelona.
        Gadona mitovy amin'ilay feo no arahina, ka mety amin'ny tononkira. Azonao ovaina avy eo; <b>↶ Avereno</b> raha tsy tianao.</p>
      <label class="f">Avy amin'ny feo<select id="h-src"><option value="S"${src0 === 'S' ? ' selected' : ''}>Soprano</option><option value="Solo"${src0 === 'Solo' ? ' selected' : ''}>Solo</option></select></label>
      <div class="row" style="margin:8px 0">Hamorona:
        <label class="row"><input type="checkbox" data-ht="A" checked> Alto</label>
        <label class="row"><input type="checkbox" data-ht="T" checked> Ténor</label>
        <label class="row"><input type="checkbox" data-ht="B" checked> Basse</label></div>
      <div class="row" style="margin:8px 0"><label class="f">Mesure<input type="number" id="h-a" min="1" max="${N}" value="1" style="width:64px"></label>
        <label class="f">hatramin'ny<input type="number" id="h-b" min="1" max="${N}" value="${N}" style="width:64px"></label></div>
      <label class="f">Fiovan'ny akôrda<select id="h-r"><option value="1">isaky ny temps</option>${n % 2 === 0 && n > 2 ? `<option value="${n / 2}">isaky ny tapaky ny mesure</option>` : ''}<option value="${n}">isaky ny mesure</option></select></label>
      <label class="f">Fomba<select id="h-style"><option value="close">Akaiky: Alto eo ambanin'ny Soprano, Ténor eo ambanin'ny Alto (hira fiangonana)</option><option value="free">Malalaka (taloha)</option></select></label>
      <p class="muted" style="margin:4px 0 8px">Akôrda voasoratra amin'ny 🏷 (I, IV, V7, VIm…) no arahina; ny tsy misy dia safidian'ny app.</p>
      <label class="f">Mode<select id="h-mode"><option value="auto">Ho azy</option><option value="maj">Majeur (miafara amin'ny dô)</option><option value="min">Mineur (miafara amin'ny lâ)</option></select></label>
      <label class="row" style="margin:8px 0"><input type="checkbox" id="h-keep" checked> Avelao tsy kitihina ny mesure efa misy feo</label>
      <div class="row"><button class="pri" id="h-ok">🎼 Amboary</button><button onclick="SF.ui.closeModal()">Aoka ihany</button></div>
      <div id="h-msg" class="muted" style="margin-top:8px"></div>`, m => {
      U.$('#h-ok', m).onclick = () => {
        const a = Math.max(1, Math.min(N, +U.$('#h-a', m).value || 1)) - 1, b = Math.max(a + 1, Math.min(N, +U.$('#h-b', m).value || N)) - 1;
        const targets = U.$$('[data-ht]', m).filter(c => c.checked).map(c => c.dataset.ht);
        if (!targets.length) { U.$('#h-msg', m).textContent = 'Misafidiana feo iray farafahakeliny.'; return; }
        const before = JSON.stringify(sh.measures);
        const r = harmonize({ src: U.$('#h-src', m).value, targets, a, b, R: +U.$('#h-r', m).value, mode: U.$('#h-mode', m).value, keep: U.$('#h-keep', m).checked, style: U.$('#h-style', m).value });
        if (r.err) { sh.measures = JSON.parse(before); U.$('#h-msg', m).textContent = r.err; return; }
        undoStack.push(before); if (undoStack.length > 20) undoStack.shift();
        if (visBy[sh.id]) targets.forEach(v => { delete visBy[sh.id][v]; });
        stop(); score(); save(); undoBtn(); U.closeModal();
        U.toast(`🎼 Vita (${r.mode === 'min' ? 'mineur' : 'majeur'}): ${r.chords.slice(0, 12).join(' ')}${r.chords.length > 12 ? ' …' : ''}`, 6000);
      };
    });
  }

  // ---------- sound used to play the song: piano, organ or choir voices (saved in ⚙ Fikirana too) ----------
  const INSTS = [['piano', '🎹 Piano'], ['organ', '⛪ Orgue'], ['voice', "👥 Feon'olona"]];
  function instPicker() {
    const cur = SF.settings.get('inst') || 'piano';
    return `<span class="muted" style="font-size:14px">Feo:</span><span class="kseg">${INSTS.map(([k, l]) =>
      `<button type="button" class="small${k === cur ? ' on' : ''}" data-inst="${k}">${l}</button>`).join('')}</span>`;
  }
  function bindInst() {
    U.$$('[data-inst]', el).forEach(b => b.onclick = () => {
      SF.settings.set('inst', b.dataset.inst);
      U.$$('[data-inst]', el).forEach(x => x.classList.toggle('on', x === b));
      if (ctrl) play();                                   // hear the new sound at once
      else A.note(M.doMidi(sh.key) + 7, A.now() + 0.05, 0.8);
    });
  }
  function bindMixer() {
    bindInst();
    const mix = U.$('#k-mix', el);
    mix.oninput = e => {
      const t = e.target;
      if (t.dataset.on) sh.voices[t.dataset.on].on = t.checked;
      if (t.dataset.vol) sh.voices[t.dataset.vol].vol = +t.value;
      if (t.dataset.oct) sh.voices[t.dataset.oct].oct = +t.value;
      save();
    };
    mix.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.only) { VOICES.forEach(v => sh.voices[v.id].on = v.id === b.dataset.only); mixer(); save(); play(); }
      if (b.id === 'k-all') { VOICES.forEach(v => sh.voices[v.id].on = true); mixer(); save(); }
    };
  }

  function bind() {
    const $ = s => U.$(s, el);
    $('#k-sheet').onchange = e => switchSheet(e.target.value);
    $('#k-compact').onchange = e => { SF.store.set('compactView', e.target.checked); stop(); page(); };
    $('#k-chips').onclick = e => {
      const b = e.target.closest('[data-vis]'); if (!b) return;
      const id = b.dataset.vis, r = ROWS_ALL.find(x => (x.v || x.l) === id);
      (visBy[sh.id] = visBy[sh.id] || {})[id] = !rowVisible(r);
      score();
    };
    $('#k-new').onclick = () => { const s = newSheet(); s.key = sh.key; data.sheets[s.id] = s; switchSheet(s.id); $('#k-title').focus(); $('#k-title').select(); };
    $('#k-delsheet').onclick = () => {
      if (!confirm(`Hofafana tokoa ve ny hira «${sh.title}»?`)) return;
      stop(); delete data.sheets[sh.id]; data.cur = null; SF.store.set('takelaka', data); load(); page();
    };
    $('#k-title').oninput = e => { sh.title = e.target.value; const o = $(`#k-sheet option[value="${sh.id}"]`); if (o) o.textContent = sh.title; const x = $('.ktit b'); if (x) x.textContent = sh.title; save(); };
    $('#k-mood').oninput = e => { sh.mood = e.target.value; const x = $('.kmood'); if (x) x.textContent = sh.mood; save(); };
    $('#k-author').oninput = e => { sh.author = e.target.value; const x = $('.kauth'); if (x) x.textContent = sh.author; save(); };
    $('#k-nsolo').onchange = e => { sh.nSolo = +e.target.value; score(); save(); };
    $('#k-nchoir').onchange = e => { sh.nChoir = +e.target.value; score(); save(); };
    $('#k-key').onchange = e => { sh.key = e.target.value; score(); save(); };
    $('#k-tempo').onchange = e => { sh.tempo = Math.min(240, Math.max(20, +e.target.value || 80)); e.target.value = sh.tempo; save(); };
    $('#k-ts').onchange = e => {
      const ts = e.target.value, n = TS[ts].n;
      const lose = sh.measures.some(m => VOICES.concat(LYR).some(v => m[v.id].slice(n).some(x => x.trim())));
      if (lose && !confirm(`Misy feo ao amin'ny temps mihoatra ny ${n}. Ho voafafa ireo raha ovaina ho ${ts}. Tohizana ve?`)) { e.target.value = sh.ts; return; }
      stop(); sh.ts = ts;
      if (ts === '6/8' && sh.tempo > 90) sh.tempo = 50;
      $('#k-tempo').value = sh.tempo;
      sh.measures.forEach(m => VOICES.concat(LYR).forEach(v => { const a = m[v.id].slice(0, n); while (a.length < n) a.push(''); m[v.id] = a; }));
      tlab(); score(); save();
    };
    $('#k-play').onclick = play; $('#k-stop').onclick = stop;
    $('#k-per').onchange = e => { if (compact()) SF.store.set('compactPer', +e.target.value); else { sh.per = +e.target.value; save(); } score(); };
    $('#k-add').onclick = () => { for (let i = 0; i < 4; i++) sh.measures.push(blank(nB())); score(); save(); };

    bindMixer();
    const sc = $('#k-score');
    sc.oninput = e => {
      const t = e.target;
      if (t.classList.contains('kbt')) {
        const nv = normOct(t.value);
        if (nv !== t.value) { const back = t.value.length - t.selectionStart; t.value = nv; try { const pp = Math.max(0, nv.length - back); t.setSelectionRange(pp, pp); } catch (er) { } }
        if (t.value.includes(';')) {          // ";" is a shortcut for ".,"
          const pos = t.selectionStart, before = t.value.slice(0, pos).split(';').length - 1;
          t.value = t.value.replace(/;/g, '.,');
          try { t.setSelectionRange(pos + before, pos + before); } catch (er) { }
        }
        sh.measures[+t.dataset.m][t.dataset.r][+t.dataset.b] = t.value.trim(); checkBeat(t); fitBeat(t); kpShow(); save();
      }
      else if (t.dataset.l) { sh.measures[+t.dataset.m][t.dataset.l][+t.dataset.b] = t.value; save(); }
    };
    sc.onkeydown = e => {
      const t = e.target;
      if (t.classList.contains('kly')) {
        if (e.key !== 'Tab') return;
        let m = +t.dataset.m, b = +t.dataset.b + (e.shiftKey ? -1 : 1);
        const n = nB(); if (b >= n) { m++; b = 0; } if (b < 0) { m--; b = n - 1; }
        if (m >= sh.measures.length) { sh.measures.push(blank(n)); score(); save(); }
        const nx = U.$(`.kly[data-l="${t.dataset.l}"][data-m="${m}"][data-b="${b}"]`, el);
        if (nx) { e.preventDefault(); nx.focus(); nx.select(); }
        return;
      }
      if (!t.classList.contains('kbt')) return;
      const r = t.dataset.r, m = +t.dataset.m, b = +t.dataset.b;
      if ([':', '!', '|', ' '].includes(e.key)) { e.preventDefault(); focusBeat(r, m, b + 1); }
      else if (e.key === 'Backspace' && !t.value && b + m > 0) { e.preventDefault(); focusBeat(r, m, b - 1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        const i = VOICES.findIndex(v => v.id === r);
        focusBeat(VOICES[(i + (e.shiftKey ? VOICES.length - 1 : 1)) % VOICES.length].id, m, 0);
      }
    };
    sc.onclick = e => {
      const hd = e.target.closest('.kmh[data-m]');
      if (selMode && hd && !e.target.closest('[data-mk],[data-mm],[data-ins],[data-del]')) { selTap(+hd.dataset.m); return; }
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.mk != null) { markDialog(+b.dataset.mk); return; }
      if (b.dataset.mm != null) { measureMenu(+b.dataset.mm); return; }
      if (b.dataset.lineplay != null) { if (ctrl) stop(); else { $('#k-from').value = +b.dataset.lineplay + 1; play(); } return; }
      if (b.dataset.play != null) { $('#k-from').value = +b.dataset.play + 1; play(); }
      else if (b.dataset.ins != null) { stop(); sh.measures.splice(+b.dataset.ins + 1, 0, blank(nB())); score(); save(); }
      else if (b.dataset.del != null) {
        const i = +b.dataset.del, m = sh.measures[i];
        const has = VOICES.some(v => !isEmpty(m[v.id])) || LYR.some(l => !isEmpty(m[l.id])) || Object.keys(m.mk || {}).length;
        if (has && !confirm(`Hofafana ve ny mesure ${i + 1} sy ny feo ao aminy?`)) return;
        stop(); sh.measures.splice(i, 1); if (!sh.measures.length) sh.measures.push(blank(nB())); score(); save();
      }
    };

    $('#k-pub').onclick = async () => {
      flush();
      if (!sh.title || !sh.title.trim()) { U.toast('Omeo lohateny aloha ny hira'); return; }
      if (!confirm(sh.pubId ? `Havaozina ho an'ny rehetra ve «${sh.title}»?` : `Hozaraina ho an'ny amboarampeo rehetra ve «${sh.title}»?`)) return;
      if (!navigator.onLine) { U.toast('Mila internet ny fizarana'); return; }
      const btn = $('#k-pub'); btn.disabled = true; btn.textContent = '…';
      try {
        const song = JSON.parse(JSON.stringify(Object.assign({ type: 'takelaka' }, sh)));
        delete song.speed;
        const r = await SF.auth.api('song_save', { id: sh.pubId || '', song });
        if (!r || !r.ok) throw new Error((r && r.error) || 'server');
        sh.pubId = r.id; flush();
        SF.store.set(SONG_KEY(r.id), { updated: r.updated, song: Object.assign(song, { pubId: r.id }) });
        U.toast('Voazara ao amin\'ny 📖 Hira');
        page();
      } catch (e) {
        U.toast(e.message === 'forbidden' ? 'Ny Vaomiera Hira sy mozika ihany no mahazo mizara' : e.message === 'too_big' ? 'Lava loatra ity hira ity' : 'Tsy lasa: andramo indray');
        btn.disabled = false; btn.textContent = '📢 Zarao ao amin\'ny Hira';
      }
    };
    $('#k-exp').onclick = () => {
      const name = (sh.title || 'hira').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_') + '.solfa.json';
      const file = new File([JSON.stringify(Object.assign({ type: 'takelaka' }, sh), null, 1)], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: sh.title }).catch(() => { });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); }
    };
    $('#k-imp').onchange = ev => {
      const f = ev.target.files[0]; if (!f) return;
      f.text().then(t => {
        try {
          const raw = JSON.parse(t);
          if (!raw.measures) throw new Error();
          const s = fixSheet(raw); s.id = newSheet().id; data.sheets[s.id] = s; switchSheet(s.id);
          U.toast(`Voaray: mesure ${s.measures.length}`);
        } catch (e) { U.toast('Tsy rakitra hira mety io'); }
      });
    };
    $('#k-txt').onclick = () => {
      U.modal(`<h3>📋 Solfa ho soratra</h3><textarea id="k-ta" style="height:260px" spellcheck="false"></textarea>
        <div class="row" style="margin-top:8px"><button class="pri" id="k-cp">Adikao</button><button onclick="SF.ui.closeModal()">Hidio</button></div>`, m => {
        U.$('#k-ta', m).value = solfaText();
        U.$('#k-cp', m).onclick = () => {
          const ta = U.$('#k-ta', m);
          (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => U.toast('Voadika'))
            .catch(() => { ta.select(); document.execCommand('copy'); U.toast('Voadika'); });
        };
      });
    };
    $('#k-pdf').onclick = () => { stop(); exportPdf(); };
    $('#k-print').onclick = () => { stop(); el.classList.add('printme'); setTimeout(() => { window.print(); el.classList.remove('printme'); }, 150); };
    $('#k-clr').onclick = () => {
      if (!confirm('Hofafana ve ny feo sy tononkira rehetra ato amin\'ity hira ity?')) return;
      stop(); sh.measures = Array.from({ length: 8 }, () => blank(nB())); score(); save();
    };
    $('#k-ex').onclick = () => {
      U.modal(`<h3>🎵 Ohatra</h3><div class="row" style="flex-direction:column;align-items:stretch">
        <button id="x-ffpm">FFPM 1 (feo 4 + tononkira)</button>
        <button id="x-fj">Frère Jacques (canon)</button>
        <button id="x-solo">Ohatra fohy: Solo + amboarampeo</button>
        <button onclick="SF.ui.closeModal()">Hidio</button></div>`, m => {
        const add = s => { s.id = newSheet().id; data.sheets[s.id] = s; U.closeModal(); switchSheet(s.id); };
        U.$('#x-ffpm', m).onclick = () => {
          const F = SF.lessons.FFPM1, song = M.newSong({ title: F.title, key: F.key, beats: F.beats, measures: 19, nVoices: 4 });
          song.tempo = F.tempo;
          ['S', 'A', 'T', 'B'].forEach((v, vi) => { song.voices[vi].cells = M.parseLine(F[v], F.beats).cells; });
          song.lyrics = F.lyrics.slice();
          add(songToSheet(song));
        };
        U.$('#x-fj', m).onclick = () => {
          const mel = M.parseLine('d : r : m : d | d : r : m : d | m : f : s : - | m : f : s : - | s.l : s.f : m : d | s.l : s.f : m : d | d : s, : d : - | d : s, : d : -', 4).cells;
          const song = M.newSong({ title: 'Frère Jacques (canon)', key: 'F', beats: 4, measures: 14, nVoices: 4 });
          song.tempo = 96;
          song.voices.forEach((v, vi) => mel.forEach((c, i) => { v.cells[vi * 8 + i] = c; }));
          add(songToSheet(song));
        };
        U.$('#x-solo', m).onclick = () => add(fixSheet({
          title: 'Ohatra (tsy hira tena izy)', author: 'T&F Anarana', mood: 'Milantolanto', key: 'D', tempo: 84, ts: '4/4', per: 2, measures: [
            { Solo: 'd:r:m:f', lys: ['Do', 're', 'mi', 'fa'] }, { Solo: 's:-.,l:s.f:m', lys: ['sol', 'la', 'sol fa', 'mi'] }, { Solo: 'r:::', lys: ['re'] }, {},
            { S: 'm:f:s:', A: 'd:r:m:', T: "s:l:d':", B: 'd:r:d:', ly1: ['Mi', 'hi', 'ra'] },
            { S: 'l:s:f:m', A: 'f:m:r:d', T: "d':d':t:d'", B: 'f:d:s,:l,', ly1: ['i', 'si', 'ka', 're'] },
            { S: 'r::m.f:s', A: 't,::d:r', T: 's::s:s', B: 's,::d:t,', ly1: ['he', '', 'tra mi', 'a'] },
            { S: "d':::", A: 'm:::', T: 's:::', B: 'd:::', ly1: ['ra'] }]
        }));
      });
    };
    keypadBind();
    pianoBind();
    selBind();
  }
})(window.SF);
