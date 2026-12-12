/* ==========================================================
   ZA SPaFi Toliara – members' area (mpikambana.html)
   Home of the logged member:
     - greeting + quick tiles
     - finances, goals, commissions (tasks per Vaomiera), rankings
     - Birao: everybody's fees and arrivals (top 5 + see more)
   The profile button opens a side panel with the personal information
   (card, fees, materials, arrivals, internal rules).
   The phone "back" button closes the panel / form instead of leaving.
   Test mode (no API_URL): data/sample-member.json, login ZA-001 / PIN 1234.
   ========================================================== */
(function () {
  "use strict";

  const TOKEN_KEY = "za_token";
  const COMM_ICON = { "Soratra Masina": "📖", "Fifandraisana": "📣", "Fitaovana": "🧰", "Fampandrosoana": "🌱", "Hira sy mozika": "🎵" };
  let token = readToken();
  let data = null;            // dashboard data from the API
  let fullFinance = null;     // full transaction list (loaded on demand)
  const openGoals = new Set();
  const expanded = new Set(); // lists shown in full ("see more")
  let confirmTask = null;
  let busy = false;
  let message = "";
  let lastIdent = "";
  let photoMsg = "";
  let notice = "";            // short confirmation after adding a task/goal
  let drawer = false;         // profile panel open
  let comm = null;            // commission shown in the Vaomiera section ("mine" = my tasks)
  let form = null;            // "task" | "goal" while a form is open
  let bc = { kind: "fivoriana" };   // announcement form values (Birao)
  let bcStep = "edit";        // "edit" | "confirm" | "sent"
  let bcPreview = null;       // { text, count } before sending
  let bcMsg = "";
  const sentTasks = {};       // task id -> "sending" | number of SMS | "error"

  /* The phone stays logged in until "Hivoaka" (closing the app or changing page does not log out).
     The same login is shared with the entry app (fampidirana.html). */
  const ENTRY_TOKEN = "za_dev_token";       // key used by entry.js (JSON string)
  const ME_KEY = "za_me";                   // last dashboard data, to open at once (even offline)
  function readToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
        || JSON.parse(localStorage.getItem(ENTRY_TOKEN) || "null");
    } catch (e) { return null; }
  }
  function saveToken(t) {
    try {
      if (t) { localStorage.setItem(TOKEN_KEY, t); localStorage.setItem(ENTRY_TOKEN, JSON.stringify(t)); }
      else { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(ENTRY_TOKEN); localStorage.removeItem(ME_KEY); localStorage.removeItem("za_lists"); }
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (e) { /* ignore */ }
  }
  function saveMe() {
    if (!data || data.sample) return;
    try { localStorage.setItem(ME_KEY, JSON.stringify(Object.assign({}, data, { _saved: new Date().toISOString(), _stale: undefined }))); } catch (e) { /* storage full */ }
  }
  function readMe() { try { return JSON.parse(localStorage.getItem(ME_KEY) || "null"); } catch (e) { return null; } }
  const Z = () => window.ZA;

  /* ---------- API (or test mode) ---------- */
  async function api(action, extra) {
    const CFG = window.SITE_CONFIG || {};
    const body = Object.assign({ action, token }, extra || {});
    if (CFG.API_URL) {
      const res = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) });
      return res.json();
    }
    return demoApi(body);
  }

  let demoData = null;
  /* test mode: tickets 0001–0005 given to ZA-001 */
  let demoTk = null;
  function demoTickets(b) {
    const cfg = { title: "Opération fety faran'ny taona", text: "Ho fankalazana izao fetin'ny faran'ny taona izao, ny ZA SPaFi Toliara dia manolotra anao ireto tolotra 3 ireto: Opération Gateau, Cake ary Hena kisoa, izay azonao andraisana anjara tsirairay na miaraka ihany koa. Izany no atao mba ho fanampiana ny hoenti-manana amin'ny fanatanterahanay ny asa fitoriana ny filazantsara.", late_label: "Janoary 2027", deliveries: ["2026-12-24", "2026-12-31"],
                  products: [{ name: "Hena kisoa", unit: "kg", price: 17000, late: 20000, decimal: true }, { name: "Cake kely", unit: "isa", price: 5000, late: 0 },
                             { name: "Cake lehibe", unit: "isa", price: 10000, late: 0 }, { name: "Gateau crème", unit: "isa", price: 25000, late: 0 }] };
    if (!demoTk) demoTk = ["0001", "0002", "0003", "0004", "0005"].map(n => ({ n, member_id: "ZA-001", member_name: "Rakoto Jean", buyer: "", phone: "", q: [0, 0, 0, 0], due: 0, paid: 0, code: "held", status: "Eny amin'ny mpikambana", note: "" }));
    const no = v => { const m = String(v || "").toUpperCase().replace(/^ZAT-?/, "").match(/^0*(\d{1,5})$/); return m && +m[1] ? ("000" + +m[1]).slice(-4) : ""; };
    if (b.action === "tickets_mine") return { ok: true, cfg, tickets: JSON.parse(JSON.stringify(demoTk)), can_manage: true };
    if (b.action === "ticket_new") { let k = 9001; while (demoTk.some(x => +x.n === k)) k++; const t = { n: String(k), member_id: "ZA-001", member_name: "Rakoto Jean", buyer: "", phone: "", q: [0, 0, 0, 0], due: 0, paid: 0, code: "held", note: "e-ticket" }; demoTk.push(t); return { ok: true, cfg, ticket: Object.assign({}, t) }; }
    const n = no(b.n), t = demoTk.find(x => x.n === n);
    if (!n) return { ok: false, error: "bad_ticket" };
    if (b.action === "ticket_get") return t ? { ok: true, cfg, ticket: Object.assign({}, t) } : (n === "0009" ? { ok: true, cfg, other: true, ticket: { n, member_id: "ZA-002", member_name: "Rasoa Mialy", buyer: "", q: [0, 0, 0, 0], due: 0, paid: 0, code: "held" } } :
      n === "0008" ? { ok: true, cfg, other: true, locked: true, ticket: { n, member_id: "ZA-002", member_name: "Rasoa Mialy", buyer: "Rabe Koto", phone: "0341112233", q: [1, 0, 0, 1], due: 42000, paid: 42000, code: "paid", entered_by: "Rasoa Mialy" } } : { ok: true, cfg, ticket: { n, code: "free" }, claim: true });
    const x = t || (demoTk[demoTk.length] = { n, member_id: "ZA-001", member_name: "Rakoto Jean" });
    Object.assign(x, { buyer: b.buyer, phone: b.phone, q: (b.q || []).map(v => +v || 0), paid: +b.paid || 0, note: b.note || "", delivery: cfg.deliveries.indexOf(b.delivery) >= 0 ? b.delivery : "", late: !!b.late });
    x.due = tkDue(x, cfg);
    if (!x.buyer && x.due > 0) return { ok: false, error: "missing_buyer" };
    x.code = !x.buyer && !x.due ? "held" : x.paid >= x.due && x.due > 0 ? "paid" : x.paid > 0 ? "part" : "unpaid";
    return { ok: true, ticket: Object.assign({}, x) };
  }
  async function demoApi(b) {
    if (!demoData) demoData = JSON.parse(await Z().fetchText("data/sample-member.json", "member"));
    switch (b.action) {
      case "login":
        return (b.identifier.trim().toUpperCase() === "ZA-001" && b.pin === "1234") ? { ok: true, token: "demo" } : { ok: false, error: "bad_credentials" };
      case "me": return b.token === "demo" ? JSON.parse(JSON.stringify(demoData)) : { ok: false, error: "session_expired" };
      case "tickets_mine": case "ticket_get": case "ticket_sell": case "ticket_new": return demoTickets(b);
      case "tickets_remind": return b.preview ? { ok: true, count: 2, phones: 2, names: ["Rakoto Jean (5)", "Rasoa Mialy (3)"], text: "ZA SPaFi: Salama Rakoto Jean! Opération fety faran'ny taona: mbola misy tapakila 5 eny aminao tsy mbola lafo (N° 0001, 0002, 0003, 0004, 0005). Mivarotra azafady, ary ampidiro ao amin'ny app (Hafa > Tapakila) rehefa lafo. Misaotra!" } : { ok: true, count: 2, sent: 2, pushed: 1 };
      case "finance_all": return { ok: true, finance: Object.assign({}, demoData.finance, { recent: demoData.finance_all }) };
      case "task_done": {
        const t = demoData.tasks.find(x => x.id === b.task_id);
        if (t) { t.status = "done"; t.done_date = new Date().toISOString().slice(0, 10); }
        demoData.goals.forEach(g => g.steps.forEach(x => { if (x.id === b.task_id) { x.status = "done"; x.done_date = new Date().toISOString().slice(0, 10); } }));
        return { ok: true };
      }
      case "add_task": {
        const id = "N" + Date.now();
        const p = demoData.people.find(x => x.id === b.assignee);
        const g = demoData.goals.find(x => x.id === b.goal_id);
        const task = { id, goal: g ? g.title : "", goal_id: b.goal_id, title: b.title, assignee: b.assignee || b.commission,
          assignee_label: p ? p.name : b.commission, due: b.due || "", status: "todo", done_date: "", mine: true, can_edit: true,
          visible: b.visible !== false, commission: b.commission };
        demoData.tasks.push(task); if (g) g.steps.push(task);
        return { ok: true, id };
      }
      case "add_goal":
        demoData.goals.push({ id: "T" + Date.now(), title: b.title, description: b.description || "", target_date: b.due || "", visible: b.visible !== false, steps: [] });
        return { ok: true };
      case "my_photo": return { ok: true, photo: "" };
      case "my_info": {
        if (b.birth && b.birth > new Date().toISOString().slice(0, 10)) return { ok: false, error: "bad_date" };
        if (b.phone) demoData.member.phone = b.phone;
        if (b.name) demoData.member.name = b.name;
        if (b.birth) demoData.member.birth = b.birth;
        ["gender", "voice", "home", "origin"].forEach(k => { if (b[k]) demoData.member[k] = b[k]; });
        const dm = demoData.member;
        return { ok: true, member: { name: dm.name, phone: dm.phone || "", birth: dm.birth || "", gender: dm.gender || "", voice: dm.voice || "", home: dm.home || "", origin: dm.origin || "" } };
      }
      case "broadcast": {
        if (b.kind === "hafa") {
          if (!b.message) return { ok: false, error: "missing_fields" };
          const text = "ZA SPaFi: " + b.message;
          return b.preview ? { ok: true, text, count: demoData.people.length } : { ok: true, sent: demoData.people.length, text };
        }
        const title = b.kind === "hamonjy" ? "Hamonjy antsam-panahy" : "Fivoriana";
        if (!b.place || !b.time || !b.date) return { ok: false, error: "missing_fields" };
        let text = "ZA SPaFi: " + title + ". Andro: " + b.date + ". Ora: " + b.time + ". Toerana: " + b.place + ".";
        if (b.kind === "hamonjy") text += (b.male ? " Fanamiana lahy: " + b.male + "." : "") + (b.female ? " Fanamiana vavy: " + b.female + "." : "");
        text += " Tongava ara-potoana. Misaotra!";
        return b.preview ? { ok: true, text, count: demoData.people.length } : { ok: true, sent: demoData.people.length, text };
      }
      case "notify_task": return { ok: true, sent: 1 };
      case "msg_read": case "msg_delete": {
        const ids = new Set(b.ids || []);
        if (b.action === "msg_read") demoData.messages.forEach(x => { if (b.all || ids.has(x.id)) x.read = true; });
        else demoData.messages = demoData.messages.filter(x => !(ids.has(x.id) || (b.read_all && x.read)));
        demoData.unread = demoData.messages.filter(x => !x.read).length;
        return { ok: true, messages: JSON.parse(JSON.stringify(demoData.messages)), unread: demoData.unread };
      }
      case "wallet_save": {
        const all = demoData.finance.wallets_all || demoData.finance.wallets;
        let w = all.find(x => x.id === b.id);
        if (!w) { w = { id: "KT" + (all.length + 1), balance: 0, rest: false }; all.push(w); }
        Object.assign(w, { name: b.name, goal: w.rest ? null : (b.goal || null), public: !!b.public, active: w.rest || b.active !== false });
        demoData.finance.wallets = all.filter(x => x.active);
        return { ok: true, id: w.id };
      }
      default: return { ok: true };
    }
  }

  /* ---------- phone back button: close the panel / form first ---------- */
  function pushNav(state) { try { history.pushState(Object.assign({ za: true, tab }, state), ""); } catch (e) { /* ignore */ } }
  window.addEventListener("popstate", e => {
    if (drawer) { drawer = false; infoEdit = false; infoMsg = ""; render(); return; }
    if (form) { form = null; render(); return; }
    const st = e.state || {};
    const next = st.za && st.tab ? st.tab : "home";
    if (next !== tab) { tab = next; saveTab(); render(); window.scrollTo(0, 0); }
  });

  /* ---------- app-style menu: one screen at a time ----------
     Bottom bar: Fandraisana · Vola · Tanjona · Vaomiera · Hafa.
     "Hafa" lists the other screens (SMS, rankings, board lists, my account…). */
  const TAB_KEY = "za_members_tab";
  let tab = (() => { try { return sessionStorage.getItem(TAB_KEY) || "home"; } catch (e) { return "home"; } })();
  function saveTab() { try { sessionStorage.setItem(TAB_KEY, tab); } catch (e) { /* ignore */ } }
  function goTab(next) {
    if (!next || next === tab) { window.scrollTo(0, 0); return; }
    tab = next; saveTab(); pushNav({}); render(); window.scrollTo(0, 0);
  }
  const ICONS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    finance: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 15h2"/>',
    goals: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
    comm: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.9.2 5 2.2 5 5.4"/>',
    more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    inbox: '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1z"/><path d="M8 10h8M8 13h5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>'
  };
  const svg = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[k]}</svg>`;
  // screens reachable from "Hafa" (shown only to those who may see them)
  function moreItems() {
    const m = data.member, can = m.can || {};
    const staff = can.tx || can.fees || can.confirm || can.materials || can.attendance || can.cards || can.tickets;
    return [
      { id: "me", ico: "👤", tint: "navy", key: "m.tab_me", drawer: true },
      can.broadcast && { id: "notify", ico: "📢", tint: "gold", key: "n.title" },
      (can.tickets || can.broadcast || (data.tickets && data.tickets.count)) && { id: "tickets", ico: "🎟", tint: "gold", key: "tk.title" },
      { href: "solfa/", ico: "🎵", tint: "green", key: "m.solfa" },
      { id: "goals", ico: "🎯", tint: "navy", key: "m.goals_title" },
      { id: "ranking", ico: "🏆", tint: "gold", key: "m.tab_ranking" },
      m.is_office && { id: "feesall", ico: "📋", tint: "green", key: "m.tab_fees_all" },
      m.is_office && { id: "attall", ico: "🕒", tint: "navy", key: "e.attendance" },
      staff && { href: "fampidirana.html", ico: "📲", tint: "green", key: "nav.entry" },
      can.letters && { href: "taratasy.html", ico: "✉", tint: "red", key: "l.title" },
      !IN_APP && (window.SITE_CONFIG || {}).ANDROID_APK && !/iPhone|iPad|iPod/.test(navigator.userAgent) && { href: (window.SITE_CONFIG || {}).ANDROID_APK, ico: "📱", tint: "green", key: "m.app_dl" },
      { id: "theme", ico: "🎨", tint: "gold", key: "m.theme_title" },
      { id: "logout", ico: "⎋", tint: "red", key: "m.logout" }
    ].filter(Boolean);
  }
  function moreHTML() {
    const { t, esc } = Z();
    const m = data.member;
    return `
      <button class="more-me" data-open-drawer>
        ${avatarHTML("more-me__img")}
        <span class="more-me__txt"><strong>${esc(m.name)}</strong><span>${esc(m.id)}${m.commission ? " · " + esc(m.commission) : ""}${m.office_role ? " · " + esc(m.office_role) : ""}</span></span>
        <span class="more-chev">›</span>
      </button>
      <ul class="more-list">
        ${moreItems().filter(x => x.id !== "me").map(x => {
          const inner = `<span class="more-ico more-ico--${x.tint}">${x.ico}</span><span class="more-lbl">${t(x.key)}</span><span class="more-chev">›</span>`;
          if (x.href) return `<li><a class="more-item" href="${x.href}">${inner}</a></li>`;
          if (x.id === "logout") return `<li><button class="more-item" id="logout">${inner}</button></li>`;
          return `<li><button class="more-item" data-tab="${x.id}">${inner}</button></li>`;
        }).join("")}
      </ul>
      <p class="credit credit--app">${t("footer.credit")}</p>`;
  }
  function tabBarHTML() {
    const { t } = Z();
    const inMore = ["more", "notify", "ranking", "feesall", "attall", "goals", "theme", "tickets"].indexOf(tab) >= 0;
    const items = [["home", "m.nav_home"], ["inbox", "m.nav_inbox"], ["finance", "m.nav_money"], ["comm", "m.nav_comm"], ["more", "m.nav_more"]];
    const unread = unreadCount();
    return `<nav class="tabbar" aria-label="Menu">${items.map(([id, k]) => {
      const on = id === tab || (id === "more" && inMore);
      const badge = id === "inbox" && unread ? `<i class="tabbar__badge">${unread > 99 ? "99+" : unread}</i>` : "";
      return `<button class="tabbar__btn ${on ? "is-on" : ""}" data-tab="${id}"${on ? ' aria-current="page"' : ""}><b class="tabbar__ico">${svg(id)}${badge}</b><span>${t(k)}</span></button>`;
    }).join("")}</nav>`;
  }
  function screenHTML() {
    const { t } = Z();
    const m = data.member, can = m.can || {};
    const back = `<button class="screen-back" data-tab="more">‹ ${t("m.nav_more")}</button>`;
    switch (tab) {
      case "finance": return `<section class="m-sec">${secHead("💰", "m.tab_finance")}${financeHTML()}</section>`;
      case "inbox": return `<section class="m-sec">${secHead("✉", "m.inbox_title")}${inboxHTML()}</section>`;
      case "theme": return `${back}<section class="m-sec">${secHead("🎨", "m.theme_title")}${themeHTML()}</section>`;
      case "goals": return `${back}<section class="m-sec">${secHead("🎯", "m.goals_title")}<p class="muted">${t("m.goals_intro")}</p>${goalFormBlock()}${goalsHTML()}</section>`;
      case "comm": return `<section class="m-sec" id="m-comm">${secHead("🤝", "about.commissions_title")}<p class="muted">${t("m.vaomiera_intro")}</p>${commHTML()}</section>`;
      case "more": return `<section class="m-sec">${secHead("☰", "m.nav_more")}${moreHTML()}</section>`;
      case "notify": if (can.broadcast) return `${back}<section class="m-sec">${secHead("📢", "n.title")}${notifyHTML()}</section>`; break;
      case "ranking": return `${back}<section class="m-sec">${secHead("🏆", "m.tab_ranking")}${rankingHTML()}</section>`;
      case "tickets": return `${back}<section class="m-sec">${secHead("🎟", "tk.title")}${ticketsHTML()}</section>`;
      case "feesall": if (m.is_office) return `${back}<section class="m-sec">${feesAllHTML()}</section>`; break;
      case "attall": if (m.is_office) return `${back}<section class="m-sec">${attendanceAllHTML()}</section>`; break;
    }
    tab = "home";
    return `${heroHTML()}${birthdayHTML()}${homeInboxHTML()}${tilesHTML()}${homeTicketsHTML()}${homeGoalsHTML()}${homeTasksHTML()}`;
  }

  /* ---------- tickets of the sale operation (Tapakila) ----------
     The member scans a ticket (QR "ZAT-0001") or taps it in the list, then enters
     the buyer, the products and the amount paid. Saved online (tab "Tapakila"). */
  let tk = null;               // { cfg, tickets, can_manage } from the server
  let tkLoading = false, tkForm = null, tkMsg = "", tkErr = "", tkBusy = false, tkLast = null;
  let tkRem = null, tkRemMsg = "";          // reminder to the sellers: preview, then result
  const TK_ST = { held: "tk.st_held", unpaid: "tk.st_unpaid", part: "tk.st_part", paid: "tk.st_paid", free: "tk.st_free" };
  const tkNo = v => { const m = String(v || "").trim().toUpperCase().replace(/^ZAT-?/, "").match(/^0*(\d{1,5})$/); return m && +m[1] ? ("000" + +m[1]).slice(-Math.max(4, String(+m[1]).length)) : ""; };
  /* amount of a ticket: quantity × price of each product (late price when "aloa tara" and the product has one) */
  function tkDue(x, cfg) { return Math.round((cfg.products || []).reduce((s, p, i) => s + (p ? (+((x.q || [])[i]) || 0) * (x.late && p.late ? p.late : p.price) : 0), 0)); }
  /* Birao / Fifandraisana: encourage the members who still hold unsold tickets */
  function tkRemindHTML() {
    const { t, esc } = Z();
    if (tkRemMsg) return `<div class="card"><div class="alert alert--ok">${esc(tkRemMsg)}</div><button class="btn btn--outline btn--small" data-tk-rem="reset">${t("n.new")}</button></div>`;
    if (tkRem) return `<div class="card tk-rem"><h3>📢 ${t("tk.rem_title")}</h3>
        <p>${t("tk.rem_count", { n: tkRem.count, p: tkRem.phones })}</p>
        ${tkRem.count ? `<p class="sms-preview">${esc(tkRem.text)}</p><p class="muted small">${esc(tkRem.names.join(" · "))}</p>
        <div class="inline"><button class="btn btn--gold" data-tk-rem="send" ${tkBusy ? "disabled" : ""}>📨 ${t("tk.rem_send", { n: tkRem.count })}</button>
          <button class="btn btn--outline" data-tk-rem="reset">${t("m.confirm_no")}</button></div>` : `<button class="btn btn--outline btn--small" data-tk-rem="reset">OK</button>`}
        <p class="hint">${t("tk.rem_hint")}</p></div>`;
    return `<div class="card tk-rem"><h3>📢 ${t("tk.rem_title")}</h3><p class="hint">${t("tk.rem_intro")}</p>
      <button class="btn btn--navy btn--small" data-tk-rem="preview" ${tkBusy ? "disabled" : ""}>${t("tk.rem_preview")}</button></div>`;
  }
  async function tkRemind(step) {
    const { t } = Z();
    if (step === "reset") { tkRem = null; tkRemMsg = ""; render(); return; }
    tkBusy = true; render();
    try {
      const r = await api("tickets_remind", { preview: step === "preview" });
      if (r.ok && step === "preview") tkRem = r;
      else if (r.ok) { tkRem = null; tkRemMsg = t("tk.rem_done", { n: r.count, s: r.sent, a: r.pushed }); }
      else if (r.error === "session_expired") { tkBusy = false; return logout("m.session_expired"); }
      else tkRemMsg = t("m.error");
    } catch (e) { tkRemMsg = t("tk.offline"); }
    tkBusy = false; render();
  }

  /* e-ticket: the sale sent to the buyer (SMS, WhatsApp, or a picture when the phone can share files) */
  function tkOrder(x) {
    const P = (tk && tk.cfg.products) || [];
    return P.map((p, i) => { const q = (x.q || [])[i]; if (!p || !q) return ""; return (p.unit && p.unit !== "isa" ? String(q).replace(".", ",") + " " + p.unit + " " : q + " × ") + p.name; }).filter(Boolean).join(", ");
  }
  function tkText(x) {
    const { money } = Z(), d = x.delivery ? x.delivery.split("-").reverse().join("/") : "";
    const rest = Math.max(0, (x.due || 0) - (x.paid || 0));
    return "ZA SPaFi Toliara – " + (tk ? tk.cfg.title : "") + "\n" +
      "Tapakila N° " + x.n + "\n" +
      "Mpividy: " + x.buyer + "\n" +
      "Kaomandy: " + tkOrder(x) + (x.late && tk && tk.cfg.late_label ? " (aloa " + tk.cfg.late_label + ")" : "") + "\n" +
      (d ? "Fanaterana: " + d + "\n" : "") +
      "Vola: " + money(x.due) + " · Voaloa: " + money(x.paid) + (rest ? " · Ambiny: " + money(rest) : "") + "\n" +
      "Mpivarotra: " + (x.member_name || data.member.name) + "\nMisaotra betsaka!";
  }
  function tkShareHTML(x) {
    const { t, esc } = Z();
    const txt = encodeURIComponent(tkText(x));
    const d = String(x.phone || "").replace(/\D/g, "");
    return `<div class="tk-share"><span class="small">${t("tk.share")}</span>
      <button class="btn btn--small tk-wa" type="button" data-tk-wa="${esc(x.n)}">🟢 WhatsApp (e-ticket)</button>
      <a class="btn btn--outline btn--small" href="sms:${esc(d)}?body=${txt}">✉ SMS</a>
      <button class="btn btn--outline btn--small" type="button" data-tk-img="${esc(x.n)}">🖼 ${t("tk.share_img")}</button></div>`;
  }
  /* The e-ticket: a picture that looks like the printed ticket (logos, header, title, number, QR, order) */
  const tkImgCache = {};
  function tkLoadImg(src) {
    if (!tkImgCache[src]) tkImgCache[src] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    return tkImgCache[src];
  }
  /* Same layout as the printed ticket (200 × 57 mm, landscape), drawn at 10 px per mm and filled in:
     stub with the buyer and the order, official header, title, text, product boxes with the quantities,
     QR + number + the chosen delivery date. */
  async function tkImage(x) {
    const { money } = Z();
    const K = 10, TW = 200, TH = 57, W = TW * K, H = TH * K, PT = 0.3528 * K;    // px
    const c = document.createElement("canvas"); c.width = W + 2 * K; c.height = H + 2 * K;
    const g = c.getContext("2d");
    const [flm, za] = await Promise.all([tkLoadImg("assets/img/letter-flm.jpg"), tkLoadImg("assets/img/letter-za.jpg")]);
    const NAVY = "#1b3a8a", GOLD = "#b88c1a", INK = "#1e1e1e", GREY = "#787878", CREAM = "#fbf6e6", LINE = "#bebebe";
    const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif", sans = "'Source Sans 3', Arial, sans-serif";
    const C = tk.cfg, P = C.products || [];
    g.translate(K, K);                                  // 1 mm white margin around the ticket
    g.fillStyle = "#fff"; g.fillRect(-K, -K, c.width, c.height);
    const mm = v => v * K;
    const font = (w, pt, fam) => { g.font = `${w} ${(pt * PT).toFixed(1)}px ${fam || sans}`; };
    const text = (x0, y0, t, w, pt, color, al, fam, maxW) => {
      let size = pt; font(w, size, fam);
      if (maxW) while (g.measureText(t).width > mm(maxW) && size > 4) { size -= 0.25; font(w, size, fam); }
      g.fillStyle = color || INK; g.textAlign = al || "left"; g.fillText(t, mm(x0), mm(y0));
      return g.measureText(t).width / K;
    };
    const rr = (x0, y0, w, h, r) => { g.beginPath(); g.moveTo(mm(x0 + r), mm(y0)); g.arcTo(mm(x0 + w), mm(y0), mm(x0 + w), mm(y0 + h), mm(r)); g.arcTo(mm(x0 + w), mm(y0 + h), mm(x0), mm(y0 + h), mm(r)); g.arcTo(mm(x0), mm(y0 + h), mm(x0), mm(y0), mm(r)); g.arcTo(mm(x0), mm(y0), mm(x0 + w), mm(y0), mm(r)); g.closePath(); };
    const line = (x1, y1, x2, y2, color, lw, dash) => { g.beginPath(); g.setLineDash(dash ? dash.map(mm) : []); g.strokeStyle = color; g.lineWidth = mm(lw); g.moveTo(mm(x1), mm(y1)); g.lineTo(mm(x2), mm(y2)); g.stroke(); g.setLineDash([]); };
    const qr = (txt, x0, y0, size) => { if (!window.qrcode) return; const q = window.qrcode(0, "M"); q.addData(txt); q.make(); const n = q.getModuleCount(), cell = mm(size) / n;
      g.fillStyle = "#000"; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(mm(x0) + k * cell, mm(y0) + r * cell, cell + 0.6, cell + 0.6); };
    const box = (x0, y0, s, on) => { g.strokeStyle = INK; g.lineWidth = mm(0.22); g.strokeRect(mm(x0), mm(y0), mm(s), mm(s)); if (on) { text(x0 + s / 2, y0 + s * 0.85, "✓", 700, 9, NAVY, "center"); } };
    const STUB = 50, xS = 1.5, xM = STUB + 2.5, xQ = TW - 33, mainW = xQ - xM - 2;
    // frame, stub tint, perforation
    rr(0.8, 1, TW - 1.6, TH - 2, 2.2); g.fillStyle = "#f6f8fd"; g.fill();
    g.fillStyle = "#fff"; g.fillRect(mm(STUB), mm(1.15), mm(TW - STUB - 1), mm(TH - 2.3));
    line(STUB, 2.5, STUB, TH - 2.5, GREY, 0.25, [1.2, 1]);
    rr(0.8, 1, TW - 1.6, TH - 2, 2.2); g.strokeStyle = GOLD; g.lineWidth = mm(0.4); g.stroke();
    // stub, filled in
    const no = x.n;
    qr("ZAT-" + no, STUB - 14.5 - 2.2, 2.8, 14.5);
    text(xS + 1, 6.2, "ZA SPaFi Toliara", 700, 6.6, NAVY);
    text(xS + 1, 12.2, "N° " + no, 700, 13, INK);
    text(xS + 1, 16.2, "E-TICKET", 700, 6, GOLD);
    const order = P.map((p, i) => { const q = (x.q || [])[i]; if (!p || !q) return ""; return (p.unit && p.unit !== "isa" ? String(q).replace(".", ",") + " " + p.unit + " " : q + "× ") + p.name; }).filter(Boolean);
    const rest = Math.max(0, (x.due || 0) - (x.paid || 0));
    const rows = [["Mpividy:", x.buyer], ["Finday:", x.phone || "–"], ["Kaomandy:", order.join(", ")],
                  ["Vola:", money(x.due) + (x.paid ? " · voaloa " + money(x.paid) : "")],
                  [rest ? "Ambiny:" : "", rest ? money(rest) : "Voaloa daholo ✓", rest ? "#b03a2e" : "#1e7b48"],
                  ["Mpivarotra:", x.member_name || data.member.name]];
    let y = 21.6;
    rows.forEach(([k, v, col]) => {
      const w = k ? text(xS + 1, y, k, 400, 6.4, GREY) + 1.2 : 0;
      const maxW = STUB - 4 - w - 1;
      // the order may need two lines
      font(700, 6.6); let val = String(v || ""), second = "";
      if (g.measureText(val).width / K > maxW && k === "Kaomandy:") { const parts = val.split(", "); let a = []; while (parts.length && g.measureText(a.concat(parts[0]).join(", ")).width / K <= maxW) a.push(parts.shift()); second = parts.join(", "); val = a.join(", ") || val; }
      text(xS + 1 + w, y, val, 700, 6.6, col || INK, "left", sans, maxW);
      if (second) { y += 3.6; text(xS + 1 + w, y, second, 700, 6.6, INK, "left", sans, maxW); }
      y += 4.7;
    });
    // main part: official header, title, text
    if (flm) g.drawImage(flm, mm(xM), mm(2.8), mm(11.5), mm(11.5));
    if (za) g.drawImage(za, mm(xQ - 14), mm(2.8), mm(11.5), mm(11.5));
    const cx = (xM + 11.5 + xQ - 14) / 2;
    ["FIANGONANA LOTERANA MALAGASY", "SYNODAM-PARITANY FISAKANA", "ZANAKA AMPIELEZANA", "ETO TOLIARA"].forEach((l, i) => text(cx, 5.6 + i * 2.75, l, 700, 6, NAVY, "center"));
    text(xM + mainW / 2, 20.4, String(C.title || "").replace(/'/g, "’").toUpperCase(), 700, 12.5, NAVY, "center", serif, mainW);
    line(xM + mainW / 2 - 28, 22.2, xM + mainW / 2 + 28, 22.2, GOLD, 0.4);
    if (C.text) {
      let fs = 6.6, lines;
      const wrapT = () => { font(400, fs); const words = String(C.text).split(/\s+/), out = []; let cur = "";
        words.forEach(w => { const nx = cur ? cur + " " + w : w; if (cur && g.measureText(nx).width / K > mainW) { out.push(cur); cur = w; } else cur = nx; }); if (cur) out.push(cur); return out; };
      lines = wrapT(); while (lines.length > 4 && fs > 5.4) { fs -= 0.2; lines = wrapT(); }
      lines.slice(0, 5).forEach((l, i) => text(xM + mainW / 2, 25.6 + i * fs * 0.3528 * 1.18, l, 400, fs, INK, "center"));
    }
    // product boxes with the quantities ordered
    const L = P.map((p, i) => p && Object.assign({ i }, p)).filter(Boolean), B = [];
    L.forEach(p => { const first = p.name.split(" ")[0].toLowerCase(), prev = B[B.length - 1];
      if (prev && prev.key === first && prev.items.length < 2 && L.length > 3 && !p.late && !prev.items[0].late) prev.items.push(p); else B.push({ key: first, items: [p] }); });
    const by = TH - 18.2, bh = 14.6, gap = 1.6, bw = B.length ? (mainW - (B.length - 1) * gap) / B.length : mainW;
    B.forEach((b, i) => {
      const x0 = xM + i * (bw + gap), I = b.items, ordered = I.some(p => (x.q || [])[p.i] > 0);
      rr(x0, by, bw, bh, 1.5); g.fillStyle = ordered ? "#fff4cf" : CREAM; g.fill(); g.strokeStyle = GOLD; g.lineWidth = mm(ordered ? 0.6 : 0.3); g.stroke();
      const unit = I[0].unit && I[0].unit !== "isa" ? " / " + I[0].unit : "";
      text(x0 + bw / 2, by + 3.9, I.length > 1 ? I[0].name.split(" ")[0] : I[0].name, 700, 7.6, NAVY, "center", sans, bw - 2.5);
      text(x0 + bw / 2, by + 7.4, I.map(p => (x.late && p.late ? Z().money(p.late) : Z().money(p.price))).join("  na  ") + unit, 700, 7, INK, "center", sans, bw - 3);
      const qtxt = I.map(p => { const q = (x.q || [])[p.i] || 0; return (I.length > 1 ? Z().money(p.price).replace(/\s?Ar$/, "") + ": " : "") + String(q).replace(".", ",") + (p.unit && p.unit !== "isa" ? " " + p.unit : ""); }).join("   ");
      text(x0 + 2.5, by + 12.6, (I[0].decimal ? "Kilao: " : "Isa: "), 400, 6.4, GREY);
      text(x0 + bw - 2.5, by + 12.6, ordered ? qtxt : "–", 700, 7.4, ordered ? INK : GREY, "right", sans, bw - 12);
    });
    // QR + number + delivery date
    qr("ZAT-" + no, xQ + 2.5, 4.2, 27);
    text(xQ + 16, 36.6, "N° " + no, 700, 13, INK, "center");
    const D = C.deliveries || [];
    if (D.length) {
      text(xQ + 16, 41.2, "Daty fanaterana:", 700, 6.4, NAVY, "center");
      D.slice(0, 3).forEach((d, i) => {
        const yy = 45.2 + i * 3.9, label = d.split("-").reverse().join("/"); font(700, 7); const w = g.measureText(label).width / K + 3.4, x0 = xQ + 16 - w / 2;
        box(x0, yy - 2.4, 2.5, x.delivery === d);
        text(x0 + 3.4, yy, label, x.delivery === d ? 700 : 400, 7, x.delivery === d ? NAVY : GREY);
      });
      text(xQ + 16, 45.2 + Math.min(3, D.length) * 3.9 + 1.2, "Misaotra betsaka!", 700, 6.4, GOLD, "center");
    } else text(xQ + 16, 43, "Misaotra betsaka!", 700, 7, GOLD, "center");
    return c;
  }
  function tkFind(n) { return (tkLast && tkLast.n === n) ? tkLast : (tkForm && tkForm.n === n ? tkForm : (tk.tickets || []).find(y => y.n === n)); }
  /* WhatsApp: the picture goes straight to WhatsApp in the Android app (new APK), or through the phone's share menu
     in the browser; with neither, the text message is opened in WhatsApp. */
  async function shareWhatsApp(n) {
    const x = tkFind(n); if (!x) return;
    const c = await tkImage(x);
    if (window.ZAApp && typeof window.ZAApp.shareImage === "function") {
      window.ZAApp.shareImage(c.toDataURL("image/png").split(",")[1], tkText(x), "whatsapp"); return;
    }
    if (await tkShareFile(c, x)) return;
    const d = String(x.phone || "").replace(/\D/g, ""), intl = /^0\d{9}$/.test(d) ? "261" + d.slice(1) : /^261\d{9}$/.test(d) ? d : "";
    window.open("https://wa.me/" + intl + "?text=" + encodeURIComponent(tkText(x)), "_blank");
  }
  async function tkShareFile(c, x) {
    const blob = await new Promise(res => c.toBlob(res, "image/png"));
    const file = window.File ? new File([blob], "e-ticket-" + x.n + ".png", { type: "image/png" }) : null;
    try { if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: tkText(x) }); return true; } } catch (e) { return true; /* cancelled */ }
    return false;
  }
  /* "Sary": share the picture with any app, or save it */
  async function shareImage(n) {
    const x = tkFind(n); if (!x) return;
    const c = await tkImage(x);
    if (window.ZAApp && typeof window.ZAApp.shareImage === "function") { window.ZAApp.shareImage(c.toDataURL("image/png").split(",")[1], tkText(x), ""); return; }
    if (await tkShareFile(c, x)) return;
    const a = document.createElement("a"); a.href = c.toDataURL("image/png"); a.download = "e-ticket-" + n + ".png"; document.body.appendChild(a); a.click(); a.remove();
  }
  async function newETicket() {
    const { t } = Z();
    tkMsg = ""; tkErr = ""; tkBusy = true; render();
    try {
      const r = await api("ticket_new");
      if (r.ok) { if (r.cfg) tk.cfg = r.cfg; (tk.tickets = tk.tickets || []).push(r.ticket); tkForm = Object.assign({}, r.ticket); }
      else if (r.error === "session_expired") { tkBusy = false; return logout("m.session_expired"); }
      else tkErr = t("m.error");
    } catch (e) { tkErr = t("tk.offline"); }
    tkBusy = false; render();
  }

  async function loadTickets() {
    if (tkLoading) return;
    tkLoading = true; tkErr = "";
    try {
      const r = await api("tickets_mine");
      if (r.ok) tk = r; else if (r.error === "session_expired") { tkLoading = false; return logout("m.session_expired"); } else tkErr = "m.error";
    } catch (e) { tkErr = "tk.offline"; }
    tkLoading = false; render();
  }
  function homeTicketsHTML() {
    const { t } = Z();
    const x = data.tickets;
    if (!x || !x.count) return "";
    return `<button class="card tk-home" data-tab="tickets"><span class="tk-home__ico">🎟</span>
      <span><strong>${t("tk.title")}</strong><span class="muted small">${t("tk.home_line", { n: x.count, held: x.held, unpaid: x.unpaid, paid: x.paid })}</span></span><span class="more-chev">›</span></button>`;
  }
  function ticketsHTML() {
    const { t, esc, money } = Z();
    if (!tk) { if (!tkLoading && !tkErr) loadTickets(); return tkErr ? `<div class="alert alert--err">${t(tkErr)}</div><button class="btn btn--navy btn--small" data-tk-reload>${t("m.retry")}</button>` : `<p class="muted">${t("common.loading")}</p>`; }
    if (tkForm) return tkFormHTML();
    const L = tk.tickets || [];
    const sold = L.filter(x => x.code === "unpaid" || x.code === "part" || x.code === "paid");
    const due = sold.reduce((s, x) => s + x.due, 0), paid = sold.reduce((s, x) => s + x.paid, 0);
    return `
      ${tkMsg ? `<div class="alert alert--ok">${esc(tkMsg)}${tkLast && tkLast.buyer ? tkShareHTML(tkLast) : ""}</div>` : ""}
      <div class="tk-sum">
        <div><strong>${L.length}</strong><span>${t("tk.taken")}</span></div>
        <div><strong>${sold.length}</strong><span>${t("tk.sold")}</span></div>
        <div><strong>${money(paid)}</strong><span>${t("tk.received")}</span></div>
        <div><strong>${money(Math.max(0, due - paid))}</strong><span>${t("tk.rest")}</span></div>
      </div>
      <div class="card tk-open">
        <button class="btn btn--gold" data-tk-scan>📷 ${t("tk.scan")}</button>
        <button class="btn btn--outline" data-tk-new>📞 ${t("tk.new_e")}</button>
        <form class="inline tk-num" id="tk-num"><input name="n" inputmode="numeric" placeholder="${t("tk.number_ph")}" aria-label="${t("tk.number_ph")}"><button class="btn btn--outline btn--small" type="submit">${t("tk.open")}</button></form>
        ${tkErr ? `<div class="alert alert--err">${esc(tkErr)}</div>` : ""}
        <p class="hint">${t("tk.hint")}</p>
        ${tk.can_manage ? `<a class="linkbtn" href="tapakila.html">📄 ${t("tk.report_link")}</a>` : ""}
      </div>
      ${tk.can_manage || (data.member.can || {}).broadcast ? tkRemindHTML() : ""}
      <h3>${t("tk.mine")}</h3>
      ${L.length ? `<ul class="tk-list">${L.map(x => `<li><button class="tk-item" data-tk="${esc(x.n)}">
          <span class="tk-no">N° ${esc(x.n)}</span>
          <span class="tk-who">${x.buyer ? esc(x.buyer) : `<span class="muted">–</span>`}${x.due ? `<span class="muted small">${money(x.paid)} / ${money(x.due)}${x.delivery ? " · 🚚 " + esc(x.delivery.split("-").reverse().join("/").slice(0, 5)) : ""}</span>` : ""}</span>
          <span class="tk-st tk-st--${x.code}">${t(TK_ST[x.code] || "tk.st_held")}</span></button></li>`).join("")}</ul>`
        : `<p class="muted">${t("tk.none")}</p>`}`;
  }
  function tkFormHTML() {
    const { t, esc, money } = Z();
    const x = tkForm, C = tk.cfg, PR = C.products || [];
    const lateP = PR.filter(p => p && p.late);
    return `
      <form class="card form tk-form${x.locked ? " is-locked" : ""}" id="tk-form">
        <h3>🎟 N° ${esc(x.n)}</h3>
        ${x.claim ? `<p class="alert alert--ok">${t("tk.claim")}</p>` : ""}
        ${x.note === "e-ticket" && !x.buyer ? `<p class="alert alert--ok">${t("tk.e_new", { n: esc(x.n) })}</p>` : ""}
        ${x.buyer && x.code !== "held" ? `<div class="tk-share-box">${tkShareHTML(x)}</div>` : ""}
        ${!x.locked && x.member_name && x.member_id && x.member_id !== data.member.id ? `<p class="alert alert--info tk-other">${t("tk.for_other", { name: esc(x.member_name) })}</p>` : ""}
        ${x.entered_by && x.entered_by.indexOf(data.member.name) !== 0 ? `<p class="hint">${t("tk.entered_by", { name: esc(x.entered_by) })}</p>` : ""}
        ${x.locked ? `<p class="alert alert--err">🔒 ${t("tk.locked", { name: esc(x.member_name || "?") })}</p>` : ""}
        <fieldset class="tk-fields"${x.locked ? " disabled" : ""}>
        <div><label>${t("tk.buyer")} <span class="req">*</span></label><input name="buyer" maxlength="120" value="${esc(x.buyer || "")}" autocomplete="off"></div>
        <div><label>${t("tk.phone")}</label><input name="phone" type="tel" inputmode="tel" value="${esc(x.phone || "")}" placeholder="034 00 000 00"></div>
        <fieldset class="tk-prod"><legend>${t("tk.products")}</legend>
          <div class="tk-qgrid">${PR.map((p, i) => p ? `<div><label>${esc(p.name)} <span class="muted small">(${money(p.price)}${p.unit && p.unit !== "isa" ? " / " + esc(p.unit) : ""})</span></label>
            <input name="q${i}" type="number" inputmode="decimal" min="0" step="${p.decimal ? "0.5" : "1"}" value="${(x.q || [])[i] ? esc(x.q[i]) : ""}" placeholder="0"></div>` : "").join("")}</div>
          ${lateP.length ? `<label class="choice tk-late"><input type="checkbox" name="late"${x.late ? " checked" : ""}> ${t("tk.late2", { what: esc(lateP.map(p => p.name).join(", ")), when: esc(C.late_label || ""), p: lateP.map(p => money(p.late) + (p.unit !== "isa" ? "/" + esc(p.unit) : "")).join(", ") })}</label>` : ""}
          <p class="tk-total">${t("tk.total")}: <strong id="tk-total">${money(tkDue(x, C))}</strong></p>
        </fieldset>
        ${(tk.cfg.deliveries || []).length ? `<fieldset class="tk-del"><legend>${t("tk.delivery")}</legend>
          ${tk.cfg.deliveries.map(d => `<label class="choice"><input type="radio" name="delivery" value="${esc(d)}"${x.delivery === d ? " checked" : ""}> ${esc(Z().fmtDate(d))}</label>`).join("")}
          <label class="choice"><input type="radio" name="delivery" value=""${!x.delivery ? " checked" : ""}> <span class="muted">${t("tk.no_delivery")}</span></label>
        </fieldset>` : ""}
        <div><label>${t("tk.paid")}</label>
          <div class="inline"><input name="paid" type="number" inputmode="numeric" min="0" step="500" value="${x.paid ? esc(x.paid) : ""}" placeholder="0">
          <button class="btn btn--outline btn--small" type="button" data-tk-full>${t("tk.paid_all")}</button></div></div>
        <div><label>${t("tk.note")}</label><input name="note" maxlength="300" value="${esc(x.note || "")}"></div>
        </fieldset>
        ${tkErr ? `<div class="alert alert--err">${esc(tkErr)}</div>` : ""}
        <div class="inline">${x.locked ? "" : `<button class="btn btn--gold" type="submit" ${tkBusy ? "disabled" : ""}>${tkBusy ? t("common.loading") : t("e.save")}</button>`}
          <button class="btn btn--outline" type="button" data-tk-cancel>${t("m.confirm_no")}</button></div>
      </form>`;
  }
  async function openTicket(raw) {
    const { t } = Z();
    const n = tkNo(raw);
    tkMsg = ""; tkErr = "";
    if (!n) { tkErr = t("tk.bad_code", { code: String(raw || "").slice(0, 30) }); render(); return; }
    const local = tk && (tk.tickets || []).find(x => x.n === n);
    if (local) { tkForm = Object.assign({}, local); render(); return; }
    tkBusy = true; render();
    try {
      const r = await api("ticket_get", { n });
      if (r.ok) { tkForm = Object.assign({}, r.ticket, { claim: !!r.claim || r.ticket.code === "free", locked: !!r.locked }); if (r.cfg) tk.cfg = r.cfg; }
      else if (r.error === "not_yours") tkErr = t("tk.not_yours", { n, name: r.holder || "?" });
      else if (r.error === "session_expired") { tkBusy = false; return logout("m.session_expired"); }
      else tkErr = t("m.error");
    } catch (e) { tkErr = t("tk.offline"); }
    tkBusy = false; render();
  }
  async function saveTicket(f) {
    const { t } = Z();
    const v = k => f.elements[k].value.trim();
    const x = { n: tkForm.n, buyer: v("buyer").replace(/\s+/g, " "), phone: v("phone"), q: [0, 1, 2, 3].map(i => (f.elements["q" + i] ? f.elements["q" + i].value.trim() : "")), paid: v("paid"), note: v("note"),
                delivery: (f.querySelector("input[name=delivery]:checked") || {}).value || "", late: !!(f.elements.late && f.elements.late.checked) };
    Object.assign(tkForm, x);
    const due = tkDue(x, tk.cfg);
    tkErr = "";
    if (!x.buyer && due > 0) { tkErr = t("tk.need_buyer"); render(); return; }
    if (x.phone && x.phone.replace(/\D/g, "").length < 9) { tkErr = t("err.bad_phone"); render(); return; }
    tkBusy = true; render();
    try {
      const r = await api("ticket_sell", x);
      if (r.ok) {
        const L = tk.tickets || (tk.tickets = []);
        const i = L.findIndex(y => y.n === r.ticket.n);
        if (r.ticket.member_id === data.member.id || !r.ticket.member_id) { if (i >= 0) L[i] = r.ticket; else L.push(r.ticket); }
        L.sort((a, b) => a.n < b.n ? -1 : 1);
        if (data.tickets) { data.tickets.count = L.length; data.tickets.held = L.filter(y => y.code === "held").length; data.tickets.unpaid = L.filter(y => y.code === "unpaid" || y.code === "part").length; data.tickets.paid = L.filter(y => y.code === "paid").length; }
        tkMsg = t("tk.saved", { n: r.ticket.n }); tkForm = null; tkLast = r.ticket;
      } else if (r.error === "not_yours") tkErr = t("tk.not_yours", { n: x.n, name: r.holder || "?" });
      else if (r.error === "missing_buyer") tkErr = t("tk.need_buyer");
      else if (r.error === "sold_locked") { tkErr = t("tk.locked", { name: r.holder || "?" }); tkForm.locked = true; }
      else if (r.error === "session_expired") { tkBusy = false; return logout("m.session_expired"); }
      else tkErr = t("m.error");
    } catch (e) { tkErr = t("tk.offline"); }
    tkBusy = false; render(); window.scrollTo(0, 0);
  }
  /* camera (same library as the phone app, downloaded the first time) */
  let tkScanner = null, qrLibP = null;
  function loadQrLib() {
    if (window.Html5Qrcode) return Promise.resolve(true);
    if (!qrLibP) qrLibP = new Promise(res => { const s = document.createElement("script"); s.src = "assets/vendor/html5-qrcode.min.js"; s.onload = () => res(!!window.Html5Qrcode); s.onerror = () => { qrLibP = null; res(false); }; document.head.appendChild(s); });
    return qrLibP;
  }
  async function scanTicket() {
    const { t } = Z();
    let box = document.getElementById("tk-scanner");
    if (!box) {
      box = document.createElement("div"); box.id = "tk-scanner"; box.className = "scanner";
      box.innerHTML = `<div class="scanner__box"><div id="tk-reader"></div><p class="scanner__msg" id="tk-scan-msg"></p><button class="btn btn--gold" type="button" id="tk-scan-close">${t("e.scan_stop")}</button></div>`;
      document.body.appendChild(box);
      box.querySelector("#tk-scan-close").addEventListener("click", closeTicketScan);
    }
    box.hidden = false;
    const msg = box.querySelector("#tk-scan-msg"); msg.textContent = t("tk.scan_hint");
    if (!(await loadQrLib())) { msg.textContent = t("e.camera_error"); return; }
    if (box.hidden) return;
    tkScanner = new Html5Qrcode("tk-reader");
    try {
      await tkScanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 230, height: 230 } }, text => {
        if (navigator.vibrate) navigator.vibrate(80);
        closeTicketScan(); openTicket(text);
      });
    } catch (e) { msg.textContent = t("e.camera_error"); }
  }
  async function closeTicketScan() {
    const box = document.getElementById("tk-scanner");
    if (tkScanner) { const s = tkScanner; tkScanner = null; try { await s.stop(); s.clear(); } catch (e) { /* already stopped */ } }
    if (box) box.hidden = true;
  }

  /* ---------- messages (Hafatra) ----------
     Every SMS / app notification sent to the member is kept in the Sheet
     (tab "Hafatra"); here the member reads and deletes them. */
  const KIND_ICO = { fivoriana: "📅", hamonjy: "⛪", hafa: "📢", asa: "✅", fitaovana: "🧰", tsingerintaona: "🎂", tapakila: "🎟" };
  let openMsg = null;          // message shown in full
  let delMsg = null;           // message waiting for "delete?" confirmation ("read" = all read ones)
  function msgs() { return (data && data.messages) || []; }
  function unreadCount() { return data ? (typeof data.unread === "number" ? data.unread : msgs().filter(x => !x.read).length) : 0; }
  function msgDate(iso) {
    const { fmtDate } = Z();
    const d = String(iso || "");
    return fmtDate(d.slice(0, 10)) + (d.length > 10 ? " · " + d.slice(11, 16) : "");
  }
  function applyInbox(r) { if (r && r.ok && r.messages) { data.messages = r.messages; data.unread = r.unread; saveMe(); } }
  function markRead(ids, all) {
    let changed = 0;
    msgs().forEach(x => { if (!x.read && (all || ids.indexOf(x.id) >= 0)) { x.read = true; changed++; } });
    if (!changed) return;
    data.unread = all ? 0 : Math.max(0, (data.unread || 0) - changed);
    api("msg_read", all ? { all: true } : { ids }).then(applyInbox).then(render).catch(() => {});
  }
  function deleteMsgs(ids, readAll) {
    data.messages = msgs().filter(x => !(ids.indexOf(x.id) >= 0 || (readAll && x.read)));
    delMsg = null; render();
    api("msg_delete", readAll ? { read_all: true } : { ids }).then(applyInbox).then(render).catch(() => {});
  }
  function msgHTML(x, compact) {
    const { t, esc } = Z();
    const open = openMsg === x.id;
    const confirm = delMsg === x.id;
    return `<li class="msg ${x.read ? "" : "msg--new"} ${open ? "is-open" : ""}">
      <button class="msg__main" data-msg="${esc(x.id)}">
        <span class="msg__ico">${KIND_ICO[x.kind] || "✉"}</span>
        <span class="msg__body">
          <span class="msg__top"><strong>${t("m.kind_" + (KIND_ICO[x.kind] ? x.kind : "hafa"))}</strong><span class="muted small">${msgDate(x.date)}</span></span>
          <span class="msg__text">${esc(x.text)}</span>
        </span>
        ${x.read ? "" : '<span class="msg__dot" aria-label="new"></span>'}
      </button>
      ${compact ? "" : confirm
        ? `<div class="msg__confirm"><span>${t("m.inbox_del_q")}</span><button class="btn btn--small btn--out" data-msg-del-yes="${esc(x.id)}">${t("m.inbox_del")}</button><button class="btn btn--outline btn--small" data-msg-del-no>${t("m.confirm_no")}</button></div>`
        : `<button class="msg__del" data-msg-del="${esc(x.id)}" aria-label="${t("m.inbox_del")}">🗑</button>`}
    </li>`;
  }
  function inboxHTML() {
    const { t } = Z();
    const list = msgs();
    if (!list.length) return `<div class="card center muted">✉<br>${t("m.inbox_empty")}</div>`;
    const unread = list.filter(x => !x.read).length, read = list.length - unread;
    return `
      <div class="inbox-actions">
        ${unread ? `<button class="btn btn--outline btn--small" data-msg-all-read>✓ ${t("m.inbox_read_all")}</button>` : ""}
        ${read ? (delMsg === "read"
          ? `<span class="msg__confirm"><span>${t("m.inbox_del_read_q", { n: read })}</span><button class="btn btn--small btn--out" data-msg-del-read-yes>${t("m.inbox_del")}</button><button class="btn btn--outline btn--small" data-msg-del-no>${t("m.confirm_no")}</button></span>`
          : `<button class="btn btn--outline btn--small" data-msg-del-read>🗑 ${t("m.inbox_del_read")}</button>`) : ""}
      </div>
      <ul class="msgs">${list.map(x => msgHTML(x)).join("")}</ul>`;
  }
  /* Birthday greeting on the member's home screen (the SMS / notification come from the server) */
  function birthdayHTML() {
    const { t, esc } = Z();
    const b = data.member && data.member.birth;
    if (!b) return "";
    const now = new Date(), y = now.getFullYear();
    let md = b.slice(5, 10);
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    if (md === "02-29" && !leap) md = "02-28";
    const today = ("0" + (now.getMonth() + 1)).slice(-2) + "-" + ("0" + now.getDate()).slice(-2);
    if (md !== today) return "";
    return `<div class="card bday"><span class="bday__ico">🎂</span><div><strong>${t("m.bday_title", { name: esc(data.member.name) })}</strong>
      <p>${t("m.bday_text")}</p></div></div>`;
  }

  function homeInboxHTML() {
    const { t } = Z();
    const fresh = msgs().filter(x => !x.read);
    if (!fresh.length) return "";
    return `
      <section class="home-sec home-inbox">
        <div class="home-sec__head"><h3>📩 ${t("m.inbox_new")} <span class="count">${unreadCount()}</span></h3><button class="link-btn" data-tab="inbox">${t("m.home_see_all")} ›</button></div>
        <ul class="msgs">${fresh.slice(0, 3).map(x => msgHTML(x, true)).join("")}</ul>
      </section>`;
  }
  function topBarHTML() {
    const { t, esc } = Z();
    const m = data.member, n = unreadCount();
    return `<div class="m-top">
      <button class="m-top__me" data-open-drawer>${avatarHTML("m-top__img")}<span><strong>${esc(m.name)}</strong><span class="muted small">${esc(m.id)}${m.office_role ? " · " + esc(m.office_role) : ""}</span></span></button>
      ${data._stale ? `<span class="m-offline" title="${t("m.offline_data", { date: esc(String(data._saved || "").slice(0, 16).replace("T", " ")) })}">📴</span>` : ""}
      <button class="m-bell" data-tab="inbox" aria-label="${t("m.inbox_title")}">${svg("bell")}${n ? `<i class="m-bell__badge">${n > 99 ? "99+" : n}</i>` : ""}</button>
    </div>`;
  }

  /* ---------- themes (saved on this phone; app.js applies them on every page) ---------- */
  const THEMES = [["classic", "m.theme_classic"], ["dark", "m.theme_dark"], ["forest", "m.theme_green"], ["flower", "m.theme_rose"]];
  function themeHTML() {
    const { t } = Z();
    const cur = (window.ZA.theme && window.ZA.theme()) || "classic";
    return `<p class="muted">${t("m.theme_intro")}</p>
      <div class="themes">${THEMES.map(([id, k]) => `
        <button class="theme-card theme-card--${id} ${cur === id ? "is-on" : ""}" data-theme-pick="${id}">
          <span class="theme-card__demo"><i></i><i></i><i></i></span>
          <strong>${t(k)}</strong>${cur === id ? `<span class="badge badge--done">✓</span>` : ""}
        </button>`).join("")}</div>`;
  }

  /* ---------- Fandraisana: unfinished goals, my tasks, my commission's tasks ---------- */
  const HOME_MAX = 5;
  function homeGoalsHTML() {
    const { t, esc } = Z();
    const open = (data.goals || []).filter(g => !(g.steps.length && g.steps.every(x => x.status === "done")));
    if (!open.length) return "";
    return `
      <section class="home-sec">
        <div class="home-sec__head"><h3>🎯 ${t("m.home_goals")}</h3><button class="link-btn" data-tab="goals">${t("m.home_see_all")} ›</button></div>
        <div class="home-goals">${open.slice(0, HOME_MAX).map(g => {
          const total = g.steps.length, done = g.steps.filter(x => x.status === "done").length;
          const pct = total ? Math.round(done / total * 100) : 0;
          const next = g.steps.find(x => x.status !== "done");
          return `<button class="home-goal" data-open-goal="${esc(g.id)}">
            <span class="home-goal__top"><strong>${esc(g.title)}</strong><span class="muted small">${done}/${total}</span></span>
            <span class="progress"><span class="progress__bar" style="width:${pct}%"></span></span>
            ${next ? `<span class="muted small">${t("m.home_next")}: ${esc(next.title)}</span>` : ""}
          </button>`;
        }).join("")}</div>
      </section>`;
  }
  function homeTasksHTML() {
    const { t, esc } = Z();
    const m = data.member, tasks = data.tasks || [];
    const notDone = x => x.status !== "done";
    const byDue = (a, b) => ((a.due || "9") < (b.due || "9") ? -1 : 1);
    // tasks given to me personally (by ID, or by name in test mode)
    const personal = x => String(x.assignee || "").toUpperCase() === String(m.id).toUpperCase() || (!x.assignee && x.mine && x.assignee_label === m.name);
    const mine = tasks.filter(x => notDone(x) && personal(x)).sort(byDue);
    const ids = new Set(mine.map(x => x.id));
    const commTasks = m.commission ? tasks.filter(x => notDone(x) && x.commission === m.commission && !ids.has(x.id)).sort(byDue) : [];
    const block = (title, list, emptyKey, jump) => `
      <section class="home-sec">
        <div class="home-sec__head"><h3>${title}</h3>${list.length > HOME_MAX ? `<button class="link-btn" data-comm-jump="${esc(jump)}">${t("m.home_see_all")} (${list.length}) ›</button>` : ""}</div>
        ${list.length ? `<ul class="home-steps">${list.slice(0, HOME_MAX).map(homeStepHTML).join("")}</ul>` : `<p class="muted small">${t(emptyKey)}</p>`}
      </section>`;
    return block("👤 " + t("m.home_mytasks"), mine, "m.home_no_mytasks", "mine") +
      (m.commission ? block(`${COMM_ICON[m.commission] || "🤝"} ${t("m.home_commtasks", { name: esc(m.commission) })}`, commTasks, "m.home_no_commtasks", m.commission) : "");
  }
  // short version of a task for the home screen: title, status, due date, "done" button
  function homeStepHTML(x) {
    const { t, esc, fmtDate } = Z();
    const late = x.due && x.due < new Date().toISOString().slice(0, 10);
    return `<li class="home-step">
      <span class="home-step__dot home-step__dot--${esc(x.status)}"></span>
      <span class="home-step__main">
        <strong>${esc(x.title)}</strong>
        <span class="muted small">${esc(x.assignee_label || "")}${x.due ? ` · <span class="${late ? "is-late" : ""}">${t("m.task_due")}: ${fmtDate(x.due)}</span>` : ""}</span>
        ${x.can_edit ? `<span class="home-step__act">${doneButton(x)}</span>` : ""}
      </span>
      <span class="badge badge--${esc(x.status)}">${t("goals." + x.status)}</span>
    </li>`;
  }
  function openDrawer() { drawer = true; pushNav({ drawer: true }); render(); }
  function closeDrawer() { if (drawer) history.back(); }
  function openForm(kind) { form = kind; notice = ""; pushNav({ form: kind }); render(); }
  function closeForm() { if (form) history.back(); }

  /* ---------- actions ---------- */
  let serverDetail = "";
  async function login(identifier, pin) {
    lastIdent = identifier;
    busy = true; message = ""; render();
    try {
      const r = await api("login", { identifier, pin, keep: true });
      if (r.ok) {
        token = r.token; saveToken(token); await loadMe();
        // came from Fianarana Solfa: go back there once logged in
        if (data && /(?:\?|&)next=solfa\b/.test(location.search)) { location.href = "solfa/"; return; }
      }
      else if (r.error === "server" || !["locked", "unknown_id", "inactive", "bad_credentials", "missing_fields"].includes(r.error)) { message = "m.server_error"; serverDetail = r.detail || r.error || ""; }
      else message = { locked: "m.locked", unknown_id: "m.login_unknown", inactive: "m.login_inactive", bad_credentials: "m.login_bad_pin" }[r.error] || "m.login_error";
    } catch (e) { message = "m.error"; }
    busy = false; render();
  }
  async function loadMe() {
    let r;
    try { r = await api("me"); }
    catch (e) {                                   // no internet: keep the saved copy
      if (data) { data._stale = true; return; }
      throw e;
    }
    if (!r.ok) {
      if (r.error === "session_expired") { logout("m.session_expired"); return; }
      if (data) { data._stale = true; return; }
      logout("m.error"); return;
    }
    data = r; fullFinance = null; lastLoad = Date.now();
    saveMe();
    registerPush();
    if (!comm) comm = data.member.commission && (data.commissions || []).includes(data.member.commission) ? data.member.commission : "mine";
  }
  /* pull down from the top (Android app): new data from the Sheet without closing the app */
  window.ZA_REFRESH = async function () {
    if (!token || !data) { location.reload(); return; }
    try { await loadMe(); } catch (e) { /* offline: keep what is shown */ }
    if (tab === "tickets") { tk = null; tkForm = null; }
    render();
  };

  /* ---------- Android app: notifications ----------
     Inside the app, window.ZAApp gives this phone's Firebase address; it is
     saved in the Sheet (tab "Finday app") so the phone gets the notifications. */
  const PUSH_KEY = "za_push_sent";
  function pushTok() { try { return window.ZAApp ? String(window.ZAApp.pushToken() || "") : ""; } catch (e) { return ""; } }
  function registerPush(tries) {
    if (!window.ZAApp || !token || !data || data.sample) return;
    const tok = pushTok();
    if (!tok) { if ((tries || 0) < 10) setTimeout(() => registerPush((tries || 0) + 1), 3000); return; }
    const mark = data.member.id + "|" + tok;
    let done = ""; try { done = localStorage.getItem(PUSH_KEY) || ""; } catch (e) { /* ignore */ }
    if (done === mark) return;
    let device = ""; try { device = window.ZAApp.device(); } catch (e) { /* ignore */ }
    api("push_register", { fcm: tok, device }).then(r => {
      if (r && r.ok) { try { localStorage.setItem(PUSH_KEY, mark); } catch (e) { /* ignore */ } }
    }).catch(() => {});
  }
  function logout(msg) {
    if (token && msg === undefined) {
      const tok = pushTok();
      try { localStorage.removeItem(PUSH_KEY); } catch (e) { /* ignore */ }
      // stop the notifications for this phone, then close the session
      (tok ? api("push_unregister", { fcm: tok }).catch(() => {}) : Promise.resolve()).then(() => api("logout").catch(() => {}));
    }
    token = null; data = null; fullFinance = null; saveToken(null); drawer = false; form = null;
    tab = "home"; saveTab();
    message = msg || ""; render();
  }
  // The task is shown as done at once; the Sheet is updated in the background
  // (no full reload, which made it slow). If the Sheet refuses, the task comes back.
  let taskErr = "";
  function setTaskStatus(id, status, date) {
    const upd = x => { if (String(x.id) === String(id)) { x.status = status; x.done_date = date; } };
    (data.tasks || []).forEach(upd);
    (data.goals || []).forEach(g => (g.steps || []).forEach(upd));
  }
  async function markDone(id) {
    const t = (data.tasks || []).find(x => String(x.id) === String(id))
      || [].concat(...(data.goals || []).map(g => g.steps || [])).find(x => String(x.id) === String(id));
    const before = t ? { status: t.status, done_date: t.done_date } : null;
    const today = new Date().toISOString().slice(0, 10);
    confirmTask = null;
    setTaskStatus(id, "done", today); saveMe(); render();
    const undo = msg => {
      if (before) setTaskStatus(id, before.status, before.done_date);
      saveMe(); taskErr = msg; render();
      setTimeout(() => { taskErr = ""; render(); }, 6000);
    };
    if (!navigator.onLine) { undo("m.need_online"); return; }
    try {
      const r = await api("task_done", { task_id: id });
      if (r.ok) return;
      if (r.error === "session_expired") return logout("m.session_expired");
      undo(r.error === "forbidden" ? "m.task_forbidden" : "m.error");
    } catch (e) { undo("m.error"); }
  }
  async function changePhoto(file) {
    photoMsg = "";
    if (!navigator.onLine) { photoMsg = "m.photo_online"; render(); return; }
    busy = true; render();
    try {
      const image = await window.ZACard.processPhoto(file);
      const r = await api("my_photo", { image });
      if (r.ok) { data.member.photo = r.photo || ""; data.member.photo_data = image; photoMsg = "m.photo_saved"; }
      else if (r.error === "session_expired") return logout("m.session_expired");
      else photoMsg = "m.error";
    } catch (e) { photoMsg = "m.error"; }
    busy = false; render();
  }
  async function loadFullFinance() {
    busy = true; render();
    try {
      const r = await api("finance_all");
      if (r.ok) fullFinance = r.finance.recent;
      else if (r.error === "session_expired") return logout("m.session_expired");
    } catch (e) { /* ignore */ }
    busy = false; render();
  }
  async function submitForm(kind, f) {
    const v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    const payload = kind === "task"
      ? { commission: v("commission"), goal_id: v("goal"), title: v("title"), assignee: v("assignee"), due: v("due"), visible: f.elements.visible.checked }
      : { title: v("title"), description: v("description"), due: v("due"), visible: f.elements.visible.checked };
    if (!payload.title || (kind === "task" && !payload.goal_id)) { notice = "err.missing_fields"; render(); return; }
    busy = true; render();
    try {
      const r = await api(kind === "task" ? "add_task" : "add_goal", payload);
      if (r.ok) { await loadMe(); notice = kind === "task" ? "m.task_added" : "m.goal_added"; if (kind === "task") showTasks = true; form = null; history.back(); }
      else if (r.error === "session_expired") return logout("m.session_expired");
      else notice = "err." + r.error;
    } catch (e) { notice = "m.error"; }
    busy = false; render();
  }

  /* ---------- rendering ---------- */
  function render() {
    const root = document.getElementById("members-app");
    if (!root || !Z()) return;
    if (token && !data) {
      document.body.classList.remove("has-tabbar");
      if (busy) { root.innerHTML = `<p class="center muted">${Z().t("common.loading")}</p>`; return; }
      // logged in, but nothing saved on the phone yet and no internet
      root.innerHTML = `<div class="card login-card center"><p>📴 ${Z().t("m.offline_first")}</p>
        <button class="btn btn--navy" id="m-retry">${Z().t("m.retry")}</button></div>`;
      root.querySelector("#m-retry").addEventListener("click", () => { message = ""; window.renderMembersPage(); });
      return;
    }
    if (!token || !data) {
      document.body.classList.remove("has-tabbar");
      root.innerHTML = loginHTML();
      const f = root.querySelector("form");
      f.addEventListener("submit", e => { e.preventDefault(); login(f.identifier.value, f.pin.value); });
      return;
    }
    const { t } = Z();
    document.body.classList.add("has-tabbar");
    root.innerHTML = `
      ${data.sample ? `<p class="demo-note">${t("m.demo_hint")}</p>` : ""}
      ${topBarHTML()}
      ${taskErr ? `<div class="alert alert--err">${t(taskErr)}</div>` : ""}
      ${data._stale ? `<p class="m-offline-note">📴 ${t("m.offline_data", { date: Z().esc(String(data._saved || "").slice(0, 16).replace("T", " ")) })}</p>` : ""}
      ${screenHTML()}
      ${tabBarHTML()}
      <div class="drawer-backdrop ${drawer ? "is-open" : ""}" data-close-drawer></div>
      <aside class="drawer ${drawer ? "is-open" : ""}" aria-hidden="${!drawer}">
        <div class="drawer__head"><strong>${t("m.tab_me")}</strong><button class="drawer__close" data-close-drawer aria-label="${t("m.close")}">✕</button></div>
        <div class="drawer__body">${profileHTML()}</div>
      </aside>`;
    bind(root);
  }

  function secHead(icon, key) { return `<div class="sec-head"><span class="sec-ico">${icon}</span><h2>${Z().t(key)}</h2></div>`; }

  function avatarHTML(cls) {
    const m = data.member;
    if (window.ZACard) return window.ZACard.photoHTML({ id: m.id, name: m.name, photo: m.photo, photo_data: m.photo_data }, cls);
    return `<div class="${cls}"><span>${Z().esc(m.name.slice(0, 1))}</span></div>`;
  }

  function heroHTML() {
    const { t, esc, fmtDate } = Z();
    const m = data.member, can = m.can || {};
    const d = new Date(); const iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    return `
      <div class="dash-hero">
        <div class="dash-hero__text">
          <div class="dash-hero__date">${fmtDate(iso)}</div>
          <h2>${t("m.hello", { name: esc(m.name) })}</h2>
          <div class="dash-hero__chips">
            <span>${esc(m.id)}</span>
            ${m.commission ? `<span>${COMM_ICON[m.commission] || ""} ${esc(m.commission)}</span>` : ""}
            ${m.office_role ? `<span>${esc(m.office_role)}</span>` : ""}
          </div>
          ${can.tx || can.fees || can.confirm || can.materials || can.attendance || can.cards
            ? `<a class="btn btn--gold btn--small mt-s" href="fampidirana.html">${t("nav.entry")}</a>` : ""}
          ${can.letters ? `<a class="btn btn--outline-light btn--small mt-s" href="taratasy.html">✉ ${t("l.title")}</a>` : ""}
          <a class="btn btn--outline-light btn--small mt-s" href="solfa/">🎵 ${t("m.solfa")}</a>
        </div>
        <button class="dash-avatar" data-open-drawer aria-label="${t("m.tab_me")}">
          ${avatarHTML("dash-avatar__img")}
          <span>${t("m.tab_me")}</span>
        </button>
      </div>`;
  }

  function tilesHTML() {
    const { t, money } = Z();
    const f = data.fees, a = data.attendance || {};
    const paid = f.months.filter(x => x.paid).length;
    const due = f.months.filter(x => !x.future && !x.not_member).length;
    const open = (data.tasks || []).filter(x => x.mine && x.status !== "done").length;
    return `
      <div class="tiles">
        <button class="tile" data-open-drawer><span class="tile__label">${t("m.tile_fees")}</span><strong>${paid}/${f.months.length}</strong><span class="tile__sub">${Z().esc(f.year)}</span></button>
        <a class="tile" href="#" data-comm-jump="mine"><span class="tile__label">${t("m.tile_tasks")}</span><strong>${open}</strong></a>
        <button class="tile" data-open-drawer><span class="tile__label">${t("m.att_mine")}</span><strong>${a.meetings ? a.present + "/" + a.meetings : "–"}</strong>
          ${a.meetings ? `<span class="tile__sub">${t("m.att_late")}: ${a.late}</span>` : ""}</button>
      </div>`;
  }

  function loginHTML() {
    const { t } = Z();
    const demo = !(window.SITE_CONFIG || {}).API_URL;
    return `
      <div class="card login-card">
        <div class="login-card__logo"><img src="assets/img/logo-sm.jpg" alt="" width="72" height="72"></div>
        <h2>${t("m.login_title")}</h2>
        <p class="muted">${t("m.login_intro")}</p>
        ${message ? `<div class="alert ${message === "m.session_expired" ? "alert--ok" : "alert--err"}">${t(message)}${message === "m.server_error" && serverDetail ? `<br><small>${Z().esc(serverDetail)}</small>` : ""}</div>` : ""}
        <form class="form" novalidate>
          <div><label for="m-id">${t("m.identifier")}</label>
            <input id="m-id" name="identifier" autocomplete="username" value="${Z().esc(lastIdent)}" required></div>
          <div><label for="m-pin">${t("m.pin")}</label>
            <input id="m-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></div>
          <button class="btn btn--navy" type="submit" ${busy ? "disabled" : ""}>${busy ? t("common.loading") : t("m.login_btn")}</button>
        </form>
        <p class="hint">${t("m.forgot")}</p>
        ${demo ? `<p class="demo-note">${t("m.demo_hint")}</p>` : ""}
        ${appLinkHTML()}
        <p class="credit credit--app">${t("footer.credit")}</p>
      </div>`;
  }
  // "Download the Android app" (not shown inside the app itself, nor on iPhone)
  const IN_APP = /ZASPaFiApp/.test(navigator.userAgent);
  function appLinkHTML() {
    const url = (window.SITE_CONFIG || {}).ANDROID_APK;
    if (!url || IN_APP || /iPhone|iPad|iPod/.test(navigator.userAgent)) return "";
    const { t, esc } = Z();
    return `<a class="app-dl" href="${esc(url)}" rel="noopener">
      <span class="app-dl__ico">📱</span><span><strong>${t("m.app_dl")}</strong><span class="muted small">${t("m.app_dl_hint")}</span><span class="app-dl__cta">${t("m.app_dl_cta")}</span></span></a>`;
  }

  /* ---------- profile panel ---------- */
  const STATUS_KEY = { on_time: "m.fee_on_time", late: "m.fee_late", unpaid: "m.fee_unpaid", future: "m.fee_future", na: "m.fee_na" };
  function feeStatus(x) {
    if (x.paid) return x.on_time ? "on_time" : "late";
    if (x.not_member) return "na";
    return x.future ? "future" : "unpaid";
  }
  function legendHTML() {
    const { t } = Z();
    return `<div class="legend">${["on_time", "late", "unpaid", "future", "na"].map(s =>
      `<span><i class="dot dot--${s}"></i>${t(STATUS_KEY[s])}</span>`).join("")}</div>`;
  }

  /* Phone number and birth date: the member can fill or change them */
  let infoEdit = false, infoMsg = "";
  function myInfoHTML() {
    const { t, esc, fmtDate } = Z();
    const m = data.member;
    if (!infoEdit) return `
      <div class="card my-info">
        <h3>${t("m.info_title")}</h3>
        <dl class="info-list">
          <dt>${t("m.info_name")}</dt><dd>${esc(m.name)}</dd>
          <dt>${t("m.info_phone")}</dt><dd>${m.phone ? esc(m.phone) : `<span class="muted">${t("m.info_none")}</span>`}</dd>
          <dt>${t("m.info_birth")}</dt><dd>${m.birth ? fmtDate(m.birth) : `<span class="muted">${t("m.info_none")}</span>`}</dd>
          ${[["gender", "m.info_gender"], ["voice", "m.info_voice"], ["home", "m.info_home"], ["origin", "m.info_origin"]].map(([k, key]) =>
            `<dt>${t(key)}</dt><dd>${m[k] ? esc(m[k]) : `<span class="muted">${t("m.info_none")}</span>`}</dd>`).join("")}
          <dt>${t("m.info_joined")}</dt><dd>${m.joined ? fmtDate(m.joined) : `<span class="muted">${t("m.info_none")}</span>`}</dd>
        </dl>
        ${infoMsg === "m.info_saved" ? `<div class="alert alert--ok">${t(infoMsg)}</div>` : ""}
        <button class="btn btn--outline btn--small" data-info="edit">✎ ${t("m.info_edit")}</button>
      </div>`;
    const today = new Date().toISOString().slice(0, 10);
    const ch = Object.assign({ genders: ["Lahy", "Vavy"], voices: ["Voalohany", "Faharoa", "Fahatelo", "Beso"] }, data.choices || {});
    const optSelect = (name, opts, cur) => `<select name="${name}"><option value="">–</option>${opts.map(o =>
      `<option value="${esc(o)}"${o === (cur || "") ? " selected" : ""}>${esc(o)}</option>`).join("")}</select>`;
    return `
      <form class="card form my-info" id="f-info">
        <h3>${t("m.info_title")}</h3>
        <div><label>${t("m.info_name")}</label><input name="name" maxlength="120" value="${esc(m.name || "")}" autocomplete="name"></div>
        <div><label>${t("m.info_phone")}</label><input name="phone" type="tel" inputmode="tel" value="${esc(m.phone || "")}" placeholder="034 00 000 00"></div>
        <div><label>${t("m.info_birth")}</label><input name="birth" type="date" max="${today}" value="${esc(m.birth || "")}"></div>
        <div class="row">
          <div><label>${t("m.info_gender")}</label>${optSelect("gender", ch.genders, m.gender)}</div>
          <div><label>${t("m.info_voice")}</label>${optSelect("voice", ch.voices, m.voice)}</div>
        </div>
        <div><label>${t("m.info_home")}</label><input name="home" maxlength="120" value="${esc(m.home || "")}"></div>
        <div><label>${t("m.info_origin")}</label><input name="origin" maxlength="120" value="${esc(m.origin || "")}"></div>
        <p class="hint">${t("m.info_hint")}</p>
        ${infoMsg && infoMsg !== "m.info_saved" ? `<div class="alert alert--err">${t(infoMsg)}</div>` : ""}
        <div class="inline"><button class="btn btn--gold btn--small" type="submit" ${busy ? "disabled" : ""}>${t("e.save")}</button>
          <button class="btn btn--outline btn--small" type="button" data-info="cancel">${t("m.confirm_no")}</button></div>
      </form>`;
  }
  async function saveInfo(f) {
    const phone = f.elements.phone.value.trim(), birth = f.elements.birth.value;
    const name = f.elements.name.value.replace(/\s+/g, " ").trim();
    const m = data.member;
    const extra = {}, EX = ["gender", "voice", "home", "origin"];
    EX.forEach(k => { const v = f.elements[k] ? f.elements[k].value.replace(/\s+/g, " ").trim() : ""; if (v && v !== (m[k] || "")) extra[k] = v; });
    if (phone === (m.phone || "") && birth === (m.birth || "") && name === (m.name || "") && !Object.keys(extra).length) { infoEdit = false; infoMsg = ""; render(); return; }
    if (name.length < 3) { infoMsg = "err.bad_name"; render(); return; }
    if (phone && phone.replace(/\D/g, "").length < 9) { infoMsg = "err.bad_phone"; render(); return; }
    busy = true; infoMsg = ""; render();
    try {
      const r = await api("my_info", { name: name !== (m.name || "") ? name : "",
        phone: phone !== (m.phone || "") ? phone : "", birth: birth !== (m.birth || "") ? birth : "", ...extra });
      if (r.ok) { Object.assign(data.member, r.member || {}); infoEdit = false; infoMsg = "m.info_saved"; }
      else if (r.error === "session_expired") { busy = false; return logout("m.session_expired"); }
      else infoMsg = { bad_phone: "err.bad_phone", bad_date: "err.bad_date", bad_name: "err.bad_name", missing_fields: "err.missing_fields" }[r.error] || "m.error";
    } catch (e) { infoMsg = "m.error"; }
    busy = false; render();
  }

  function profileHTML() {
    const { t, esc, money, fmtDate } = Z();
    const m = data.member, f = data.fees;
    const paid = f.months.filter(x => x.paid).length;
    const cells = f.months.map(x => {
      const s = feeStatus(x);
      return `<div class="fee-cell fee-cell--${s}" title="${t(STATUS_KEY[s])}${x.date ? " · " + fmtDate(x.date) : ""}">
        <span class="fee-cell__m">${t("month_short." + Number(x.month.slice(5)))}</span>
        <span class="fee-cell__s">${x.paid ? "✓" : s === "unpaid" ? "✕" : "·"}</span></div>`;
    }).join("");
    const loans = data.loans.length ? data.loans.map(l => `
      <li class="loan ${l.returned ? "loan--returned" : ""}">
        <div><strong>${esc(l.material_id)}</strong> · ${esc(l.type)}<div class="muted small">${esc(l.desc)}</div></div>
        <div class="loan__right">
          <span class="badge ${l.returned ? "badge--done" : "badge--in_progress"}">${t(l.returned ? "m.loan_returned" : "m.loan_out")}</span>
          <div class="muted small">${fmtDate(l.date)}${l.returned ? " → " + fmtDate(l.return_date) : ""}</div>
        </div>
      </li>`).join("") : `<li class="muted">${t("m.loans_empty")}</li>`;
    const docs = (window.SITE_CONFIG || {}).DOCS || {};
    return `
      ${window.ZACard ? `<div class="card my-card">
        <h3>${t("m.my_card")}</h3>
        ${window.ZACard.card({ id: m.id, name: m.name, commission: m.commission, role: m.office_role, photo: m.photo, photo_data: m.photo_data })}
        <div class="center mt-s">
          <label class="btn btn--outline btn--small file-btn">📷 ${t("e.photo_camera")}<input type="file" accept="image/*" capture="user" class="my-photo" hidden></label>
          <label class="btn btn--outline btn--small file-btn">🖼 ${t("e.photo_gallery")}<input type="file" accept="image/*" class="my-photo" hidden></label>
          <p class="hint">${t("m.my_card_hint")}</p>
          ${photoMsg ? `<div class="alert ${photoMsg === "m.photo_saved" ? "alert--ok" : "alert--err"}">${t(photoMsg)}</div>` : ""}
        </div>
      </div>` : ""}
      ${myInfoHTML()}
      <div class="card">
        <h3>${t("m.fees_title", { year: f.year })}</h3>
        <p class="muted small">${t("m.fees_summary", { paid, amount: money(f.monthly_amount) })}</p>
        <div class="fee-grid">${cells}</div>
        ${legendHTML()}
      </div>
      ${myAttendanceHTML()}
      <div class="card">
        <h3>${t("m.loans_title")}</h3>
        <ul class="loans">${loans}</ul>
      </div>
      ${docs.rules ? `<div class="card">
        <h3>${t("m.rules_title")}</h3>
        <p class="muted small">${t("m.rules_text")}</p>
        <a class="btn btn--navy btn--small" href="${esc(docs.rules)}" target="_blank" rel="noopener">${t("about.rules_btn")}</a>
      </div>` : ""}
      <button class="btn btn--outline e-wide" id="logout">${t("m.logout")}</button>`;
  }

  function myAttendanceHTML() {
    const { t, esc, fmtDate } = Z();
    const a = data.attendance;
    if (!a) return "";
    const pct = a.meetings ? Math.round(a.present / a.meetings * 100) : 0;
    return `
      <div class="card">
        <h3>${t("m.att_mine")}</h3>
        ${a.meetings ? `
          <p><strong>${t("m.att_meetings", { present: a.present, n: a.meetings })}</strong> · ${pct}%</p>
          <div class="progress"><div class="progress__bar" style="width:${pct}%"></div></div>
          <div class="att-stats">
            <span class="badge badge--done">${t("m.att_on_time")}: ${a.on_time}</span>
            <span class="badge badge--late">${t("m.att_late")}: ${a.late}</span>
            ${a.avg_time ? `<span class="badge badge--todo">${t("m.att_avg")}: ${esc(a.avg_time)}</span>` : ""}
          </div>
          ${a.last.length ? `<ul class="att-last">${a.last.map(x =>
            `<li><span>${fmtDate(x.date)}</span><strong class="${x.late ? "amt-out" : x.late === false ? "amt-in" : ""}">${esc(x.time || "–")}</strong></li>`).join("")}</ul>` : ""}
          <p class="hint">${t("m.att_start", { time: esc(data.meeting.start), tol: data.meeting.tolerance })}</p>`
        : `<p class="muted">${t("m.att_none")}</p>`}
      </div>`;
  }

  /* ---------- finances ---------- */
  function financeHTML() {
    const { t, esc, money, fmtDate } = Z();
    const fin = data.finance;
    const list = fullFinance || fin.recent.slice(0, 5);
    const rows = list.map(r => {
      const reason = r.category === "donation" ? t("m.fin_donation") : r.category === "fee" ? t("m.fin_fee") + " " + esc(r.reason.replace(/^Latsakemboka\s*/, "")) : esc(r.reason);
      return `<li class="tx tx--${r.type}">
        <span class="tx__ico">${r.type === "in" ? "↓" : "↑"}</span>
        <span class="tx__main"><strong>${reason}</strong><span class="muted small">${fmtDate(r.date)}${r.wallet ? " · 👛 " + esc(r.wallet) : ""}</span></span>
        <span class="tx__amt">${r.type === "in" ? "+" : "−"} ${money(r.amount)}</span></li>`;
    }).join("");
    return `
      <div class="fin-stats">
        <div class="stat"><div class="stat__label">${t("m.fin_balance")}</div><div class="stat__value">${money(fin.balance)}</div></div>
        <div class="card stat-card"><div class="muted">${t("m.fin_income")}</div><div class="big amt-in">${money(fin.income)}</div>
          <div class="muted small">${t("m.fin_donations")}: ${money(fin.donations)} · ${t("m.fin_fees")}: ${money(fin.fees)}</div></div>
        <div class="card stat-card"><div class="muted">${t("m.fin_expense")}</div><div class="big amt-out">${money(fin.expense)}</div></div>
      </div>
      ${walletsHTML()}
      <div class="card mt">
        <h3>${fullFinance ? t("m.fin_all") : t("m.fin_recent")}</h3>
        <ul class="txs">${rows}</ul>
        ${!fullFinance && fin.total_count > list.length
          ? `<div class="list-actions"><button class="btn btn--outline btn--small" id="fin-all" ${busy ? "disabled" : ""}>${t("m.see_more", { n: fin.total_count })}</button></div>`
          : fullFinance ? `<div class="list-actions"><button class="btn btn--outline btn--small" id="fin-less">${t("common.show_less")}</button></div>` : ""}
      </div>`;
  }

  /* ---------- wallets (Kitapo) ---------- */
  function walletsHTML() {
    const { t, esc } = Z();
    const fin = data.finance, can = (data.member.can || {}).wallets;
    const ws = (can ? fin.wallets_all : fin.wallets) || fin.wallets || [];
    if (!ws.length) {
      // old Apps Script (no "wallets" in the answer) or setup not run yet: tell the Birao what to do
      if (!data.member.is_office && !can) return "";
      return `<div class="card mt"><h3>👛 ${t("w.title")}</h3>
        <p class="alert alert--warn">${t(fin.wallets === undefined ? "w.need_deploy" : "w.need_setup")}</p></div>`;
    }
    const editing = typeof form === "string" && form.indexOf("wallet:") === 0 ? form.slice(7) : null;
    const tags = w => (w.rest ? `<span class="badge">${t("w.rest")}</span>` : "") +
      (!w.public ? `<span class="badge badge--hidden">${t("m.hidden")}</span>` : "") +
      (!w.active ? `<span class="badge badge--hidden">${t("w.inactive")}</span>` : "") +
      (can ? `<button class="linkbtn wallet__edit" data-form="wallet:${esc(w.id)}">${t("w.edit")}</button>` : "");
    return `
      <div class="card mt">
        <div class="wallets-head"><h3>👛 ${t("w.title")}</h3>
          ${can && editing !== "new" ? `<button class="btn btn--gold btn--small" data-form="wallet:new">＋ ${t("w.add")}</button>` : ""}</div>
        <p class="muted small">${t("w.rules")}</p>
        ${noticeHTML("w.saved")}
        ${editing === "new" ? walletForm(null) : ""}
        <div class="wallets">${ws.map(w => editing === w.id ? walletForm(w) : Z().walletBar(w, tags(w))).join("")}</div>
      </div>`;
  }
  function walletForm(w) {
    const { t, esc } = Z();
    return `
      <form class="card form add-form wallet-form" id="f-wallet" data-id="${w ? esc(w.id) : ""}">
        <h3>${w ? t("w.edit") + ": " + esc(w.name) : t("w.add")}</h3>
        <div><label>${t("w.f_name")}</label><input name="name" required maxlength="60" value="${w ? esc(w.name) : ""}"></div>
        <div><label>${t("w.f_goal")}</label><input name="goal" inputmode="numeric" value="${w && w.goal ? w.goal : ""}" ${w && w.rest ? "disabled" : ""}
          placeholder="${t("w.no_goal")}"><p class="hint">${w && w.rest ? t("w.rest_hint") : t("w.goal_hint")}</p></div>
        <label class="choice"><input type="checkbox" name="public" ${!w || w.public ? "checked" : ""}> ${t("w.f_public")}</label>
        ${w && !w.rest ? `<label class="choice"><input type="checkbox" name="active" ${w.active ? "checked" : ""}> ${t("w.f_active")}</label>` : ""}
        ${notice && notice !== "w.saved" ? `<div class="alert alert--err">${t(notice)}</div>` : ""}
        <div class="inline"><button class="btn btn--gold" type="submit" ${busy ? "disabled" : ""}>${t("e.save")}</button>
          <button class="btn btn--outline" type="button" data-cancel-form>${t("m.confirm_no")}</button></div>
      </form>`;
  }
  async function saveWallet(f) {
    const { num } = Z();
    const name = f.elements.name.value.trim();
    const goalRaw = f.elements.goal.disabled ? "" : f.elements.goal.value.trim();
    if (!name || (goalRaw && !(num(goalRaw) > 0))) { notice = "err.missing_fields"; render(); return; }
    busy = true; notice = ""; render();
    try {
      const r = await api("wallet_save", { id: f.dataset.id || "", name, goal: goalRaw ? num(goalRaw) : "",
        public: f.elements.public.checked, active: f.elements.active ? f.elements.active.checked : true });
      if (r.ok) { await loadMe(); busy = false; closeForm(); notice = "w.saved"; render(); return; }
      if (r.error === "session_expired") return logout("m.session_expired");
      notice = "err." + r.error;
    } catch (e) { notice = "m.error"; }
    busy = false; render();
  }

  /* ---------- goals ---------- */
  function goalFormBlock() {
    const { t } = Z();
    if (!(data.member.can || {}).tasks_admin) return "";
    if (form !== "goal") return `<button class="btn btn--gold btn--small mb" data-form="goal">＋ ${t("m.add_goal")}</button>${noticeHTML("m.goal_added")}`;
    return `
      <form class="card form add-form" id="f-goal">
        <h3>${t("m.add_goal")}</h3>
        <div><label>${t("m.f_goal_title")}</label><input name="title" required maxlength="200"></div>
        <div><label>${t("m.f_desc")}</label><textarea name="description" rows="2" maxlength="500"></textarea></div>
        <div class="row">
          <div><label>${t("m.task_due")}</label><input name="due" type="date"></div>
          <label class="choice"><input type="checkbox" name="visible" checked> ${t("m.f_public")}</label>
        </div>
        ${notice ? `<div class="alert alert--err">${Z().t(notice)}</div>` : ""}
        <div class="inline"><button class="btn btn--gold" type="submit" ${busy ? "disabled" : ""}>${t("e.save")}</button>
          <button class="btn btn--outline" type="button" data-cancel-form>${t("m.confirm_no")}</button></div>
      </form>`;
  }
  function noticeHTML(key) {
    return notice === key ? `<div class="alert alert--ok mt-s">${Z().t(notice)}</div>` : "";
  }

  function stepHTML(x) {
    const { t, esc, fmtDate } = Z();
    return `
      <li class="step step--${esc(x.status)}">
        <div class="step__title">${esc(x.title)}<span class="badge badge--${esc(x.status)}">${t("goals." + x.status)}</span>
          ${x.visible === false ? `<span class="badge badge--hidden">${t("m.hidden")}</span>` : ""}</div>
        <div class="step__info">${x.commission ? (COMM_ICON[x.commission] || "") + " " : ""}${esc(x.assignee_label || "–")} · ${x.status === "done" ? t("m.task_done_on") + " " + fmtDate(x.done_date || x.due) : (x.due ? t("m.task_due") + ": " + fmtDate(x.due) : "")}</div>
        ${x.status !== "done" && (x.can_edit || data.member.is_office) ? `<div class="mt-xs inline">${x.can_edit ? doneButton(x) : ""}${data.member.is_office ? notifyTaskButton(x) : ""}</div>` : ""}
      </li>`;
  }

  function goalsHTML() {
    const { t, esc, fmtDate } = Z();
    const complete = g => g.steps.length > 0 && g.steps.every(x => x.status === "done");
    const goals = (data.goals || []).filter(g => !complete(g));
    const done = (data.goals || []).filter(complete);
    const doneHTML = done.length ? `
      <div class="card done-goals mt">
        <h3>✅ ${t("m.done_goals")}</h3>
        <ul class="done-list">${done.map(g => {
          const last = g.steps.map(x => x.done_date || x.due).filter(Boolean).sort().pop();
          return `<li><span class="done-list__name">${esc(g.title)}${g.visible ? "" : ` <span class="badge badge--hidden">${t("m.hidden")}</span>`}</span>
            <span class="muted small">${t("goals.steps_count", { n: g.steps.length })}${last ? " · " + t("goals.completed_on") + " " + fmtDate(last) : ""}</span></li>`;
        }).join("")}</ul>
      </div>` : "";
    if (!goals.length) return `<p class="muted">${t("goals.empty")}</p>` + doneHTML;
    return `<div class="goals goals--members">${goals.map(g => {
      const total = g.steps.length;
      const done = g.steps.filter(x => x.status === "done").length;
      const pct = total ? Math.round(done / total * 100) : 0;
      const open = openGoals.has(g.id);
      return `
        <article class="goal ${g.visible ? "" : "goal--hidden"} ${total && done === total ? "goal--done" : ""}">
          <h3>${esc(g.title)} ${g.visible ? "" : `<span class="badge badge--hidden">${t("m.hidden")}</span>`}</h3>
          ${g.description ? `<p class="goal__desc">${esc(g.description)}</p>` : ""}
          <div class="goal__meta"><strong>${t("goals.progress", { done, total })}</strong>
            ${g.target_date ? `<span>${t("goals.target")}: ${fmtDate(g.target_date)}</span>` : ""}</div>
          <div class="progress"><div class="progress__bar" style="width:${pct}%"></div></div>
          ${total ? `<button class="btn btn--outline btn--small goal__toggle" data-goal="${esc(g.id)}" aria-expanded="${open}">${t(open ? "goals.hide_steps" : "goals.show_steps")}</button>` : ""}
          ${open ? `<ol class="steps">${g.steps.map(stepHTML).join("")}</ol>` : ""}
        </article>`;
    }).join("")}</div>` + doneHTML;
  }

  function notifyTaskButton(x) {
    const { t, esc } = Z();
    const st = sentTasks[x.id];
    if (st === "sending") return `<button class="btn btn--outline btn--small" disabled>${t("n.sending")}</button>`;
    if (st && typeof st === "object") return `<span class="badge badge--done">✓ ${t("n.sent", { n: st.sms })}${st.app ? " · " + t("n.app_sent", { n: st.app }) : ""}</span>`;
    return `<button class="btn btn--outline btn--small" data-notify-task="${esc(x.id)}">📩 ${t("n.task_btn")}</button>${st === "error" ? ` <span class="badge badge--late">${t("n.error")}</span>` : ""}`;
  }

  /* Announcement to every member by SMS (Birao, Mpandrindra) */
  function notifyHTML() {
    const { t, esc } = Z();
    if (bcStep === "sent") return `
      <div class="card notify">
        <div class="alert alert--ok">✓ ${t("n.done", { n: bcPreview ? bcPreview.count : "" })}${bcPreview && bcPreview.app ? "<br>📱 " + t("n.app_sent", { n: bcPreview.app }) : ""}</div>
        <p class="sms-preview">${esc(bcPreview ? bcPreview.text : "")}</p>
        <button class="btn btn--outline btn--small" data-bc="new">${t("n.new")}</button>
      </div>`;
    if (bcStep === "confirm" && bcPreview) return `
      <div class="card notify">
        <h3>${t("n.confirm_title")}</h3>
        <p class="sms-preview">${esc(bcPreview.text)}</p>
        <p class="muted small">${t("n.stats", { n: bcPreview.count, c: bcPreview.text.length, p: Math.ceil(bcPreview.text.length / 153) })}</p>
        ${bcMsg ? `<div class="alert alert--err">${t(bcMsg)}</div>` : ""}
        <div class="inline">
          <button class="btn btn--gold" data-bc="send" ${busy ? "disabled" : ""}>📨 ${busy ? t("n.sending") : t("n.send_all", { n: bcPreview.count })}</button>
          <button class="btn btn--outline" data-bc="edit">${t("n.edit")}</button>
        </div>
      </div>`;
    const k = bc.kind;
    return `
      <form class="card form notify" id="f-bc">
        <p class="muted small">${t("n.intro")}</p>
        <div class="seg seg--3">
          ${[["fivoriana", "n.k_meeting"], ["hamonjy", "n.k_visit"], ["hafa", "n.k_other"]].map(([v, l]) =>
            `<label><input type="radio" name="kind" value="${v}" ${k === v ? "checked" : ""}> ${t(l)}</label>`).join("")}
        </div>
        ${k === "hafa" ? `<div><label>${t("n.message")}</label><textarea name="message" rows="4" maxlength="450" required>${esc(bc.message || "")}</textarea>
          <p class="hint">${t("n.message_hint")}</p></div>` : ""}
        ${k === "hamonjy" ? `<div class="row">
            <div><label>${t("n.male")}</label><textarea name="male" rows="2" maxlength="80">${esc(bc.male || "")}</textarea></div>
            <div><label>${t("n.female")}</label><textarea name="female" rows="2" maxlength="80">${esc(bc.female || "")}</textarea></div>
          </div>` : ""}
        ${k !== "hafa" ? `<div><label>${t("n.place")}</label><input name="place" maxlength="80" value="${esc(bc.place || "")}" required></div>
        <div class="row">
          <div><label>${t("n.date")}</label><input name="date" type="date" value="${esc(bc.date || "")}" required></div>
          <div><label>${t("n.time")}</label><input name="time" type="time" value="${esc(bc.time || "")}" required></div>
        </div>` : ""}
        ${bcMsg ? `<div class="alert alert--err">${t(bcMsg)}</div>` : ""}
        <button class="btn btn--gold" type="submit" ${busy ? "disabled" : ""}>📨 ${t("n.send")}</button>
      </form>`;
  }
  function readBc(f) {
    const v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
    bc = { kind: (f.querySelector("input[name=kind]:checked") || {}).value || "fivoriana",
           message: f.elements.message ? v("message") : bc.message, male: v("male") || bc.male, female: v("female") || bc.female,
           place: f.elements.place ? v("place") : bc.place, date: f.elements.date ? v("date") : bc.date, time: f.elements.time ? v("time") : bc.time };
  }
  async function bcPreviewNow() {
    bcMsg = "";
    if (bc.kind === "hafa" ? !bc.message : (!bc.place || !bc.date || !bc.time)) { bcMsg = "err.missing_fields"; render(); return; }
    busy = true; render();
    try {
      const r = await api("broadcast", Object.assign({ preview: true }, bc));
      if (r.ok) { bcPreview = { text: r.text, count: r.count }; bcStep = "confirm"; }
      else if (r.error === "session_expired") return logout("m.session_expired");
      else bcMsg = "err." + r.error;
    } catch (e) { bcMsg = "m.error"; }
    busy = false; render();
  }
  async function bcSend() {
    busy = true; bcMsg = ""; render();
    try {
      const r = await api("broadcast", bc);
      if (r.ok) { bcStep = "sent"; bcPreview = { text: r.text, count: r.sent, app: r.pushed || 0 }; }
      else if (r.error === "session_expired") return logout("m.session_expired");
      else bcMsg = r.error === "sms_failed" ? "n.error" : "err." + r.error;
    } catch (e) { bcMsg = "m.error"; }
    busy = false; render();
  }
  async function notifyTask(id) {
    sentTasks[id] = "sending"; render();
    try {
      const r = await api("notify_task", { task_id: id });
      sentTasks[id] = r.ok ? { sms: r.sent || 0, app: r.pushed || 0 } : "error";
      if (!r.ok && r.error === "session_expired") return logout("m.session_expired");
    } catch (e) { sentTasks[id] = "error"; }
    render();
  }

  function doneButton(x) {
    const { t, esc } = Z();
    if (x.auto) return `<button class="btn btn--gold btn--small" data-tab="tickets">🎟 ${t("tk.open_tickets")}</button>`;   // closes by itself
    return confirmTask === x.id
      ? `<div class="confirm"><span>${t("m.confirm_done")}</span>
           <button class="btn btn--gold btn--small" data-confirm="${esc(x.id)}" ${busy ? "disabled" : ""}>${t("m.confirm_yes")}</button>
           <button class="btn btn--outline btn--small" data-cancel>${t("m.confirm_no")}</button></div>`
      : `<button class="btn btn--navy btn--small" data-done="${esc(x.id)}">${t("m.task_mark_done")}</button>`;
  }

  /* ---------- commissions (Vaomiera): tasks per commission ---------- */
  let showTasks = false;          // tasks stay folded until "Hijery" is pressed
  function commHTML() {
    const { t, esc } = Z();
    const comms = data.commissions || [];
    const tasks = data.tasks || [];
    const tabs = [["mine", "👤", t("m.tasks_mine")]].concat(comms.map(c => [c, COMM_ICON[c] || "•", c]));
    const list = comm === "mine" ? tasks.filter(x => x.mine) : tasks.filter(x => x.commission === comm);
    const openN = list.filter(x => x.status !== "done").length, doneN = list.length - openN;
    const canAdd = comm !== "mine" && (data.can_add_tasks || []).includes(comm);
    // group by goal
    const groups = {};
    list.forEach(x => { const k = x.goal_id || "_"; (groups[k] = groups[k] || []).push(x); });
    const goalTitle = id => { const g = (data.goals || []).find(x => x.id === id); return g ? g.title : t("m.no_goal"); };
    const body = !showTasks ? "" : list.length ? Object.keys(groups).map(k => `
      <div class="comm-group">
        <div class="comm-group__title">🎯 ${esc(goalTitle(k))}</div>
        <ol class="steps steps--flat">${groups[k].sort((a, b) => (a.status === "done") - (b.status === "done") || ((a.due || "9") < (b.due || "9") ? -1 : 1)).map(stepHTML).join("")}</ol>
      </div>`).join("") : `<p class="muted">${t(comm === "mine" ? "m.tasks_empty" : "m.no_tasks_comm")}</p>`;
    return `
      <div class="comm-tabs">${tabs.map(([k, ico, label]) =>
        `<button class="comm-tab ${k === comm ? "is-active" : ""}" data-comm="${esc(k)}"><span>${ico}</span>${esc(label)}</button>`).join("")}</div>
      <div class="card comm-panel">
        <div class="comm-panel__head">
          <div><h3>${comm === "mine" ? "👤 " + t("m.tasks_mine") : (COMM_ICON[comm] || "") + " " + esc(comm)}</h3>
            <span class="badge badge--in_progress">${t("m.comm_open", { n: openN })}</span>
            <span class="badge badge--done">${t("m.comm_done", { n: doneN })}</span></div>
          ${canAdd && form !== "task" ? `<button class="btn btn--gold btn--small" data-form="task">＋ ${t("m.add_task")}</button>` : ""}
        </div>
        ${canAdd && form === "task" ? taskFormHTML() : noticeHTML("m.task_added")}
        ${list.length ? `<div class="list-actions list-actions--left"><button class="btn ${showTasks ? "btn--outline" : "btn--navy"} btn--small" data-toggle-tasks>
          ${showTasks ? "▲ " + t("m.tasks_hide") : "▼ " + t("m.tasks_show", { n: list.length })}</button></div>` : ""}
        ${body || (!list.length ? `<p class="muted">${t(comm === "mine" ? "m.tasks_empty" : "m.no_tasks_comm")}</p>` : "")}
      </div>`;
  }

  function taskFormHTML() {
    const { t, esc } = Z();
    const goals = data.goals || [];
    const people = (data.people || []).filter(p => p.commission === comm);
    if (!goals.length) return `<p class="alert alert--err">${t("m.no_goal_hint")}</p>`;
    return `
      <form class="form add-form" id="f-task">
        <input type="hidden" name="commission" value="${esc(comm)}">
        <div><label>${t("m.task_goal")}</label>
          <select name="goal" required><option value="">…</option>${goals.map(g => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join("")}</select></div>
        <div><label>${t("m.f_title")}</label><input name="title" required maxlength="200"></div>
        <div class="row">
          <div><label>${t("m.task_assignee")}</label>
            <select name="assignee"><option value="${esc(comm)}">${t("m.f_whole_comm")}</option>${people.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("")}</select></div>
          <div><label>${t("m.task_due")}</label><input name="due" type="date"></div>
        </div>
        <label class="choice"><input type="checkbox" name="visible" checked> ${t("m.f_public")}</label>
        ${notice && !/added$/.test(notice) ? `<div class="alert alert--err">${t(notice)}</div>` : ""}
        <div class="inline"><button class="btn btn--gold" type="submit" ${busy ? "disabled" : ""}>${t("e.save")}</button>
          <button class="btn btn--outline" type="button" data-cancel-form>${t("m.confirm_no")}</button></div>
      </form>`;
  }

  /* ---------- rankings ---------- */
  function rankingHTML() {
    const { t, esc } = Z();
    const podium = (list, unit) => list.length ? `<ol class="podium">${list.map((x, i) => `
        <li class="podium__item podium__item--${i + 1}"><span class="podium__rank">${i + 1}</span>
          <span class="podium__name">${esc(x.name)}</span><span class="podium__count">${x.count} ${t(unit)}</span></li>`).join("")}</ol>`
      : `<p class="muted">${t("m.rank_empty")}</p>`;
    return `
      <p class="muted">${t("m.rank_year", { year: esc(data.fees.year) })}</p>
      <div class="rank-grid">
        <div class="card"><h3>${t("m.rank_fees")}</h3>${podium(data.top.fees, "m.rank_months")}</div>
        <div class="card"><h3>${t("m.rank_att")}</h3>${podium(data.top.attendance, "m.rank_times")}</div>
      </div>`;
  }

  /* ---------- Birao reports (top 5 + see more) ---------- */
  function moreButton(key, total) {
    const { t } = Z();
    if (total <= 5) return "";
    return `<div class="list-actions"><button class="btn btn--outline btn--small" data-more="${key}">${expanded.has(key) ? t("common.show_less") : t("m.see_more", { n: total })}</button></div>`;
  }

  /* All members' fees (Birao): a chart per month, then a compact grid with the IDs only
     (works with 100+ members). Search and "unpaid only" filter the grid without reloading. */
  function feesAllHTML() {
    const { t, esc } = Z();
    const all = (data.fees_all || []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }));
    const months = data.fees.months;
    const mName = x => t("month_short." + Number(x.month.slice(5)));
    // chart: share of members on time / late / unpaid for each month
    const cols = months.map((x, i) => {
      const c = { on_time: 0, late: 0, unpaid: 0, future: 0, na: 0 };
      all.forEach(r => { c[r.months[i]] = (c[r.months[i]] || 0) + 1; });
      const due = c.on_time + c.late + c.unpaid;
      const pct = k => due ? (c[k] / due * 100) : 0;
      const paidPct = due ? Math.round((c.on_time + c.late) / due * 100) : null;
      return `<div class="fchart__col" title="${esc(mName(x))}: ${t("m.fee_on_time")} ${c.on_time} · ${t("m.fee_late")} ${c.late} · ${t("m.fee_unpaid")} ${c.unpaid}">
        <span class="fchart__pct">${paidPct === null ? "" : paidPct + "%"}</span>
        <div class="fchart__bar ${due ? "" : "is-future"}">
          <i class="fchart__seg fchart__seg--unpaid" style="height:${pct("unpaid")}%"></i>
          <i class="fchart__seg fchart__seg--late" style="height:${pct("late")}%"></i>
          <i class="fchart__seg fchart__seg--on_time" style="height:${pct("on_time")}%"></i>
        </div>
        <span class="fchart__m">${esc(mName(x))}</span>
        ${due ? `<span class="fchart__n">${c.on_time + c.late}/${due}</span>` : ""}
      </div>`;
    }).join("");
    const head = months.map(x => `<th class="c">${esc(mName(x)).slice(0, 3)}</th>`).join("");
    const rows = all.map(r => {
      const unpaid = r.months.filter(s => s === "unpaid").length;
      return `<tr data-q="${esc((r.id + " " + r.name).toLowerCase())}" data-unpaid="${unpaid}">
        <th class="fgrid__id" title="${esc(r.name)}">${esc(r.id)}${unpaid ? ` <span class="fgrid__bad">${unpaid}</span>` : ""}</th>
        ${r.months.map(st => `<td><i class="fcell fcell--${st}" title="${esc(r.name)} · ${t(STATUS_KEY[st])}"></i></td>`).join("")}</tr>`;
    }).join("");
    return `
      <div class="card">
        <h3>${t("m.feesall_title", { year: esc(data.fees.year) })}</h3>
        <p class="muted small">${t("m.feesall_chart_hint")}</p>
        <div class="fchart">${cols}</div>
        ${legendHTML()}
      </div>
      <div class="card mt">
        <div class="fgrid-tools">
          <input type="search" id="fees-q" placeholder="${t("m.feesall_search")}" autocomplete="off">
          <label class="fgrid-only"><input type="checkbox" id="fees-unpaid"> ${t("m.feesall_unpaid_only")}</label>
        </div>
        <p class="muted small" id="fees-count">${t("m.feesall_count", { n: all.length })}</p>
        <div class="table-wrap fgrid-wrap"><table class="fgrid"><thead><tr><th class="fgrid__id">ID</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
        <p class="hint">${t("m.feesall_tap_hint")}</p>
      </div>`;
  }
  function filterFees(root) {
    const q = (root.querySelector("#fees-q") || {}).value || "";
    const only = (root.querySelector("#fees-unpaid") || {}).checked;
    const words = q.trim().toLowerCase();
    let n = 0;
    root.querySelectorAll(".fgrid tbody tr").forEach(tr => {
      const show = (!words || tr.dataset.q.indexOf(words) >= 0) && (!only || Number(tr.dataset.unpaid) > 0);
      tr.hidden = !show; if (show) n++;
    });
    const c = root.querySelector("#fees-count"); if (c) c.textContent = Z().t("m.feesall_count", { n });
  }


  function attendanceAllHTML() {
    const { t, esc } = Z();
    const all = data.attendance_all || [];
    const list = expanded.has("att") ? all : all.slice(0, 5);
    const n = all.length ? all[0].meetings : 0;
    const rows = list.map(r => {
      const pct = r.meetings ? Math.round(r.present / r.meetings * 100) : 0;
      return `<tr>
        <td class="donor"><strong>${esc(r.name)}</strong><div class="muted small">${esc(r.id)}</div></td>
        <td class="num">${r.present}/${r.meetings}<div class="mini-bar"><i style="width:${pct}%"></i></div></td>
        <td class="num amt-in">${r.on_time}</td>
        <td class="num amt-out">${r.late}</td>
        <td class="num">${esc(r.avg_time || "–")}</td>
      </tr>`;
    }).join("");
    return `
      <div class="card">
        <h3>${t("m.att_report")} · ${esc(data.fees.year)}</h3>
        <p class="hint">${t("m.att_start", { time: esc(data.meeting.start), tol: data.meeting.tolerance })}</p>
        ${n ? `<div class="table-wrap"><table>
          <thead><tr><th>${t("m.col_member")}</th><th class="num">${t("m.att_rate")}</th><th class="num">${t("m.att_on_time")}</th>
            <th class="num">${t("m.att_late")}</th><th class="num">${t("m.att_avg")}</th></tr></thead>
          <tbody>${rows}</tbody></table></div>${moreButton("att", all.length)}` : `<p class="muted">${t("m.att_none")}</p>`}
      </div>`;
  }

  /* ---------- events ---------- */
  function bind(root) {
    const on = (sel, ev, fn) => root.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn));
    on("[data-open-drawer]", "click", openDrawer);
    on("[data-close-drawer]", "click", closeDrawer);
    on("#logout", "click", () => { drawer = false; logout(); });
    on("[data-goal]", "click", e => { const id = e.currentTarget.dataset.goal; openGoals.has(id) ? openGoals.delete(id) : openGoals.add(id); render(); });
    on("[data-done]", "click", e => { confirmTask = e.currentTarget.dataset.done; render(); });
    on("[data-confirm]", "click", e => markDone(e.currentTarget.dataset.confirm));
    on("[data-cancel]", "click", () => { confirmTask = null; render(); });
    on(".my-photo", "change", e => changePhoto(e.currentTarget.files[0]));
    on("#fin-all", "click", loadFullFinance);
    on("#fin-less", "click", () => { fullFinance = null; render(); });
    on("[data-more]", "click", e => { const k = e.currentTarget.dataset.more; expanded.has(k) ? expanded.delete(k) : expanded.add(k); render(); });
    on("[data-comm]", "click", e => { comm = e.currentTarget.dataset.comm; showTasks = false; if (form === "task") closeForm(); notice = ""; render(); });
    on("[data-toggle-tasks]", "click", () => { showTasks = !showTasks; render(); });
    on("[data-comm-jump]", "click", e => { e.preventDefault(); comm = e.currentTarget.dataset.commJump; showTasks = true; goTab("comm"); render(); });
    on("[data-tab]", "click", e => { e.preventDefault(); if (e.currentTarget.dataset.tab === "tickets") { tkForm = null; tkMsg = ""; } goTab(e.currentTarget.dataset.tab); });
    on("[data-tk-reload]", "click", () => { tkErr = ""; tk = null; render(); });
    on("[data-tk-scan]", "click", scanTicket);
    on("[data-tk-new]", "click", newETicket);
    on("[data-tk-rem]", "click", e => tkRemind(e.currentTarget.dataset.tkRem));
    on("[data-tk-img]", "click", e => shareImage(e.currentTarget.dataset.tkImg));
    on("[data-tk-wa]", "click", e => shareWhatsApp(e.currentTarget.dataset.tkWa));
    on("[data-tk]", "click", e => { tkLast = null; openTicket(e.currentTarget.dataset.tk); });
    on("[data-tk-cancel]", "click", () => { tkForm = null; tkErr = ""; render(); });
    const tkn = root.querySelector("#tk-num");
    if (tkn) tkn.addEventListener("submit", e => { e.preventDefault(); openTicket(tkn.elements.n.value); });
    const tkf = root.querySelector("#tk-form");
    if (tkf) {
      const cur = () => tkDue({ q: [0, 1, 2, 3].map(i => (tkf.elements["q" + i] ? tkf.elements["q" + i].value : 0)), late: !!(tkf.elements.late && tkf.elements.late.checked) }, tk.cfg);
      const upd = () => { const el = root.querySelector("#tk-total"); if (el) el.textContent = Z().money(cur()); };
      [0, 1, 2, 3].forEach(i => { if (tkf.elements["q" + i]) tkf.elements["q" + i].addEventListener("input", upd); });
      if (tkf.elements.late) tkf.elements.late.addEventListener("change", upd);
      tkf.querySelector("[data-tk-full]").addEventListener("click", () => { tkf.elements.paid.value = cur() || ""; });
      tkf.addEventListener("submit", e => { e.preventDefault(); if (!tkForm.locked) saveTicket(tkf); });
    }
    on("#fees-q", "input", () => filterFees(root));
    on("#fees-unpaid", "change", () => filterFees(root));
    on(".fgrid__id[title]", "click", e => { const th = e.currentTarget; if (th.closest("tbody")) { th.classList.toggle("is-shown"); th.dataset.name = th.title; } });
    on("[data-open-goal]", "click", e => { openGoals.add(e.currentTarget.dataset.openGoal); goTab("goals"); });
    on("[data-msg]", "click", e => {
      const id = e.currentTarget.dataset.msg;
      delMsg = null;
      if (tab !== "inbox") { openMsg = id; markRead([id]); goTab("inbox"); return; }
      openMsg = openMsg === id ? null : id; markRead([id]); render();
    });
    on("[data-msg-del]", "click", e => { delMsg = e.currentTarget.dataset.msgDel; render(); });
    on("[data-msg-del-no]", "click", () => { delMsg = null; render(); });
    on("[data-msg-del-yes]", "click", e => deleteMsgs([e.currentTarget.dataset.msgDelYes], false));
    on("[data-msg-del-read]", "click", () => { delMsg = "read"; render(); });
    on("[data-msg-del-read-yes]", "click", () => deleteMsgs([], true));
    on("[data-msg-all-read]", "click", () => { markRead([], true); render(); });
    on("[data-theme-pick]", "click", e => { if (window.ZA.setTheme) window.ZA.setTheme(e.currentTarget.dataset.themePick); render(); });
    on("[data-form]", "click", e => openForm(e.currentTarget.dataset.form));
    on("[data-cancel-form]", "click", closeForm);
    on("[data-notify-task]", "click", e => notifyTask(e.currentTarget.dataset.notifyTask));
    const fbc = root.querySelector("#f-bc");
    if (fbc) {
      fbc.querySelectorAll("input[name=kind]").forEach(i => i.addEventListener("change", () => { readBc(fbc); render(); }));
      fbc.addEventListener("submit", e => { e.preventDefault(); readBc(fbc); bcPreviewNow(); });
    }
    on("[data-bc]", "click", e => {
      const a = e.currentTarget.dataset.bc;
      if (a === "send") bcSend();
      if (a === "edit") { bcStep = "edit"; render(); }
      if (a === "new") { bcStep = "edit"; bc = { kind: "fivoriana" }; bcPreview = null; render(); }
    });
    const ft = root.querySelector("#f-task"); if (ft) ft.addEventListener("submit", e => { e.preventDefault(); submitForm("task", ft); });
    const fg = root.querySelector("#f-goal"); if (fg) fg.addEventListener("submit", e => { e.preventDefault(); submitForm("goal", fg); });
    const fw = root.querySelector("#f-wallet"); if (fw) fw.addEventListener("submit", e => { e.preventDefault(); saveWallet(fw); });
    on("[data-info]", "click", e => { infoEdit = e.currentTarget.dataset.info === "edit"; infoMsg = ""; render(); });
    const fi = root.querySelector("#f-info"); if (fi) fi.addEventListener("submit", e => { e.preventDefault(); saveInfo(fi); });
    document.body.classList.toggle("no-scroll", drawer);
  }

  /* ---------- start ---------- */
  let lastLoad = 0;
  try {
    const want = new URLSearchParams(location.search).get("tab");
    if (want) { tab = want; saveTab(); history.replaceState(history.state, "", location.pathname); }
  } catch (e) { /* ignore */ }
  // back to the page after a while (e.g. from a notification): get the new messages
  window.addEventListener("online", () => { if (token) loadMe().then(render).catch(() => {}); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !token || !data || busy || Date.now() - lastLoad < 60000) return;
    loadMe().then(render).catch(() => {});
  });
  window.renderMembersPage = async function () {
    if (!window.__swReg && "serviceWorker" in navigator && location.protocol.startsWith("http")) {
      window.__swReg = true; navigator.serviceWorker.register("sw.js").catch(() => {});
    }
    if (token && !data) {
      const saved = readMe();
      if (saved) {
        data = saved;
        if (!comm) comm = data.member.commission && (data.commissions || []).includes(data.member.commission) ? data.member.commission : "mine";
        render();                                         // at once, from the phone
        loadMe().then(render).catch(() => { if (data) { data._stale = true; render(); } });
        return;
      }
      if (!busy) {
        busy = true;
        try { await loadMe(); } catch (e) { message = "m.error"; }   // no internet: keep the login, try again later
        busy = false;
      }
    }
    render();
  };
})();
