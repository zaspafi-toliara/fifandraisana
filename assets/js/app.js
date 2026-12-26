/* ==========================================================
   ZA SPaFi Toliara – site script
   - loads the translations (i18n/strings.csv)
   - loads the data (Apps Script API, or sample JSON while API_URL is empty)
   - builds the header/footer and each page's content
   ========================================================== */
(function () {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const PAGE = document.body.dataset.page || "home";
  let STRINGS = {};      // key -> {en, mg}
  let LANG = getLang();
  let DATA = null;
  let VERSES = [];

  /* ---------- small helpers ---------- */
  function getLang() {
    try { return localStorage.getItem("lang") || CFG.DEFAULT_LANG || "mg"; }
    catch (e) { return CFG.DEFAULT_LANG || "mg"; }
  }
  function setLang(l) {
    try { localStorage.setItem("lang", l); } catch (e) { /* private mode */ }
    LANG = l; document.documentElement.lang = l;
    applyStrings(); renderPage();
  }
  // t("goals.progress", {done: 2, total: 5})
  function t(key, vars) {
    const s = STRINGS[key];
    let txt = s ? (s[LANG] || s.en || key) : key;
    if (vars) Object.keys(vars).forEach(k => { txt = txt.replace("{" + k + "}", vars[k]); });
    return txt;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  // 1250000 -> "1 250 000 Ar"
  function money(n) {
    const v = Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return v + " " + t("common.currency");
  }
  // "2026-11-08" -> "8 Novambra 2026" / "8 novembre 2026"
  function fmtDate(iso) {
    if (!iso) return "";
    if (/^\d{4}$/.test(iso)) return iso;                                           // year only
    if (/^\d{4}-\d{2}$/.test(iso)) return t("month." + Number(iso.slice(5))) + " " + iso.slice(0, 4);   // month and year
    const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
    if (isNaN(d)) return iso;
    return d.getDate() + " " + t("month." + (d.getMonth() + 1)) + " " + d.getFullYear();
  }
  const $ = (sel, root) => (root || document).querySelector(sel);

  /* ---------- CSV parser (handles quotes, commas, line breaks) ---------- */
  function parseCSV(text) {
    const rows = []; let row = []; let cell = ""; let q = false;
    text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ",") { row.push(cell); cell = ""; }
      else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (c !== "\r") cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    const head = rows.shift() || [];
    return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || "").trim()])));
  }

  /* ---------- loading ---------- */
  // Files are read with fetch(). When the page is opened directly from the
  // disk (file://) or the network fails, we fall back to the copy in
  // assets/js/content.js (rebuild it with R/build_content.R after edits).
  // content.js is big, so it is only downloaded when it is really needed.
  let bundlePromise = null;
  function loadBundle() {
    if (window.SITE_CONTENT) return Promise.resolve(window.SITE_CONTENT);
    if (!bundlePromise) bundlePromise = new Promise(resolve => {
      const s = document.createElement("script");
      s.src = "assets/js/content.js";
      s.onload = () => resolve(window.SITE_CONTENT || {});
      s.onerror = () => resolve({});
      document.head.appendChild(s);
    });
    return bundlePromise;
  }
  async function fetchText(path, bundleKey) {
    try {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } catch (e) {
      const B = await loadBundle();
      if (B[bundleKey]) return B[bundleKey];
      throw e;
    }
  }

  // Small cache in the phone (localStorage): the page is drawn at once with
  // the last saved copy, then the fresh copy is downloaded in the background.
  const store = {
    get(k) { try { return localStorage.getItem("za_" + k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem("za_" + k, v); } catch (e) { /* full or blocked */ } }
  };
  function useStrings(txt) {
    parseCSV(txt).forEach(r => { STRINGS[r.key] = { en: r.en, mg: r.mg || r.en, fr: r.fr || r.en }; });
  }
  async function loadStrings() {
    const cached = store.get("strings");
    const fresh = fetchText("i18n/strings.csv", "strings").then(txt => {
      if (txt && txt !== cached) { store.set("strings", txt); return txt; }
      return null;
    });
    if (cached) {
      useStrings(cached);
      fresh.then(txt => { if (txt) { useStrings(txt); applyStrings(); } }).catch(() => {});
      return;
    }
    const txt = await fresh;
    if (txt) useStrings(txt);
  }
  async function loadVerses() {
    const cached = store.get("verses");
    const fresh = fetchText("data/verses.csv", "verses").then(txt => { if (txt !== cached) store.set("verses", txt); return txt; });
    if (cached) { VERSES = parseCSV(cached); fresh.catch(() => {}); return; }
    try { VERSES = parseCSV(await fresh); } catch (e) { VERSES = []; }
  }
  async function fetchData() {
    if (CFG.API_URL) {
      const res = await fetch(CFG.API_URL + "?action=public", { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const txt = await res.text();
      const d = JSON.parse(txt);
      store.set("public", txt);
      return d;
    }
    return JSON.parse(await fetchText("data/sample-public.json", "sample"));
  }
  // Returns true when the page could be drawn from the saved copy; the fresh
  // data then redraws the parts that show numbers.
  async function loadData() {
    const cached = CFG.API_URL && store.get("public");
    if (cached) {
      try { DATA = JSON.parse(cached); } catch (e) { DATA = null; }
      if (DATA) {
        fetchData().then(d => { DATA = d; refreshData(); }).catch(e => console.warn("data refresh", e));
        return;
      }
    }
    DATA = await fetchData();
  }
  function refreshData() {
    renderGoals(); renderDonationSummary(); renderDonorList(); renderMobileMoney();
    renderAbout(); renderPublicWallets();
    if (window.refreshInviteCalendar) window.refreshInviteCalendar();
  }

  /* ---------- translations in the HTML ---------- */
  function applyStrings() {
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
    document.querySelectorAll("[data-i18n-aria]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
    document.querySelectorAll(".lang-switch button").forEach(b => b.classList.toggle("is-active", b.dataset.lang === LANG));
  }

  /* ---------- header & footer (shared by every page) ---------- */
  function buildChrome() {
    const cur = p => (PAGE === p ? ' aria-current="page"' : "");
    const header = document.createElement("header");
    header.className = "site-header";
    header.innerHTML = `
      <div class="container site-header__inner">
        <a class="brand" href="index.html"><img src="assets/img/logo-sm.jpg" alt="" width="46" height="46"><span data-i18n="site.name"></span></a>
        <button class="nav-toggle" aria-expanded="false" data-i18n-aria="nav.menu"><span></span><span></span><span></span></button>
        <nav class="nav" id="nav">
          <a href="index.html"${cur("home")} data-i18n="nav.home"></a>
          <a href="mombamomba.html"${cur("about")} data-i18n="nav.about"></a>
          <a href="fanomezana.html"${cur("donate")} data-i18n="nav.donate"></a>
          <a href="fanasana.html"${cur("invite")} data-i18n="nav.invite"></a>
          <a href="mpikambana.html" class="nav__login"${cur("login")} data-i18n="nav.login"></a>
          <div class="lang-switch" role="group" data-i18n-aria="nav.lang">
            <button type="button" data-lang="mg">MG</button><button type="button" data-lang="fr">FR</button><button type="button" data-lang="en">EN</button>
          </div>
        </nav>
      </div>`;
    document.body.prepend(header);

    const footer = document.createElement("footer");
    footer.className = "site-footer";
    const off = CFG.OFFICIAL || {};
    footer.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="footer-brand"><img src="assets/img/logo-sm.jpg" alt="" width="54" height="54" loading="lazy"><strong data-i18n="site.name"></strong></div>
            <p data-i18n="site.fullname"></p>
            <p><em data-i18n="footer.tagline"></em></p>
          </div>
          <div>
            <h4 data-i18n="footer.links"></h4>
            <ul>
              <li><a href="index.html" data-i18n="nav.home"></a></li>
              <li><a href="mombamomba.html" data-i18n="nav.about"></a></li>
              <li><a href="fanomezana.html" data-i18n="nav.donate"></a></li>
              <li><a href="fanasana.html" data-i18n="nav.invite"></a></li>
            </ul>
          </div>
          <div>
            <h4 data-i18n="footer.contact"></h4>
            <ul>
              <li>${esc(off.address || "")}</li>
              <li>${esc(off.contact || "")}</li>
              ${off.email ? `<li><a href="mailto:${esc(off.email)}">${esc(off.email)}</a></li>` : ""}
              ${off.facebook ? `<li><a href="${esc(off.facebook)}" target="_blank" rel="noopener">Facebook</a></li>` : ""}
            </ul>
          </div>
        </div>
        <div class="footer-bottom">© ${new Date().getFullYear()} ZA SPaFi Toliara · <span data-i18n="footer.rights"></span>
          <div class="credit" data-i18n="footer.credit"></div></div>
      </div>`;
    document.body.append(footer);

    const toggle = $(".nav-toggle"), nav = $("#nav");
    // ☰ opens the menu and becomes ✕; a tap anywhere outside the menu (or on a link) closes it
    const setOpen = open => {
      nav.classList.toggle("is-open", open);
      toggle.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open);
    };
    toggle.addEventListener("click", e => { e.stopPropagation(); setOpen(!nav.classList.contains("is-open")); });
    document.addEventListener("click", e => {
      if (!nav.classList.contains("is-open")) return;
      if (!nav.contains(e.target) || e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape") setOpen(false); });
    document.querySelectorAll(".lang-switch button").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
  }

  function showDemoBanner() {
    if (PAGE === "login" || !DATA || !DATA.sample || $(".demo-banner")) return;
    const b = document.createElement("div");
    b.className = "demo-banner"; b.dataset.i18n = "demo.banner"; b.textContent = t("demo.banner");
    $(".site-header").after(b);
  }

  /* ---------- verses ---------- */
  function verseFor(use, daily) {
    const list = VERSES.filter(v => v.use === use);
    if (!list.length) return null;
    const i = daily ? Math.floor(Date.now() / 86400000) % list.length : 0;
    return list[i];
  }
  function verseHTML(v) {
    if (!v) return "";
    const text = v["text_" + LANG] || v.text_mg;
    const ref = v["ref_" + LANG] || v.ref_mg;
    return `<blockquote>“${esc(text)}”</blockquote><cite>${esc(ref)}</cite>`;
  }
  function renderVerses() {
    document.querySelectorAll("[data-verse]").forEach(el => {
      el.innerHTML = verseHTML(verseFor(el.dataset.verse, el.dataset.verse === "home"));
    });
  }

  /* ---------- goals ---------- */
  /* A goal is completed when it has steps and all of them are done */
  const isComplete = g => g.steps.length > 0 && g.steps.every(s => s.status === "done");

  function goalCard(g, gi, complete) {
    const total = g.steps.length;
    const done = g.steps.filter(s => s.status === "done").length;
    const pct = total ? Math.round((done / total) * 100) : 0;
    const last = g.steps.map(s => s.date).filter(Boolean).sort().pop();
    const steps = g.steps.map(s => `
      <li class="step step--${esc(s.status)}">
        <div class="step__title">${esc(s.title)}<span class="badge badge--${esc(s.status)}">${t("goals." + s.status)}</span></div>
        ${s.date ? `<div class="step__info">${fmtDate(s.date)}</div>` : ""}
      </li>`).join("");
    return `
      <article class="goal ${complete ? "goal--done" : ""}">
        <h3>${esc(g.title)}${complete ? ` <span class="badge badge--done">${t("goals.done")}</span>` : ""}</h3>
        ${g.description ? `<p class="goal__desc">${esc(g.description)}</p>` : ""}
        <div class="goal__meta"><strong>${t("goals.progress", { done, total })}</strong>
          ${complete && last ? `<span>${t("goals.completed_on")} ${fmtDate(last)}</span>`
            : g.target_date ? `<span>${t("goals.target")}: ${fmtDate(g.target_date)}</span>` : ""}</div>
        <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress__bar" style="width:${pct}%"></div></div>
        ${total ? `<button class="btn btn--outline btn--small goal__toggle" aria-expanded="false" aria-controls="steps-${gi}">${t("goals.show_steps")}</button>` : ""}
        <ol class="steps" id="steps-${gi}" hidden>${steps}</ol>
      </article>`;
  }

  function renderGoals() {
    const box = $("#goals"); if (!box) return;
    const goals = (DATA && DATA.goals) || [];
    const open = goals.filter(g => !isComplete(g));
    const done = goals.filter(isComplete);
    box.innerHTML = open.length ? open.map((g, i) => goalCard(g, "o" + i, false)).join("")
                                : `<p class="center muted">${t("goals.empty")}</p>`;
    const doneBox = $("#goals-done");
    if (doneBox) {
      doneBox.innerHTML = done.length ? `<ul class="done-list card">${done.map(g => {
        const last = g.steps.map(s => s.date).filter(Boolean).sort().pop();
        return `<li><span class="done-list__name">✅ ${esc(g.title)}</span>
          <span class="muted small">${t("goals.steps_count", { n: g.steps.length })}${last ? " · " + t("goals.completed_on") + " " + fmtDate(last) : ""}</span></li>`;
      }).join("")}</ul>` : "";
      const sec = $("#vita"); if (sec) sec.hidden = !done.length;
    }
    document.querySelectorAll(".goal__toggle").forEach(btn => btn.addEventListener("click", () => {
      const list = document.getElementById(btn.getAttribute("aria-controls"));
      list.hidden = !list.hidden;
      btn.setAttribute("aria-expanded", !list.hidden);
      btn.textContent = t(list.hidden ? "goals.show_steps" : "goals.hide_steps");
    }));
  }

  /* ---------- donations ---------- */
  function donations() {
    return ((DATA && DATA.donations) || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  function donationRows(list) {
    return list.map(d => `
      <tr class="${d.name ? "" : "is-anon"}">
        <td class="date">${fmtDate(d.date)}</td>
        <td class="donor">${d.name ? esc(d.name) : t("donors.anonymous")}</td>
        <td class="num">${money(d.amount)}</td>
      </tr>`).join("");
  }
  function renderDonationSummary() {
    const box = $("#donation-summary"); if (!box) return;
    const list = donations();
    box.innerHTML = `
      <div class="card">
        <h3>${t("home.donations_recent")}</h3>
        <div class="table-wrap"><table>
          <thead><tr><th>${t("donors.col_date")}</th><th>${t("donors.col_donor")}</th><th class="num">${t("donors.col_amount")}</th></tr></thead>
          <tbody>${list.length ? donationRows(list.slice(0, 5)) : `<tr><td colspan="3" class="muted">${t("donors.empty")}</td></tr>`}</tbody>
        </table></div>
        <div class="list-actions btn-row">
          <a class="btn btn--outline btn--small" href="fanomezana.html#donors">${t("common.see_all")}</a>
          <a class="btn btn--gold btn--small" href="fanomezana.html">${t("home.cta_btn")}</a>
        </div>
      </div>`;
  }
  let showAll = false;
  function renderDonorList() {
    const box = $("#donor-list"); if (!box) return;
    const list = donations();
    const n = CFG.DONATIONS_PREVIEW || 10;
    const shown = showAll ? list : list.slice(0, n);
    box.innerHTML = `
      <div class="table-wrap"><table>
        <thead><tr><th>${t("donors.col_date")}</th><th>${t("donors.col_donor")}</th><th class="num">${t("donors.col_amount")}</th></tr></thead>
        <tbody>${list.length ? donationRows(shown) : `<tr><td colspan="3" class="muted">${t("donors.empty")}</td></tr>`}</tbody>
      </table></div>
      ${list.length > n ? `<div class="list-actions"><button class="btn btn--outline btn--small" id="toggle-donors">${t(showAll ? "common.show_less" : "common.see_all")}</button></div>` : ""}`;
    const btn = $("#toggle-donors");
    if (btn) btn.addEventListener("click", () => { showAll = !showAll; renderDonorList(); });
  }

  /* ---------- mobile money & donation form ---------- */
  function renderMobileMoney() {
    const box = $("#mobile-money"); if (!box) return;
    box.innerHTML = (CFG.MOBILE_MONEY || []).map((m, i) => `
      <div class="mm">
        <div class="mm__op">${esc(m.operator)}</div>
        <div class="mm__row"><span class="mm__number" id="mm-${i}">${esc(m.number)}</span>
          <button type="button" class="btn btn--navy btn--small" data-copy="${esc(m.number.replace(/\s/g, ""))}">${t("donate.copy")}</button></div>
        <div class="mm__holder">${t("donate.mm_holder")}: <strong>${esc(m.holder)}</strong> · ${t("donate.mm_role")}</div>
      </div>`).join("");
    box.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", () => copy(b.dataset.copy, b, "donate.copied", "donate.copy")));
    const sel = $("#f-operator");
    if (sel) {
      const ops = ["MVola", "Orange Money", "Airtel Money"];
      sel.innerHTML = ops.map(o => `<option>${o}</option>`).join("") + `<option value="other">${t("form.operator_other")}</option>`;
    }
  }
  function copy(text, btn, okKey, backKey) {
    const done = () => { btn.textContent = t(okKey); setTimeout(() => { btn.textContent = t(backKey); }, 1800); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, done); else done();
  }
  /* ---------- wallets (Kitapo): progress bar toward the goal ---------- */
  function walletBar(w, extra) {
    const goal = w.goal || 0, bal = Math.max(0, w.balance || 0);
    const pct = goal ? Math.min(100, Math.floor(bal * 100 / goal)) : 0;
    return `<div class="wallet${goal && bal >= goal ? " is-full" : ""}${w.balance < 0 ? " is-neg" : ""}">
      <div class="wallet__top"><strong class="wallet__name">${esc(w.name)}</strong>
        <span class="wallet__pct">${goal ? pct + "%" : ""}</span></div>
      ${extra ? `<div class="wallet__tags">${extra}</div>` : ""}
      <div class="wallet__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${goal ? pct : 0}"
           aria-label="${esc(w.name)}"><span style="width:${goal ? pct : 100}%" class="${goal ? "" : "is-open"}"></span></div>
      <div class="wallet__nums"><span>${money(w.balance || 0)}</span>
        <span class="muted">${goal ? t("w.goal") + ": " + money(goal) : t("w.no_goal")}</span></div>
    </div>`;
  }
  function renderPublicWallets() {
    const box = $("#wallets-public"); if (!box) return;
    const ws = (DATA && DATA.wallets) || [];
    if (!ws.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="card"><h2>${t("w.public_title")}</h2><p class="muted">${t("w.public_intro")}</p>
      <div class="wallets">${ws.map(w => walletBar(w)).join("")}</div></div>`;
  }
  function initWalletChoice() {
    const fs = $("#f-wallets"), list = $("#f-wallet-list");
    const ws = (DATA && DATA.wallets) || [];
    if (!fs || !list || !ws.length) return;
    fs.hidden = false;
    list.innerHTML = `<label class="choice choice--all"><input type="checkbox" name="wallet_all" checked> <strong>${t("w.all")}</strong></label>` +
      ws.map(w => `<label class="choice"><input type="checkbox" name="wallet" value="${esc(w.id)}"> ${esc(w.name)}</label>`).join("");
    const all = list.querySelector("[name=wallet_all]");
    const each = Array.from(list.querySelectorAll("[name=wallet]"));
    all.addEventListener("change", () => { if (all.checked) each.forEach(c => { c.checked = false; }); else if (!each.some(c => c.checked)) all.checked = true; });
    each.forEach(c => c.addEventListener("change", () => { all.checked = !each.some(x => x.checked); }));
  }

  function initDonationForm() {
    const form = $("#donation-form"); if (!form || form.dataset.ready) return;
    form.dataset.ready = "1";
    initWalletChoice();
    const dateInput = $("#f-date");
    if (dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const msg = $("#form-msg"); msg.innerHTML = "";
      const fd = new FormData(form);
      if (fd.get("website")) return;                       // spam trap
      const amount = Number(String(fd.get("amount")).replace(/\s/g, ""));
      if (!amount || amount <= 0) { msg.innerHTML = `<div class="alert alert--err">${t("form.invalid_amount")}</div>`; return; }
      const payload = {
        action: "donation",
        name: fd.get("name"), phone: fd.get("phone"), amount,
        operator: fd.get("operator"), reference: fd.get("reference"),
        date: fd.get("date"), show_name: fd.get("visibility") === "show",
        message: fd.get("message"),
        wallets: fd.get("wallet_all") ? [] : fd.getAll("wallet")   // [] = Fampandrosoana amin'ny lafiny rehetra
      };
      const btn = form.querySelector("button[type=submit]");
      btn.disabled = true; btn.textContent = t("form.sending");
      try {
        if (CFG.API_URL) {
          // text/plain avoids a CORS pre-flight with Google Apps Script
          const res = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
          const out = await res.json();
          if (!out.ok) throw new Error(out.error || "error");
          msg.innerHTML = `<div class="alert alert--ok">${t("form.success")}</div>`;
        } else {
          msg.innerHTML = `<div class="alert alert--ok">${t("form.success")}<br><small>${t("form.demo")}</small></div>`;
        }
        form.reset(); if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
        const allBox = form.querySelector("[name=wallet_all]"); if (allBox) allBox.checked = true;
      } catch (err) {
        msg.innerHTML = `<div class="alert alert--err">${t("form.error")}</div>`;
      } finally {
        btn.disabled = false; btn.textContent = t("form.submit");
      }
    });
    const share = $("#share-btn");
    if (share) share.addEventListener("click", () => {
      const url = location.href.split("#")[0];
      if (navigator.share) navigator.share({ title: "ZA SPaFi Toliara", text: t("home.cta_title"), url }).catch(() => {});
      else copy(url, share, "share.copied", "share.btn");
    });
  }

  /* ---------- about page ---------- */
  function renderAbout() {
    const off = CFG.OFFICIAL || {};
    const facts = $("#facts");
    if (facts) {
      const rows = [["about.trust_church", off.church], ["about.trust_synod", off.synod],
        ["about.trust_founded", t("about.founded_value")], ["about.trust_reg", off.reg],
        ["about.trust_seat", off.address], ["about.trust_contact", off.contact]];
      let html = rows.filter(r => r[1]).map(r => `<dt>${t(r[0])}</dt><dd>${esc(r[1])}</dd>`).join("");
      if (off.email) html += `<dt>Email</dt><dd><a href="mailto:${esc(off.email)}">${esc(off.email)}</a></dd>`;
      if (off.facebook) html += `<dt>${t("about.trust_facebook")}</dt><dd><a href="${esc(off.facebook)}" target="_blank" rel="noopener">${esc(off.facebook)}</a></dd>`;
      facts.innerHTML = html;
    }
    const office = $("#office");
    if (office) office.innerHTML = ((DATA && DATA.office) || []).map(o =>
      `<div class="office__item"><div class="office__role">${esc(o.role)}</div><div class="office__name">${esc(o.name)}</div></div>`).join("");
    const com = $("#commissions");
    if (com) com.innerHTML = (CFG.COMMISSIONS || []).map(c => `<span class="chip">${esc(c)}</span>`).join("");
    const docs = CFG.DOCS || {};
    const s = $("#doc-statutes"), r = $("#doc-rules");
    if (s && docs.statutes) s.href = docs.statutes;
    if (r && docs.rules) r.href = docs.rules;
  }

  /* ---------- Facebook page feed (home page) ----------
     Facebook's own plugin shows the latest posts of the page. It is loaded
     when the section comes near the screen; offline, only the link is shown. */
  function renderFacebook() {
    const sec = $("#facebook"), url = (CFG.OFFICIAL || {}).facebook;
    if (!sec || !url) return;
    sec.hidden = false;
    const open = $("#fb-open"); if (open) open.href = url;
    const box = $("#fb-box");
    let done = false;
    function load() {
      if (done) return;
      if (!navigator.onLine) { box.innerHTML = ""; box.hidden = true; return; }
      done = true;
      const w = Math.max(180, Math.min(500, Math.floor(box.clientWidth || 340)));
      const loc = { mg: "mg_MG", fr: "fr_FR", en: "en_US" }[LANG] || "fr_FR";
      const src = "https://www.facebook.com/plugins/page.php?href=" + encodeURIComponent(url) +
        "&tabs=timeline&width=" + w + "&height=640&small_header=true&adapt_container_width=true&hide_cover=false&show_facepile=false&locale=" + loc;
      box.innerHTML = `<iframe src="${src}" width="${w}" height="640" style="border:none;overflow:hidden" scrolling="no" frameborder="0" allowfullscreen="true" loading="lazy" allow="encrypted-media; picture-in-picture; web-share" title="Facebook"></iframe>`;
    }
    // shown by itself as soon as the section is near the screen
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "400px" });
      io.observe(sec);
    } else load();
  }

  /* ---------- page render ---------- */
  function renderPage() {
    renderVerses();
    renderGoals();
    renderDonationSummary();
    renderDonorList();
    renderMobileMoney();
    renderAbout();
    renderPublicWallets();
    renderFacebook();
    initDonationForm();
    if (window.renderMembersPage) window.renderMembersPage();
    if (window.renderEntryPage) window.renderEntryPage();
    if (window.renderCardsPage) window.renderCardsPage();
    if (window.renderInvitePage) window.renderInvitePage();
    if (window.renderLetterPage) window.renderLetterPage();
    if (window.renderTicketsPage) window.renderTicketsPage();
  }

  /* ---------- pull to refresh (Android app only: browsers already have it) ----------
     Pull the page down from the very top: the page asks for fresh data (window.ZA_REFRESH
     on the members' page and the entry app) or reloads. */
  let ptrDone = false;
  function initPullRefresh() {
    if (ptrDone) return; ptrDone = true;
    if (!/ZASPaFiApp/.test(navigator.userAgent) && !/[?&]ptr=1/.test(location.search)) return;
    const ind = document.createElement("div");
    ind.className = "ptr"; ind.innerHTML = '<span class="ptr__ico">↻</span>';
    document.body.appendChild(ind);
    let y0 = null, dy = 0, busy = false;
    const blocked = el => el && el.closest && el.closest("input, textarea, select, .scanner, .drawer.is-open, canvas, .table-wrap, .modal");
    window.addEventListener("touchstart", e => {
      if (busy || window.scrollY > 0 || e.touches.length !== 1 || blocked(e.target)) { y0 = null; return; }
      y0 = e.touches[0].clientY; dy = 0;
    }, { passive: true });
    window.addEventListener("touchmove", e => {
      if (y0 === null) return;
      dy = e.touches[0].clientY - y0;
      if (dy <= 0 || window.scrollY > 0) { ind.style.transform = ""; ind.classList.remove("is-ready"); return; }
      const d = Math.min(dy * 0.5, 90);
      ind.style.transform = "translate(-50%, " + d + "px) rotate(" + d * 4 + "deg)";
      ind.classList.toggle("is-ready", d > 60);
    }, { passive: true });
    window.addEventListener("touchend", async () => {
      if (y0 === null) return;
      const go = Math.min(dy * 0.5, 90) > 60; y0 = null;
      if (!go) { ind.style.transform = ""; ind.classList.remove("is-ready"); return; }
      busy = true; ind.classList.add("is-busy");
      try { if (typeof window.ZA_REFRESH === "function") await window.ZA_REFRESH(); else location.reload(); }
      finally { busy = false; ind.classList.remove("is-busy", "is-ready"); ind.style.transform = ""; }
    });
  }
  document.addEventListener("DOMContentLoaded", initPullRefresh);
  if (document.readyState !== "loading") initPullRefresh();

  /* ---------- keep what is being typed when a screen is drawn again ----------
     The apps redraw a screen when data arrives in the background (internet back, sync done,
     fresh lists, return to the app). Before, this emptied the fields being filled in.
     formSnap() reads the fields changed by the user, formRestore() puts them back after the redraw.
     A form that was just sent (submit) is not kept, so it empties as before. */
  const FK = { restoring: false };
  const fkFields = root => Array.from(root.querySelectorAll("input, textarea, select"))
    .filter(el => !/^(file|hidden|submit|button|reset|image)$/.test(el.type));
  const fkBox = el => el.closest("form, [data-fk]");
  function fkKeys(root) {
    const counts = {};
    return fkFields(root).map(el => {
      const b = fkBox(el), bid = b ? (b.id || b.getAttribute("data-fk") || b.className) : "";
      const base = bid + "|" + (el.name || el.id || el.type) + "|" + (el.type === "radio" || el.type === "checkbox" ? el.value : "");
      counts[base] = (counts[base] || 0) + 1;
      return { el, k: base + "#" + counts[base], b };
    });
  }
  function formSnap(root, view) {
    if (!root || FK.restoring) return null;
    const out = { view, vals: {}, focus: null, n: 0 };
    fkKeys(root).forEach(({ el, k, b }) => {
      if (b && b.__zaDone) return;
      let changed;
      if (el.type === "checkbox" || el.type === "radio") changed = el.checked !== el.defaultChecked;
      else if (el.tagName === "SELECT") { const d = Array.from(el.options).findIndex(o => o.defaultSelected); changed = el.selectedIndex !== (d < 0 ? 0 : d); }
      else changed = el.value !== el.defaultValue;
      if (changed) { out.vals[k] = el.type === "checkbox" || el.type === "radio" ? { c: el.checked } : { v: el.value }; out.n++; }
      if (el === document.activeElement) { try { out.focus = { k, s: el.selectionStart, e: el.selectionEnd, top: el.scrollTop }; } catch (e) { out.focus = { k }; } }
    });
    return out;
  }
  function formRestore(root, snap, view) {
    if (!root || !snap || snap.view !== view || (!snap.n && !snap.focus)) return;
    FK.restoring = true;
    let fEl = null;
    try {
      fkKeys(root).forEach(({ el, k }) => {
        const v = snap.vals[k];
        if (v) {
          if ("c" in v) el.checked = v.c; else el.value = v.v;
          try { el.dispatchEvent(new Event("input", { bubbles: true })); } catch (e) { /* ignore */ }
        }
        if (snap.focus && snap.focus.k === k) fEl = el;
      });
      if (fEl) {
        fEl.focus({ preventScroll: true });
        try { if (snap.focus.s != null) fEl.setSelectionRange(snap.focus.s, snap.focus.e); } catch (e) { /* not a text field */ }
        if (snap.focus.top) fEl.scrollTop = snap.focus.top;
      }
    } finally { FK.restoring = false; }
  }
  const formBusy = () => FK.restoring;
  // a form that is sent empties as before
  document.addEventListener("submit", e => { if (e.target) e.target.__zaDone = true; }, true);
  // typing again after sending (e.g. the server refused it): what is typed counts again
  document.addEventListener("input", e => {
    if (FK.restoring || !e.isTrusted) return;
    const b = e.target && fkBox(e.target); if (b) b.__zaDone = false;
  }, true);

  // helpers shared with members.js
  const num = v => Number(String(v == null ? "" : v).replace(/\D/g, "")) || 0;   // Ariary: whole numbers
  /* ---------- colour themes (chosen on the members' page, kept on this phone) ---------- */
  const THEME_KEY = "za_theme";
  function currentTheme() { try { return localStorage.getItem(THEME_KEY) || "classic"; } catch (e) { return "classic"; } }
  function setTheme(id) {
    try { localStorage.setItem(THEME_KEY, id); } catch (e) { /* ignore */ }
    applyTheme();
  }
  function applyTheme() {
    const id = currentTheme();
    if (id === "classic") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = id;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = { dark: "#111725", forest: "#1f6b4f", flower: "#5b2a86" }[id] || "#1b3a8a";
  }
  applyTheme();

  window.ZA = { t, esc, money, fmtDate, fetchText, num, lang: () => LANG, data: () => DATA, walletBar, theme: currentTheme, setTheme, formSnap, formRestore, formBusy };

  async function init() {
    document.documentElement.lang = LANG;
    buildChrome();
    try { await loadStrings(); } catch (e) { console.error("strings", e); }
    applyStrings();
    await loadVerses();
    // public data is not needed on the staff/members pages
    const needsPublic = ["home", "about", "donate", "invite"].indexOf(PAGE) >= 0;
    try { if (needsPublic) await loadData(); }
    catch (e) {
      console.error("data", e);
      document.querySelectorAll("[data-needs-data]").forEach(el => { el.innerHTML = `<p class="alert alert--err">${t("common.error_load")}</p>`; });
    }
    showDemoBanner();
    renderPage();
    // keep the site files on the phone so the next visit opens quickly
    if ("serviceWorker" in navigator && location.protocol === "https:" && !window.__swReg) {
      window.__swReg = true;
      window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
      if (document.readyState === "complete") navigator.serviceWorker.register("sw.js").catch(() => {});
    }
  }
  init();
})();
