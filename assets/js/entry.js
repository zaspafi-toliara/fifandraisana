/* ==========================================================
   ZA SPaFi Toliara – phone entry app (fampidirana.html)
   For the treasurer, secretaries and the Fitaovana commission.
   - Login once per phone (30 days)
   - Scan member cards / material labels (QR)
   - Every entry is saved on the phone first (queue) and sent when online
   Test mode (no API_URL): data/sample-lists.json, login ZA-003 / PIN 1234
   ========================================================== */
(function () {
  "use strict";

  const K = { token: "za_dev_token", lists: "za_lists", queue: "za_queue", failed: "za_failed" };
  const store = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  // one login for the whole site: the members' page (key "za_token") and this app share it
  const SHARED = "za_token";
  function sharedToken() { try { return localStorage.getItem(SHARED); } catch (e) { return null; } }
  let token = store.get(K.token, null) || sharedToken();
  if (token) store.set(K.token, token);
  let lists = store.get(K.lists, null);
  let queue = store.get(K.queue, []);
  let failed = store.get(K.failed, []);
  let view = { name: "home" };
  let syncing = false;
  let flash = "";            // short confirmation message
  let loginMsg = "", serverDetail = "";
  let infoErr = "";          // error on the member details form
  let search = "";
  let scanner = null;        // Html5Qrcode instance
  let attendance = null;     // { items: [{ id, time, op_id }] } while in attendance mode
  let newPhoto = null;       // { id, data } photo taken but not yet saved
  let tkg = { member: "", pending: [] };   // tickets being given to a member (Tapakila)
  const tkNo = v => { const m = String(v || "").trim().toUpperCase().replace(/^ZAT-?/, "").match(/^0*(\d{1,5})$/); return m && +m[1] ? ("000" + +m[1]).slice(-Math.max(4, String(+m[1]).length)) : ""; };

  // local date and time of the phone (Madagascar time)
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now() + "-" + Math.random().toString(16).slice(2));
  const Z = () => window.ZA;
  const CFG = () => window.SITE_CONFIG || {};

  /* ---------- server ---------- */
  async function api(action, extra) {
    const body = Object.assign({ action, token }, extra || {});
    if (CFG().API_URL) {
      const res = await fetch(CFG().API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
      return res.json();
    }
    // test mode
    if (action === "login") return (body.identifier.trim().toUpperCase() === "ZA-003" && body.pin === "1234") ? { ok: true, token: "demo" } : { ok: false, error: "bad_credentials" };
    if (action === "staff_lists") return JSON.parse(await Z().fetchText("data/sample-lists.json", "lists"));
    if (action === "add_member" && String(body.phone || "").replace(/\D/g, "").endsWith("340000000")) return { ok: false, error: "exists", id: "ZA-002", name: "Rasoa Mialy" };   // test: number already used
    if (action === "add_member") return { ok: true, id: "ZA-0" + (10 + Math.floor(Math.random() * 89)), pin: String(1000 + Math.floor(Math.random() * 9000)), name: body.name };
    if (action === "notify_materials") return { ok: true, sent: body.material_ids.length ? 1 : new Set(lists.materials.filter(x => x.holder_id).map(x => x.holder_id)).size };
    if (action === "sync") return { ok: true, results: body.ops.map(o => ({ op_id: o.op_id, ok: true })) };
    return { ok: true };
  }

  async function refreshLists() {
    const r = await api("staff_lists");
    if (r.ok) { r.fetched = new Date().toISOString(); lists = r; store.set(K.lists, lists); reapplyQueue(); }
    else if (r.error === "session_expired") logout("m.session_expired");
    else if (r.error === "forbidden") notStaff();
    return r.ok;
  }

  async function sync() {
    if (syncing || !queue.length || !navigator.onLine) return;
    syncing = true; renderStatus();
    try {
      const batch = queue.slice(0, 100);
      const r = await api("sync", { ops: batch.map(({ op_id, type, data }) => ({ op_id, type, data })) });
      if (r.ok) {
        const byId = {}; r.results.forEach(x => { byId[x.op_id] = x; });
        const sent = new Set();
        batch.forEach(op => {
          const res = byId[op.op_id];
          if (!res) return;
          sent.add(op.op_id);
          if (!res.ok) failed.push({ label: op.label, error: res.error, at: op.at });
        });
        queue = queue.filter(op => !sent.has(op.op_id));
        store.set(K.queue, queue); store.set(K.failed, failed);
        await refreshLists();
      } else if (r.error === "session_expired") { logout("m.session_expired"); }
    } catch (e) { /* offline or server unreachable: keep the queue */ }
    syncing = false;
    if (view.name === "home" || view.name === "donations") render(); else renderStatus();
  }

  function enqueue(type, data, label) {
    queue.push({ op_id: uid(), type, data, label, at: new Date().toISOString() });
    store.set(K.queue, queue);
    applyLocal(type, data);
    flash = Z().t("e.saved");
    sync();
  }

  /* Updates the cached lists so the screen reflects entries not yet sent */
  function applyLocal(type, d) {
    if (!lists) return;
    const mem = id => lists.members.find(m => m.id === id);
    const mat = id => lists.materials.find(m => m.id === id);
    if (type === "fee" && mem(d.member_id)) mem(d.member_id).paid = Array.from(new Set(mem(d.member_id).paid.concat(d.months)));
    if (type === "loan" && mat(d.material_id)) Object.assign(mat(d.material_id), { holder_id: d.member_id, holder_name: (mem(d.member_id) || {}).name || d.member_id, since: d.date });
    if (type === "return" && mat(d.material_id)) Object.assign(mat(d.material_id), { holder_id: "", holder_name: "", since: "" });
    if (type === "photo" && mem(d.member_id)) mem(d.member_id).photo_data = d.image;
    if (type === "member_info" && mem(d.member_id)) {
      const x = mem(d.member_id);
      const map = { name: "name", phone: "phone", birth: "birth", commission: "commission", category: "category", joined: "joined",
                    gender: "gender", voice: "voice", home: "home", origin: "origin",
                    birao: "birao", office_role: "role", right: "right", status: "status" };
      Object.keys(map).forEach(k => { if (d[k] !== undefined) x[map[k]] = d[k]; });
      if (d.office_role) x.birao = "Eny";
      if (d.birao === "Tsia") x.role = "";
    }
    if ((type === "tickets_assign" || type === "tickets_return") && lists.tickets) {
      (d.numbers || []).map(tkNo).filter(Boolean).forEach(n => {
        let x = lists.tickets.find(y => y.n === n);
        if (type === "tickets_return") { if (x && x.status === "held") x.status = "back"; return; }
        if (x && ["unpaid", "part", "paid"].indexOf(x.status) >= 0 && x.member_id !== d.member_id) return;   // sold: never moved
        if (!x) { x = { n }; lists.tickets.push(x); }
        x.member_id = d.member_id; if (!x.status || x.status === "back") x.status = "held";
      });
    }
    if (type === "tickets_handover") {
      lists.ticket_handovers = (lists.ticket_handovers || []).concat([{ id: d.id, member_id: d.member_id, amount: d.amount, date: d.date, by: lists.me.name, local: true }]);
    }
    if (type === "tickets_handover_cancel" && lists.ticket_handovers) lists.ticket_handovers = lists.ticket_handovers.filter(x => x.id !== d.id);
    if (type === "fee_status" && lists.pending_fees) lists.pending_fees = lists.pending_fees.filter(x => x.id !== d.id);
    if (type === "tx_status" && lists.pending_tx) lists.pending_tx = lists.pending_tx.filter(x => x.id !== d.id);
    if (type === "donation_status" && lists.pending_donations) lists.pending_donations = lists.pending_donations.filter(x => x.key !== d.key);
    store.set(K.lists, lists);
  }
  function reapplyQueue() { queue.forEach(op => applyLocal(op.type, op.data)); }

  async function login(identifier, pin) {
    loginMsg = ""; render();
    try {
      const r = await api("login", { identifier, pin, remember: true });
      if (!r.ok) {
        const known = { not_staff: "e.not_staff", locked: "m.locked", unknown_id: "m.login_unknown", inactive: "m.login_inactive", bad_credentials: "m.login_bad_pin", missing_fields: "m.login_error" };
        if (known[r.error]) loginMsg = known[r.error]; else { loginMsg = "m.server_error"; serverDetail = r.detail || r.error || ""; }
        render(); return;
      }
      token = r.token; store.set(K.token, token);
      try { localStorage.setItem(SHARED, token); } catch (e) { /* ignore */ }
      await refreshLists();
      view = { name: "home" }; history.replaceState({ za: 1, view }, "");
    } catch (e) { loginMsg = "m.error"; }
    render();
  }
  // "Hivoaka" here logs out the whole phone (members' page too); unsent entries stay in the queue
  function logout(msg) {
    if (token && msg === undefined) api("logout").catch(() => {});
    token = null; lists = null; store.del(K.token); store.del(K.lists);
    try { localStorage.removeItem(SHARED); localStorage.removeItem("za_me"); } catch (e) { /* ignore */ }
    loginMsg = msg || ""; render();
  }
  // logged in as a member without the right to enter data: leave only this app
  function notStaff() {
    token = null; lists = null; store.del(K.token); store.del(K.lists);
    loginMsg = "e.not_staff"; noAuto = true; render();
  }
  let noAuto = false;          // do not reuse the members' login again after "not staff"
  let autoLoading = false, autoTried = false;

  /* ---------- navigation with the phone "back" button ----------
     Each screen is an entry in the browser history, so "back" returns to
     the previous screen (or closes the camera) instead of leaving the app. */
  let scanState = false;           // the camera screen is in the history
  function nav(v) {
    if (scanState) { scanState = false; history.replaceState({ za: 1, view: v }, ""); }
    else history.pushState({ za: 1, view: v }, "");
    view = v; search = ""; render();
  }
  function goBack() {
    if (history.state && history.state.za && view.name !== "home") history.back();
    else { view = { name: "home" }; render(); }
  }
  window.addEventListener("popstate", e => {
    if (scanState) { scanState = false; closeScanner(); return; }
    const box = document.getElementById("scanner");
    if (box && !box.hidden) { closeScanner(); }
    view = (e.state && e.state.view) || { name: "home" };
    if (view.name !== "attendance") attendance = null;
    infoErr = "";
    if (view.name !== "newmember") { newMember = null; nmError = ""; nmDraft = {}; nmBad = ""; }
    render();
  });

  /* ---------- QR scanner ---------- */
  // The scanner library is big (≈370 KB), so it is downloaded only the first
  // time the camera is opened (and kept by the phone afterwards).
  let qrLib = null;
  function loadScannerLib() {
    if (window.Html5Qrcode) return Promise.resolve(true);
    if (!qrLib) qrLib = new Promise(resolve => {
      const s = document.createElement("script");
      s.src = "assets/vendor/html5-qrcode.min.js";
      s.onload = () => resolve(!!window.Html5Qrcode);
      s.onerror = () => { qrLib = null; resolve(false); };
      document.head.appendChild(s);
    });
    return qrLib;
  }
  async function openScanner(onCode, continuous) {
    const box = document.getElementById("scanner");
    box.hidden = false;
    history.pushState({ za: 1, scan: 1, view }, ""); scanState = true;
    document.getElementById("scan-msg").textContent = Z().t("e.scan_hint");
    await loadScannerLib();
    if (box.hidden) return;   // closed while the library was loading
    if (!window.Html5Qrcode) { document.getElementById("scan-msg").textContent = Z().t("e.camera_error"); return; }
    let last = "", lastAt = 0;
    scanner = new Html5Qrcode("reader");
    try {
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 230, height: 230 } }, text => {
        const code = String(text).trim().toUpperCase();
        if (code === last && Date.now() - lastAt < 2500) return;   // same card held in front of the camera
        last = code; lastAt = Date.now();
        if (navigator.vibrate) navigator.vibrate(80);
        if (!continuous) {
          closeScanner();
          onCode(code);
          if (scanState) { scanState = false; history.back(); }   // remove the camera screen from the history
          return;
        }
        onCode(code);
      });
    } catch (e) {
      document.getElementById("scan-msg").textContent = Z().t("e.camera_error");
    }
  }
  async function closeScanner() {
    const box = document.getElementById("scanner");
    if (scanner) { try { await scanner.stop(); scanner.clear(); } catch (e) { /* already stopped */ } scanner = null; }
    if (box) box.hidden = true;
    if (attendance || view.name === "tickets") render();
  }
  function handleCode(code) {
    if (!lists) return;
    if (lists.members.some(m => m.id === code)) { nav({ name: "member", id: code }); return; }
    if (lists.materials.some(m => m.id === code)) { nav({ name: "material", id: code }); return; }
    if (/^ZAT-?\d+$/.test(code) && lists.tickets) {
      const n = tkNo(code), x = lists.tickets.find(y => y.n === n && y.status !== "back");
      const who = x ? (lists.members.find(m => m.id === x.member_id) || { name: x.member_id }).name : "";
      flash = Z().t("tk.scan_info", { n, who: who || Z().t("tk.nobody"), st: Z().t("tk.st_" + (x ? x.status : "free")) });
      render(); return;
    }
    flash = Z().t("e.unknown_code", { code });
    render();
  }

  /* pull down from the top (Android app): send what is waiting and get fresh lists */
  window.ZA_REFRESH = async function () {
    if (!token) { location.reload(); return; }
    try { await sync(); if (navigator.onLine) await refreshLists(); } catch (e) { /* offline */ }
    render();
  };

  /* ---------- rendering ---------- */
  /* redraw, keeping what is being typed (see formSnap in app.js) */
  function render() {
    const root = document.getElementById("entry-app"), Zz = Z();
    if (!root || !Zz || !Zz.formSnap) return renderNow();
    if (Zz.formBusy()) return;
    const snap = Zz.formSnap(root, JSON.stringify(view));
    renderNow();
    Zz.formRestore(root, snap, JSON.stringify(view));
  }
  function renderNow() {
    const root = document.getElementById("entry-app");
    if (!root || !Z()) return;
    if (!token && !noAuto && sharedToken()) { token = sharedToken(); store.set(K.token, token); }
    if (token && !lists) {
      // already logged in on the members' page: no second login, just get the lists
      if (navigator.onLine && !autoLoading && !autoTried) {
        autoLoading = true; autoTried = true;
        refreshLists().catch(() => {}).then(() => { autoLoading = false; render(); });
      }
      const waiting = autoLoading;
      root.innerHTML = `<div class="card center"><p class="muted">${waiting ? Z().t("common.loading") : "📴 " + Z().t("m.offline_first")}</p>
        ${waiting ? "" : `<button class="btn btn--navy" id="e-retry">${Z().t("m.retry")}</button>`}</div>`;
      const rb = root.querySelector("#e-retry");
      if (rb) rb.addEventListener("click", () => { autoTried = false; render(); });
      return;
    }
    if (!token || !lists) { root.innerHTML = loginHTML(); bindLogin(root); return; }
    let body = "";
    if (view.name === "home") body = homeHTML();
    else if (view.name === "member") body = memberHTML(view.id);
    else if (view.name === "material") body = materialHTML(view.id);
    else if (view.name === "money_in" || view.name === "money") body = moneyHTML("in");
    else if (view.name === "money_out") body = moneyHTML("out");
    else if (view.name === "attendance") body = attendanceHTML();
    else if (view.name === "donations") body = donationsHTML();
    else if (view.name === "loans") body = loansHTML();
    else if (view.name === "newmember") body = newMemberHTML();
    else if (view.name === "tickets") body = ticketsHTML();
    root.innerHTML = `<div id="e-status-wrap">${statusHTML()}</div>` + (flash ? `<div class="alert alert--ok flash">${Z().esc(flash)}</div>` : "") + failedHTML() + body;
    flash = "";
    bindStatus(root);
    bind(root);
  }

  /* Updates only the status bar (keeps what is being typed in the forms) */
  function renderStatus() {
    const wrap = document.getElementById("e-status-wrap");
    if (!wrap || !token || !lists) { render(); return; }
    wrap.innerHTML = statusHTML();
    bindStatus(wrap);
  }
  function bindStatus(root) {
    const on = (sel, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener("click", fn));
    on("[data-act=sync]", sync);
    on("[data-act=refresh]", async () => { await refreshLists(); renderStatus(); });
    on("[data-act=logout]", () => logout());
  }

  function loginHTML() {
    const { t } = Z();
    return `
      <div class="card login-card">
        <h2>${t("e.title")}</h2>
        <p class="muted">${t("e.login_intro")}</p>
        ${loginMsg ? `<div class="alert alert--err">${t(loginMsg)}${loginMsg === "m.server_error" && serverDetail ? `<br><small>${Z().esc(serverDetail)}</small>` : ""}</div>` : ""}
        <form class="form" id="e-login" novalidate>
          <div><label for="e-id">${t("m.identifier")}</label><input id="e-id" name="identifier" autocomplete="username" required></div>
          <div><label for="e-pin">${t("m.pin")}</label><input id="e-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></div>
          <button class="btn btn--navy" type="submit">${t("m.login_btn")}</button>
        </form>
        ${!CFG().API_URL ? `<p class="demo-note">Test: ZA-003 / PIN 1234</p>` : ""}
      </div>`;
  }
  function bindLogin(root) {
    const f = root.querySelector("#e-login");
    f.addEventListener("submit", e => { e.preventDefault(); login(f.identifier.value, f.pin.value); });
  }

  function statusHTML() {
    const { t, fmtDate, esc } = Z();
    const online = navigator.onLine;
    const when = lists.fetched ? fmtDate(lists.fetched.slice(0, 10)) + " " + lists.fetched.slice(11, 16) : "";
    return `
      <div class="e-status ${online ? "" : "is-offline"}">
        <div><strong>${esc(lists.me.name)}</strong> · <span>${t(online ? "e.online" : "e.offline")}</span></div>
        <div class="e-status__row">
          <span>${queue.length ? t("e.pending", { n: queue.length }) : t("e.all_sent")}</span>
          ${queue.length && online ? `<button class="btn btn--gold btn--small" data-act="sync" ${syncing ? "disabled" : ""}>${t(syncing ? "e.syncing" : "e.sync")}</button>` : ""}
        </div>
        <div class="e-status__row small"><span>${t("e.lists_date")}: ${when}</span>
          ${online ? `<button class="linkbtn" data-act="refresh">${t("e.refresh")}</button>` : ""}
          <button class="linkbtn" data-act="logout">${t("m.logout")}</button></div>
      </div>`;
  }
  function failedHTML() {
    if (!failed.length) return "";
    const { t, esc } = Z();
    return `<div class="alert alert--err">${failed.map(f => `<div>${t("e.failed")}: ${esc(f.label)} – ${t("err." + f.error) !== "err." + f.error ? t("err." + f.error) : esc(f.error)}</div>`).join("")}
      <button class="btn btn--outline btn--small mt-s" data-act="dismiss">${t("e.dismiss")}</button></div>`;
  }

  function homeHTML() {
    const { t, esc } = Z();
    const can = lists.me.can;
    const q = search.trim().toLowerCase();
    let results = "";
    if (q.length >= 2) {
      const ms = lists.members.filter(m => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q)).slice(0, 8)
        .map(m => `<li><button class="pick" data-go="member" data-id="${esc(m.id)}"><strong>${esc(m.name)}</strong><span>${esc(m.id)} · ${esc(m.commission)}</span></button></li>`);
      const mt = lists.materials.filter(m => m.id.toLowerCase().includes(q) || (m.type + " " + m.desc).toLowerCase().includes(q)).slice(0, 8)
        .map(m => `<li><button class="pick" data-go="material" data-id="${esc(m.id)}"><strong>${esc(m.id)}</strong><span>${esc(m.type)} ${esc(m.size)}</span></button></li>`);
      results = `<ul class="picks">${ms.join("") + mt.join("")}</ul>`;
    }
    const n = (lists.pending_donations || []).length + (lists.pending_tx || []).length + (lists.pending_fees || []).length;
    const scan = can.materials || can.attendance || can.fees || can.cards || can.tickets;
    const outN = lists.materials.filter(x => x.holder_id).length;
    return `
      ${scan ? `<button class="e-big e-big--scan" data-act="scan"><span class="e-ico">▣</span>${t("e.scan")}</button>` : ""}
      <div class="e-search"><input id="e-search" type="search" placeholder="${t("e.search")}" value="${esc(search)}" autocomplete="off">${results}</div>
      <div class="e-grid">
        ${can.tx ? `<button class="e-big e-big--in" data-go="money_in"><span class="e-ico">+ Ar</span>${t("e.money_in")}</button>
          <button class="e-big e-big--out" data-go="money_out"><span class="e-ico">− Ar</span>${t("e.money_out")}</button>` : ""}
        ${can.attendance ? `<button class="e-big" data-go="attendance"><span class="e-ico">✓</span>${t("e.attendance")}</button>` : ""}
        ${can.confirm ? `<button class="e-big" data-go="donations"><span class="e-ico">✔</span>${t("e.confirm_title")}${n ? ` <span class="count">${n}</span>` : ""}</button>` : ""}
        ${can.materials ? `<button class="e-big" data-go="loans"><span class="e-ico">🧰</span>${t("n.loans_title")}${outN ? ` <span class="count">${outN}</span>` : ""}</button>` : ""}
        ${can.members_add ? `<button class="e-big" data-go="newmember"><span class="e-ico">＋</span>${t("e.new_member")}</button>` : ""}
        ${can.cards ? `<a class="e-big" href="karatra.html"><span class="e-ico">▤</span>${t("e.cards")}</a>` : ""}
        ${can.tickets ? `<button class="e-big" data-go="tickets"><span class="e-ico">🎟</span>${t("tk.give_title")}</button>` : ""}
      </div>`;
  }

  function memberHTML(id) {
    const { t, esc, money, fmtDate } = Z();
    const m = lists.members.find(x => x.id === id);
    if (!m) return backHTML();
    const can = lists.me.can;
    const year = lists.year;
    const months = lists.fee_months || [];
    let html = backHTML() + `
      <div class="card e-head"><h2>${esc(m.name)}</h2>
        <div class="member-meta"><span class="chip chip--small">${esc(m.id)}</span><span>${esc(m.commission)}</span>${m.role ? `<span>${esc(m.role)}</span>` : ""}</div></div>`;
    if (can.members_edit) {
      const max = today();
      const ch = Object.assign({ commissions: (window.SITE_CONFIG || {}).COMMISSIONS || [], office_roles: [], rights: [], statuses: [], categories: ["Mpianatra", "Miasa"],
                                 genders: GENDERS, voices: VOICES }, lists.choices || {});
      const self = lists.me && lists.me.id === m.id;
      const pick = (name, opts, cur, emptyLabel, disabled) => {
        const all = opts.indexOf(cur) < 0 && cur ? [cur].concat(opts) : opts;
        return `<select name="${name}" ${disabled ? "disabled" : ""}>${all.map(o => `<option value="${esc(o)}" ${o === (cur || "") ? "selected" : ""}>${esc(o || emptyLabel || "–")}</option>`).join("")}</select>`;
      };
      html += `
        <form class="card form mt" id="f-info" data-id="${esc(m.id)}">
          <h3>${t("e.info_title")}</h3>
          <div><label>${t("m.info_name")}</label><input name="name" maxlength="120" value="${esc(m.name || "")}"></div>
          <div class="row">
            <div><label>${t("m.info_phone")}</label><input name="phone" type="tel" inputmode="tel" value="${esc(m.phone || "")}" placeholder="034 00 000 00"></div>
            <div><label>${t("m.info_birth")}</label><input name="birth" type="date" max="${max}" value="${esc(m.birth || "")}"></div>
          </div>
          <div class="row">
            <div><label>${t("m.info_gender")}</label>${pick("gender", [""].concat(ch.genders), m.gender || "", "–")}</div>
            <div><label>${t("m.info_voice")}</label>${pick("voice", [""].concat(ch.voices), m.voice || "", "–")}</div>
          </div>
          <div class="row">
            <div><label>${t("m.info_home")}</label><input name="home" maxlength="120" value="${esc(m.home || "")}"></div>
            <div><label>${t("m.info_origin")}</label><input name="origin" maxlength="120" value="${esc(m.origin || "")}"></div>
          </div>
          <div><label>${t("m.commission")}</label>${pick("commission", ch.commissions, m.commission)}</div>
          ${can.members_admin ? `
          <fieldset class="admin-box">
            <legend>${t("e.admin_title")}</legend>
            <div class="row">
              <div><label>${t("e.nm_cat")}</label>${pick("category", ch.categories, m.category)}</div>
              <div><label>${t("e.nm_joined")}</label>${joinedPicker(m.joined || "")}</div>
            </div>
            <div class="row">
              <div><label>${t("e.f_birao")}</label>${pick("birao", ["Eny", "Tsia"], m.birao || "Tsia")}</div>
              <div><label>${t("e.f_role")}</label>${pick("office_role", [""].concat(ch.office_roles), m.role || "", "–")}</div>
            </div>
            <div class="row">
              <div><label>${t("e.f_right")}</label>${pick("right", ch.rights, m.right || "Mpikambana", "", self)}</div>
              <div><label>${t("e.f_status")}</label>${pick("status", ch.statuses, m.status || "Mavitrika", "", self)}</div>
            </div>
            ${self ? `<p class="hint">${t("e.admin_self")}</p>` : `<p class="hint">${t("e.admin_hint")}</p>`}
          </fieldset>` : ""}
          ${infoErr ? `<div class="alert alert--err">${t(infoErr)}</div>` : ""}
          <button class="btn btn--navy btn--small" type="submit">${t("e.save")}</button>
        </form>`;
    }
    if (can.cards && window.ZACard) {
      const pending = newPhoto && newPhoto.id === m.id;
      const shown = pending ? Object.assign({}, m, { photo_data: newPhoto.data }) : m;
      html += `
        <div class="card mt photo-box">
          ${window.ZACard.photoHTML(shown, "photo-prev")}
          <div>
            <h3>${t("e.photo")}</h3>
            <p class="hint">${t("e.photo_hint")}</p>
            <label class="btn btn--outline btn--small file-btn">📷 ${t("e.photo_camera")}<input type="file" accept="image/*" capture="environment" class="photo-input" hidden></label>
            <label class="btn btn--outline btn--small file-btn">🖼 ${t("e.photo_gallery")}<input type="file" accept="image/*" class="photo-input" hidden></label>
            ${pending ? `<button class="btn btn--gold btn--small" data-act="photo-save">${t("e.photo_save")}</button>` : ""}
          </div>
        </div>`;
    }
    if (can.fees) {
      const chips = months.map(k => {
        const paid = m.paid.includes(k);
        return `<label class="mchip ${paid ? "is-paid" : ""}"><input type="checkbox" name="month" value="${k}" ${paid ? "disabled checked" : ""}><span>${t("month_short." + Number(k.slice(5)))}<small>${k.slice(2, 4)}</small></span></label>`;
      }).join("");
      const cat = m.category ? " (" + t("cat." + m.category) + ")" : "";
      html += `
        <form class="card form mt" id="f-fee">
          <h3>${t("e.fee_title", { year })}</h3>
          <p class="hint">${t("e.fee_pick")}</p>
          <div class="mchips">${chips}</div>
          <p class="fee-note">${t("e.fee_note", { amount: money(m.fee || 0), cat: esc(cat) })}</p>
          <div><label>${t("e.date")}</label><input name="date" type="date" value="${today()}"></div>
          <p class="fee-total" id="fee-total">${t("e.fee_total", { amount: money(0) })}</p>
          <button class="btn btn--gold" type="submit">${t("e.save")}</button>
        </form>`;
    }
    if (can.attendance) {
      html += `
        <form class="card form mt" id="f-present">
          <h3>${t("e.attendance")}</h3>
          <p class="hint">${t("e.att_auto")}</p>
          <button class="btn btn--navy" type="submit">${t("e.present")}</button>
        </form>`;
    }
    if (can.materials) {
      const held = lists.materials.filter(x => x.holder_id === m.id);
      const free = lists.materials.filter(x => !x.holder_id);
      html += `
        <div class="card mt">
          <h3>${t("e.holds")}</h3>
          <ul class="loans">${held.length ? held.map(x => `<li class="loan"><div><strong>${esc(x.id)}</strong> · ${esc(x.type)} ${esc(x.size)}<div class="muted small">${fmtDate(x.since)}</div></div>
            <button class="btn btn--outline btn--small" data-return="${esc(x.id)}">${t("e.return")}</button></li>`).join("") : `<li class="muted">${t("e.holds_none")}</li>`}</ul>
          <form class="form mt-s" id="f-lend">
            <label>${t("e.lend")}</label>
            <div class="inline">
              <select name="material"><option value="">${t("e.choose_material")}</option>${free.map(x => `<option value="${esc(x.id)}">${esc(x.id)} · ${esc(x.type)} ${esc(x.size)}</option>`).join("")}</select>
              <button class="btn btn--outline btn--small" type="button" data-act="scan-material">${t("e.or_scan")}</button>
            </div>
            <button class="btn btn--navy" type="submit">${t("e.save")}</button>
          </form>
        </div>`;
    }
    return html;
  }

  function materialHTML(id) {
    const { t, esc, fmtDate } = Z();
    const x = lists.materials.find(m => m.id === id);
    if (!x) return backHTML();
    const can = lists.me.can.materials;
    let html = backHTML() + `
      <div class="card e-head"><h2>${esc(x.id)} · ${esc(x.type)}</h2>
        <p class="muted">${esc(x.desc)}${x.size ? " · " + esc(x.size) : ""}</p>
        <p><span class="badge ${x.holder_id ? "badge--in_progress" : "badge--done"}">${x.holder_id ? t("e.held_by", { name: esc(x.holder_name || x.holder_id), date: fmtDate(x.since) }) : t("e.available")}</span></p>
      </div>`;
    if (!can) return html;
    if (x.holder_id) {
      html += `<button class="btn btn--gold e-wide mt" data-return="${esc(x.id)}">${t("e.return")}</button>
        <button class="btn btn--outline e-wide mt-s" data-remind="${esc(x.id)}">📩 ${t("n.remind_one", { name: esc(x.holder_name || x.holder_id) })}</button>
        ${remindMsg[x.id] ? `<p class="center small">${remindMsg[x.id]}</p>` : ""}`;
    } else {
      html += `
        <form class="card form mt" id="f-lend-to">
          <label>${t("e.lend_to")}</label>
          <div class="inline">
            <select name="member"><option value="">${t("e.choose_member")}</option>${lists.members.map(m => `<option value="${esc(m.id)}">${esc(m.name)} (${esc(m.id)})</option>`).join("")}</select>
            <button class="btn btn--outline btn--small" type="button" data-act="scan-member">${t("e.or_scan")}</button>
          </div>
          <div><label>${t("e.date")}</label><input name="date" type="date" value="${today()}"></div>
          <button class="btn btn--navy" type="submit">${t("e.save")}</button>
        </form>`;
    }
    return html;
  }

  // Income and expense are two separate screens (no switch to flip by mistake)
  function moneyHTML(kind) {
    const { t, esc, money } = Z();
    const ws = lists.wallets || [];
    const out = kind === "out";
    return backHTML() + `
      <form class="card form money-form money-form--${kind}" id="f-money" data-kind="${kind}">
        <h3 class="money-form__title">${out ? "− " : "+ "}${t(out ? "e.money_out" : "e.money_in")}</h3>
        <div><label>${t("e.amount")}</label><input name="amount" inputmode="numeric" required></div>
        <div><label>${t("e.reason")}</label><input name="reason" required></div>
        ${ws.length ? `<div><label>${t("w.which")}</label>
          <select name="wallet"><option value="">${t("w.shared")}</option>
            ${ws.map(w => `<option value="${esc(w.id)}">${esc(w.name)} · ${money(w.balance || 0)}</option>`).join("")}</select>
          <p class="hint">${t("w.which_hint")}</p><div id="w-warn"></div></div>` : ""}
        <div class="row">
          <div><label>${t("e.category")}</label><input name="category"></div>
          <div><label>${t("e.date")}</label><input name="date" type="date" value="${today()}"></div>
        </div>
        <p class="hint">${t("e.money_note")}</p>
        ${lists.me.can.tx_direct ? "" : `<p class="alert alert--ok small">${t("e.money_pending_note")}</p>`}
        <button class="btn ${out ? "btn--out" : "btn--in"}" type="submit">${t(out ? "e.save_out" : "e.save_in")}</button>
      </form>`;
  }

  function attendanceHTML() {
    const { t, esc, fmtDate } = Z();
    if (!attendance) attendance = { items: [] };
    const nameOf = id => (lists.members.find(m => m.id === id) || { name: id }).name;
    const ids = attendance.items.map(x => x.id);
    return backHTML() + `
      <div class="card form">
        <h3>${t("e.attendance")} · ${fmtDate(today())}</h3>
        <p class="hint">${t("e.att_auto")}</p>
        <button class="btn btn--navy" data-act="att-scan">▣ ${t("e.att_start")}</button>
        <h3 class="mt-s">${t("e.att_list", { n: attendance.items.length })}</h3>
        <ul class="att-list">${attendance.items.map(x => `<li><span><strong>${esc(x.time)}</strong> · ${esc(nameOf(x.id))} <span class="muted small">${esc(x.id)}</span></span>
          <button class="linkbtn" data-unatt="${esc(x.op_id)}">✕</button></li>`).join("")}</ul>
        <div class="inline"><select id="att-add"><option value="">${t("e.choose_member")}</option>${lists.members.filter(m => !ids.includes(m.id)).map(m => `<option value="${esc(m.id)}">${esc(m.name)}</option>`).join("")}</select></div>
        <button class="btn btn--gold mt-s" data-act="att-save">${t("e.att_save")}</button>
      </div>`;
  }

  /* One arrival = one entry saved immediately on the phone, with the time of the scan */
  function addArrival(id) {
    const m = lists.members.find(x => x.id === id);
    const item = { op_id: uid(), id, time: nowTime() };
    queue.push({ op_id: item.op_id, type: "attendance", data: { member_id: id, date: today(), time: item.time },
                 label: `${m ? m.name : id}: ${item.time}`, at: new Date().toISOString() });
    store.set(K.queue, queue);
    if (attendance) attendance.items.unshift(item);
    return item;
  }

  function donationsHTML() {
    const { t, esc, money, fmtDate } = Z();
    const list = lists.pending_donations || [];
    const txs = lists.pending_tx || [];
    const fees = lists.pending_fees || [];
    return backHTML() + `
      <h3>${t("e.fees_to_confirm")}</h3>
      ${fees.length ? fees.map(x => `
        <div class="card mt-s don">
          <div class="don__top"><strong class="amt-in">+ ${money(x.amount)}</strong><span class="muted">${fmtDate(x.date)}</span></div>
          <div><strong>${esc(x.member_name)}</strong> <span class="muted small">${esc(x.member_id)}</span></div>
          <div class="small">${x.months.map(k => t("month_short." + Number(k.slice(5))) + " " + k.slice(0, 4)).join(", ")}</div>
          <div class="muted small">${t("e.tx_by", { name: esc(x.by) })}</div>
          <div class="inline mt-s">
            <button class="btn btn--gold btn--small" data-fees="${esc(x.id)}" data-status="Voamarina">${t("e.tx_confirm")}</button>
            <button class="btn btn--outline btn--small" data-fees="${esc(x.id)}" data-status="Nolavina">${t("e.tx_reject")}</button>
          </div>
        </div>`).join("") : `<p class="muted">${t("e.none_confirm")}</p>`}
      <h3 class="mt">${t("e.tx_to_confirm")}</h3>
      ${txs.length ? txs.map(x => `
        <div class="card mt-s don">
          <div class="don__top"><strong class="${x.kind === "in" ? "amt-in" : "amt-out"}">${x.kind === "in" ? "+" : "−"} ${money(x.amount)}</strong><span class="muted">${fmtDate(x.date)}</span></div>
          <div>${esc(x.reason)}${x.category ? ` <span class="muted small">· ${esc(x.category)}</span>` : ""}</div>
          <div class="muted small">${t("e.tx_by", { name: esc(x.by) })}</div>
          <div class="inline mt-s">
            <button class="btn btn--gold btn--small" data-txs="${esc(x.id)}" data-status="Voamarina">${t("e.tx_confirm")}</button>
            <button class="btn btn--outline btn--small" data-txs="${esc(x.id)}" data-status="Nolavina">${t("e.tx_reject")}</button>
          </div>
        </div>`).join("") : `<p class="muted">${t("e.none_confirm")}</p>`}
      <h3 class="mt">${t("e.donations_title")}</h3>
      <p class="hint">${t("e.don_check")}</p>
      ${list.length ? list.map(d => `
        <div class="card mt-s don">
          <div class="don__top"><strong>${money(d.amount)}</strong><span class="muted">${fmtDate(d.date)}</span></div>
          <div>${esc(d.name)} · ${esc(d.phone)}</div>
          <div class="muted small">${esc(d.operator)} · ${t("e.ref")} <strong>${esc(d.reference)}</strong>${d.show_name ? "" : " · " + t("form.visibility_hide")}</div>
          ${d.message ? `<div class="small">“${esc(d.message)}”</div>` : ""}
          <div class="inline mt-s">
            <button class="btn btn--gold btn--small" data-don="${esc(d.key)}" data-status="Voamarina">${t("e.don_confirm")}</button>
            <button class="btn btn--outline btn--small" data-don="${esc(d.key)}" data-status="Nolavina">${t("e.don_reject")}</button>
          </div>
        </div>`).join("") : `<p class="muted">${t("e.don_none")}</p>`}`;
  }

  /* Materials still held by members, with SMS reminders (needs internet) */
  const remindMsg = {};      // key (material id / member id / "all") -> short status text
  function loansHTML() {
    const { t, esc, fmtDate } = Z();
    const out = lists.materials.filter(x => x.holder_id);
    const by = {};
    out.forEach(x => { (by[x.holder_id] = by[x.holder_id] || []).push(x); });
    const ids = Object.keys(by);
    return backHTML() + `
      <div class="card">
        <h3>${t("n.loans_title")}</h3>
        <p class="hint">${t("n.loans_hint")}</p>
        ${out.length ? `<button class="btn btn--gold e-wide" data-remind-all>📨 ${t("n.remind_all", { n: ids.length })}</button>
          ${remindMsg.all ? `<p class="center small">${remindMsg.all}</p>` : ""}` : `<p class="muted">${t("e.holds_none")}</p>`}
      </div>
      ${ids.map(id => `
        <div class="card mt-s">
          <div class="loan-head"><strong>${esc(by[id][0].holder_name || id)}</strong> <span class="muted small">${esc(id)}</span></div>
          <ul class="loans">${by[id].map(x => `<li class="loan"><div><strong>${esc(x.id)}</strong> · ${esc(x.type)} ${esc(x.size)}
            <div class="muted small">${esc(x.desc)} · ${fmtDate(x.since)}</div></div>
            <button class="btn btn--outline btn--small" data-remind="${esc(x.id)}">📩</button></li>`).join("")}</ul>
          <button class="btn btn--outline btn--small mt-s" data-remind-member="${esc(id)}">📩 ${t("n.remind_member")}</button>
          ${remindMsg[id] ? `<span class="small"> ${remindMsg[id]}</span>` : ""}
          ${by[id].map(x => remindMsg[x.id] ? `<div class="small">${esc(x.id)}: ${remindMsg[x.id]}</div>` : "").join("")}
        </div>`).join("")}`;
  }
  async function remind(key, materialIds) {
    const t = Z().t;
    if (!navigator.onLine) { remindMsg[key] = "⚠ " + t("n.need_online"); render(); return; }
    remindMsg[key] = t("n.sending"); render();
    try {
      const r = await api("notify_materials", { material_ids: materialIds });
      remindMsg[key] = r.ok ? "✓ " + t("n.sent", { n: r.sent }) + (r.pushed ? " · " + t("n.app_sent", { n: r.pushed }) : "") : "⚠ " + t("n.error");
      if (!r.ok && r.error === "session_expired") return logout("m.session_expired");
    } catch (e) { remindMsg[key] = "⚠ " + t("n.error"); }
    render();
  }

  /* Register a new member (Birao, Mpandrindra) – online only, shows the new ID and PIN */
  let newMember = null;      // { id, pin, name } after success
  let nmError = "";
  let nmDraft = {};          // what was typed, kept when the server refuses (error, phone already used)
  let nmBad = "";            // name of the field to correct (highlighted and focused)
  function newMemberHTML() {
    const { t, esc } = Z();
    if (newMember) {
      const url = location.href.replace(/fampidirana\.html.*$/, "mpikambana.html");
      const msg = newMember.text || t("e.nm_msg", { url, id: newMember.id, pin: newMember.pin });
      return backHTML() + `
        <div class="card nm-ok">
          <div class="invite-ok__ico">✓</div>
          <h3>${t("e.nm_ok")}</h3>
          <p><strong>${esc(newMember.name)}</strong></p>
          <div class="nm-codes">
            <div><span>ID</span><strong>${esc(newMember.id)}</strong></div>
            <div><span>PIN</span><strong>${esc(newMember.pin)}</strong></div>
          </div>
          ${newMember.sms === "sent" ? `<div class="alert alert--ok">${t("e.nm_sms_sent", { phone: esc(newMember.phone) })}</div>`
            : newMember.sms === "failed" ? `<div class="alert alert--err">${t("e.nm_sms_failed")}</div>` : ""}
          <p class="hint">${t("e.nm_give")}</p>
          <p class="sms-preview small" id="nm-msg">${esc(msg)}</p>
          <div class="inline">
            <button class="btn btn--gold btn--small" data-nm-copy>${t("e.nm_copy_msg")}</button>
            <button class="btn btn--outline btn--small" data-nm-again>${t("e.nm_another")}</button>
          </div>
        </div>`;
    }
    const comms = (window.SITE_CONFIG || {}).COMMISSIONS || [];
    const d = nmDraft, val = k => esc(d[k] || ""), bad = k => (nmBad === k ? ' class="is-invalid"' : "");
    const chk = c => (d.category === c ? " checked" : "");
    const errAt = k => (nmError && nmBad === k ? `<div class="alert alert--err">${nmError}</div>` : "");
    return backHTML() + `
      <form class="card form" id="f-nm">
        <h3>${t("e.new_member")}</h3>
        <div><label>${t("form.name")} <span class="req">*</span></label><input name="name" required maxlength="120" value="${val("name")}"${bad("name")}>${errAt("name")}</div>
        <div class="row">
          <div><label>${t("inv.phone")}</label><input name="phone" type="tel" placeholder="034 00 000 00" value="${val("phone")}"${bad("phone")}></div>
          <div><label>${t("e.nm_birth")}</label><input name="birth" type="date" value="${val("birth")}"></div>
        </div>
        ${errAt("phone")}
        <div><label>${t("m.commission")} <span class="req">*</span></label>
          <select name="commission" required${bad("commission")}><option value="">…</option>${comms.map(c => `<option${d.commission === c ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>${errAt("commission")}</div>
        <fieldset${bad("category")}><legend>${t("e.nm_cat")} <span class="req">*</span></legend>
          <label class="choice"><input type="radio" name="category" value="Mpianatra"${chk("Mpianatra")}> Mpianatra</label>
          <label class="choice"><input type="radio" name="category" value="Miasa"${chk("Miasa")}> Miasa</label>
          ${errAt("category")}
        </fieldset>
        <div><label>${t("e.nm_joined")}</label>${joinedPicker(d.joined !== undefined ? d.joined : today())}</div>
        <details class="nm-more"${d.gender || d.voice || d.home || d.origin ? " open" : ""}><summary>${t("e.nm_more")}</summary>
          <div class="row">
            <div><label>${t("m.info_gender")}</label><select name="gender"><option value="">–</option>${GENDERS.map(o => `<option${d.gender === o ? " selected" : ""}>${o}</option>`).join("")}</select></div>
            <div><label>${t("m.info_voice")}</label><select name="voice"><option value="">–</option>${VOICES.map(o => `<option${d.voice === o ? " selected" : ""}>${o}</option>`).join("")}</select></div>
          </div>
          <div><label>${t("m.info_home")}</label><input name="home" maxlength="120" value="${val("home")}"></div>
          <div><label>${t("m.info_origin")}</label><input name="origin" maxlength="120" value="${val("origin")}"></div>
        </details>
        ${nmError && !nmBad ? `<div class="alert alert--err">${nmError}</div>` : ""}
        <button class="btn btn--gold" type="submit">${t("e.nm_save")}</button>
      </form>`;
  }
  async function saveNewMember(f) {
    const { t, esc } = Z();
    const v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    const cat = (f.querySelector("input[name=category]:checked") || {}).value || "";
    nmError = ""; nmBad = "";
    nmDraft = { name: v("name"), phone: v("phone"), birth: v("birth"), commission: v("commission"), category: cat, joined: v("joined"),
                gender: v("gender"), voice: v("voice"), home: v("home"), origin: v("origin") };
    if (!v("name") || !v("commission") || !cat) {
      nmBad = !v("name") ? "name" : !v("commission") ? "commission" : "category";
      nmError = t("err.missing_fields"); render(); return;
    }
    if (v("joined") && (!/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v("joined")) || v("joined") > today().slice(0, v("joined").length) || v("joined") < "1950")) {
      nmError = t("err.bad_date"); render(); return; }
    if (!navigator.onLine) { nmError = t("n.need_online"); render(); return; }
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = t("common.loading");
    try {
      const site = location.href.replace(/[?#].*$/, "").replace(/[^/]*$/, "");
      const r = await api("add_member", { name: v("name"), phone: v("phone"), birth: v("birth"), commission: v("commission"), category: cat, joined: v("joined"),
                                          gender: v("gender"), voice: v("voice"), home: v("home"), origin: v("origin"), site });
      if (r.ok) { newMember = { id: r.id, pin: r.pin, name: r.name, sms: r.sms || "none", phone: v("phone"), text: r.text || "" }; nmDraft = {}; refreshLists().catch(() => {}); }
      else if (r.error === "session_expired") return logout("m.session_expired");
      else if (r.error === "exists") { nmBad = "phone"; nmError = t("err.exists", { name: esc(r.name), id: esc(r.id) }); }
      else if (r.error === "bad_phone") { nmBad = "phone"; nmError = t("err.bad_phone"); }
      else nmError = t("err." + r.error) !== "err." + r.error ? t("err." + r.error) : t("m.error");
    } catch (e) { nmError = t("m.error"); }
    render();
  }

  /* ---------- Tapakila: give tickets to a member ----------
     Scan the member's card, then every ticket he/she takes (or type "1-20, 25").
     Saved as one entry "tickets_assign" (sent when online). Unsold tickets can be taken back. */
  function tkParse(text) {
    const out = [];
    String(text || "").split(/[,;\s]+/).forEach(part => {
      const m = part.match(/^(\d{1,5})-(\d{1,5})$/);
      if (m) { const a = +m[1], b = +m[2]; if (a > 0 && b >= a && b - a < 500) for (let i = a; i <= b; i++) out.push(tkNo(i)); }
      else if (tkNo(part)) out.push(tkNo(part));
    });
    return out;
  }
  function tkInfo(n) {
    const x = (lists.tickets || []).find(y => y.n === n);
    if (!x || x.status === "back") return { free: true };
    const sold = ["unpaid", "part", "paid"].indexOf(x.status) >= 0;
    const name = (lists.members.find(m => m.id === x.member_id) || { name: x.member_id }).name;
    return { member_id: x.member_id, name, sold, status: x.status };
  }
  function tkAdd(nums) {
    const { t } = Z();
    let added = 0, warn = "";
    nums.forEach(n => {
      if (tkg.pending.indexOf(n) >= 0) return;
      const i = tkInfo(n);
      if (i.member_id === tkg.member) { warn = t("tk.already_his", { n }); return; }
      if (i.sold) { warn = t("tk.sold_other", { n, name: i.name }); return; }
      tkg.pending.push(n); added++;
    });
    tkg.pending.sort();
    return { added, warn };
  }
  /* money of the tickets: collected by the seller (voaloa), handed over to the treasurer (natolotra), still with the seller */
  function tkMoney(id) {
    const paid = (lists.tickets || []).filter(x => x.member_id === id && x.status !== "back").reduce((a, x) => a + (Number(x.paid) || 0), 0);
    const hand = (lists.ticket_handovers || []).filter(x => x.member_id === id);
    const handed = hand.reduce((a, x) => a + (Number(x.amount) || 0), 0);
    return { paid, handed, rest: Math.max(0, paid - handed), hand };
  }
  function tkMoneyHTML(m) {
    const { t, esc, money } = Z();
    const x = tkMoney(m.id);
    return `<div class="tk-money mt">
        <h4>💰 ${t("tk.money_title")}</h4>
        <div class="tk-money__row"><span>${t("tk.m_paid")}<strong>${money(x.paid)}</strong></span><span>${t("tk.m_handed")}<strong>${money(x.handed)}</strong></span>
          <span class="${x.rest ? "is-due" : ""}">${t("tk.m_rest")}<strong>${money(x.rest)}</strong></span></div>
        <form class="inline" id="tk-hand"><input name="amount" inputmode="numeric" value="${x.rest || ""}" placeholder="0" aria-label="${t("tk.hand_amount")}">
          <button class="btn btn--gold btn--small" type="submit">${t("tk.hand_save")}</button></form>
        <p class="hint">${t(lists.me.can.tx_direct ? "tk.hand_hint" : "tk.hand_hint_pending")}</p>
        ${x.hand.length ? `<ul class="tk-chips">${x.hand.map(h => `<li><span>${esc(fmtShort(h.date))} · <strong>${money(h.amount)}</strong> <small class="muted">${esc(h.by || "")}</small></span><button class="linkbtn" data-tk-unhand="${esc(h.id)}" title="${t("tk.hand_cancel")}">✕</button></li>`).join("")}</ul>` : ""}
      </div>`;
  }
  function fmtShort(iso) { return iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : ""; }
  function ticketsHTML() {
    const { t, esc } = Z();
    const m = lists.members.find(x => x.id === tkg.member);
    const his = m ? (lists.tickets || []).filter(x => x.member_id === m.id && x.status !== "back").sort((a, b) => a.n < b.n ? -1 : 1) : [];
    return backHTML() + `
      <div class="card form tk-give">
        <h3>🎟 ${t("tk.give_title")}</h3>
        <p class="hint">${t("tk.give_hint")}</p>
        <button class="btn btn--navy" data-act="tk-scan">▣ ${t("tk.give_scan")}</button>
        <div><label>${t("m.col_member")}</label><select id="tk-member"><option value="">${t("e.choose_member")}</option>${lists.members.map(x => `<option value="${esc(x.id)}"${x.id === tkg.member ? " selected" : ""}>${esc(x.name)} (${esc(x.id)})</option>`).join("")}</select></div>
        ${m ? `
          <div class="inline"><input id="tk-range" inputmode="numeric" placeholder="${t("tk.range_ph")}"><button class="btn btn--outline btn--small" data-act="tk-range">${t("tk.add")}</button></div>
          <h4 class="mt-s">${t("tk.to_give", { n: tkg.pending.length, name: esc(m.name) })}</h4>
          ${tkg.pending.length ? `<ul class="tk-chips">${tkg.pending.map(n => { const i = tkInfo(n);
              return `<li><span>N° ${esc(n)}${i.member_id ? ` <small class="muted">(${t("tk.from", { name: esc(i.name) })})</small>` : ""}</span><button class="linkbtn" data-tk-unpend="${esc(n)}">✕</button></li>`; }).join("")}</ul>
            <button class="btn btn--gold" data-act="tk-save">${t("tk.give_save", { n: tkg.pending.length })}</button>` : `<p class="muted small">${t("tk.none_yet")}</p>`}
          ${tkMoneyHTML(m)}
          <h4 class="mt">${t("tk.his", { n: his.length })}</h4>
          ${his.length ? `<ul class="tk-chips">${his.map(x => `<li><span>N° ${esc(x.n)} <small class="tk-st tk-st--${esc(x.status)}">${t("tk.st_" + x.status)}</small></span>${x.status === "held" ? `<button class="linkbtn" data-tk-return="${esc(x.n)}" title="${t("tk.return")}">↩</button>` : ""}</li>`).join("")}</ul>
            <p class="hint">${t("tk.return_hint")}</p>` : ""}` : ""}
        <p class="mt"><a class="linkbtn" href="tapakila.html">📄 ${t("tk.report_link")}</a></p>
      </div>`;
  }

  /* "Daty niditra": year only, month and year, or the exact date (old members often remember only the year) */
  const GENDERS = ["Lahy", "Vavy"], VOICES = ["Voalohany", "Faharoa", "Fahatelo", "Beso"];
  function joinedPicker(v) {
    const { t, esc } = Z();
    v = String(v || "");
    const kind = /^\d{4}$/.test(v) ? "y" : /^\d{4}-\d{2}$/.test(v) ? "m" : "d";
    const yNow = new Date().getFullYear();
    const input = kind === "y" ? `<input name="joined" type="number" inputmode="numeric" min="1950" max="${yNow}" placeholder="${yNow}" value="${esc(v)}">`
      : kind === "m" ? `<input name="joined" type="month" max="${today().slice(0, 7)}" value="${esc(v)}">`
      : `<input name="joined" type="date" max="${today()}" value="${esc(v)}">`;
    return `<div class="joined-pick"><select data-jp aria-label="${t("e.jp_kind")}">
      <option value="y"${kind === "y" ? " selected" : ""}>${t("e.jp_year")}</option>
      <option value="m"${kind === "m" ? " selected" : ""}>${t("e.jp_month")}</option>
      <option value="d"${kind === "d" ? " selected" : ""}>${t("e.jp_day")}</option></select>${input}</div>`;
  }
  function bindJoinedPickers(root) {
    root.querySelectorAll("[data-jp]").forEach(sel => sel.addEventListener("change", () => {
      const box = sel.parentNode, old = box.querySelector("input[name=joined]"), v = old.value || "";
      const y = (v.match(/^\d{4}/) || [""])[0], ym = (v.match(/^\d{4}-\d{2}/) || [""])[0];
      const tmp = document.createElement("div");
      tmp.innerHTML = joinedPicker(sel.value === "y" ? y || String(new Date().getFullYear())
        : sel.value === "m" ? ym || (y ? y + "-01" : today().slice(0, 7)) : (ym ? ym + "-01" : y ? y + "-01-01" : today()));
      box.replaceChild(tmp.querySelector("input"), old);
    }));
  }

  function backHTML() { return `<button class="linkbtn e-back" data-act="home">← ${Z().t("e.back")}</button>`; }

  /* ---------- events ---------- */
  function bind(root) {
    const { t, money } = Z();
    const on = (sel, ev, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn));
    on("[data-act=dismiss]", "click", () => { failed = []; store.set(K.failed, failed); render(); });
    on("[data-act=home]", "click", goBack);
    on("[data-act=scan]", "click", () => openScanner(handleCode, false));
    bindJoinedPickers(root);
    on("[data-go]", "click", e => { const b = e.currentTarget; nav({ name: b.dataset.go, id: b.dataset.id }); });
    const s = root.querySelector("#e-search");
    if (s) s.addEventListener("input", () => { search = s.value; render(); const n = document.getElementById("e-search"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });

    // fees
    const fee = root.querySelector("#f-fee");
    if (fee) {
      const total = () => {
        const n = fee.querySelectorAll("input[name=month]:checked:not(:disabled)").length;
        const m = lists.members.find(x => x.id === view.id);
        fee.querySelector("#fee-total").textContent = t("e.fee_total", { amount: money(n * (m.fee || 0)) });
      };
      fee.addEventListener("change", total);
      fee.addEventListener("submit", e => {
        e.preventDefault();
        const months = Array.from(fee.querySelectorAll("input[name=month]:checked:not(:disabled)")).map(i => i.value);
        const m = lists.members.find(x => x.id === view.id);
        if (!months.length) { flash = t("e.fee_none"); render(); return; }
        // the amount is fixed by the member's category; the server uses its own value
        enqueue("fee", { member_id: view.id, months, amount: m.fee || 0, date: fee.date.value || today() }, `${m.name}: ${months.join(", ")}`);
        if (!lists.me.can.tx_direct) flash = t("e.tx_pending");
        render();
      });
    }
    const pres = root.querySelector("#f-present");
    if (pres) pres.addEventListener("submit", e => {
      e.preventDefault();
      const m = lists.members.find(x => x.id === view.id);
      const time = nowTime();
      enqueue("attendance", { member_id: view.id, date: today(), time }, `${m.name}: ${time}`);
      render();
    });
    on("[data-return]", "click", e => {
      const id = e.currentTarget.dataset.return;
      enqueue("return", { material_id: id, date: today() }, `${id} ${t("e.return")}`);
      render();
    });
    const lend = root.querySelector("#f-lend");
    if (lend) lend.addEventListener("submit", e => {
      e.preventDefault();
      if (!lend.material.value) return;
      enqueue("loan", { material_id: lend.material.value, member_id: view.id, date: today() }, `${lend.material.value} → ${view.id}`);
      render();
    });
    on("[data-act=scan-material]", "click", () => openScanner(code => {
      if (!lists.materials.some(m => m.id === code)) { flash = t("e.unknown_code", { code }); render(); return; }
      enqueue("loan", { material_id: code, member_id: view.id, date: today() }, `${code} → ${view.id}`);
      render();
    }, false));
    const lendTo = root.querySelector("#f-lend-to");
    if (lendTo) lendTo.addEventListener("submit", e => {
      e.preventDefault();
      if (!lendTo.member.value) return;
      enqueue("loan", { material_id: view.id, member_id: lendTo.member.value, date: lendTo.date.value || today() }, `${view.id} → ${lendTo.member.value}`);
      render();
    });
    on("[data-act=scan-member]", "click", () => openScanner(code => {
      if (!lists.members.some(m => m.id === code)) { flash = t("e.unknown_code", { code }); render(); return; }
      enqueue("loan", { material_id: view.id, member_id: code, date: today() }, `${view.id} → ${code}`);
      render();
    }, false));

    // photo
    root.querySelectorAll(".photo-input").forEach(pin => pin.addEventListener("change", async () => {
      try { newPhoto = { id: view.id, data: await window.ZACard.processPhoto(pin.files[0]) }; }
      catch (e) { flash = t("m.error"); }
      render();
    }));
    on("[data-act=photo-save]", "click", () => {
      if (!newPhoto) return;
      const m = lists.members.find(x => x.id === newPhoto.id);
      enqueue("photo", { member_id: newPhoto.id, image: newPhoto.data }, `${t("e.photo")}: ${m ? m.name : newPhoto.id}`);
      newPhoto = null; render();
    });

    // phone number / birth date of the scanned member (Birao, Mpandrindra)
    const finfo = root.querySelector("#f-info");
    if (finfo && finfo.elements.office_role && finfo.elements.birao) {
      finfo.elements.office_role.addEventListener("change", () => { if (finfo.elements.office_role.value) finfo.elements.birao.value = "Eny"; });
      finfo.elements.birao.addEventListener("change", () => { if (finfo.elements.birao.value === "Tsia") finfo.elements.office_role.value = ""; });
    }
    if (finfo) finfo.addEventListener("submit", e => {
      e.preventDefault();
      const id = finfo.dataset.id, m = lists.members.find(x => x.id === id) || {};
      const val = n => finfo.elements[n] && !finfo.elements[n].disabled ? finfo.elements[n].value.replace(/\s+/g, " ").trim() : undefined;
      // field name → current value of the member
      const cur = { name: m.name, phone: m.phone, birth: m.birth, commission: m.commission, category: m.category, joined: m.joined,
                    gender: m.gender, voice: m.voice, home: m.home, origin: m.origin,
                    birao: m.birao || "Tsia", office_role: m.role || "", right: m.right || "Mpikambana", status: m.status || "Mavitrika" };
      const ch = {};
      Object.keys(cur).forEach(k => { const v = val(k); if (v !== undefined && v !== (cur[k] || "")) ch[k] = v; });
      ["phone", "birth", "joined"].forEach(k => { if (ch[k] === "") delete ch[k]; });   // these cannot be emptied here
      infoErr = "";
      if (!Object.keys(ch).length) { render(); return; }
      if (ch.name !== undefined && ch.name.length < 3) { infoErr = "err.bad_name"; render(); return; }
      if (ch.phone && ch.phone.replace(/\D/g, "").length < 9) { infoErr = "err.bad_phone"; render(); return; }
      if (ch.joined && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(ch.joined)) { infoErr = "err.bad_date"; render(); return; }
      if ((ch.birth && ch.birth > today()) || (ch.joined && ch.joined > today().slice(0, ch.joined.length))) { infoErr = "err.bad_date"; render(); return; }
      enqueue("member_info", Object.assign({ member_id: id }, ch), `${t("e.info_title")}: ${ch.name || m.name || id}`);
      render();
    });

    // money
    const mon = root.querySelector("#f-money");
    if (mon) mon.addEventListener("submit", e => {
      e.preventDefault();
      const amount = Z().num(mon.amount.value);
      if (!(amount > 0) || !mon.reason.value.trim()) { flash = t("err.missing_fields"); render(); return; }
      const kind = mon.dataset.kind === "out" ? "out" : "in";
      const wallet = mon.wallet ? mon.wallet.value : "";
      const wName = wallet ? ((lists.wallets || []).find(w => w.id === wallet) || {}).name : "";
      enqueue("tx", { kind, amount, reason: mon.reason.value.trim(), category: mon.category.value.trim(), date: mon.date.value || today(), wallet },
        `${t(kind === "in" ? "e.in" : "e.out")} ${money(amount)}: ${mon.reason.value.trim()}${wName ? " (" + wName + ")" : ""}`);
      if (!lists.me.can.tx_direct) flash = t("e.tx_pending");
      goBack();
    });

    // warn when an expense is larger than what the chosen wallet holds (still allowed)
    if (mon && mon.wallet) {
      const warn = () => {
        const box = mon.querySelector("#w-warn"); if (!box) return;
        const w = (lists.wallets || []).find(x => x.id === mon.wallet.value);
        const out = mon.dataset.kind === "out";
        const amount = Z().num(mon.amount.value);
        box.innerHTML = w && out && amount > (w.balance || 0) ? `<div class="alert alert--warn small">${t("w.over", { name: Z().esc(w.name), amount: money(w.balance || 0) })}</div>` : "";
      };
      ["change", "input"].forEach(ev => mon.addEventListener(ev, warn));
    }

    // tickets (Tapakila)
    const tkm = root.querySelector("#tk-member");
    if (tkm) tkm.addEventListener("change", () => { tkg.member = tkm.value; render(); });
    on("[data-act=tk-range]", "click", () => {
      const r = tkAdd(tkParse(root.querySelector("#tk-range").value));
      flash = r.warn || ""; render();
    });
    on("[data-tk-unpend]", "click", e => { tkg.pending = tkg.pending.filter(n => n !== e.currentTarget.dataset.tkUnpend); render(); });
    on("[data-tk-return]", "click", e => {
      const n = e.currentTarget.dataset.tkReturn;
      enqueue("tickets_return", { numbers: [n] }, `${t("tk.return")}: N° ${n}`); render();
    });
    const thf = root.querySelector("#tk-hand");
    if (thf) thf.addEventListener("submit", e => {
      e.preventDefault();
      const m = lists.members.find(x => x.id === tkg.member);
      const amount = Z().num(thf.elements.amount.value);
      if (!m || !(amount > 0)) return;
      const x = tkMoney(m.id);
      if (amount > x.rest && !confirm(t("tk.hand_more", { a: Z().money(amount), r: Z().money(x.rest) }))) return;
      enqueue("tickets_handover", { id: "TH-" + uid(), member_id: m.id, amount, date: today() }, `💰 ${t("tk.hand_label", { name: m.name })}: ${Z().money(amount)}`);
      render();
    });
    on("[data-tk-unhand]", "click", e => {
      const id = e.currentTarget.dataset.tkUnhand, h = (lists.ticket_handovers || []).find(x => x.id === id);
      if (!h || !confirm(t("tk.hand_cancel_q", { a: Z().money(h.amount) }))) return;
      enqueue("tickets_handover_cancel", { id }, `✕ ${t("tk.hand_cancel")}: ${Z().money(h.amount)}`); render();
    });
    on("[data-act=tk-save]", "click", () => {
      const m = lists.members.find(x => x.id === tkg.member);
      if (!m || !tkg.pending.length) return;
      enqueue("tickets_assign", { member_id: m.id, numbers: tkg.pending.slice(), date: today() }, `🎟 ${m.name}: ${tkg.pending.length} (${tkg.pending[0]}…${tkg.pending[tkg.pending.length - 1]})`);
      tkg.pending = []; render();
    });
    on("[data-act=tk-scan]", "click", () => openScanner(code => {
      const msg = document.getElementById("scan-msg");
      const mem = lists.members.find(x => x.id === code);
      if (mem) {
        if (tkg.member !== mem.id) { tkg.member = mem.id; tkg.pending = []; }
        msg.textContent = "👤 " + mem.name + " – " + t("tk.now_tickets"); return;
      }
      if (/^ZAT-?\d+$/.test(code)) {
        if (!tkg.member) { msg.textContent = t("tk.member_first"); return; }
        const n = tkNo(code), r = tkAdd([n]);
        msg.textContent = r.added ? "✓ N° " + n + " (" + tkg.pending.length + ")" : (r.warn || "N° " + n + " ✓");
        return;
      }
      msg.textContent = t("e.unknown_code", { code });
    }, true));

    // attendance mode
    const add = root.querySelector("#att-add");
    if (add) add.addEventListener("change", () => { if (add.value) { addArrival(add.value); render(); } });
    on("[data-unatt]", "click", e => {
      const opId = e.currentTarget.dataset.unatt;
      queue = queue.filter(op => op.op_id !== opId); store.set(K.queue, queue);       // only if not sent yet
      attendance.items = attendance.items.filter(x => x.op_id !== opId); render();
    });
    on("[data-act=att-scan]", "click", () => openScanner(code => {
      const msg = document.getElementById("scan-msg");
      const m = lists.members.find(x => x.id === code);
      if (!m) { msg.textContent = t("e.unknown_code", { code }); return; }
      if (attendance.items.some(x => x.id === code)) { msg.textContent = m.name + " – " + t("e.att_already"); return; }
      const item = addArrival(code);
      msg.textContent = "✓ " + item.time + " · " + m.name + " (" + attendance.items.length + ")";
    }, true));
    on("[data-act=att-save]", "click", () => {
      flash = t("e.att_list", { n: attendance.items.length }) + " · " + t("e.saved");
      attendance = null; goBack(); sync();
    });

    // reminders for materials not returned
    on("[data-remind]", "click", e => { const id = e.currentTarget.dataset.remind; remind(id, [id]); });
    on("[data-remind-member]", "click", e => {
      const id = e.currentTarget.dataset.remindMember;
      remind(id, lists.materials.filter(x => x.holder_id === id).map(x => x.id));
    });
    on("[data-remind-all]", "click", () => remind("all", []));

    // new member
    const fnm = root.querySelector("#f-nm");
    if (fnm) fnm.addEventListener("submit", e => { e.preventDefault(); saveNewMember(fnm); });
    on("[data-nm-again]", "click", () => { newMember = null; nmError = ""; nmDraft = {}; nmBad = ""; render(); });
    if (fnm && nmBad) {   // put the cursor on the field to correct
      const el = fnm.querySelector(`[name=${nmBad}]`);
      if (el) { el.scrollIntoView({ block: "center" }); if (el.focus) el.focus(); }
    }
    on("[data-nm-copy]", "click", e => {
      const txt = document.getElementById("nm-msg").textContent; const b = e.currentTarget;
      const done = () => { b.textContent = Z().t("donate.copied"); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, done); else done();
    });

    // fees entered by the secretary
    on("[data-fees]", "click", e => {
      const b = e.currentTarget;
      const x = (lists.pending_fees || []).find(y => y.id === b.dataset.fees);
      enqueue("fee_status", { id: b.dataset.fees, status: b.dataset.status }, `${x ? x.member_name : ""} ${x ? Z().money(x.amount) : ""}: ${b.dataset.status}`);
      render();
    });

    // income/expenses entered by the secretary
    on("[data-txs]", "click", e => {
      const b = e.currentTarget;
      const x = (lists.pending_tx || []).find(y => y.id === b.dataset.txs);
      enqueue("tx_status", { id: b.dataset.txs, status: b.dataset.status }, `${x ? x.reason : ""} ${x ? Z().money(x.amount) : ""}: ${b.dataset.status}`);
      render();
    });

    // donations
    on("[data-don]", "click", e => {
      const b = e.currentTarget;
      const d = (lists.pending_donations || []).find(x => x.key === b.dataset.don);
      enqueue("donation_status", { key: b.dataset.don, status: b.dataset.status }, `${d ? d.name : ""} ${d ? Z().money(d.amount) : ""}: ${b.dataset.status}`);
      render();
    });
  }

  /* ---------- start ---------- */
  window.renderEntryPage = async function () {
    if (!window.__entryInit) {
      window.__entryInit = true;
      document.getElementById("scan-close").addEventListener("click", () => { if (scanState) history.back(); else closeScanner(); });
      try { history.replaceState({ za: 1, view }, ""); } catch (e) { /* ignore */ }
      window.addEventListener("online", () => { renderStatus(); sync(); refreshLists().then(renderStatus).catch(() => {}); });
      window.addEventListener("offline", renderStatus);
      if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
      // save the scanner library on the phone (without running it) so the camera also works offline later
      if (navigator.onLine && location.protocol.startsWith("http")) setTimeout(() => { if (!window.Html5Qrcode) fetch("assets/vendor/html5-qrcode.min.js").catch(() => {}); }, 6000);
      if (token && navigator.onLine) { sync(); refreshLists().then(render).catch(() => {}); }
    }
    render();
  };
})();
