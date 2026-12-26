/* ==========================================================
   ZA SPaFi Toliara – sale operation tickets (tapakila.html)
   For the Birao and the Mpitahiry vola.
   1. Print tickets: choose a number range → A4 PDF, 5 tickets per page,
      each with a stub (souche), the official header, the text, the prices,
      a QR code "ZAT-0001" and the number.
   2. Report: totals per product and per member, list of every ticket,
      on screen and as a PDF.
   Title, text and prices come from the Sheet (Fikirana → "Tapakila: …").
   The PDF is made in the browser with jsPDF (+ qrcode.js for the QR codes).
   ========================================================== */
(function () {
  "use strict";

  const PAGE_W = 210, PAGE_H = 297, PT = 0.3528;          // mm, 1 pt in mm
  const TOP = 5, TK_H = (PAGE_H - 2 * TOP) / 5, X0 = 5, TK_W = PAGE_W - 2 * X0, STUB = 50;
  const HEADER = ["FIANGONANA LOTERANA MALAGASY", "SYNODAM-PARITANY FISAKANA", "ZANAKA AMPIELEZANA", "ETO TOLIARA"];
  const NAVY = [27, 58, 138], GOLD = [184, 140, 26], INK = [30, 30, 30], GREY = [120, 120, 120], CREAM = [251, 246, 230], LINE = [190, 190, 190];
  const FONT_FILES = { R: "assets/fonts/Arimo-Regular.ttf", B: "assets/fonts/Arimo-Bold.ttf", T: "assets/fonts/Merriweather-Bold.ttf" };
  const PDF_FONT = { R: ["Arimo", "normal"], B: ["Arimo", "bold"], T: ["Merriweather", "bold"] };
  const CSS_FONT = { R: "400 {s}px ZTArimo", B: "700 {s}px ZTArimo", T: "700 {s}px ZTMerri" };
  const DEMO_CFG = {
    title: "Opération fety faran'ny taona",
    text: "Ho fankalazana izao fetin'ny faran'ny taona izao, ny ZA SPaFi Toliara dia manolotra anao ireto tolotra 3 ireto: Opération Gateau, Cake ary Hena kisoa, izay azonao andraisana anjara tsirairay na miaraka ihany koa. Izany no atao mba ho fanampiana ny hoenti-manana amin'ny fanatanterahanay ny asa fitoriana ny filazantsara.",
    products: [{ name: "Hena kisoa", unit: "kg", price: 17000, late: 20000, decimal: true }, { name: "Cake kely", unit: "isa", price: 5000, late: 0 },
               { name: "Cake lehibe", unit: "isa", price: 10000, late: 0 }, { name: "Gateau crème", unit: "isa", price: 25000, late: 0 },
               { name: "Kôtleta", unit: "kg", price: 20000, late: 0, decimal: true }, { name: "Jambon", unit: "kg", price: 20000, late: 0, decimal: true }],
    late_label: "Janoary 2027",
    deliveries: ["2026-12-24", "2026-12-31"]
  };

  let fonts = null, imgs = null, measureDoc = null, cfg = null, report = null, demo = false, ready = false;
  const Z = () => window.ZA;
  const ar = n => Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const tkNo = n => ("000" + n).slice(-Math.max(4, String(n).length));
  const dmy = iso => iso ? iso.split("-").reverse().join("/") : "";            // 2026-12-24 → 24/12/2026
  const dm = iso => iso ? dmy(iso).slice(0, 5) : "";                           // → 24/12
  const dels = () => (cfg.deliveries || []).slice(0, 3);

  /* ---------- resources (same fonts and logos as the official letters) ---------- */
  function b64(buf) {
    let s = ""; const a = new Uint8Array(buf);
    for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return btoa(s);
  }
  async function loadFonts() {
    const out = {};
    for (const k of Object.keys(FONT_FILES)) {
      const res = await fetch(FONT_FILES[k]);
      if (!res.ok) throw new Error("font");
      out[k] = await res.arrayBuffer();
    }
    const faces = [new FontFace("ZTArimo", out.R, { weight: "400" }), new FontFace("ZTArimo", out.B, { weight: "700" }), new FontFace("ZTMerri", out.T, { weight: "700" })];
    await Promise.all(faces.map(f => f.load())); faces.forEach(f => document.fonts.add(f));
    return { R: b64(out.R), B: b64(out.B), T: b64(out.T) };
  }
  function loadImg(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight;
        const ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0);
        resolve({ el: im, data: c.toDataURL("image/jpeg", 0.9) });
      };
      im.onerror = reject; im.src = src;
    });
  }
  function newDoc(landscape) {
    const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true, orientation: landscape ? "landscape" : "portrait" });
    doc.addFileToVFS("Arimo-Regular.ttf", fonts.R); doc.addFont("Arimo-Regular.ttf", "Arimo", "normal");
    doc.addFileToVFS("Arimo-Bold.ttf", fonts.B); doc.addFont("Arimo-Bold.ttf", "Arimo", "bold");
    doc.addFileToVFS("Merriweather-Bold.ttf", fonts.T); doc.addFont("Merriweather-Bold.ttf", "Merriweather", "bold");
    return doc;
  }
  function width(text, font, size) {
    measureDoc.setFont(PDF_FONT[font][0], PDF_FONT[font][1]); measureDoc.setFontSize(size);
    return measureDoc.getTextWidth(String(text));
  }
  function wrap(text, font, size, maxW) {
    const words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
    const lines = []; let cur = "";
    words.forEach(w => {
      const next = cur ? cur + " " + w : w;
      if (cur && width(next, font, size) > maxW) { lines.push(cur); cur = w; } else cur = next;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function fitText(text, font, size, maxW, min) {   // shrinks one line until it fits
    let s = size; while (s > (min || 5) && width(text, font, s) > maxW) s -= 0.25;
    return s;
  }

  /* ---------- drawing operations (the same list draws the preview and the PDF) ---------- */
  function Ops() {
    const ops = [];
    return {
      ops,
      text(x, y, t, f, s, color, align) {
        const w = width(t, f, s);
        ops.push({ k: "t", x: align === "c" ? x - w / 2 : align === "r" ? x - w : x, y, t: String(t), f, s, c: color || INK });
        return w;
      },
      img(name, x, y, w, h) { ops.push({ k: "i", img: name, x, y, w, h }); },
      rect(x, y, w, h, o) { ops.push(Object.assign({ k: "r", x, y, w, h }, o)); },
      line(x1, y1, x2, y2, o) { ops.push(Object.assign({ k: "l", x1, y1, x2, y2 }, o)); },
      qr(text, x, y, size) {
        const q = window.qrcode(0, "M"); q.addData(text); q.make();
        const n = q.getModuleCount(), cell = size / n;
        const cells = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) cells.push([c, r]);
        ops.push({ k: "q", x, y, cell, cells });
      }
    };
  }
  function dotted(o, x1, x2, y) { o.line(x1, y, x2, y, { c: LINE, lw: 0.2, dash: [0.6, 0.8] }); }

  /* products shown on the ticket: 1–4 boxes. Two products with the same first word
     (e.g. "Cake kely" 5 000 and "Cake lehibe" 10 000) share one box: "Cake – 5 000 Ar na 10 000 Ar". */
  function boxes() {
    const L = (cfg.products || []).filter(Boolean), out = [];
    L.forEach(p => {
      const first = p.name.split(" ")[0].toLowerCase(), prev = out[out.length - 1];
      if (prev && prev.key === first && prev.items.length < 2 && L.length > 3 && !p.late && !prev.items[0].late) prev.items.push(p);
      else out.push({ key: first, items: [p] });
    });
    return out.map(b => {
      const P = b.items, unit = P[0].unit && P[0].unit !== "isa" ? " / " + P[0].unit : "";
      const lateNote = P[0].late ? "(" + ar(P[0].late) + " Ar" + unit + " raha aloa " + (cfg.late_label || "tara") + ")" : "";
      if (P.length === 1) return { name: P[0].name, price: ar(P[0].price) + " Ar" + unit, qty: P[0].decimal ? "Kilao:" : "Isa:", note: lateNote };
      return { name: P[0].name.split(" ")[0], price: P.map(p => ar(p.price) + " Ar").join("  na  "), qty: "Isa:", note: "" };
    });
  }

  /* one ticket, top at y0 */
  function ticketOps(o, n, y0) {
    const no = tkNo(n);
    const xS = X0 + 1.5, xM = X0 + STUB + 2.5, xQ = X0 + TK_W - 25, mainW = xQ - xM - 2, qc = xQ + 12;   // right column: small QR
    const hasLate = (cfg.products || []).some(p => p && p.late);
    // frame and stub tint
    o.rect(X0 + 0.8, y0 + 1, TK_W - 1.6, TK_H - 2, { fill: [246, 248, 253], stroke: GOLD, lw: 0.35, r: 2.2 });
    o.rect(X0 + STUB, y0 + 1.15, TK_W - STUB - 1, TK_H - 2.3, { fill: [255, 255, 255] });
    o.line(X0 + STUB, y0 + 2.5, X0 + STUB, y0 + TK_H - 2.5, { c: GREY, lw: 0.25, dash: [1.2, 1] });
    o.rect(X0 + 0.8, y0 + 1, TK_W - 1.6, TK_H - 2, { stroke: GOLD, lw: 0.35, r: 2.2 });

    // stub (kept by the seller): number + QR (to enter the sale later), then lines to write on
    const qs = 14.5, qx = X0 + STUB - qs - 2.2;
    o.qr("ZAT-" + no, qx, y0 + 2.8, qs);
    o.text(xS + 1, y0 + 6.2, "ZA SPaFi Toliara", "B", 6.6, NAVY);
    o.text(xS + 1, y0 + 12.2, "N° " + no, "B", 13, INK);
    const st = cfg.title;
    o.text(xS + 1, y0 + 16.2, st, "R", fitText(st, "R", 5.6, qx - xS - 2, 4), GREY);
    const end = X0 + STUB - 2.5;
    const rows = [["Mpividy:"], ["Finday:"], ["Kaomandy:"], [""], ["Vola:", "Ar"]];
    if (hasLate) rows.push(["@late"]);
    if (dels().length) rows.push(["@delivery"]);
    rows.push(["Mpivarotra:"]);
    const top = y0 + 21.4, step = Math.min(4.7, (TK_H - 25.5) / rows.length);
    rows.forEach((r, i) => {
      const y = top + i * step;
      if (r[0] === "@late") {           // ☐ aloa Janoary 2027
        o.rect(xS + 1, y - 2.2, 2.4, 2.4, { stroke: INK, lw: 0.2 });
        o.text(xS + 4.4, y, "Aloa " + (cfg.late_label || "tara"), "R", fitText("Aloa " + (cfg.late_label || "tara"), "R", 6.1, end - xS - 5, 4.5));
        return;
      }
      if (r[0] === "@delivery") {       // Fanaterana: ☐ 24/12  ☐ 31/12
        let x = xS + 1 + o.text(xS + 1, y, "Fanaterana:", "R", 6.1) + 1.5;
        dels().forEach(d => { o.rect(x, y - 2.2, 2.4, 2.4, { stroke: INK, lw: 0.2 }); x += 3.2; x += o.text(x, y, dm(d), "B", 6.1) + 2.2; });
        return;
      }
      const w = r[0] ? o.text(xS + 1, y, r[0], "R", 6.5) : -1;
      const unitW = r[1] ? width(r[1], "R", 6.5) + 1 : 0;
      dotted(o, xS + 2 + w, end - unitW, y);
      if (r[1]) o.text(end, y, r[1], "R", 6.5, INK, "r");
    });

    // main part: official header
    o.img("flm", xM, y0 + 2.8, 11.5, 11.5);
    o.img("za", xQ - 14, y0 + 2.8, 11.5, 11.5);
    const cx = (xM + 11.5 + xQ - 14) / 2;
    HEADER.forEach((l, i) => o.text(cx, y0 + 5.6 + i * 2.75, l, "B", 6, NAVY, "c"));
    // title
    const title = String(cfg.title || "").replace(/'/g, "’").toUpperCase();
    const ts = fitText(title, "T", 11, mainW, 7);
    o.text(xM + mainW / 2, y0 + 20.4, title, "T", ts, NAVY, "c");
    o.line(xM + mainW / 2 - 28, y0 + 22.2, xM + mainW / 2 + 28, y0 + 22.2, { c: GOLD, lw: 0.4 });
    // text (shrinks to fit 4 lines)
    let fs = 8.2, lines = wrap(cfg.text, "R", fs, mainW);
    while (lines.length > 5 && fs > 6) { fs -= 0.2; lines = wrap(cfg.text, "R", fs, mainW); }
    const lh = fs * PT * 1.2;
    lines.slice(0, 5).forEach((l, i) => o.text(xM + mainW / 2, y0 + 26.2 + i * lh, l, "R", fs, INK, "c"));
    // products: one box each (1–4)
    const B = boxes(), note = B.some(z => z.note);
    const bh = note ? 11.6 : 10, by = y0 + TK_H - 2.3 - bh, gap = 1.6, bw = B.length ? (mainW - (B.length - 1) * gap) / B.length : mainW;
    B.forEach((b, i) => {
      const x = xM + i * (bw + gap);
      o.rect(x, by, bw, bh, { fill: CREAM, stroke: GOLD, lw: 0.3, r: 1.3 });
      o.text(x + bw / 2, by + 3.1, b.name, "B", fitText(b.name, "B", 6.8, bw - 2.5, 4.5), NAVY, "c");
      o.text(x + bw / 2, by + 5.9, b.price, "B", fitText(b.price, "B", 6.2, bw - 3, 4.5), INK, "c");
      if (b.note) o.text(x + bw / 2, by + 8.0, b.note, "R", fitText(b.note, "R", 4.8, bw - 2.5, 3.8), GREY, "c");
      const ly = by + bh - 1.4;
      const w = o.text(x + 2.2, ly, b.qty, "R", 5.8);
      dotted(o, x + 3.2 + w, x + bw - 2.2, ly);
    });
    // QR + number
    o.qr("ZAT-" + no, qc - 7.5, y0 + 3.4, 15);
    o.text(qc, y0 + 23.6, "N° " + no, "B", 11.5, INK, "c");
    if (dels().length) {
      o.text(qc, y0 + 29.8, "Daty fanaterana:", "B", 6.2, NAVY, "c");
      dels().forEach((d, i) => {
        const y = y0 + 34.4 + i * 4.1, label = dmy(d), w = width(label, "B", 7) + 3.4, x = qc - w / 2;
        o.rect(x, y - 2.4, 2.5, 2.5, { stroke: INK, lw: 0.22 });
        o.text(x + 3.4, y, label, "B", 7, INK);
      });
      o.text(qc, y0 + TK_H - 4, "Misaotra betsaka!", "B", 6.4, GOLD, "c");
    } else {
      o.text(qc, y0 + 31, "Misaotra betsaka!", "B", 7, GOLD, "c");
      o.text(qc, y0 + 35, "Tahirizo ity tapakila ity", "R", 5.4, GREY, "c");
      o.text(qc, y0 + 38, "ho porofon'ny kaomandinao.", "R", 5.4, GREY, "c");
    }
  }
  function pageOps(numbers) {
    const o = Ops();
    numbers.forEach((n, i) => ticketOps(o, n, TOP + i * TK_H));
    for (let i = 1; i < 5; i++) o.line(2, TOP + i * TK_H, PAGE_W - 2, TOP + i * TK_H, { c: LINE, lw: 0.15, dash: [2, 1.5] });   // cut lines
    return o.ops;
  }

  /* ---------- output ---------- */
  function drawCanvas(canvas, ops, h) {
    const cssW = canvas.clientWidth || 600, dpr = window.devicePixelRatio || 1;
    const H = h || PAGE_H;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssW * H / PAGE_W * dpr);
    const k = canvas.width / PAGE_W, ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
    ops.forEach(o => {
      if (o.k === "t") { ctx.fillStyle = rgb(o.c); ctx.font = CSS_FONT[o.f].replace("{s}", (o.s * PT * k).toFixed(2)); ctx.fillText(o.t, o.x * k, o.y * k); }
      else if (o.k === "i") ctx.drawImage(imgs[o.img].el, o.x * k, o.y * k, o.w * k, o.h * k);
      else if (o.k === "r") {
        ctx.beginPath();
        if (o.r && ctx.roundRect) ctx.roundRect(o.x * k, o.y * k, o.w * k, o.h * k, o.r * k); else ctx.rect(o.x * k, o.y * k, o.w * k, o.h * k);
        if (o.fill) { ctx.fillStyle = rgb(o.fill); ctx.fill(); }
        if (o.stroke) { ctx.setLineDash([]); ctx.strokeStyle = rgb(o.stroke); ctx.lineWidth = (o.lw || 0.3) * k; ctx.stroke(); }
      } else if (o.k === "l") {
        ctx.beginPath(); ctx.setLineDash(o.dash ? o.dash.map(v => v * k) : []);
        ctx.strokeStyle = rgb(o.c || INK); ctx.lineWidth = (o.lw || 0.2) * k;
        ctx.moveTo(o.x1 * k, o.y1 * k); ctx.lineTo(o.x2 * k, o.y2 * k); ctx.stroke(); ctx.setLineDash([]);
      } else if (o.k === "q") {
        ctx.fillStyle = "#000";
        o.cells.forEach(([c, r]) => ctx.fillRect((o.x + c * o.cell) * k, (o.y + r * o.cell) * k, o.cell * k + 0.6, o.cell * k + 0.6));
      }
    });
  }
  function drawPdf(doc, ops) {
    ops.forEach(o => {
      if (o.k === "t") { doc.setFont(PDF_FONT[o.f][0], PDF_FONT[o.f][1]); doc.setFontSize(o.s); doc.setTextColor(o.c[0], o.c[1], o.c[2]); doc.text(o.t, o.x, o.y); }
      else if (o.k === "i") doc.addImage(imgs[o.img].data, "JPEG", o.x, o.y, o.w, o.h, o.img, "FAST");
      else if (o.k === "r") {
        const style = o.fill && o.stroke ? "FD" : o.fill ? "F" : "S";
        if (o.fill) doc.setFillColor(o.fill[0], o.fill[1], o.fill[2]);
        if (o.stroke) { doc.setDrawColor(o.stroke[0], o.stroke[1], o.stroke[2]); doc.setLineWidth(o.lw || 0.3); }
        doc.setLineDashPattern([], 0);
        if (o.r) doc.roundedRect(o.x, o.y, o.w, o.h, o.r, o.r, style); else doc.rect(o.x, o.y, o.w, o.h, style);
      } else if (o.k === "l") {
        const c = o.c || INK; doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(o.lw || 0.2);
        doc.setLineDashPattern(o.dash || [], 0); doc.line(o.x1, o.y1, o.x2, o.y2); doc.setLineDashPattern([], 0);
      } else if (o.k === "q") {
        doc.setFillColor(0, 0, 0);
        o.cells.forEach(([c, r]) => doc.rect(o.x + c * o.cell, o.y + r * o.cell, o.cell + 0.02, o.cell + 0.02, "F"));
      }
    });
  }
  function save(doc, name) {
    try { doc.save(name); }
    catch (e) { const url = URL.createObjectURL(doc.output("blob")); window.open(url, "_blank"); }
  }
  function ticketsPdf(from, to) {
    const doc = newDoc();
    const nums = []; for (let n = from; n <= to; n++) nums.push(n);
    for (let i = 0; i < nums.length; i += 5) {
      if (i) doc.addPage();
      drawPdf(doc, pageOps(nums.slice(i, i + 5)));
    }
    save(doc, "tapakila-" + tkNo(from) + "-" + tkNo(to) + ".pdf");
  }

  /* seller, and who typed the sale when it was someone else: "Rakoto ← Rabe" */
  function sellerCell(t) {
    const by = String(t.entered_by || "").replace(/\s*\(ZA-\d+\)$/, "");
    return t.member_name + (by && by !== t.member_name ? " ← " + by : "");
  }
  /* ---------- report PDF ---------- */
  const ST_LABEL = { held: "Tsy mbola lafo", unpaid: "Tsy voaloa", part: "Ampahany", paid: "Voaloa", back: "Naverina" };
  function products(t) {
    return (cfg.products || []).map((p, i) => {
      const q = (t.q || [])[i];
      if (!p || !q) return "";
      return (p.unit !== "isa" ? String(q).replace(".", ",") + " " + p.unit + " " : q + "× ") + p.name + (t.late && p.late ? " (" + ar(p.late) + ")" : "");
    }).filter(Boolean).join(", ");
  }
  function reportPdf() {
    const doc = newDoc(), M = 14, W = PAGE_W - 2 * M, s = report.summary;
    let y = 0, page = 1;
    const T = (x, yy, t, f, sz, c, al) => {
      doc.setFont(PDF_FONT[f][0], PDF_FONT[f][1]); doc.setFontSize(sz); const col = c || INK; doc.setTextColor(col[0], col[1], col[2]);
      const w = doc.getTextWidth(String(t)); doc.text(String(t), al === "r" ? x - w : al === "c" ? x - w / 2 : x, yy);
    };
    const footer = () => T(PAGE_W / 2, PAGE_H - 7, "ZA SPaFi Toliara · " + cfg.title + " · " + report.date + " · " + page, "R", 7, GREY, "c");
    const head = () => {
      doc.addImage(imgs.flm.data, "JPEG", M, 9, 16, 16, "flm", "FAST");
      doc.addImage(imgs.za.data, "JPEG", PAGE_W - M - 16, 9, 16, 16, "za", "FAST");
      HEADER.forEach((l, i) => T(PAGE_W / 2, 13 + i * 3.6, l, "B", 8, NAVY, "c"));
      y = 32;
    };
    const newPage = () => { footer(); doc.addPage(); page++; head(); };
    const need = h => { if (y + h > PAGE_H - 14) newPage(); };
    // table: cols = [{w, t, al}]
    function table(cols, rows, opts) {
      const fs = (opts && opts.fs) || 8, rh = fs * PT * 1.65;
      const drawHead = () => {
        doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]); doc.rect(M, y, W, rh + 1, "F");
        let x = M; cols.forEach(c => {           // a header too wide for its column is written smaller
          let hs = fs; doc.setFont(PDF_FONT.B[0], PDF_FONT.B[1]);
          while (hs > 5 && (doc.setFontSize(hs), doc.getTextWidth(String(c.t || ""))) > c.w - 2.5) hs -= 0.25;
          T(c.al === "r" ? x + c.w - 1.5 : x + 1.5, y + rh - 0.6, c.t, "B", hs, [255, 255, 255], c.al); x += c.w; });
        y += rh + 1;
      };
      need(rh * 3); if (cols.some(c => c.t)) drawHead();
      rows.forEach((r, i) => {
        if (y + rh > PAGE_H - 14) { newPage(); if (cols.some(c => c.t)) drawHead(); }
        if (i % 2) { doc.setFillColor(244, 246, 251); doc.rect(M, y, W, rh, "F"); }
        if (r.bold) { doc.setFillColor(CREAM[0], CREAM[1], CREAM[2]); doc.rect(M, y, W, rh, "F"); }
        let x = M;
        cols.forEach((c, j) => {
          let txt = String(r.cells[j] == null ? "" : r.cells[j]);
          while (txt.length > 1 && (doc.setFont(PDF_FONT[r.bold ? "B" : "R"][0], PDF_FONT[r.bold ? "B" : "R"][1]), doc.setFontSize(fs), doc.getTextWidth(txt)) > c.w - 2.5) txt = txt.slice(0, -2) + "…";
          T(c.al === "r" ? x + c.w - 1.5 : x + 1.5, y + rh - 1.2, txt, r.bold ? "B" : "R", fs, INK, c.al);
          x += c.w;
        });
        y += rh;
      });
      y += 4;
    }
    head();
    T(PAGE_W / 2, y + 4, String(cfg.title).replace(/'/g, "’").toUpperCase(), "T", 14, NAVY, "c");
    T(PAGE_W / 2, y + 10, "Tatitra ny tapakila · " + report.date, "R", 9, GREY, "c");
    y += 17;
    T(M, y, "1. Vokatra namidy (tokony hokarakaraina)", "B", 10, NAVY); y += 3;
    const totalP = s.products.reduce((a, p) => a + p.amount, 0);
    table([{ w: 80, t: "Vokatra" }, { w: 30, t: "Isa", al: "r" }, { w: 36, t: "Vidiny", al: "r" }, { w: W - 146, t: "Vola", al: "r" }],
      s.products.map(p => ({ cells: [p.name + (p.unit !== "isa" ? " (" + p.unit + ")" : "") + (p.qty_late ? " – " + String(p.qty_late).replace(".", ",") + " aloa " + cfg.late_label : ""),
                                     String(p.qty).replace(".", ","), ar(p.price) + (p.late ? " / " + ar(p.late) : "") + " Ar", ar(p.amount) + " Ar"] }))
        .concat([{ cells: ["Fitambarany", "", "", ar(totalP) + " Ar"], bold: true }]));
    if (s.deliveries && s.deliveries.length) {
      T(M, y, "Isaky ny daty fanaterana", "B", 10, NAVY); y += 3;
      const pw = Math.min(30, (W - 40 - 20 - 26) / Math.max(1, s.products.length));
      table([{ w: 40, t: "Daty fanaterana" }, { w: 20, t: "Tapakila", al: "r" }].concat(s.products.map(p => ({ w: pw, t: p.name, al: "r" })))
              .concat([{ w: W - 60 - pw * s.products.length, t: "Vola", al: "r" }]),
        s.deliveries.map(x => ({ cells: [x.date ? dmy(x.date) : "Tsy voafaritra", x.tickets].concat(s.products.map(p => String(x.q[p.i]).replace(".", ","))).concat([ar(x.due) + " Ar"]) })));
    }
    T(M, y, "2. Tapakila sy vola", "B", 10, NAVY); y += 3;
    table([{ w: 95, t: "" }, { w: W - 95, t: "", al: "r" }], [
      { cells: ["Tapakila nomena ny mpikambana", s.tickets] },
      { cells: ["Lafo", s.sold] },
      { cells: ["Mbola eny amin'ny mpikambana (tsy mbola lafo)", s.held] },
      { cells: ["Naverina", s.back] },
      { cells: ["Vola tokony haloa", ar(s.due) + " Ar"] },
      { cells: ["Vola voaloa", ar(s.paid) + " Ar"] },
      { cells: ["Ambiny tsy mbola voaloa", ar(s.due - s.paid) + " Ar"], bold: true },
      { cells: ["Natolotra ny mpitahiry vola", ar(s.handed || 0) + " Ar"] },
      { cells: ["Mbola eny amin'ny mpivarotra (voaloa fa tsy mbola natolotra)", ar(Math.max(0, s.paid - (s.handed || 0))) + " Ar"], bold: true }
    ]);
    T(M, y, "3. Isaky ny mpikambana", "B", 10, NAVY); y += 3;
    const hd = g => g.handed || 0, wl = g => Math.max(0, g.paid - hd(g));
    table([{ w: 15, t: "ID" }, { w: 38, t: "Mpivarotra" }, { w: 13, t: "Noraisina", al: "r" }, { w: 10, t: "Lafo", al: "r" }, { w: 14, t: "Tsy voaloa", al: "r" },
           { w: 19, t: "Tokony haloa", al: "r" }, { w: 18, t: "Voaloa", al: "r" }, { w: 18, t: "Natolotra", al: "r" }, { w: 18, t: "Eny aminy", al: "r" }, { w: W - 163, t: "Ambiny", al: "r" }],
      s.members.map(g => ({ cells: [g.id, g.name, g.taken, g.sold, g.unpaid, ar(g.due), ar(g.paid), ar(hd(g)), ar(wl(g)), ar(g.due - g.paid)] }))
        .concat([{ cells: ["", "Fitambarany", s.tickets, s.sold, s.members.reduce((a, g) => a + g.unpaid, 0), ar(s.due), ar(s.paid), ar(s.handed || 0), ar(s.members.reduce((a, g) => a + wl(g), 0)), ar(s.due - s.paid)], bold: true }]), { fs: 6.8 });
    if ((s.handovers || []).length) {
      T(M, y, "Vola natolotra ny mpitahiry vola", "B", 9, NAVY); y += 3;
      table([{ w: 24, t: "Daty" }, { w: 70, t: "Mpivarotra" }, { w: 28, t: "Vola", al: "r" }, { w: W - 122, t: "Noraisin'i" }],
        s.handovers.map(h => ({ cells: [dmy(h.date), h.name + " (" + h.member_id + ")", ar(h.amount) + " Ar", h.by] }))
          .concat([{ cells: ["", "Fitambarany", ar(s.handed || 0) + " Ar", ""], bold: true }]), { fs: 7 });
    }
    T(M, y, "4. Ny tapakila tsirairay", "B", 10, NAVY);
    T(M + W, y, "Mpivarotra ← nampiditra (raha olon-kafa no nampiditra ny varotra)", "R", 6.8, GREY, "r"); y += 3;
    table([{ w: 11, t: "N°" }, { w: 26, t: "Mpivarotra" }, { w: 26, t: "Mpividy" }, { w: 20, t: "Finday" }, { w: 11, t: "Fanat." }, { w: 36, t: "Vokatra" },
           { w: 14, t: "Haloa", al: "r" }, { w: 14, t: "Voaloa", al: "r" }, { w: W - 158, t: "Sata" }],
      report.tickets.map(t => ({ cells: [t.n, sellerCell(t), t.buyer, t.phone, dm(t.delivery), products(t), t.due ? ar(t.due) : "", t.paid ? ar(t.paid) : "", ST_LABEL[t.code] || t.status] })), { fs: 6.6 });
    footer();
    save(doc, "tatitra-tapakila-" + report.date.slice(0, 10) + ".pdf");
  }

  /* ---------- delivery checklist (A4 landscape) ----------
     One list per delivery date: what to prepare (totals), then every ticket with a box to tick,
     then empty lines for the orders taken on the day without a ticket. */
  function checklistPdf(date, blank, sortBy) {
    const doc = newDoc(true), PW = 297, PH = 210, M = 10, W = PW - 2 * M;
    const prods = (cfg.products || []).map((p, i) => p && Object.assign({ i }, p)).filter(Boolean);
    const sold = report.tickets.filter(t => ["unpaid", "part", "paid"].indexOf(t.code) >= 0 && (date === "*" || (t.delivery || "") === date));
    sold.sort((a, b) => sortBy === "seller" ? (a.member_name || "").localeCompare(b.member_name || "") || (a.n < b.n ? -1 : 1) : (a.n < b.n ? -1 : 1));
    const label = date === "*" ? "Daty rehetra" : date ? dmy(date) : "Tsy voafaritra ny daty";
    let page = 1, y = 0;
    const T = (x, yy, t, f, sz, c, al) => {
      doc.setFont(PDF_FONT[f][0], PDF_FONT[f][1]); doc.setFontSize(sz); const col = c || INK; doc.setTextColor(col[0], col[1], col[2]);
      let txt = String(t == null ? "" : t); const w = doc.getTextWidth(txt);
      doc.text(txt, al === "r" ? x - w : al === "c" ? x - w / 2 : x, yy);
    };
    const fit = (txt, f, sz, w) => { txt = String(txt == null ? "" : txt); doc.setFont(PDF_FONT[f][0], PDF_FONT[f][1]); doc.setFontSize(sz); while (txt.length > 1 && doc.getTextWidth(txt) > w) txt = txt.slice(0, -2) + "…"; return txt; };
    const fitsOne = (txt, f, sz, w) => { doc.setFont(PDF_FONT[f][0], PDF_FONT[f][1]); doc.setFontSize(sz); return doc.getTextWidth(String(txt == null ? "" : txt)) <= w; };
    // columns
    const pw = Math.max(13, Math.min(20, 64 / Math.max(1, prods.length)));
    const cols = [{ k: "box", w: 7, t: "" }, { k: "n", w: 13, t: "N°" }, { k: "buyer", w: 40, t: "Mpividy" }, { k: "phone", w: 25, t: "Finday" }]
      .concat(prods.map(p => ({ k: "q" + p.i, w: pw, t: p.name + (p.unit !== "isa" ? " (" + p.unit + ")" : ""), al: "r" })))
      .concat([{ k: "due", w: 19, t: "Haloa", al: "r" }, { k: "paid", w: 19, t: "Voaloa", al: "r" }, { k: "rest", w: 19, t: "Ambiny", al: "r" }, { k: "seller", w: 38, t: "Mpivarotra" }]);
    const used = cols.reduce((a, c) => a + c.w, 0);
    cols.push({ k: "note", w: Math.max(18, W - used), t: "Fanamarihana / sonia" });
    const rh = 7.2, hh = 9;
    const head = () => {
      doc.addImage(imgs.flm.data, "JPEG", M, 7, 13, 13, "flm", "FAST");
      doc.addImage(imgs.za.data, "JPEG", PW - M - 13, 7, 13, 13, "za", "FAST");
      T(PW / 2, 11, String(cfg.title).replace(/'/g, "’").toUpperCase(), "T", 12, NAVY, "c");
      T(PW / 2, 17.5, "LISITRA FANATERANA · " + label, "B", 11, INK, "c");
      y = 24;
    };
    const footer = () => T(PW / 2, PH - 5, "ZA SPaFi Toliara · " + label + " · natonta " + report.date + " · pejy " + page, "R", 7, GREY, "c");
    const tableHead = () => {
      doc.setFillColor(NAVY[0], NAVY[1], NAVY[2]); doc.rect(M, y, W, hh, "F");
      let x = M; cols.forEach(c => {
        const lines = wrap(c.t, "B", 6.8, c.w - 2).slice(0, 2);
        lines.forEach((l, i) => T(c.al === "r" ? x + c.w - 1.2 : c.k === "box" ? x + c.w / 2 : x + 1.2, y + (lines.length > 1 ? 3.6 + i * 3 : 5.6), l, "B", 6.8, [255, 255, 255], c.al === "r" ? "r" : c.k === "box" ? "c" : ""));
        x += c.w; });
      y += hh;
    };
    const grid = (h) => {   // cell borders of one row
      doc.setDrawColor(170, 170, 170); doc.setLineWidth(0.2);
      let x = M; doc.rect(M, y, W, h, "S");
      cols.forEach(c => { x += c.w; if (x < M + W - 0.1) doc.line(x, y, x, y + h); });
    };
    const newPage = () => { footer(); doc.addPage(); page++; head(); tableHead(); };
    head();
    // what to prepare
    const tot = prods.map(p => { const q = Math.round(sold.reduce((a, t) => a + ((t.q || [])[p.i] || 0), 0) * 100) / 100; return { p, q }; });
    const due = sold.reduce((a, t) => a + t.due, 0), paid = sold.reduce((a, t) => a + t.paid, 0);
    doc.setFillColor(CREAM[0], CREAM[1], CREAM[2]); doc.setDrawColor(GOLD[0], GOLD[1], GOLD[2]); doc.setLineWidth(0.3);
    doc.roundedRect(M, y, W, 15, 1.5, 1.5, "FD");
    T(M + 3, y + 5.5, "Tokony hokarakaraina (kaomandy " + sold.length + "):", "B", 9, NAVY);
    T(M + 3, y + 11.5, tot.map(o => String(o.q).replace(".", ",") + (o.p.unit !== "isa" ? " " + o.p.unit + " " : " × ") + o.p.name).join("     ·     "), "B", 10, INK);
    T(M + W - 3, y + 5.5, "Vola: " + ar(due) + " Ar · voaloa: " + ar(paid) + " Ar", "R", 8.5, INK, "r");
    T(M + W - 3, y + 11.5, "Mbola hangonina: " + ar(due - paid) + " Ar", "B", 9, [176, 58, 46], "r");
    y += 19;
    tableHead();
    sold.forEach((t, k) => {
      if (y + rh > PH - 10) newPage();
      if (k % 2) { doc.setFillColor(246, 248, 252); doc.rect(M, y, W, rh, "F"); }
      grid(rh);
      let x = M;
      const val = { n: t.n, buyer: t.buyer, phone: t.phone, due: ar(t.due), paid: t.paid ? ar(t.paid) : "", rest: t.due - t.paid > 0 ? ar(t.due - t.paid) : "voaloa",
                    seller: sellerCell(t), note: [t.late ? "aloa " + (cfg.late_label || "tara") : "", t.note && t.note !== "e-ticket" ? t.note : ""].filter(Boolean).join(" · ") };
      prods.forEach(p => { const q = (t.q || [])[p.i]; val["q" + p.i] = q ? String(q).replace(".", ",") : ""; });
      cols.forEach(c => {
        if (c.k === "box") { doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3); doc.rect(x + c.w / 2 - 1.8, y + rh / 2 - 1.8, 3.6, 3.6, "S"); }
        else if ((c.k === "seller" || c.k === "buyer") && !fitsOne(val[c.k], c.k === "buyer" ? "B" : "R", 7.6, c.w - 2.4)) {
          // full name on two lines (smaller font if needed) instead of cutting it with "…"
          const f = c.k === "buyer" ? "B" : "R", w = c.w - 2.4; let sz = 6.8, L = wrap(String(val[c.k]), f, sz, w);
          while (L.length > 2 && sz > 5.2) { sz -= 0.2; L = wrap(String(val[c.k]), f, sz, w); }
          if (L.length > 2) L = [L[0], fit(L.slice(1).join(" "), f, sz, w)];
          L.forEach((l, i) => T(x + 1.2, y + 2.9 + i * sz * PT * 1.15, l, f, sz, INK));
        }
        else { const f = c.k === "n" || c.k === "buyer" || c.k === "rest" ? "B" : "R";
               T(c.al === "r" ? x + c.w - 1.2 : x + 1.2, y + rh - 2.2, fit(val[c.k], f, 7.6, c.w - 2.4), f, 7.6, c.k === "rest" && val.rest !== "voaloa" ? [176, 58, 46] : INK, c.al === "r" ? "r" : ""); }
        x += c.w;
      });
      y += rh;
    });
    if (!sold.length) { grid(rh); T(M + W / 2, y + rh - 2.2, "Mbola tsy misy kaomandy amin'ity daty ity.", "R", 8, GREY, "c"); y += rh; }
    // empty lines for the orders taken on the day
    if (blank > 0) {
      if (y + hh + rh * 3 > PH - 10) { footer(); doc.addPage(); page++; head(); }
      y += 5;
      T(M, y, "Kaomandy tsy nisy tapakila (androany) – soraty eto, avy eo ampidiro ao amin'ny app (e-ticket):", "B", 9, NAVY);
      y += 2.5;
      tableHead();
      for (let i = 0; i < blank; i++) {
        if (y + rh > PH - 10) newPage();
        grid(rh);
        const bc = cols[0]; doc.setDrawColor(60, 60, 60); doc.setLineWidth(0.3); doc.rect(M + bc.w / 2 - 1.8, y + rh / 2 - 1.8, 3.6, 3.6, "S");
        y += rh;
      }
    }
    footer();
    save(doc, "lisitra-fanaterana-" + (date === "*" ? "rehetra" : date || "tsy-voafaritra") + ".pdf");
  }

  /* ---------- page ---------- */
  function readToken() {
    try { const v = localStorage.getItem("za_token"); if (v) return v.replace(/^"|"$/g, ""); } catch (e) { /* ignore */ }
    try { const s = sessionStorage.getItem("za_token"); if (s) return s; } catch (e) { /* ignore */ }
    try { return JSON.parse(localStorage.getItem("za_dev_token")); } catch (e) { return null; }
  }
  async function api(action) {
    const CFG = window.SITE_CONFIG || {};
    const res = await fetch(CFG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ action, token: readToken() }) });
    return res.json();
  }
  function demoReport() {
    const names = { "ZA-001": "Rakotomalala Jean Fidèle", "ZA-002": "Rasoanirina Mialy Hanitra", "ZA-003": "Randria Hery" };
    const PR = DEMO_CFG.products, tickets = [];
    for (let n = 1; n <= 15; n++) {
      const id = "ZA-00" + (1 + (n - 1) % 3), sold = n % 4 !== 0;
      const t = { n: tkNo(n), member_id: id, member_name: names[id], buyer: sold ? "Mpividy " + n : "", phone: sold ? "034 11 222 " + (10 + n) : "",
                  delivery: sold ? (n % 2 ? "2026-12-24" : "2026-12-31") : "",
                  q: sold ? [n % 2 ? 1.5 : 0, n % 3 === 0 ? 2 : 0, n % 5 === 0 ? 1 : 0, n % 2 === 0 ? 1 : 0, n % 4 === 1 ? 1 : 0, n === 6 ? 0.5 : 0] : [0, 0, 0, 0, 0, 0] };
      t.late = sold && t.q[0] > 0 && n % 7 === 0;
      t.due = Math.round(PR.reduce((a, p, i) => a + t.q[i] * (t.late && p.late ? p.late : p.price), 0));
      t.paid = !sold ? 0 : n % 3 === 1 ? t.due : n % 3 === 2 ? Math.round(t.due / 2) : 0;
      t.code = !sold ? "held" : t.paid >= t.due ? "paid" : t.paid > 0 ? "part" : "unpaid";
      tickets.push(t);
    }
    const sold = tickets.filter(t => t.code !== "held"), sum = f => sold.reduce((a, t) => a + f(t), 0);
    const members = Object.keys(names).map(id => {
      const mine = tickets.filter(t => t.member_id === id), ms = mine.filter(t => t.code !== "held");
      return { id, name: names[id], taken: mine.length, sold: ms.length, unpaid: ms.filter(t => t.code !== "paid").length, due: ms.reduce((a, t) => a + t.due, 0), paid: ms.reduce((a, t) => a + t.paid, 0), handed: id === "ZA-001" ? 40000 : 0 };
    });
    const products = PR.map((p, i) => ({ i, name: p.name, unit: p.unit, price: p.price, late: p.late, qty: sum(t => t.q[i]), qty_late: p.late ? sold.filter(t => t.late).reduce((a, t) => a + t.q[i], 0) : 0,
                                         amount: sum(t => t.q[i] * (t.late && p.late ? p.late : p.price)) }));
    return { ok: true, cfg: DEMO_CFG, tickets, date: new Date().toISOString().slice(0, 16).replace("T", " "),
             summary: { tickets: 15, sold: sold.length, held: 15 - sold.length, back: 0, due: sum(t => t.due), paid: sum(t => t.paid), handed: 40000, members, products,
                        handovers: [{ id: "TH-1", member_id: "ZA-001", name: names["ZA-001"], amount: 40000, date: "2026-12-20", by: "Manampitahiana Aroniaina" }],
                        deliveries: DEMO_CFG.deliveries.map(d => { const a = sold.filter(t => t.delivery === d); return { date: d, tickets: a.length, q: PR.map((p, i) => a.reduce((x, t) => x + t.q[i], 0)), due: a.reduce((x, t) => x + t.due, 0) }; }) } };
  }
  async function load() {
    if (!(window.SITE_CONFIG || {}).API_URL) { demo = true; return demoReport(); }
    if (!readToken()) return { ok: false, error: "login" };
    try { return await api("tickets_report"); } catch (e) { return { ok: false, error: "offline" }; }
  }

  function summaryHTML() {
    const { t, esc, money } = Z(), s = report.summary;
    return `
      <div class="tk-sum tk-sum--wide">
        <div><strong>${s.tickets}</strong><span>${t("tk.r_given")}</span></div>
        <div><strong>${s.sold}</strong><span>${t("tk.sold")}</span></div>
        <div><strong>${money(s.paid)}</strong><span>${t("tk.received")}</span></div>
        <div><strong>${money(s.due - s.paid)}</strong><span>${t("tk.rest")}</span></div>
        <div><strong>${money(s.handed || 0)}</strong><span>${t("tk.r_handed")}</span></div>
        <div><strong>${money(Math.max(0, s.paid - (s.handed || 0)))}</strong><span>${t("tk.r_with")}</span></div>
      </div>
      <table class="table tk-table"><thead><tr><th>${t("tk.r_product")}</th><th class="num">${t("tk.r_qty")}</th><th class="num">${t("tk.r_amount")}</th></tr></thead><tbody>
        ${s.products.map(p => `<tr><td>${esc(p.name)}${p.unit !== "isa" ? ` <span class="muted small">(${esc(p.unit)})</span>` : ""}${p.qty_late ? ` <span class="muted small">· ${String(p.qty_late).replace(".", ",")} ${esc(cfg.late_label || "")}</span>` : ""}</td><td class="num">${String(p.qty).replace(".", ",")}</td><td class="num">${money(p.amount)}</td></tr>`).join("")}
        <tr class="tk-total-row"><td>${t("donors.total")}</td><td></td><td class="num">${money(s.products.reduce((a, p) => a + p.amount, 0))}</td></tr></tbody></table>
      ${(s.deliveries || []).length ? `<div class="table-wrap"><table class="table tk-table"><thead><tr><th>${t("tk.delivery")}</th><th class="num">${t("tk.sold")}</th>${s.products.map(p => `<th class="num">${esc(p.name)}</th>`).join("")}</tr></thead><tbody>
        ${s.deliveries.map(x => `<tr><td>${x.date ? dmy(x.date) : t("tk.no_delivery")}</td><td class="num">${x.tickets}</td>${s.products.map(p => `<td class="num">${String(x.q[p.i]).replace(".", ",")}</td>`).join("")}</tr>`).join("")}
      </tbody></table></div>` : ""}
      <div class="table-wrap"><table class="table tk-table"><thead><tr><th>${t("m.col_member")}</th><th class="num">${t("tk.taken")}</th><th class="num">${t("tk.sold")}</th><th class="num">${t("tk.r_due")}</th><th class="num">${t("tk.received")}</th><th class="num">${t("tk.m_handed")}</th><th class="num">${t("tk.m_rest")}</th></tr></thead><tbody>
        ${s.members.map(g => `<tr><td>${esc(g.name)} <span class="muted small">${esc(g.id)}</span></td><td class="num">${g.taken}</td><td class="num">${g.sold}</td><td class="num">${money(g.due)}</td><td class="num">${money(g.paid)}</td><td class="num">${money(g.handed || 0)}</td><td class="num${g.paid - (g.handed || 0) > 0 ? " tk-due" : ""}">${money(Math.max(0, g.paid - (g.handed || 0)))}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">${t("tk.none")}</td></tr>`}
      </tbody></table></div>`;
  }
  function render(root) {
    const { t } = Z();
    const max = report.tickets.filter(x => +x.n < 9000).reduce((a, x) => Math.max(a, +x.n || 0), 0);
    const dates = (cfg.deliveries || []).map(d => ({ v: d, l: dmy(d) }));
    if (report.tickets.some(x => ["unpaid", "part", "paid"].indexOf(x.code) >= 0 && !x.delivery)) dates.push({ v: "", l: t("tk.no_delivery") });
    dates.push({ v: "*", l: t("tk.all_dates") });
    root.innerHTML = (demo ? `<p class="demo-note">${t("tk.demo")}</p>` : "") + `
      <div class="tk-page">
        <form class="card form" id="tk-print">
          <h2>🖨 ${t("tk.print_title")}</h2>
          <p class="hint">${t("tk.print_hint")}</p>
          <div class="row">
            <div><label>${t("tk.from_no")}</label><input name="from" type="number" min="1" max="99999" value="1"></div>
            <div><label>${t("tk.to_no")}</label><input name="to" type="number" min="1" max="99999" value="${Math.max(50, Math.ceil(max / 5) * 5)}"></div>
          </div>
          <p class="muted small" id="tk-pages"></p>
          <canvas class="tk-preview" id="tk-canvas" aria-label="${t("tk.preview")}"></canvas>
          <button class="btn btn--gold" type="submit">⬇ ${t("tk.print_btn")}</button>
        </form>
        <form class="card form" id="tk-check">
          <h2>🚚 ${t("tk.check_title")}</h2>
          <p class="hint">${t("tk.check_hint")}</p>
          <div class="row">
            <div><label>${t("tk.delivery")}</label><select name="date">${dates.map(d => `<option value="${d.v}">${d.l}</option>`).join("")}</select></div>
            <div><label>${t("tk.check_blank")}</label><input name="blank" type="number" min="0" max="40" value="15"></div>
          </div>
          <div><label>${t("tk.check_sort")}</label><select name="sort"><option value="seller">${t("tk.sort_seller")}</option><option value="n">${t("tk.sort_n")}</option></select></div>
          <button class="btn btn--navy" type="submit">⬇ ${t("tk.check_btn")}</button>
        </form>
        <div class="card">
          <h2>📊 ${t("tk.report_title")}</h2>
          <p class="muted small">${t("tk.report_date", { date: report.date })}</p>
          ${summaryHTML()}
          <div class="inline mt-s"><button class="btn btn--navy" id="tk-report">⬇ ${t("tk.report_btn")}</button>
            <button class="btn btn--outline btn--small" id="tk-reload">↻ ${t("e.refresh")}</button></div>
          <p class="hint">${t("tk.report_hint")}</p>
        </div>
      </div>`;
    const f = root.querySelector("#tk-print");
    const range = () => {
      let a = Math.max(1, Math.floor(+f.elements.from.value || 1)), b = Math.max(a, Math.floor(+f.elements.to.value || a));
      if (b - a > 999) b = a + 999;
      return [a, b];
    };
    const upd = () => {
      const [a, b] = range(), n = b - a + 1;
      root.querySelector("#tk-pages").textContent = t("tk.pages", { n, p: Math.ceil(n / 5), a: tkNo(a), b: tkNo(b) });
      const first = []; for (let i = a; i <= Math.min(b, a + 4); i++) first.push(i);
      drawCanvas(root.querySelector("#tk-canvas"), pageOps(first));
    };
    f.elements.from.addEventListener("input", upd); f.elements.to.addEventListener("input", upd);
    f.addEventListener("submit", e => {
      e.preventDefault();
      const btn = f.querySelector("button[type=submit]"); btn.disabled = true; btn.textContent = t("common.loading");
      setTimeout(() => { try { const [a, b] = range(); ticketsPdf(a, b); } finally { btn.disabled = false; btn.textContent = "⬇ " + t("tk.print_btn"); } }, 30);
    });
    root.querySelector("#tk-report").addEventListener("click", reportPdf);
    const fc = root.querySelector("#tk-check");
    fc.addEventListener("submit", e => { e.preventDefault(); checklistPdf(fc.elements.date.value, Math.max(0, Math.min(40, Math.floor(+fc.elements.blank.value || 0))), fc.elements.sort.value); });
    root.querySelector("#tk-reload").addEventListener("click", async () => { const r = await load(); if (r.ok) { report = r; cfg = r.cfg; render(root); } });
    upd();
    window.addEventListener("resize", () => upd());
  }

  window.renderTicketsPage = async function () {
    if (ready) return;
    const root = document.getElementById("tickets-app");
    if (!root || !Z()) return;
    ready = true;
    const { t } = Z();
    const r = await load();
    if (!r.ok) {
      const k = { login: "l.need_login", forbidden: "tk.no_right", offline: "l.offline", session_expired: "l.need_login" }[r.error] || "m.error";
      root.innerHTML = `<div class="card"><p>${t(k)}</p>${k === "l.need_login" ? `<a class="btn btn--gold" href="mpikambana.html">${t("nav.members")}</a>` : ""}</div>`;
      return;
    }
    report = r; cfg = r.cfg;
    try {
      [fonts, imgs] = await Promise.all([loadFonts(), Promise.all([loadImg("assets/img/letter-flm.jpg"), loadImg("assets/img/letter-za.jpg")]).then(a => ({ flm: a[0], za: a[1] }))]);
      measureDoc = newDoc();
    } catch (e) {
      console.error(e);
      root.innerHTML = `<div class="card"><p>${t("l.load_err")}</p></div>`; return;
    }
    render(root);
  };
  window.ZATickets = { pageOps, ticketsPdf, reportPdf };
})();
