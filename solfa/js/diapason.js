/* diapason.js — pitch pipe: tap a note to hear it (to give the key to the choir).
 * 12 notes on a wheel (C at the top), 3 octaves, «Feo tsy tapaka» = sound until stopped,
 * «Averina» = again, «Clef» = d m s d' d in this key. Works offline (Web Audio, no sound file). */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const NOTES = [['C', 'Do'], ['C#', 'Do#'], ['D', 'Ré'], ['Eb', 'Mib'], ['E', 'Mi'], ['F', 'Fa'],
    ['F#', 'Fa#'], ['G', 'Sol'], ['Ab', 'Lab'], ['A', 'La'], ['Bb', 'Sib'], ['B', 'Si']];
  const OCT = [['low', 'Ambany', -12], ['mid', 'Antonony', 0], ['high', 'Avo', 12]];
  let sel = SF.store ? SF.store.get('diapason', { i: 9, oct: 'mid', hold: false }) : { i: 9, oct: 'mid', hold: false };
  let voice = null;           // the sound playing now

  /** reed-like sound (like a pitch pipe / harmonica) */
  function start(midi, hold) {
    stop();
    const A = SF.audio, ctx = A.ensure(), t = ctx.currentTime + 0.02, f = A.mtof(midi);
    const out = ctx.createGain(), flt = ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = Math.min(4000, f * 5); flt.Q.value = 0.7;
    const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o1.type = 'sawtooth'; o1.frequency.value = f;
    o2.type = 'square'; o2.frequency.value = f * 1.003; g2.gain.value = 0.35;
    const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 4.5; vg.gain.value = f * 0.002;
    vib.connect(vg); vg.connect(o1.frequency);
    o1.connect(flt); o2.connect(g2); g2.connect(flt); flt.connect(out); out.connect(ctx.destination);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.16, t + 0.06);
    const oscs = [o1, o2, vib];
    oscs.forEach(o => o.start(t));
    voice = { out, oscs, ctx };
    if (!hold) {
      out.gain.setValueAtTime(0.16, t + 2.2);
      out.gain.linearRampToValueAtTime(0, t + 2.6);
      oscs.forEach(o => o.stop(t + 2.7));
      const me = voice; setTimeout(() => { if (voice === me) { voice = null; paint(); } }, 2700);
    }
  }
  function stop() {
    if (!voice) return;
    const { out, oscs, ctx } = voice, t = ctx.currentTime;
    try {
      out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 0.08);
      oscs.forEach(o => { try { o.stop(t + 0.1); } catch (e) { } });
    } catch (e) { }
    voice = null;
  }
  const midiOf = () => 60 + sel.i + OCT.find(o => o[0] === sel.oct)[2];
  const save = () => SF.store && SF.store.set('diapason', sel);
  function play() { start(midiOf(), sel.hold); paint(); }

  let box = null;
  function paint() {
    if (!box || !box.isConnected) return;
    const [en, mg] = NOTES[sel.i];
    box.querySelectorAll('.dp-n').forEach(b => b.classList.toggle('on', +b.dataset.i === sel.i));
    box.querySelector('.dp-needle').style.transform = `rotate(${sel.i * 30}deg)`;
    box.querySelector('.dp-name').textContent = `${mg} (${en})`;
    box.querySelectorAll('[data-oct]').forEach(b => b.classList.toggle('on', b.dataset.oct === sel.oct));
    const pl = box.querySelector('#dp-play');
    pl.textContent = voice && sel.hold ? '■ Ajanony' : '🔊 Averina';
  }

  function open() {
    SF.audio.ensure();
    const R = 112;                                              // radius of the note circle (px, in a 300 px wheel)
    const notes = NOTES.map(([en, mg], i) => {
      const a = (i * 30 - 90) * Math.PI / 180, x = 150 + R * Math.cos(a), y = 150 + R * Math.sin(a);
      return `<button class="dp-n" data-i="${i}" style="left:${x}px;top:${y}px"><b>${en}</b><small>${mg}</small></button>`;
    }).join('');
    const dots = Array.from({ length: 12 }, (_, i) => {
      const a = (i * 30 - 75) * Math.PI / 180;
      return `<i class="dp-dot" style="left:${150 + 142 * Math.cos(a)}px;top:${150 + 142 * Math.sin(a)}px"></i>`;
    }).join('');
    SF.ui.modal(`<div class="dp">
      <div class="row" style="align-items:center"><h3 style="margin:0;flex:1">⭕ Diapason</h3><button class="small" onclick="SF.ui.closeModal()">✕</button></div>
      <div class="dp-wheel">${dots}<div class="dp-ring"></div><div class="dp-needle"><i></i></div><div class="dp-hub"></div>${notes}</div>
      <div class="dp-name"></div>
      <div class="row" style="justify-content:center;gap:10px">
        <div class="dp-seg">${OCT.map(([k, l]) => `<button data-oct="${k}">${l}</button>`).join('')}</div>
        <label class="row"><input type="checkbox" id="dp-hold"${sel.hold ? ' checked' : ''}> Feo tsy tapaka</label>
      </div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:10px">
        <button class="pri" id="dp-play">🔊 Averina</button>
        <button id="dp-key" title="d m s d' d amin'ity feo ity (Dô dia …)">🎹 Clef</button>
      </div>
      <p class="muted" style="text-align:center;margin:8px 0 0">Tsindrio ny feo iray hahenoana azy. «Clef» = d m s d' d raha io no «Dô dia».</p>
    </div>`, sh => {
      box = sh;
      sh.querySelectorAll('.dp-n').forEach(b => b.onclick = () => { sel.i = +b.dataset.i; save(); play(); });
      sh.querySelectorAll('[data-oct]').forEach(b => b.onclick = () => { sel.oct = b.dataset.oct; save(); play(); });
      sh.querySelector('#dp-hold').onchange = e => { sel.hold = e.target.checked; save(); stop(); paint(); };
      sh.querySelector('#dp-play').onclick = () => { if (voice && sel.hold) { stop(); paint(); } else play(); };
      sh.querySelector('#dp-key').onclick = () => { stop(); SF.audio.playKey(midiOf()); paint(); };
      paint();
    });
    // stop the sound when the window is closed
    const m = document.getElementById('modal');
    const obs = new MutationObserver(() => { if (!m.classList.contains('on')) { stop(); obs.disconnect(); } });
    obs.observe(m, { attributes: true, attributeFilter: ['class'] });
  }

  SF.diapason = { open, stop };
  window.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('btn-diapason');
    if (b) b.onclick = open;
  });
})(window.SF);
