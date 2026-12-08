/* staff.js — draws a sol-fa score (rows of voices, measures with | and :) */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /**
   * opts: {beats, rows:[{label, cells, lyr:false, slur:false}], measuresPerLine?, onCell(rowIndex, cellIndex, el), mark:{'r-i':'cls'},
   *        measMarks:[{repStart, repEnd, segno, fine, dc, ds}]}
   * Returns {beatEls: [cellIndex] -> element, cellEl(r,i)}
   */
  function render(container, opts) {
    const beats = opts.beats;
    const n = Math.max(...opts.rows.map(r => r.cells.length));
    const nMeas = Math.ceil(n / beats);
    const cellW = 50;
    let mpl = opts.measuresPerLine;
    if (!mpl) {
      const w = (container.clientWidth || 340) - 40;
      mpl = Math.max(1, Math.floor(w / (beats * cellW + 6)));
    }
    const accAfter = beats === 4 ? 1 : beats === 6 ? 2 : -1;
    let html = '';
    for (let m0 = 0; m0 < nMeas; m0 += mpl) {
      html += '<div class="sys">';
      html += '<div class="vlabels">' + opts.rows.map(r => `<div class="${r.lyr ? 'lyr' : ''}">${esc(r.label)}</div>`).join('') + '</div>';
      for (let m = m0; m < Math.min(nMeas, m0 + mpl); m++) {
        const mm = opts.measMarks && opts.measMarks[m] || {};
        const top = [mm.segno ? '§' : '', mm.fine ? 'Fine' : '', mm.dc ? 'D.C. al Fine' : '', mm.ds ? 'D.S. al Fine' : ''].filter(Boolean).join(' ');
        html += `<div class="meas${top ? ' hastop' : ''}">` + (top ? `<div class="mtop${mm.dc || mm.ds || mm.fine ? ' r' : ''}">${top}</div>` : '') +
          (mm.repStart ? '<div class="rep">‖:</div>' : '');
        for (let b = 0; b < beats; b++) {
          const i = m * beats + b;
          html += `<div class="beat${b === accAfter ? ' acc' : ''}" data-i="${i}">`;
          opts.rows.forEach((r, ri) => {
            const txt = r.cells[i] == null ? '' : r.cells[i];
            const bad = !r.lyr && !SF.music.cellIsValid(txt);
            const mk = opts.mark && opts.mark[ri + '-' + i];
            html += `<div class="vrow${r.lyr ? ' lyr' : ''}${r.slur ? ' slur' : ''}${bad ? ' badc' : ''}${mk ? ' ' + mk : ''}" data-r="${ri}" data-i="${i}">${txt === '' ? '&nbsp;' : esc(txt)}</div>`;
          });
          html += '</div>';
        }
        html += (mm.repEnd ? '<div class="rep">:‖</div>' : '') + '</div>';
      }
      html += '</div>';
    }
    container.innerHTML = html;
    const beatEls = [];
    container.querySelectorAll('.beat').forEach(el => { beatEls[+el.dataset.i] = el; });
    if (opts.onCell) {
      container.querySelectorAll('.vrow').forEach(el => {
        el.onclick = () => opts.onCell(+el.dataset.r, +el.dataset.i, el);
      });
    }
    let lastHl = null;
    return {
      beatEls,
      cellEl: (r, i) => container.querySelector(`.vrow[data-r="${r}"][data-i="${i}"]`),
      highlight(i) {
        if (lastHl === i) return;
        if (lastHl != null && beatEls[lastHl]) beatEls[lastHl].classList.remove('play');
        lastHl = i;
        if (i != null && beatEls[i]) {
          beatEls[i].classList.add('play');
          if (opts.follow) beatEls[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
      }
    };
  }

  /** Pitch "ladder" (Curwen modulator) on a canvas.
   *  state: {lo, hi, target (rel|null), sung (rel|null), ok (bool), labels:true} */
  function ladder(canvas, st) {
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr; }
    const g = canvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const lo = st.lo, hi = st.hi;
    const y = rel => H - 14 - (rel - lo) / (hi - lo) * (H - 28);
    for (let r = Math.ceil(lo); r <= hi; r++) {
      const name = SF.music.relToName(r);
      const dia = /^[drmfslt][',]*$/.test(name);
      const yy = y(r);
      if (st.target != null && r === st.target) {
        g.fillStyle = '#fff4c2'; g.fillRect(0, yy - 11, W, 22);
      }
      g.strokeStyle = dia ? '#d9d3c5' : '#efebe2';
      g.beginPath(); g.moveTo(34, yy); g.lineTo(W - 4, yy); g.stroke();
      if (dia) {
        g.fillStyle = r % 12 === 0 ? '#1d4e89' : '#333';
        g.font = (r % 12 === 0 ? 'bold ' : '') + '15px monospace';
        g.fillText(name, 4, yy + 5);
      } else if (hi - lo < 20) {
        g.fillStyle = '#aaa'; g.font = '10px monospace'; g.fillText(name, 10, yy + 3);
      }
    }
    if (st.trail && st.trail.length) {
      g.strokeStyle = 'rgba(47,109,181,.35)'; g.lineWidth = 2; g.beginPath();
      st.trail.forEach((v, i) => {
        const xx = 40 + (W - 60) * i / Math.max(1, st.trail.length - 1);
        if (v == null) return;
        const yy = y(Math.max(lo, Math.min(hi, v)));
        if (i === 0 || st.trail[i - 1] == null) g.moveTo(xx, yy); else g.lineTo(xx, yy);
      });
      g.stroke(); g.lineWidth = 1;
    }
    if (st.sung != null) {
      const v = Math.max(lo, Math.min(hi, st.sung));
      g.fillStyle = st.ok ? '#1a8f4c' : '#c0392b';
      g.beginPath(); g.arc(W - 22, y(v), 9, 0, Math.PI * 2); g.fill();
    }
  }

  SF.staff = { render, ladder };
})(window.SF);
