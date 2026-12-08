/* app.js — settings, storage, navigation, small UI helpers */
window.SF = window.SF || {};
(function (SF) {
  'use strict';

  // ---------- storage ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('sf.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sf.' + k, JSON.stringify(v)); } catch (e) { toast('Tsy voatahiry: feno ny fitahirizana'); } }
  };

  // ---------- settings ----------
  const DEFAULTS = { voice: 'high', octFree: true, tol: 50, sens: 0.012, inst: 'piano', latency: 0.1, retry: true };
  let S = Object.assign({}, DEFAULTS, store.get('settings', {}));
  const settings = {
    get: k => S[k],
    set(k, v) { S[k] = v; store.set('settings', S); },
    /** semitone shift for the singer's octave: men sing one octave lower */
    voiceShift: () => (S.voice === 'low' ? -12 : 0)
  };

  // ---------- progress ----------
  // progress is kept per logged-in person (several members can share one phone)
  const pkey = () => { const u = SF.auth && SF.auth.user(); return u ? 'progress.' + u.id : 'progress'; };
  const progress = {
    get: id => store.get(pkey(), {})[id],
    set(id, score) {
      const p = store.get(pkey(), {});
      if (p[id] == null || score > p[id]) p[id] = score;
      store.set(pkey(), p);
    },
    all: () => store.get(pkey(), {})
  };

  // ---------- UI helpers ----------
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let toastT = null;
  function toast(msg, ms) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2500);
  }
  function modal(html, onReady) {
    const m = $('#modal');
    $('.sheet', m).innerHTML = html;
    if (!m.classList.contains('on')) history.pushState({ hpos: hpos, modal: true }, '');   // phone "back" closes it
    m.classList.add('on');
    m.onclick = e => { if (e.target === m) closeModal(); };
    if (onReady) onReady($('.sheet', m));
  }
  function closeModal() {
    const m = $('#modal');
    if (!m.classList.contains('on')) return;
    m.classList.remove('on');
    if (history.state && history.state.modal) history.back();
  }
  function stars(score) {
    if (score == null) return '';
    const n = score >= 0.9 ? 3 : score >= 0.7 ? 2 : score >= 0.4 ? 1 : 0;
    return '★'.repeat(n) + '☆'.repeat(3 - n);
  }
  function keyOptions(sel) {
    return SF.music.KEYS.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${SF.music.keyLabel(k)}</option>`).join('');
  }
  async function needMic() {
    try {
      await SF.pitch.start();
      return true;
    } catch (e) {
      modal(`<h3>Tsy azo ampiasaina ny mikrô</h3>
        <p>Omeo alalana ny app hampiasa ny mikrô (tsindrio ilay hidy 🔒 eo akaikin'ny adiresy → Mikrô → Avela).</p>
        <p class="muted">Tsy mandeha ny mikrô raha sokafana mivantana ilay rakitra (file://). Ampiasao ny rohy GitHub Pages
        (https://...) na mpizara eo an-toerana. Ireo fanazarana «Henoy» sy «Tehafo» kosa dia mandeha na tsy misy mikrô.</p>
        <button class="pri" onclick="SF.ui.closeModal()">Eny</button>`);
      return false;
    }
  }

  // ---------- navigation ----------
  const views = {};
  let current = null;
  function register(name, obj) { views[name] = obj; }
  // ---- history: the phone's "back" button returns to the previous page ----
  const hist = [];
  let hpos = -1, fromPop = false;
  function remember(name, arg) {
    if (fromPop) return;
    if (hpos < 0) { hist.push({ name, arg }); hpos = 0; history.replaceState({ hpos: 0 }, ''); return; }
    const top = hist[hpos];
    if (top && top.name === name && top.arg === arg) return;
    hist.length = hpos + 1;
    hist.push({ name, arg }); hpos++;
    history.pushState({ hpos }, '');
  }
  window.addEventListener('popstate', e => {
    const m = $('#modal');
    if (m && m.classList.contains('on')) { m.classList.remove('on'); }
    const p = e.state && e.state.hpos;
    if (p == null || p === hpos || !hist[p]) return;
    hpos = p;
    fromPop = true;
    try { go(hist[p].name, hist[p].arg); } finally { fromPop = false; }
  });
  /** in-app "back" buttons behave like the phone's back button */
  function back(fallback) {
    if (hpos > 0) history.back();
    else if (fallback) fallback();
  }

  function go(name, arg) {
    if ((name === 'takelaka' || name === 'hiraho') && SF.auth && SF.auth.canWrite && !SF.auth.canWrite()) name = 'hira';
    remember(name, arg);
    if (current && views[current] && views[current].hide) views[current].hide();
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    $$('nav.bottom a').forEach(a => a.classList.toggle('on', a.dataset.v === name || (name === 'ex' && a.dataset.v === SF.ui.lastTab)));
    if (name !== 'ex') SF.ui.lastTab = name;
    current = name;
    const v = views[name];
    if (v) { if (!v._init) { v._init = true; v.init && v.init($('#v-' + name)); } v.show && v.show(arg); }
    window.scrollTo(0, 0);
  }

  /** tells whether the app is saved on this device for use without internet */
  async function offlineStatus(box) {
    if (!box) return;
    try {
      const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null;
      const keys = window.caches ? await caches.keys() : [];
      let n = 0, page = false;
      for (const k of keys) { const c = await caches.open(k); n += (await c.keys()).length; page = page || !!(await c.match('./index.html', { ignoreSearch: true })); }
      const ok = !!(reg && reg.active && navigator.serviceWorker.controller && page);
      box.textContent = ok ? `✅ Vonona hampiasaina tsy misy internet (rakitra ${n} voatahiry · ${keys.join(', ')})`
        : `⚠️ Mbola tsy voatahiry tanteraka ho an'ny offline. Sokafy indray mandeha misy internet, andraso kely, hidio dia sokafy indray.`;
    } catch (e) { box.textContent = '⚠️ Tsy fantatra ny toetry ny offline amin\'ity navigateur ity.'; }
  }
  function settingsDialog() {
    const u = SF.auth && SF.auth.user();
    modal(`<h3>⚙️ Fikirana</h3>
      ${u ? `<div class="row" style="margin-bottom:10px"><span class="pill">👤 <b>${esc(u.name)}</b>&nbsp;· ${esc(u.id)} · ${esc(u.role)}</span>
        <div class="grow"></div><a class="btn small" href="../mpikambana.html">🏠 ZA SPaFi</a></div>` : ''}
      <div class="row" style="flex-direction:column;align-items:stretch;gap:12px">
        <label class="f">Ny feonao
          <select id="st-voice">
            <option value="high">Vehivavy / ankizy (Soprano, Alto)</option>
            <option value="low">Lehilahy (Ténor, Basse) — octave ambany</option>
          </select></label>
        <label class="row"><input type="checkbox" id="st-oct"> Ekena na amin'ny octave inona na inona (tsara ho an'ny vao manomboka)</label>
        <label class="f">Fandeferana (cents): <b id="st-tolv"></b>
          <input type="range" id="st-tol" min="20" max="90" step="5"></label>
        <label class="row"><input type="checkbox" id="st-retry"> Avela hamerina in-3 raha diso</label>
        <label class="f">Fahatsapan'ny mikrô (ambany = mahatsapa feo malefaka kokoa)
          <input type="range" id="st-sens" min="0.003" max="0.04" step="0.001"></label>
        <label class="f">Feon'ny zavamaneno
          <select id="st-inst"><option value="piano">Piano</option><option value="organ">Orgue</option><option value="voice">Feon'olona (amboarampeo)</option></select></label>
        <label class="f">Fanitsiana fahatarana mikrô (segondra): <b id="st-latv"></b>
          <input type="range" id="st-lat" min="0" max="0.35" step="0.01"></label>
        <div id="st-off" class="pill" style="white-space:normal">… mijery raha voatahiry ho an'ny offline</div>
        <button class="pri" onclick="SF.ui.closeModal()">Vita</button>
        <button class="small" id="st-reset">Fafao ny fandrosoana rehetra</button>
        <p class="muted" style="text-align:center;font-size:13px;margin:4px 0 0">Namboarin'i Aroo Falinirina ho an'ny ZA SPaFi Toliara</p>
      </div>`, sh => {
      const bind = (id, k, conv, show) => {
        const el = $(id, sh);
        if (el.type === 'checkbox') { el.checked = !!S[k]; el.onchange = () => settings.set(k, el.checked); }
        else {
          el.value = S[k];
          const upd = () => { settings.set(k, conv ? conv(el.value) : el.value); if (show) $(show, sh).textContent = el.value; };
          el.oninput = upd; if (show) $(show, sh).textContent = el.value;
        }
      };
      bind('#st-voice', 'voice'); bind('#st-oct', 'octFree'); bind('#st-retry', 'retry');
      bind('#st-tol', 'tol', Number, '#st-tolv'); bind('#st-sens', 'sens', Number);
      bind('#st-inst', 'inst'); bind('#st-lat', 'latency', Number, '#st-latv');
      offlineStatus($('#st-off', sh));
      $('#st-reset', sh).onclick = () => { if (confirm('Hofafana tokoa ve ny fandrosoana?')) { store.set(pkey(), {}); toast('Voafafa'); } };
    });
  }

  SF.store = store; SF.settings = settings; SF.progress = progress;
  SF.ui = { $, $$, esc, toast, modal, closeModal, stars, keyOptions, needMic, register, go, back, settingsDialog, lastTab: 'lesona' };

  window.addEventListener('DOMContentLoaded', () => {
    $$('nav.bottom a').forEach(a => a.onclick = e => { e.preventDefault(); SF.audio.ensure(); go(a.dataset.v); });
    $('#btn-settings').onclick = settingsDialog;
    $('#btn-help').onclick = () => go('help');
    $('#btn-tuner').onclick = () => { SF.audio.ensure(); go('tuner'); };
    SF.auth.start(() => go('lesona'));
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      const hadSW = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => { });
      // a new version was installed in the background
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadSW) toast('Nohavaozina ny app. Hidio dia sokafy indray raha hampiasa ny kinova vaovao.', 5000);
      });
      navigator.serviceWorker.addEventListener('message', ev => {
        if (ev.data && ev.data.type === 'updated') toast('Misy fanavaozana ny app: hidio dia sokafy indray.', 6000);
      });
      // ask the phone not to delete the saved app and songs when space is low
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    }
  });
})(window.SF);
