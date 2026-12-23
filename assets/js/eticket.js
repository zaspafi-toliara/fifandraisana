/* ==========================================================
   ZA SPaFi Toliara – e-ticket picture
   The same layout as the printed ticket (200 × 57 mm, landscape), filled in.
   Used by the members' page (sent by WhatsApp) and by eticket.html (the link
   sent to the buyer). window.ZAETicket.draw(ticket, cfg, {money, seller}) → canvas
   ========================================================== */
(function () {
  "use strict";
  const cache = {};
  function loadImg(src) {
    if (!cache[src]) cache[src] = new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    return cache[src];
  }
  async function draw(x, C, H_) {
    const money = H_.money, fmtDate = H_.fmtDate;
    const K = 10, TW = 200, TH = 57, W = TW * K, H = TH * K, PT = 0.3528 * K;    // px
    const c = document.createElement("canvas"); c.width = W + 2 * K; c.height = H + 2 * K;
    const g = c.getContext("2d");
    const [flm, za] = await Promise.all([loadImg("assets/img/letter-flm.jpg"), loadImg("assets/img/letter-za.jpg")]);
    const NAVY = "#1b3a8a", GOLD = "#b88c1a", INK = "#1e1e1e", GREY = "#787878", CREAM = "#fbf6e6", LINE = "#bebebe";
    const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif", sans = "'Source Sans 3', Arial, sans-serif";
    const P = C.products || [];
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
    const STUB = 50, xS = 1.5, xM = STUB + 2.5, xQ = TW - 25, mainW = xQ - xM - 2, qc = xQ + 12;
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
                  ["Mpivarotra:", x.member_name || H_.seller || ""]];
    let y = 21.6;
    rows.forEach(([k, v, col]) => {
      const w = k ? text(xS + 1, y, k, 400, 6.4, GREY) + 1.2 : 0;
      const maxW = STUB - 4 - w - 1;
      // the order may need two lines
      font(700, 6.6); let lines = [String(v || "")];
      if (g.measureText(lines[0]).width / K > maxW && k === "Kaomandy:") {     // the order may need up to 3 lines
        const parts = lines[0].split(", "); lines = [];
        while (parts.length) { const a = [parts.shift()]; while (parts.length && g.measureText(a.concat(parts[0]).join(", ")).width / K <= maxW) a.push(parts.shift()); lines.push(a.join(", ")); }
        if (lines.length > 3) lines = lines.slice(0, 2).concat([lines.slice(2).join(", ")]);
      }
      const lsz = lines.length > 2 ? 6.1 : 6.6;
      lines.forEach((l, j) => { if (j) y += 3.4; text(xS + 1 + w, y, l, 700, lsz, col || INK, "left", sans, maxW); });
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
      let fs = 8.2, lines;
      const wrapT = () => { font(400, fs); const words = String(C.text).split(/\s+/), out = []; let cur = "";
        words.forEach(w => { const nx = cur ? cur + " " + w : w; if (cur && g.measureText(nx).width / K > mainW) { out.push(cur); cur = w; } else cur = nx; }); if (cur) out.push(cur); return out; };
      lines = wrapT(); while (lines.length > 5 && fs > 6) { fs -= 0.2; lines = wrapT(); }
      lines.slice(0, 5).forEach((l, i) => text(xM + mainW / 2, 26.2 + i * fs * 0.3528 * 1.2, l, 400, fs, INK, "center"));
    }
    // product boxes with the quantities ordered
    const L = P.map((p, i) => p && Object.assign({ i }, p)).filter(Boolean), B = [];
    L.forEach(p => { const first = p.name.split(" ")[0].toLowerCase(), prev = B[B.length - 1];
      if (prev && prev.key === first && prev.items.length < 2 && L.length > 3 && !p.late && !prev.items[0].late) prev.items.push(p); else B.push({ key: first, items: [p] }); });
    const bh = 10.4, by = TH - 2.3 - bh, gap = 1.6, bw = B.length ? (mainW - (B.length - 1) * gap) / B.length : mainW;
    B.forEach((b, i) => {
      const x0 = xM + i * (bw + gap), I = b.items, ordered = I.some(p => (x.q || [])[p.i] > 0);
      rr(x0, by, bw, bh, 1.3); g.fillStyle = ordered ? "#fff4cf" : CREAM; g.fill(); g.strokeStyle = GOLD; g.lineWidth = mm(ordered ? 0.6 : 0.3); g.stroke();
      const unit = I[0].unit && I[0].unit !== "isa" ? " / " + I[0].unit : "";
      text(x0 + bw / 2, by + 3.2, I.length > 1 ? I[0].name.split(" ")[0] : I[0].name, 700, 6.8, NAVY, "center", sans, bw - 2.5);
      text(x0 + bw / 2, by + 6.0, I.map(p => (x.late && p.late ? money(p.late) : money(p.price))).join("  na  ") + unit, 700, 6.2, INK, "center", sans, bw - 3);
      const qtxt = I.map(p => { const q = (x.q || [])[p.i] || 0; return (I.length > 1 ? money(p.price).replace(/\s?Ar$/, "") + ": " : "") + String(q).replace(".", ",") + (p.unit && p.unit !== "isa" ? " " + p.unit : ""); }).join("   ");
      text(x0 + 2.2, by + bh - 1.3, (I[0].decimal ? "Kilao: " : "Isa: "), 400, 5.8, GREY);
      text(x0 + bw - 2.2, by + bh - 1.3, ordered ? qtxt : "–", 700, 6.8, ordered ? INK : GREY, "right", sans, bw - 12);
    });
    // QR + number + delivery date
    qr("ZAT-" + no, qc - 7.5, 3.4, 15);
    text(qc, 23.6, "N° " + no, 700, 11.5, INK, "center");
    const D = C.deliveries || [];
    if (D.length) {
      text(qc, 29.8, "Daty fanaterana:", 700, 6.2, NAVY, "center");
      D.slice(0, 3).forEach((d, i) => {
        const yy = 34.4 + i * 4.1, label = d.split("-").reverse().join("/"); font(700, 7); const w = g.measureText(label).width / K + 3.4, x0 = qc - w / 2;
        box(x0, yy - 2.4, 2.5, x.delivery === d);
        text(x0 + 3.4, yy, label, x.delivery === d ? 700 : 400, 7, x.delivery === d ? NAVY : GREY);
      });
      text(qc, TH - 4, "Misaotra betsaka!", 700, 6.4, GOLD, "center");
    } else text(qc, 31, "Misaotra betsaka!", 700, 7, GOLD, "center");
    return c;
  }

  /* the link sent to the buyer: eticket.html#<data>, data = the ticket in short form (base64url JSON) */
  function pack(x, C) {
    const P = (C.products || []).map(p => p && [p.name, p.unit, p.price, p.late || 0, p.decimal ? 1 : 0]);
    const o = { v: 1, n: x.n, b: x.buyer || "", q: x.q || [], du: x.due || 0, pa: x.paid || 0, d: x.delivery || "", l: x.late ? 1 : 0,
                s: x.member_name || "", t: C.title || "", ll: C.late_label || "", dl: C.deliveries || [], p: P };
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let bin = ""; bytes.forEach(c => { bin += String.fromCharCode(c); });
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function unpack(str) {
    const b = atob(String(str).replace(/-/g, "+").replace(/_/g, "/"));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, c => c.charCodeAt(0))));
    const C = { title: o.t, text: "", late_label: o.ll, deliveries: o.dl || [],
                products: (o.p || []).map(a => a && { name: a[0], unit: a[1], price: a[2], late: a[3], decimal: !!a[4] }) };
    const x = { n: o.n, buyer: o.b, q: o.q, due: o.du, paid: o.pa, delivery: o.d, late: !!o.l, member_name: o.s };
    return { x, C };
  }
  window.ZAETicket = { draw, pack, unpack };
})();
