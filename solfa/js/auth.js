/* auth.js — Fianarana Solfa inside the ZA SPaFi site.
 * No separate login: it uses the login of the members' page (same site, same phone).
 *   - localStorage "za_token": the long session made by the members' page (until "Hivoaka")
 *   - localStorage "za_me":    the member's data saved by the members' page (name, commission, rights)
 * Works offline once the member has opened the members' page one time.
 * Writing / sharing songs (Fanoratana, Hirao, publishing in Hira) is for the Vaomiera Hira sy mozika,
 * the Birao and the Mpandrindra (right "solfa" given by the Apps Script). */
window.SF = window.SF || {};
(function (SF) {
  'use strict';
  const TOKEN = 'za_token', ME = 'za_me';
  const MEMBERS = '../mpikambana.html';

  const token = () => { try { return localStorage.getItem(TOKEN) || ''; } catch (e) { return ''; } };
  const me = () => { try { return JSON.parse(localStorage.getItem(ME) || 'null'); } catch (e) { return null; } };

  function enabled() { return true; }

  /** { id, name, role, write } of the member logged in on this phone, or null */
  function user() {
    if (!token()) return null;
    const d = me(), m = (d && d.member) || {};
    const can = m.can || {};
    const write = can.solfa != null ? !!can.solfa : (m.commission === 'Hira sy mozika' || !!m.is_office);
    return { id: m.id || '?', name: m.name || '', role: m.office_role || m.commission || '', write };
  }
  const canWrite = () => { const u = user(); return !!(u && u.write); };

  /** call the ZA SPaFi Apps Script with the member's session */
  async function api(action, extra) {
    const url = (window.SITE_CONFIG || {}).API_URL;
    if (!url) throw new Error('no_api');
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action, token: token() }, extra || {})) });
    if (!r.ok) throw new Error('server');
    return r.json();
  }

  function start(onReady) {
    if (!token()) return showLogin();
    document.body.classList.toggle('can-write', canWrite());
    onReady();
  }

  function logout() { location.href = MEMBERS; }

  function showLogin() {
    const box = document.getElementById('login');
    box.innerHTML = `<div class="login-card">
      <img src="icons/icon-192.png" alt="" width="72" height="72">
      <h2>Fianarana Solfa</h2>
      <p class="muted">ZA SPaFi Toliara — midira aloha amin'ny pejy natokana ho an'ny mpikambana (ID sy PIN).
        Indray mandeha ihany: avy eo dia mandeha na tsy misy internet aza.</p>
      <a class="btn pri" href="${MEMBERS}?next=solfa" style="display:block;text-align:center;width:100%">Hiditra</a>
    </div>`;
    box.classList.add('on');
    document.body.classList.add('locked');
  }

  SF.auth = { start, user, logout, enabled, canWrite, api };
})(window.SF);
