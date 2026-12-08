/* practice.js — lessons, extra exercises (generators), pitch tool and the exercise runner */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const M = SF.music, A = SF.audio, U = SF.ui;
  const TYPE_LABEL = {
    sing: '🎤 Hirao ny solfa', singr: '🎤⏱ Hirao (métronome)', ear: '👂 Henoy', tap: '🥁 Tehafo',
    echo: '🔁 Henoy dia avereno', harm: '🎶 Harmonie (feo roa)'
  };
  const EAR_LABEL = { note: 'Iza ity feo ity?', second: 'Iza ny feo faharoa?', melody: 'Soraty ny feo henonao' };
  const meterLabel = b => b + '/' + (b === 6 ? 8 : 4);

  // ================= LESSONS VIEW =================
  let lessonEl;
  U.register('lesona', {
    init(el) { lessonEl = el; },
    show(chId) { chId ? showChapter(chId) : showList(); }
  });

  const realEx = ch => ch.ex.filter(e => e.type !== 'sec');
  function chapterScore(ch) {
    const p = SF.progress.all();
    const ex = realEx(ch);
    return { done: ex.filter(e => p[e.id] != null && p[e.id] >= 0.6).length, total: ex.length };
  }

  function showList() {
    lessonEl.innerHTML = `
      <div class="card"><h2>🎵 Fianarana solfa</h2>
        <p class="muted">Manaraha ny lesona tsirairay. Ny fanazarana misy 🎤 dia mila mikrô; ny 👂 sy ny 🥁 dia tsy mila.
        Aza hadino ny mametraka ny feonao (⚙️): vehivavy na lehilahy.</p></div>
      ${SF.lessons.chapters.map(c => {
        const s = chapterScore(c);
        return `<div class="card chap" data-c="${c.id}">
          <div class="grow"><h3>${U.esc(c.title)}</h3>
          ${c.theory ? '<div class="muted">Teoria</div>' : `<div class="muted">${s.done} / ${s.total} vita${c.gen.length ? ' · + fanazarana fanampiny' : ''}</div>
          <div class="bar"><i style="width:${100 * s.done / Math.max(1, s.total)}%"></i></div>`}</div><div>›</div></div>`;
      }).join('')}`;
    U.$$('.chap', lessonEl).forEach(d => d.onclick = () => U.go('lesona', d.dataset.c));
  }

  function exPreview(e) {
    if (e.title) return U.esc(e.title);
    if (e.type === 'sing') return U.esc(e.notes);
    if (e.type === 'singr' || e.type === 'tap') {
      const t = e.line.replace(/\{\/?[a-zA-Z]+\}/g, '').replace(/\s+/g, ' ');
      return U.esc(t.length > 34 ? t.slice(0, 34) + '…' : t);
    }
    return EAR_LABEL[e.mode];
  }

  // generator choices remembered per chapter
  const genState = {};
  function genPanel(ch) {
    if (!ch.gen.length) return '';
    const st = genState[ch.id] || (genState[ch.id] = { kind: ch.gen[0], len: null, beats: (ch.beats || [4])[0], mode: 'note' });
    const kindChips = ch.gen.map(k => `<button data-gk="${k}" class="${st.kind === k ? 'on' : ''}">${TYPE_LABEL[k]}</button>`).join('');
    let opts = '';
    if (st.kind === 'sing' || st.kind === 'echo') {
      const L = st.kind === 'echo' ? [3, 4, 5, 6, 8] : [3, 5, 8, 10, 12, 15];
      if (!L.includes(st.len)) st.len = L[0];
      opts = `<div class="muted">Isan'ny feo</div><div class="chips">${L.map(n => `<button data-gl="${n}" class="${st.len === n ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    } else if (st.kind === 'ear') {
      const modes = [['note', 'Feo tokana'], ['second', 'Intervalle'], ['melody', 'Feo 3'], ['melody4', 'Feo 4']];
      opts = `<div class="chips">${modes.map(([m, l]) => `<button data-gm="${m}" class="${st.mode === m ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    } else {
      const L = [2, 4, 6, 8];
      if (!L.includes(st.len)) st.len = 2;
      opts = `<div class="muted">Mesure</div><div class="chips">${L.map(n => `<button data-gl="${n}" class="${st.len === n ? 'on' : ''}">${n}</button>`).join('')}</div>` +
        ((ch.beats || []).length > 1 ? `<div class="chips">${ch.beats.map(b => `<button data-gb="${b}" class="${st.beats === b ? 'on' : ''}">${meterLabel(b)}</button>`).join('')}</div>` : '');
    }
    return `<div class="card" id="genp"><h3>➕ Fanazarana fanampiny (tsy misy farany)</h3>
      <p class="muted">Fanazarana vaovao foana isaky ny tsindry, mifanaraka amin'ity lesona ity.</p>
      <div class="chips">${kindChips}</div>${opts}
      <button class="pri" id="gen-go" style="margin-top:6px">▶ Atombohy</button></div>`;
  }

  function showChapter(id) {
    const ch = SF.lessons.chapters.find(c => c.id === id);
    if (!ch) return showList();
    const p = SF.progress.all();
    let html = `<div class="card"><div class="row"><button class="small" id="back">← Lesona</button></div>
        <h2 style="margin-top:8px">${U.esc(ch.title)}</h2>${ch.text}
        ${ch.demo ? `<div class="row">${ch.demo.map((d, i) => `<button data-demo="${i}">🔊 ${U.esc(d.label)}</button>`).join('')}</div>` : ''}</div>`;
    if (ch.ex.length) {
      html += '<div class="card"><h3>Fanazarana</h3><div class="exlist">';
      ch.ex.forEach((e, i) => {
        if (e.type === 'sec') { html += `<div class="sec">${U.esc(e.title)}</div>`; return; }
        html += `<button class="exbtn${p[e.id] >= 0.6 ? ' done' : ''}" data-i="${i}">
          <b>${e.n}. ${TYPE_LABEL[e.type]}</b><span class="mono">${exPreview(e)}</span>
          <div class="stars">${U.stars(p[e.id])}</div></button>`;
      });
      html += '</div></div>';
    }
    html += genPanel(ch);
    lessonEl.innerHTML = html;
    U.$('#back', lessonEl).onclick = () => U.back(() => U.go('lesona'));
    U.$$('[data-demo]', lessonEl).forEach(b => b.onclick = () => {
      const d = ch.demo[+b.dataset.demo];
      const base = M.doMidi(d.key) + SF.settings.voiceShift();
      const w = A.playKey(base);
      setTimeout(() => A.seq([0, 2, 4, 5, 7, 4, 0].map(r => base + r), 0.4, 0.03), (w + 0.4) * 1000);
    });
    const nextOf = ex => { const list = realEx(ch); return list[list.indexOf(ex) + 1] || null; };
    U.$$('.exbtn', lessonEl).forEach(b => b.onclick = () => {
      openEx(ch.ex[+b.dataset.i], { back: () => U.go('lesona', ch.id), nextOf });
    });
    const gp = U.$('#genp', lessonEl);
    if (gp) {
      const st = genState[ch.id];
      const redraw = () => { gp.outerHTML = genPanel(ch); showChapterGenBind(ch); };
      U.$$('[data-gk]', gp).forEach(b => b.onclick = () => { st.kind = b.dataset.gk; st.len = null; redraw(); });
      showChapterGenBind(ch, true);
    }
  }
  function showChapterGenBind(ch, first) {
    const gp = U.$('#genp', lessonEl); if (!gp) return;
    const st = genState[ch.id];
    const redraw = () => { gp.outerHTML = genPanel(ch); showChapterGenBind(ch); };
    if (!first) U.$$('[data-gk]', gp).forEach(b => b.onclick = () => { st.kind = b.dataset.gk; st.len = null; redraw(); });
    U.$$('[data-gl]', gp).forEach(b => b.onclick = () => { st.len = +b.dataset.gl; redraw(); });
    U.$$('[data-gb]', gp).forEach(b => b.onclick = () => { st.beats = +b.dataset.gb; redraw(); });
    U.$$('[data-gm]', gp).forEach(b => b.onclick = () => { st.mode = b.dataset.gm; redraw(); });
    U.$('#gen-go', gp).onclick = () => {
      const make = () => SF.lessons.generate(ch, { kind: st.kind, len: st.len, beats: st.beats, mode: st.mode });
      openEx(make(), { back: () => U.go('lesona', ch.id), nextOf: make });
    };
  }

  // ================= PITCH TOOL =================
  let toolEl, stopT = null;
  U.register('tuner', {
    init(el) {
      toolEl = el;
      el.innerHTML = `<div class="card"><h2>🎯 Fanamarinana feo</h2>
        <p class="muted">Hirao izay feo tianao: asehon'ny app hoe iza amin'ny solfa no hiranao ary marina tsara ve.</p>
        <div class="muted">Dô dia</div><div class="chips" id="tn-keys">${M.KEYS.map(k => `<button data-k="${k}" class="${k === 'C' ? 'on' : ''}">${M.keyLabel(k)}</button>`).join('')}</div>
        <div class="row"><button id="tn-key-play">🎹 Henoy ny clef</button><button class="pri" id="tn-go">🎤 Atombohy</button></div>
        <div id="tn-box" style="display:none;margin-top:10px">
          <div class="exwrap"><div><div class="score mono" id="tn-name">–</div><div class="feedback" id="tn-c"></div>
          <p class="muted">Teboka maitso = marina; mena = mbola lavitra kely.</p></div>
          <canvas class="ladder" id="tn-lad"></canvas></div></div></div>`;
      let key = 'C';
      U.$$('#tn-keys button', el).forEach(b => b.onclick = () => {
        key = b.dataset.k; U.$$('#tn-keys button', el).forEach(x => x.classList.toggle('on', x === b));
      });
      U.$('#tn-key-play', el).onclick = () => A.playKey(M.doMidi(key) + SF.settings.voiceShift());
      U.$('#tn-go', el).onclick = async (ev) => {
        if (stopT) { stopTuner(); return; }
        if (!(await U.needMic())) return;
        ev.target.textContent = '⏹ Ajanony'; ev.target.className = 'bad';
        U.$('#tn-box', el).style.display = '';
        const cv = U.$('#tn-lad', el), trail = [];
        stopT = SF.pitch.listen(r => {
          const base = M.doMidi(key) + SF.settings.voiceShift();
          const rel = r.freq ? M.freqToMidi(r.freq) - base : null;
          trail.push(rel); if (trail.length > 60) trail.shift();
          let ok = false;
          if (rel != null) {
            const n = Math.round(rel), c = Math.round((rel - n) * 100);
            ok = Math.abs(c) <= SF.settings.get('tol') / 2;
            U.$('#tn-name', el).textContent = M.relToName(n);
            const fb = U.$('#tn-c', el);
            fb.textContent = Math.abs(c) <= 10 ? '✓ marina tsara' : (c > 0 ? '↑ avo kely (+' + c + ')' : '↓ ambany kely (' + c + ')');
            fb.className = 'feedback ' + (ok ? 'ok' : 'warn');
          }
          SF.staff.ladder(cv, { lo: -6, hi: 17, sung: rel, ok, trail });
        });
      };
    },
    show() { },
    hide() { stopTuner(); }
  });
  function stopTuner() {
    if (stopT) { stopT(); stopT = null; }
    SF.pitch.stop();
    const b = toolEl && U.$('#tn-go', toolEl); if (b) { b.textContent = '🎤 Atombohy'; b.className = 'pri'; }
  }

  // ================= EXERCISE RUNNER =================
  let exEl, cleanup = [];
  U.register('ex', {
    init(el) { exEl = el; },
    show(arg) { run(arg.ex, arg.ctx); },
    hide() { stopAll(); }
  });
  function stopAll() {
    cleanup.forEach(f => { try { f(); } catch (e) { } });
    cleanup = [];
    SF.pitch.stop();
  }
  function openEx(ex, ctx) { U.go('ex', { ex, ctx }); }
  SF.openEx = openEx;

  function header(ex, instr) {
    return `<div class="row"><button class="small" id="x-back">← Hiverina</button><div class="grow"></div>
      ${ex.type !== 'tap' ? `<span class="keybadge">Dô dia ${M.keyLabel(ex.key)}${ex.beats ? ' · ' + meterLabel(ex.beats) : ''}</span>` : `<span class="keybadge">${meterLabel(ex.beats)}</span>`}</div>
      <h2 style="margin-top:8px">${ex.title ? U.esc(ex.title) : TYPE_LABEL[ex.type]}${ex.n ? ' · ' + ex.n : ''}</h2>
      <p class="muted">${instr}</p>`;
  }
  const stepper = (id, val) => `<span class="stepper">Tempo <button class="small" data-st="-">−</button><b id="${id}">${val}</b><button class="small" data-st="+">+</button></span>`;
  function bindStepper(root, id) {
    U.$$('[data-st]', root).forEach(b => b.onclick = () => {
      const el = U.$('#' + id, root);
      el.textContent = Math.max(30, Math.min(220, +el.textContent + (b.dataset.st === '+' ? 4 : -4)));
    });
    return () => +U.$('#' + id, root).textContent;
  }

  function run(ex, ctx) {
    stopAll();
    ctx = ctx || {};
    if (ex.type === 'sing' || ex.type === 'echo') runSing(ex, ctx);
    else if (ex.type === 'singr') runSingR(ex, ctx);
    else if (ex.type === 'ear') runEar(ex, ctx);
    else if (ex.type === 'tap') runTap(ex, ctx);
    U.$('#x-back', exEl).onclick = () => { stopAll(); U.back(ctx.back || (() => U.go('lesona'))); };
  }

  function finish(ex, ctx, score, extraHtml, onReplay) {
    if (!ex.generated) SF.progress.set(ex.id, score);
    const pct = Math.round(score * 100);
    const msg = score >= 0.9 ? 'Tena tsara! 🎉' : score >= 0.7 ? 'Tsara! 👍' : score >= 0.4 ? 'Mbola manazara kely' : 'Avereno indray, moramora';
    const nx = ctx.nextOf ? ctx.nextOf(ex) : null;
    const box = U.$('#x-result', exEl);
    box.innerHTML = `<div class="card" style="background:#fbfaf6">
      <div class="score">${pct}%</div><div class="stars" style="text-align:center;font-size:22px">${U.stars(score)}</div>
      <p style="text-align:center"><b>${msg}</b></p>${extraHtml || ''}
      <div class="row" style="justify-content:center">
        <button id="r-correct">🔊 Henoy ny marina</button>
        <button id="r-mine" style="display:none">🎧 Henoy ny feonao</button>
        <button id="r-again">🔁 Avereno</button>
        ${nx ? '<button class="pri" id="r-next">Manaraka ➡</button>' : ''}
      </div><audio id="r-audio" style="display:none"></audio></div>`;
    U.$('#r-again', exEl).onclick = () => run(ex, ctx);
    U.$('#r-correct', exEl).onclick = onReplay;
    if (nx) U.$('#r-next', exEl).onclick = () => run(nx, ctx);
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function attachRecording() {
    const blob = await SF.pitch.stopRecording();
    if (!blob || !U.$('#r-mine', exEl)) return;
    const au = U.$('#r-audio', exEl); au.src = URL.createObjectURL(blob);
    const b = U.$('#r-mine', exEl); b.style.display = '';
    b.onclick = () => { au.currentTime = 0; au.play(); };
  }

  const foldDiff = d => SF.settings.get('octFree') ? (((d + 6) % 12) + 12) % 12 - 6 : d;

  /** one mesure of métronome: shows 1..n in el, calls done() when finished. Returns seconds. */
  function countIn(n, tempo, el, done) {
    const spb = 60 / tempo;
    const t0 = A.now() + 0.1;
    for (let i = 0; i < n; i++) A.click(t0 + i * spb, i === 0);
    const timers = [];
    for (let i = 0; i < n; i++) timers.push(setTimeout(() => { el.textContent = String(i + 1); }, (0.1 + i * spb) * 1000));
    timers.push(setTimeout(() => { el.textContent = 'Hirao! 🎤'; done(); }, (0.1 + n * spb) * 1000));
    cleanup.push(() => timers.forEach(clearTimeout));
    return 0.1 + n * spb;
  }

  // ---------- SING (note by note) and ECHO ----------
  function runSing(ex, ctx) {
    const hidden = ex.type === 'echo';
    const notes = M.parseSeq(ex.notes);
    const base = () => M.doMidi(ex.key) + SF.settings.voiceShift();
    const rels = notes.map(n => n.rel);
    const lo = Math.min(...rels) - 3, hi = Math.max(...rels) + 3;
    exEl.innerHTML = `<div class="card">${header(ex, hidden
      ? 'Tsindrio «Atombohy»: handre ny clef sy feo vitsivitsy ianao, avy eo mesure iray métronome (1 2 3 4), dia hirao indray tsirairay ireo feo ireo.'
      : 'Tsindrio «Atombohy»: handre ny clef ianao, avy eo mesure iray métronome (1 2 3 4). Rehefa avy eo, hirao tsirairay ireo feo ireo (tazony kely ny feo tsirairay).')}
      <div class="exwrap"><div>
        <div class="notes" id="x-notes">${notes.map((n, i) => `<div class="nchip${hidden ? ' hidden' : ''}" data-i="${i}">${U.esc(n.tok)}<small>&nbsp;</small></div>`).join('')}</div>
        <div class="count" id="x-count"></div>
        <div class="feedback" id="x-fb">&nbsp;</div>
        <div class="row" style="margin-top:8px">
          <button id="x-key">🎹 Clef</button>
          ${hidden ? '' : '<button id="x-prev">🔊 Henoy</button>'}
          <button class="pri" id="x-go">🎤 Atombohy</button>
          <button id="x-hint" disabled>🔊 Feo iray</button>
          <button id="x-skip" disabled>⏭</button>
        </div>
      </div><canvas class="ladder" id="x-lad"></canvas></div></div><div id="x-result"></div>`;
    const cv = U.$('#x-lad', exEl);
    const draw = st => SF.staff.ladder(cv, Object.assign({ lo, hi }, st));
    draw({ target: rels[0] });
    const chips = U.$$('.nchip', exEl);
    const fb = U.$('#x-fb', exEl), cnt = U.$('#x-count', exEl);
    const playSeq = () => A.seq(rels.map(r => base() + r), 0.55, 0.05);
    let idx = 0, attempts = 0, results = [], stopL = null, ignoreUntil = 0, listening = false;
    let frames = [], unv = 0, armed = true, lastEval = null, trail = [];
    U.$('#x-key', exEl).onclick = () => { ignoreUntil = A.now() + 2; A.playKey(base()); };
    if (U.$('#x-prev', exEl)) U.$('#x-prev', exEl).onclick = () => { ignoreUntil = A.now() + rels.length * 0.6 + 0.3; playSeq(); };
    const tol = () => SF.settings.get('tol');

    function setCur() {
      chips.forEach((c, i) => c.classList.toggle('cur', i === idx));
      draw({ target: rels[idx] });
    }
    function next(score, sungRel, cents) {
      results[idx] = { score, sungRel, cents };
      const c = chips[idx];
      c.classList.remove('cur', 'hidden');
      c.classList.add(score >= 1 ? 'ok' : score > 0 ? 'half' : 'bad');
      c.querySelector('small').textContent = sungRel == null ? 'tsy re' : (cents > 0 ? '+' : '') + Math.round(cents);
      idx++; attempts = 0;
      if (idx >= notes.length) return end();
      setCur();
    }
    function evaluate(v) {
      const cents = foldDiff(v - rels[idx]) * 100;
      armed = false; lastEval = v; frames = [];
      if (Math.abs(cents) <= tol()) {
        fb.textContent = '✓ Marina!'; fb.className = 'feedback ok';
        next(attempts === 0 ? 1 : 0.5, v, cents);
      } else {
        attempts++;
        fb.textContent = (cents > 0 ? '↑ Avo loatra' : '↓ Ambany loatra') + ` (${M.relToName(Math.round(v))} no re)`;
        fb.className = 'feedback bad';
        if (!SF.settings.get('retry') || attempts >= 3) next(0, v, cents);
      }
    }
    function onReading(r) {
      if (!listening || idx >= notes.length) return;
      if (r.time < ignoreUntil) { frames = []; return; }
      if (!r.freq) {
        unv++; if (unv >= 3) { armed = true; frames = []; }
        trail.push(null); if (trail.length > 50) trail.shift();
        draw({ target: rels[idx], trail });
        return;
      }
      unv = 0;
      const rel = M.freqToMidi(r.freq) - base();
      const target = rels[idx];
      const shown = SF.settings.get('octFree') ? rel + 12 * Math.round((target - rel) / 12) : rel;
      trail.push(shown); if (trail.length > 50) trail.shift();
      draw({ target, sung: shown, ok: Math.abs(foldDiff(rel - target) * 100) <= tol(), trail });
      if (!armed && lastEval != null && Math.abs(rel - lastEval) > 0.7) armed = true;
      if (!armed) return;
      frames.push(rel);
      if (frames.length > 9) frames.shift();
      if (frames.length === 9) {
        const s = frames.slice().sort((a, b) => a - b);
        if (s[8] - s[0] <= 0.6) evaluate(s[4]);
      }
    }
    function end() {
      listening = false;
      if (stopL) stopL(); stopL = null;
      U.$('#x-go', exEl).textContent = '🎤 Atombohy'; U.$('#x-go', exEl).className = 'pri';
      U.$('#x-hint', exEl).disabled = U.$('#x-skip', exEl).disabled = true;
      chips.forEach(c => c.classList.remove('cur', 'hidden'));
      cnt.textContent = '';
      const score = results.reduce((a, r) => a + (r ? r.score : 0), 0) / notes.length;
      const rows = notes.map((n, i) => {
        const r = results[i] || {};
        return `<tr><td class="mono"><b>${U.esc(n.tok)}</b></td><td class="mono">${r.sungRel == null ? '–' : M.relToName(Math.round(r.sungRel))}</td>
          <td>${r.cents == null ? '' : (r.cents > 0 ? '+' : '') + Math.round(r.cents) + ' cents'}</td><td>${r.score >= 1 ? '✅' : r.score > 0 ? '🟡' : '❌'}</td></tr>`;
      }).join('');
      finish(ex, ctx, score, `<table class="res"><tr><th>Tokony</th><th>Nohiranao</th><th>Elanelana</th><th></th></tr>${rows}</table>`, playSeq);
      attachRecording();
    }
    U.$('#x-go', exEl).onclick = async (e) => {
      if (stopL) { end(); return; }
      if (!(await U.needMic())) return;
      U.$('#x-result', exEl).innerHTML = '';
      idx = 0; attempts = 0; results = []; armed = true; frames = []; lastEval = null; listening = false;
      chips.forEach(c => { c.className = 'nchip' + (hidden ? ' hidden' : ''); c.querySelector('small').innerHTML = '&nbsp;'; });
      setCur();
      e.target.textContent = '⏹ Ajanony'; e.target.className = 'bad';
      U.$('#x-hint', exEl).disabled = U.$('#x-skip', exEl).disabled = false;
      fb.textContent = hidden ? 'Henoy…' : 'Henoy ny clef…'; fb.className = 'feedback';
      stopL = SF.pitch.listen(onReading);
      cleanup.push(() => { if (stopL) stopL(); stopL = null; });
      let wait = A.playKey(base()) + 0.4;
      if (hidden) {
        const t = setTimeout(() => playSeq(), wait * 1000); cleanup.push(() => clearTimeout(t));
        wait += rels.length * 0.6 + 0.4;
      }
      const t2 = setTimeout(() => {
        if (!stopL) return;
        fb.innerHTML = '&nbsp;';
        const secs = countIn(4, 90, cnt, () => { listening = true; SF.pitch.startRecording(); });
        ignoreUntil = A.now() + secs;
      }, wait * 1000);
      cleanup.push(() => clearTimeout(t2));
    };
    U.$('#x-hint', exEl).onclick = () => {
      if (idx >= rels.length) return;
      ignoreUntil = A.now() + 1.1; frames = [];
      A.note(base() + rels[idx], A.now() + 0.05, 0.9);
    };
    U.$('#x-skip', exEl).onclick = () => { if (idx < rels.length) { fb.textContent = ''; next(0, null, null); } };
  }

  // ---------- SING WITH MÉTRONOME ----------
  function accompList(ex) {
    if (!ex.accomp) return [];
    if (typeof ex.accomp === 'string') return [{ label: 'Feo 2', line: ex.accomp, shift: 0, singer: true }];
    return ex.accomp;
  }
  function runSingR(ex, ctx) {
    const parsed = M.parseLine(ex.line, ex.beats);
    const beats = ex.beats || parsed.beats;
    const cells = parsed.cells;
    const exp = M.expand(parsed);
    const perf = exp.cells;
    const evs = M.cellsToEvents(perf);
    const accs = accompList(ex).map(a => {
      const p = M.parseLine(a.line, beats);
      const perfA = [];
      exp.order.forEach(mi => { for (let b = 0; b < beats; b++) perfA.push(p.cells[mi * beats + b] || ''); });
      return { label: a.label, cells: p.cells, evs: M.cellsToEvents(perfA), shift: a.shift || 0, singer: a.singer };
    });
    const base = () => M.doMidi(ex.key) + SF.settings.voiceShift();
    const accBase = a => (a.singer ? base() : M.doMidi(ex.key) + a.shift);
    const jumps = exp.order.length !== parsed.measures;
    exEl.innerHTML = `<div class="card">${header(ex, `Tsindrio «Atombohy»: henoy ny clef, avy eo <b>mesure iray</b> métronome (${Array.from({ length: beats }, (_, i) => i + 1).join(' ')}),
        dia manomboka mihira ianao amin'ny mesure manaraka.` + (accs.length ? ' Ny feo hafa no alefan\'ny app.' : '') +
        (jumps ? ' Araho ny reprise / D.C. / D.S. / Fine.' : '') + (ex.legato ? ' <b>Legato</b>: hirao mitohy, tsy misy fiatoana.' : ''))}
      <div class="staff" id="x-staff"></div>
      <div class="row" style="margin:8px 0">${stepper('x-tempo', ex.tempo)}
        <label class="row"><input type="checkbox" id="x-guide"> Ampio ny feoko (malefaka)</label></div>
      <div class="count" id="x-count"></div>
      <div class="feedback" id="x-fb">&nbsp;</div>
      <div class="row"><button id="x-key">🎹 Clef</button><button id="x-prev">🔊 Henoy</button><button class="pri" id="x-go">🎤 Atombohy</button></div>
      <canvas class="curve" id="x-curve" style="margin-top:10px;display:none"></canvas></div><div id="x-result"></div>`;
    const tempo = bindStepper(exEl, 'x-tempo');
    const staffBox = U.$('#x-staff', exEl);
    const rows = [{ label: accs.length ? 'Ianao' : '', cells, slur: !!ex.legato }];
    accs.forEach(a => rows.push({ label: a.label, cells: a.cells }));
    if (ex.lyrics) rows.push({ label: '✎', cells: ex.lyrics, lyr: true });
    const render = mark => SF.staff.render(staffBox, { beats, rows, mark, measMarks: parsed.marks, follow: true });
    let st = render();
    const fb = U.$('#x-fb', exEl), cnt = U.$('#x-count', exEl);
    let ctrl = null, stopL = null, readings = [], running = false;
    const playEvents = (withMel) => {
      const list = [];
      if (withMel) evs.forEach(e => list.push({ midi: base() + e.rel, start: e.start, dur: e.dur, voice: 0 }));
      accs.forEach((a, ai) => a.evs.forEach(e => list.push({ midi: accBase(a) + e.rel, start: e.start, dur: e.dur, voice: 1 + ai })));
      return list;
    };
    const hl = b => st.highlight(b >= 0 && b < perf.length ? exp.map[Math.floor(b)] : null);
    U.$('#x-key', exEl).onclick = () => A.playKey(base());
    U.$('#x-prev', exEl).onclick = () => {
      if (ctrl) { ctrl.stop(); return; }
      ctrl = A.play({ events: playEvents(true), tempo: tempo(), beatsPerMeasure: beats, countIn: beats, metronome: true, minLength: perf.length,
        onTick: hl, onEnd: () => { st.highlight(null); ctrl = null; } });
    };
    const stopRun = () => { running = false; if (ctrl) ctrl.stop(); if (stopL) stopL(); ctrl = null; stopL = null; };
    cleanup.push(stopRun);
    U.$('#x-go', exEl).onclick = async (e) => {
      if (running) { stopRun(); e.target.textContent = '🎤 Atombohy'; e.target.className = 'pri'; cnt.textContent = ''; return; }
      if (!(await U.needMic())) return;
      if (ctrl) ctrl.stop();
      U.$('#x-result', exEl).innerHTML = '';
      st = render();
      readings = []; running = true;
      const guide = U.$('#x-guide', exEl).checked;
      e.target.textContent = '⏹ Ajanony'; e.target.className = 'bad';
      const w = A.playKey(base());
      fb.textContent = 'Henoy ny clef…';
      const t = setTimeout(() => {
        if (!running) return;
        fb.innerHTML = '&nbsp;';
        SF.pitch.startRecording();
        const vol = [guide ? 0.4 : 0].concat(accs.map(() => 0.8));
        ctrl = A.play({
          events: playEvents(true), tempo: tempo(), beatsPerMeasure: beats, countIn: beats, metronome: true, minLength: perf.length,
          voiceVol: vol,
          onTick: b => {
            hl(b);
            cnt.textContent = b < 0 ? String(Math.floor(b) + beats + 1) : (b < beats ? 'Hirao! 🎤' : '');
          },
          onEnd: () => {
            if (stopL) stopL(); stopL = null; ctrl = null;
            if (!running) return;
            running = false;
            e.target.textContent = '🎤 Atombohy'; e.target.className = 'pri';
            st.highlight(null); cnt.textContent = '';
            evaluate();
          }
        });
        const c0 = ctrl;
        stopL = SF.pitch.listen(r => {
          readings.push({ b: c0.beatAt(r.time - SF.settings.get('latency')), rel: r.freq ? M.freqToMidi(r.freq) - base() : null });
        });
      }, (w + 0.2) * 1000);
      cleanup.push(() => clearTimeout(t));
    };

    function evaluate() {
      const tol = SF.settings.get('tol');
      const mark = {};
      let total = 0;
      const res = evs.map(ev => {
        const a = ev.start + Math.min(0.25, ev.dur * 0.25), z = ev.start + ev.dur - Math.min(0.15, ev.dur * 0.15);
        const inW = readings.filter(r => r.b >= a && r.b <= z);
        const voiced = inW.filter(r => r.rel != null).map(r => r.rel).sort((x, y) => x - y);
        let score = 0, cents = null, sung = null;
        if (inW.length && voiced.length / inW.length >= 0.35) {
          sung = voiced[Math.floor(voiced.length / 2)];
          cents = foldDiff(sung - ev.rel) * 100;
          score = Math.abs(cents) <= tol ? 1 : Math.abs(cents) <= tol * 2 ? 0.5 : 0;
        }
        total += score;
        const k = '0-' + exp.map[ev.cell];
        if (mark[k] !== 'no') mark[k] = score >= 1 ? 'ok' : 'no';
        return { ev, score, cents, sung };
      });
      // legato: no silence between joined notes
      let breaks = 0, joins = 0;
      if (ex.legato) {
        for (let i = 0; i + 1 < evs.length; i++) {
          const b = evs[i].start + evs[i].dur;
          if (Math.abs(b - evs[i + 1].start) > 1e-6) continue;
          joins++;
          const w = readings.filter(r => r.b >= b - 0.2 && r.b <= b + 0.2);
          if (w.length && w.filter(r => r.rel == null).length / w.length > 0.5) breaks++;
        }
      }
      st = render(mark);
      drawCurve();
      let score = evs.length ? total / evs.length : 0;
      if (ex.legato && joins) score = Math.max(0, score - 0.5 * breaks / joins);
      const bad = res.filter(r => r.score < 1).map(r => `<span class="pill mono">${U.esc(r.ev.tok)} → ${r.sung == null ? 'tsy re' : M.relToName(Math.round(r.sung))}</span>`).join(' ');
      const leg = ex.legato ? `<p style="text-align:center">Legato: ${breaks === 0 ? '✅ tsy nisy fiatoana' : '❌ fiatoana ' + breaks + ' / ' + joins}</p>` : '';
      finish(ex, ctx, score, leg + (bad ? `<p class="muted">Feo tsy tafita: ${bad}</p>` : ''), () => U.$('#x-prev', exEl).click());
      attachRecording();
    }
    function drawCurve() {
      const cv = U.$('#x-curve', exEl); cv.style.display = '';
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rels = evs.map(e => e.rel); const lo = Math.min(...rels) - 3, hi = Math.max(...rels) + 3;
      const X = b => 30 + (W - 40) * b / perf.length, Y = r => H - 10 - (r - lo) / (hi - lo) * (H - 20);
      g.font = '11px monospace';
      for (let r = Math.ceil(lo); r <= hi; r++) {
        const n = M.relToName(r); if (!/^[drmfslt][',]*$/.test(n)) continue;
        g.strokeStyle = '#eee'; g.beginPath(); g.moveTo(28, Y(r)); g.lineTo(W, Y(r)); g.stroke();
        g.fillStyle = '#888'; g.fillText(n, 2, Y(r) + 4);
      }
      g.fillStyle = 'rgba(29,78,137,.25)';
      evs.forEach(e => g.fillRect(X(e.start), Y(e.rel) - 4, X(e.start + e.dur) - X(e.start) - 2, 8));
      g.fillStyle = '#c0392b';
      readings.forEach(r => {
        if (r.rel == null || r.b < 0 || r.b > perf.length) return;
        let v = r.rel;
        if (SF.settings.get('octFree')) {
          const ev = evs.find(e => r.b >= e.start && r.b < e.start + e.dur);
          const ref = ev ? ev.rel : (lo + hi) / 2;
          v += 12 * Math.round((ref - v) / 12);
        }
        if (v < lo || v > hi) return;
        g.fillRect(X(r.b) - 1, Y(v) - 1, 2.5, 2.5);
      });
    }
  }

  // ---------- EAR TRAINING ----------
  /** list of questions where the same question appears at most twice */
  function earQuestions(ex) {
    const pool = ex.pool, pick = SF.lessons.pick;
    const make = () => {
      if (ex.mode === 'note') return { shown: [], ask: [pick(pool)] };
      if (ex.mode === 'second') {
        const a = pick(pool); let b = pick(pool), k = 0;
        while (b === a && k++ < 10) b = pick(pool);
        return { shown: [a], ask: [b] };
      }
      const mel = SF.lessons.genMelody(pool, ex.len || 3, 7);
      return { shown: [mel[0]], ask: mel.slice(1) };
    };
    const maxDistinct = ex.mode === 'note' ? pool.length : 1000;
    const N = Math.min(10, maxDistinct * 2);
    const count = {}, out = [];
    let tries = 0, prev = null;
    while (out.length < N && tries++ < 500) {
      const q = make();
      const k = q.shown.concat(q.ask).join(' ');
      if ((count[k] || 0) >= 2 || k === prev) continue;
      count[k] = (count[k] || 0) + 1; prev = k; out.push(q);
    }
    return out;
  }
  function runEar(ex, ctx) {
    const pool = ex.pool;
    const base = () => M.doMidi(ex.key || 'C') + SF.settings.voiceShift();
    const qs = earQuestions(ex), N = qs.length;
    let q = 0, good = 0, cur = null, answered = [], keyPlayed = false, alive = true;
    cleanup.push(() => { alive = false; });
    exEl.innerHTML = `<div class="card">${header(ex, EAR_LABEL[ex.mode] + ' — fanontaniana ' + N + '. Tsy mila mikrô.')}
      <div class="row"><b id="x-q"></b><div class="grow"></div><span id="x-sc" class="pill"></span></div>
      <div class="notes" id="x-slots"></div>
      <div class="feedback" id="x-fb">&nbsp;</div>
      <div class="row"><button id="x-key">🎹 Clef</button><button class="pri" id="x-play">🔊 Henoy indray</button></div>
      <div class="answers" id="x-ans">${pool.map(t => `<button data-t="${U.esc(t)}">${U.esc(t)}</button>`).join('')}</div></div>
      <div id="x-result"></div>`;
    const fb = U.$('#x-fb', exEl);
    function newQ() {
      answered = [];
      cur = qs[q];
      U.$('#x-q', exEl).textContent = `${q + 1} / ${N}`;
      U.$('#x-sc', exEl).textContent = `✅ ${good}`;
      U.$('#x-slots', exEl).innerHTML = cur.shown.map(t => `<div class="nchip">${U.esc(t)}</div>`).join('') +
        cur.ask.map(() => `<div class="nchip">?</div>`).join('');
      fb.innerHTML = '&nbsp;'; fb.className = 'feedback';
      playQ();
    }
    function playQ() {
      const seq = cur.shown.concat(cur.ask).map(t => base() + M.noteRel(t));
      let delay = 0;
      if (!keyPlayed || ex.mode === 'note') { delay = A.playKey(base()) + 0.5; keyPlayed = true; }
      setTimeout(() => { if (alive) A.seq(seq, 0.6, 0.08); }, delay * 1000);
    }
    U.$('#x-key', exEl).onclick = () => A.playKey(base());
    U.$('#x-play', exEl).onclick = () => { keyPlayed = true; playQ(); };
    U.$$('#x-ans button', exEl).forEach(b => b.onclick = () => {
      if (!cur || answered.length >= cur.ask.length) return;
      const t = b.dataset.t;
      A.note(base() + M.noteRel(t), A.now() + 0.02, 0.4);
      answered.push(t);
      U.$$('#x-slots .nchip', exEl)[cur.shown.length + answered.length - 1].textContent = t;
      if (answered.length < cur.ask.length) return;
      const ok = answered.every((a, j) => M.noteRel(a) === M.noteRel(cur.ask[j]));
      U.$$('#x-slots .nchip', exEl).slice(cur.shown.length).forEach((s, j) => {
        const right = M.noteRel(answered[j]) === M.noteRel(cur.ask[j]);
        s.classList.add(right ? 'ok' : 'bad');
        if (!right) s.innerHTML = `${U.esc(answered[j])}<small>→ ${U.esc(cur.ask[j])}</small>`;
      });
      if (ok) { good++; fb.textContent = '✓ Marina!'; fb.className = 'feedback ok'; }
      else { fb.textContent = 'Diso — ' + cur.ask.join(' ') + ' no marina'; fb.className = 'feedback bad'; setTimeout(() => { if (alive) playQ(); }, 600); }
      q++;
      setTimeout(() => {
        if (!alive) return;
        if (q < N) newQ();
        else { U.$('#x-sc', exEl).textContent = `✅ ${good}`; finish(ex, ctx, good / N, '', () => playQ()); }
      }, ok ? 1100 : 3600);
    });
    newQ();
  }

  // ---------- RHYTHM TAPPING ----------
  function runTap(ex, ctx) {
    const parsed = M.parseLine(ex.line, ex.beats);
    const cells = parsed.cells, beats = ex.beats || parsed.beats;
    const evs = M.cellsToEvents(cells);
    exEl.innerHTML = `<div class="card">${header(ex, `Tsindrio «Atombohy»: <b>mesure iray</b> métronome isaina aloha,
        avy eo tehafo ny bokotra lehibe isaky ny feo vaovao (tsy tehafana ny «-» sy ny silence).`)}
      <div class="staff" id="x-staff"></div>
      <div class="row" style="margin:8px 0">${stepper('x-tempo', ex.tempo)}
        <button id="x-prev">🔊 Henoy</button><button class="pri" id="x-go">▶ Atombohy</button></div>
      <div class="count" id="x-count"></div>
      <button class="tapbtn" id="x-tap">TEHAFO</button></div><div id="x-result"></div>`;
    const tempo = bindStepper(exEl, 'x-tempo');
    const staffBox = U.$('#x-staff', exEl);
    const rows = [{ label: '', cells }];
    let st = SF.staff.render(staffBox, { beats, rows });
    const cnt = U.$('#x-count', exEl);
    let ctrl = null, taps = [];
    const melody = () => evs.map(e => ({ midi: 72, start: e.start, dur: Math.min(e.dur, 0.5), voice: 0 }));
    U.$('#x-prev', exEl).onclick = () => {
      if (ctrl) ctrl.stop();
      ctrl = A.play({ events: melody(), tempo: tempo(), beatsPerMeasure: beats, countIn: beats, metronome: true, minLength: cells.length,
        onTick: b => st.highlight(b >= 0 ? Math.floor(b) : null), onEnd: () => { st.highlight(null); ctrl = null; } });
    };
    cleanup.push(() => { if (ctrl) ctrl.stop(); ctrl = null; });
    U.$('#x-go', exEl).onclick = () => {
      if (ctrl) ctrl.stop();
      U.$('#x-result', exEl).innerHTML = '';
      st = SF.staff.render(staffBox, { beats, rows });
      taps = [];
      ctrl = A.play({ events: [], tempo: tempo(), beatsPerMeasure: beats, countIn: beats, metronome: true, minLength: cells.length,
        onTick: b => { st.highlight(b >= 0 ? Math.floor(b) : null); cnt.textContent = b < 0 ? String(Math.floor(b) + beats + 1) : (b < beats ? 'Tehafo! 🥁' : ''); },
        onEnd: () => { st.highlight(null); cnt.textContent = ''; const c = ctrl; ctrl = null; if (c) evaluate(c); } });
    };
    const doTap = e => {
      if (e) e.preventDefault();
      if (!ctrl) return;
      const ac = A.ctx;
      const lat = ac.outputLatency || ac.baseLatency || 0.02;
      taps.push(ctrl.beatAt(ac.currentTime - lat));
      A.click(ac.currentTime, false);
    };
    U.$('#x-tap', exEl).addEventListener('pointerdown', doTap);
    const kd = e => { if (e.code === 'Space' && U.$('#x-tap', exEl)) doTap(e); };
    document.addEventListener('keydown', kd);
    cleanup.push(() => document.removeEventListener('keydown', kd));

    function evaluate(c) {
      const spb = c.spb, tolB = 0.13 / spb;
      const used = new Set(), mark = {}, offs = [];
      let hits = 0;
      evs.forEach(ev => {
        let best = -1, bd = Infinity;
        taps.forEach((t, i) => { if (!used.has(i) && Math.abs(t - ev.start) < bd) { bd = Math.abs(t - ev.start); best = i; } });
        if (best >= 0 && bd <= tolB) { used.add(best); hits++; offs.push((taps[best] - ev.start) * spb); if (mark['0-' + ev.cell] !== 'no') mark['0-' + ev.cell] = 'ok'; }
        else mark['0-' + ev.cell] = 'no';
      });
      const extra = taps.filter((t, i) => !used.has(i) && t >= -0.5).length;
      const score = Math.max(0, (hits - 0.5 * extra) / evs.length);
      st = SF.staff.render(staffBox, { beats, rows, mark });
      const avg = offs.length ? offs.reduce((a, b) => a + b, 0) / offs.length : 0;
      const tend = Math.abs(avg) < 0.03 ? 'Ara-potoana tsara ny fitehafanao.' : avg > 0 ? `Tara kely ianao (eo amin'ny ${Math.round(avg * 1000)} ms).` : `Aloha kely ianao (eo amin'ny ${Math.round(-avg * 1000)} ms).`;
      finish(ex, ctx, score, `<p class="muted" style="text-align:center">Marina: ${hits}/${evs.length} · Fanampiny: ${extra}. ${tend}</p>`, () => U.$('#x-prev', exEl).click());
    }
  }
})(window.SF);
