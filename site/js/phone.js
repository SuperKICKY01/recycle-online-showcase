"use strict";
/* The phone web app (Expo web in the real system): yard floor, offline-first. */

const P = { signed: true, user: "fai", tab: "home", sub: null, sheet: null, cart: null, line: null, editIdx: -1, hideMoney: false, pick: { cat: "ALL", q: "" }, sale: null, counterSel: null, range: 1, entryTab: "new", toast: "", toastT: 0, setup: true };

const me = () => S.users.find((u) => u.u === P.user);
const can = (perm) => Server.can(me().role, perm);
function phoneToast(t) { P.toast = t; clearTimeout(P.toastT); P.toastT = setTimeout(() => { P.toast = ""; renderPhone(); }, 2600); }

/* ---------- outbox: everything is written on the phone first, then sent in weigh order with the same key ---------- */
let sending = false;
function pump() {
  if (sending || S.sys.net === "off") return;
  const queue = [...S.phone.map((b) => ({ k: "bill", o: b })), ...S.phoneSales.map((s) => ({ k: "sale", o: s }))]
    .filter((x) => x.o.sync !== "synced").sort((a, b) => a.o.deviceAt.localeCompare(b.o.deviceAt));
  const next = queue[0]; if (!next) return;
  sending = true;
  setTimeout(() => {
    sending = false;
    const it = next.o; if (it.sync === "synced") return renderAll();
    if (S.sys.net === "off") return renderAll();
    try {
      if (next.k === "bill") {
        if (S.sys.net === "lost") {
          Server.createBill(it);
          log("bad", "   ↳ คำตอบหายระหว่างทาง: มือถือไม่รู้ว่าสำเร็จ → \"ส่งไม่สำเร็จ\" จะลองใหม่ด้วยกุญแจเดิม");
          it.sync = "failed"; it.tries = (it.tries || 0) + 1; it.err = "ไม่แน่ใจว่าส่งถึงหรือยัง — จะลองใหม่ด้วยกุญแจเดิม";
          save(); return renderAll();
        }
        const r = Server.createBill(it);
        it.sync = "synced"; it.docNo = r.bill.docNo; it.serverAt = r.bill.serverAt; it.err = "";
        if (r.status === 200) done("t_retry");
        if (it.wasOffline) done("t_offline");
      } else {
        if (S.sys.net === "lost") { it.sync = "failed"; it.err = "ไม่แน่ใจว่าส่งถึงหรือยัง — จะลองใหม่"; save(); return renderAll(); }
        const s = Server.createSale({ key: it.key, buyer: it.buyer, lines: it.lines, received: it.received, method: it.method, by: P.user });
        it.sync = "synced"; it.docNo = s.docNo; it.err = "";
        done("t_sale");
      }
      save(); renderAll(); pump();
    } catch (e) {
      if (e instanceof Refusal) { it.err = e.message; it.sync = e.code === "server_in_recovery" ? "pending" : "failed"; save(); renderAll(); }
      else throw e;
    }
  }, 650);
}

/* ---------- small renderers ---------- */
const money = (s) => (P.hideMoney ? "••••" : baht(s));
function stChip(o) {
  const sv = o.key && S.bills.find((b) => b.key === o.key);
  if (sv && sv.void) return `<span class="st void">ยกเลิกแล้ว</span>`;
  if (o.sync === "synced") return `<span class="st synced">ส่งแล้ว</span>`;
  if (o.sync === "failed") return `<span class="st failed">ส่งไม่สำเร็จ</span>`;
  return `<span class="st pending">รอส่ง</span>`;
}
function netIcon() { return S.sys.net === "off" ? ic("wifioff") : ic("wifi"); }
function statusPill() {
  const pend = [...S.phone, ...S.phoneSales].filter((x) => x.sync === "pending").length;
  const fail = [...S.phone, ...S.phoneSales].filter((x) => x.sync === "failed").length;
  if (S.sys.recovery && pend) return `<div class="status bad">${ic("server")} เซิร์ฟเวอร์ยังไม่รับบันทึก — ${pend} บิลรออยู่ในเครื่อง</div>`;
  if (fail) return `<div class="status bad">${ic("warn")} ส่งไม่สำเร็จ ${fail} บิล — จะลองใหม่ให้เอง</div>`;
  if (S.sys.net === "off") return `<div class="status wait">${ic("wifioff")} ออฟไลน์ · บันทึกลงเครื่องได้ตามปกติ${pend ? ` · รอส่ง ${pend}` : ""}</div>`;
  if (pend) return `<div class="status wait">${ic("refresh")} กำลังส่ง ${pend} บิล</div>`;
  const last = [...S.phone].filter((b) => b.serverAt).sort((a, b) => b.serverAt.localeCompare(a.serverAt))[0];
  return `<div class="status ok">${ic("check")} พร้อมใช้งาน${last ? ` · ส่งล่าสุด ${thTime(last.serverAt)}` : ""}</div>`;
}
function appbar(title, back = false, right = "") {
  return `<div class="appbar">${back ? `<button class="back" data-p="back" aria-label="กลับ">${ic("chevL")}</button>` : ""}<h2>${title}</h2>${right}</div>`;
}
function tabbar() {
  const pend = [...S.phone, ...S.phoneSales].filter((x) => x.sync !== "synced").length;
  const t = (id, label, icon) => `<button data-p="tab" data-v="${id}" ${P.tab === id && !P.sub ? 'aria-current="page"' : ""}>${ic(icon)}<span>${label}</span>${id === "bills" && pend ? `<span class="badge">${pend}</span>` : ""}</button>`;
  return `<nav class="tabbar" aria-label="เมนูหลักของแอป">${t("home", "หน้าหลัก", "home")}${t("bills", "บิล", "receipt")}
    <button class="fab" data-p="tab" data-v="weigh" ${P.tab === "weigh" && !P.sub ? 'aria-current="page"' : ""}><span class="disc">${ic("scale")}</span><span>ชั่ง</span></button>
    ${t("sell", "ขาย", "tag")}${t("more", "เพิ่มเติม", "more")}</nav>`;
}

/* ---------- screens ---------- */
function scrLogin() {
  if (P.setup) return `<div class="login"><div class="mark">${ic("scale")}</div><h2>ตั้งค่าเครื่องนี้</h2>
    <p class="muted small">ทำครั้งเดียวต่อเครื่อง ใส่รหัสร้านที่ได้จากผู้ให้บริการ</p>
    <label class="f">รหัสร้าน<input id="pShop" value="DEMO2569" placeholder="เช่น K7M2P9QB" autocomplete="off"></label>
    <button class="btn pri block" data-p="setupOk">ถัดไป</button></div>`;
  return `<div class="login"><div class="mark">${ic("scale")}</div><h2>รับซื้อของเก่า</h2>
    <p class="muted small">ร้านสาธิต · รหัสร้าน DEMO2569 <button class="btn sm quiet" data-p="setupAgain">ตั้งค่า</button></p>
    <label class="f">ชื่อผู้ใช้<select id="pUser">${S.users.filter((u) => u.active).map((u) => `<option value="${u.u}" ${u.u === P.user ? "selected" : ""}>${u.u} · ${esc(u.name)} (${ROLES.find((r) => r.code === u.role).name})</option>`).join("")}</select></label>
    <label class="f">รหัสผ่าน<input id="pPass" type="password" value="demo1234" autocomplete="current-password"></label>
    <button class="btn pri block" data-p="login">เข้าสู่ระบบ</button>
    <div class="note info">${ic("info")}<span>ตัวจำลอง: เลือกบัญชีได้ ลองเข้าเป็น <b>owner</b> เทียบกับ <b>fai</b> (พนักงานหน้าลาน) แล้วดูว่าเมนูและสิทธิ์ต่างกัน</span></div></div>`;
}

function scrHome() {
  const k = today(); const f = Fig.day(k);
  const mine = [...S.phone].sort((a, b) => b.deviceAt.localeCompare(a.deviceAt));
  const mineToday = mine.filter((b) => dayKey(b.deviceAt) === k);
  const figs = can("money.read")
    ? `<div class="figs"><div class="sf fig money"><small>รับซื้อวันนี้ (ทั้งร้าน)</small><b class="num">${money(f.buy)}</b><small>${f.bills} ใบ</small></div>
       <div class="sf fig money"><small>ขายวันนี้</small><b class="num">${money(f.sell)}</b><small>${f.sales} ใบ</small></div></div>`
    : `<div class="figs"><div class="sf fig money"><small>บิลจากเครื่องนี้วันนี้</small><b class="num">${money(mineToday.reduce((a, b) => a + b.total, 0))}</b><small>${mineToday.length} ใบ</small></div>
       <div class="sf fig"><small>น้ำหนักที่ชั่งวันนี้</small><b class="num">${qty(mineToday.reduce((a, b) => a + b.lines.filter((l) => l.method !== "piece").reduce((x, l) => x + l.net, 0), 0))}</b><small>กก.</small></div></div>`;
  return `${appbar("รับซื้อของเก่า", false, `<button class="btn sm quiet" data-p="hideMoney" aria-pressed="${P.hideMoney}">${ic(P.hideMoney ? "eye" : "eyeoff")}${P.hideMoney ? "แสดงยอดเงิน" : "ซ่อนยอดเงิน"}</button>`)}
  <div class="body">${statusPill()}${figs}
    <div class="kick">งานหน้าลาน</div>
    <div class="acts">
      <button class="act" data-p="tab" data-v="weigh">${ic("scale")}ชั่งรับซื้อ</button>
      <button class="act" data-p="tab" data-v="sell">${ic("tag")}ขายสินค้า</button>
      <button class="act" data-p="sub" data-v="counter">${ic("cash")}เคาน์เตอร์จ่ายเงิน</button>
      <button class="act" data-p="sub" data-v="prices">${ic("book")}ราคารับซื้อ</button>
    </div>
    <div class="kick">บิลล่าสุด <button data-p="tab" data-v="bills">ดูบิลทั้งหมด</button></div>
    <div class="sf">${mine.length ? mine.slice(0, 4).map(billRow).join("") : `<div class="empty">${ic("receipt")}<br>ยังไม่มีบิลในเครื่อง<br><span class="small">กดปุ่ม “ชั่ง” ตรงกลางเพื่อเริ่ม</span></div>`}</div>
  </div>`;
}
function billRow(b) {
  return `<button class="row" data-p="openBill" data-v="${b.id}">${stChip(b)}<span class="grow"><b class="num">${b.docNo ? esc(b.docNo) : `<span class="nodoc">ยังไม่มีเลขที่บิล</span>`}</b><span>${esc(Server.seller(b.seller).name)} · ${b.lines.length} รายการ · ${thTime(b.deviceAt)}</span></span><span class="amt num">${money(b.total)}</span></button>`;
}

function scrBills() {
  const all = [...S.phone].sort((a, b) => b.deviceAt.localeCompare(a.deviceAt));
  const sales = [...S.phoneSales].sort((a, b) => b.deviceAt.localeCompare(a.deviceAt));
  const pend = [...S.phone, ...S.phoneSales].filter((x) => x.sync !== "synced").length;
  return `${appbar("บิลในเครื่องนี้", false, `<button class="btn sm" data-p="sheet" data-v="outbox">${ic("upload")}งานค้าง ${pend}</button>`)}
  <div class="body">${statusPill()}
    <div class="sf">${all.length ? all.map(billRow).join("") : `<div class="empty">${ic("receipt")}<br>ยังไม่มีบิลรับซื้อในเครื่อง</div>`}</div>
    ${sales.length ? `<div class="kick">บิลขายในเครื่องนี้</div><div class="sf">${sales.map((s) => `<div class="row">${stChip(s)}<span class="grow"><b class="num">${s.docNo ? esc(s.docNo) : `<span class="nodoc">ยังไม่มีเลขที่บิล</span>`}</b><span>${esc(Server.buyer(s.buyer).name)} · ${thTime(s.deviceAt)}</span></span><span class="amt num">${money(s.total)}</span></div>`).join("")}</div>` : ""}
    <p class="muted small" style="margin-top:12px">ทุกบิลถูกเขียนลงฐานข้อมูลในเบราว์เซอร์ก่อนส่ง เลขที่บิลมาจากเซิร์ฟเวอร์ตอนส่งสำเร็จเท่านั้น</p>
  </div>`;
}

function newCart() { return { seller: null, plate: "", lines: [] }; }
function scrWeigh() {
  if (!can("purchase.create")) return `${appbar("ชั่งรับซื้อ")}<div class="body"><div class="note bad">${ic("lock")}บัญชีนี้ไม่มีสิทธิ์บันทึกบิลรับซื้อ</div></div>`;
  P.cart = P.cart || newCart();
  const c = P.cart, s = c.seller && Server.seller(c.seller);
  const lines = s ? c.lines.map((l) => Server.calcLine(l, s.grade)) : [];
  const total = lines.reduce((a, l) => a + l.amount, 0);
  const sellerBox = s
    ? `<div class="sf pad" style="display:flex;gap:10px;align-items:center"><span class="avatar">${ic("user")}</span><span style="flex:1;min-width:0"><b>${esc(s.name)}</b><br><span class="muted small">${s.code} · เกรด ${s.grade} · ${maskId(s)}</span></span>
        <button class="btn sm" data-p="sheet" data-v="history">${ic("history")}ประวัติ</button><button class="btn sm quiet" data-p="sheet" data-v="sellers">เปลี่ยน</button></div>`
    : `<div class="sf pad"><b>เลือกผู้ขาย</b><p class="muted small" style="margin:2px 0 10px">ราคาคิดตามเกรดของผู้ขาย</p>
        <div class="two"><button class="btn pri" data-p="sheet" data-v="scan">${ic("qr")}สแกนบัตร QR ผู้ขาย</button><button class="btn" data-p="sheet" data-v="sellers">${ic("users")}เลือกจากรายชื่อ</button></div></div>`;
  return `${appbar("ชั่งรับซื้อ", false, c.lines.length ? `<button class="btn sm quiet" data-p="clearCart">ล้างทั้งหมด</button>` : "")}
  <div class="body">${sellerBox}
    ${s ? `<label class="f" style="margin-top:10px">ทะเบียนรถ<input data-pf="plate" value="${esc(c.plate)}" placeholder="เช่น 70-1234 หรือ 1กก 5678"></label>
      <div class="kick">รายการในบิล (${c.lines.length})</div>
      ${lines.map((l, i) => `<div class="linecard"><div class="hd"><span class="badge-n">${i + 1}</span><b>${esc(Server.product(l.code).name)}</b><span class="amt num">${money(l.amount)}</span></div>
        <div class="muted small num" style="margin:4px 0 6px 32px">${lineText(l)}</div>
        <div style="display:flex;gap:6px;margin-left:32px"><button class="btn sm" data-p="editLine" data-v="${i}">แก้ไขรายการ</button><button class="btn sm quiet" data-p="delLine" data-v="${i}">ลบ</button></div></div>`).join("")}
      <button class="btn block" data-p="addLine" style="min-height:48px">${ic("plus")}เพิ่มรายการ</button>` : ""}
  </div>
  ${s ? `<div class="foot"><div class="tot"><small>${c.lines.length} รายการ · เกรด ${s.grade}</small><b class="num">${money(total)}</b></div><button class="btn pri" data-p="review" ${c.lines.length ? "" : "disabled"}>บันทึกบิล</button></div>` : ""}`;
}
function maskId(s) { return s.idno ? "บัตร •••• " + s.idno.slice(-4) : "ไม่มีเลขบัตร"; }
function lineText(l) {
  const u = Server.unitShort(l.code);
  if (l.method === "piece") return `${qty(l.net)} ${u} × ${baht(l.unit)}`;
  const d = l.dedG ? ` − หัก ${qty(l.dedG)}${l.dedMode === "pct" ? ` (${fixed(l.dedPct, 2)}%)` : ""}` : "";
  const base = `${qty(l.gross)} − ${qty(l.tare)}${d} = ${qty(l.net)} กก.`;
  return l.method === "lump" ? `${base} · ราคาเหมา` : `${base} × ${baht(l.unit)}`;
}

function sheetLine() {
  const s = Server.seller(P.cart.seller); const L = P.line;
  const prods = S.products.filter((p) => p.active && (P.pick.cat === "ALL" || p.cat === P.pick.cat));
  const p = Server.product(L.code);
  const r = Server.calcLine(lineFromDraft(L), s.grade);
  const isPiece = p.method === "piece";
  const priceEditable = can("prices.edit");
  return `<h3>${P.editIdx >= 0 ? "แก้ไขรายการ" : "เพิ่มรายการ"}<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <div class="chiprow">${[{ code: "ALL", name: "ทั้งหมด", color: "#1C1F24" }, ...S.cats].map((c) => `<button class="pill" data-p="cat" data-v="${c.code}" aria-pressed="${P.pick.cat === c.code}"><span class="sw" style="background:${c.color}"></span>${esc(c.name)}</button>`).join("")}</div>
    <div class="chiprow" style="flex-wrap:wrap">${prods.map((x) => `<button class="pill" data-p="prod" data-v="${x.code}" aria-pressed="${x.code === L.code}">${esc(x.name)}</button>`).join("")}</div>
    ${isPiece ? `<label class="f">จำนวน (${Server.unitShort(L.code)})<input class="big" inputmode="decimal" data-pf="gross" value="${esc(L.gross)}" placeholder="0"></label>`
      : `<div class="seg2" role="group" aria-label="วิธีคิดราคา"><button data-p="method" data-v="weight" aria-pressed="${L.method !== "lump"}">ตามน้ำหนัก</button><button data-p="method" data-v="lump" aria-pressed="${L.method === "lump"}">ราคาเหมา</button></div>
      <label class="f">น้ำหนักรวม (กก.)<input class="big" inputmode="decimal" data-pf="gross" value="${esc(L.gross)}" placeholder="0.0"></label>
      <div class="two"><label class="f">น้ำหนักภาชนะ (กก.)<input inputmode="decimal" data-pf="tare" value="${esc(L.tare)}"></label>
      <label class="f">${L.dedMode === "pct" ? "หักสิ่งเจือปน (%)" : "หักสิ่งเจือปน (กก.)"}<input inputmode="decimal" data-pf="ded" value="${esc(L.ded)}"></label></div>
      <div class="seg2" role="group" aria-label="วิธีหักสิ่งเจือปน"><button data-p="dedMode" data-v="kg" aria-pressed="${L.dedMode !== "pct"}">หักเป็นน้ำหนัก</button><button data-p="dedMode" data-v="pct" aria-pressed="${L.dedMode === "pct"}">หักเป็น %</button></div>
      <label class="f">เหตุผลที่หัก (ต้องระบุเมื่อหัก)<input data-pf="reason" value="${esc(L.reason)}" placeholder="เช่น ดินติด เปียกน้ำ มีพลาสติกปน"></label>`}
    ${L.method === "lump" ? `<label class="f">ราคาเหมา (บาท)<input inputmode="decimal" data-pf="lump" value="${esc(L.lump)}"></label>`
      : `<label class="f">ราคา/${Server.unitShort(L.code)} (ราคาตั้งเกรด ${s.grade} ${p.buy[s.grade] != null ? baht(p.buy[s.grade]) : "—"})<input inputmode="decimal" data-pf="unit" value="${esc(L.unit)}" ${priceEditable ? "" : "readonly"}></label>
        ${priceEditable ? "" : `<p class="muted small" style="margin:-6px 0 8px">บัญชีนี้แก้ราคาไม่ได้ — ใช้ราคาตั้งของเกรด</p>`}`}
    <div class="calc ${r.err ? "err" : ""}" id="lineCalc">${calcHtml(r)}</div>
    <button class="btn pri block" data-p="saveLine" style="min-height:50px">${P.editIdx >= 0 ? "อัปเดตรายการ" : "เพิ่มลงบิล"}</button>`;
}
function calcHtml(r) {
  if (r.err) return `<span>${ic("warn")} ${r.err}</span>`;
  return `<span class="small">สุทธิ ${qty(r.net)} ${Server.unitShort(r.code)}${r.method === "lump" ? " · เหมา" : ` × ${baht(r.unit)}`}</span><b class="num">${baht(r.amount)}</b>`;
}
function lineFromDraft(L) {
  const p = Server.product(L.code); const isPiece = p.method === "piece";
  return {
    code: L.code, method: isPiece ? "piece" : L.method === "lump" ? "lump" : "weight",
    gross: grams(L.gross) ?? 0, tare: isPiece ? 0 : grams(L.tare || "0") ?? 0,
    dedMode: L.dedMode, ded: L.dedMode === "pct" ? 0 : grams(L.ded || "0") ?? 0, dedPct: L.dedMode === "pct" ? satang(L.ded || "0") ?? 0 : 0,
    reason: L.reason, unit: L.method === "lump" ? null : satang(L.unit), lump: satang(L.lump || "")
  };
}
function draftFromLine(l) {
  return { code: l.code, method: l.method, gross: l.gross ? qty(l.gross).replace(/,/g, "") : "", tare: qty(l.tare || 0).replace(/,/g, ""),
    dedMode: l.dedMode || "kg", ded: l.dedMode === "pct" ? plain2(l.dedPct || 0) : qty(l.ded || 0).replace(/,/g, ""), reason: l.reason || "",
    unit: l.unit != null ? plain2(l.unit) : "", lump: l.lump ? plain2(l.lump) : "" };
}
function blankDraft(code) {
  const p = Server.product(code); const g = Server.seller(P.cart.seller).grade;
  return { code, method: p.method === "piece" ? "piece" : "weight", gross: "", tare: "0", dedMode: "kg", ded: "0", reason: "", unit: p.buy[g] != null ? plain2(p.buy[g]) : "", lump: "" };
}

function sheetSellers() {
  const q = P.pick.q.trim();
  const list = S.sellers.filter((s) => s.active && (!q || s.name.includes(q) || s.code.includes(q.toUpperCase()) || s.phone.includes(q) || s.plate.includes(q) || (q.length === 4 && s.idno.endsWith(q))));
  return `<h3>เลือกผู้ขาย<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <label class="f"><span class="sr">ค้นหาผู้ขาย</span><input data-pf="sq" value="${esc(P.pick.q)}" placeholder="ชื่อ รหัส เบอร์ ทะเบียนรถ หรือเลขบัตร 4 ตัวท้าย"></label>
    <div class="sf" id="sellerList">${sellerRows(list)}</div>
    <button class="btn block" style="margin-top:10px" data-p="sheet" data-v="addSeller">${ic("plus")}เพิ่มผู้ขายใหม่</button>`;
}
function sellerRows(list) {
  return list.length ? list.map((s) => `<button class="row" data-p="pickSeller" data-v="${s.code}"><span class="avatar">${ic("user")}</span><span class="grow"><b>${esc(s.name)}</b><span>${s.code} · เกรด ${s.grade}${s.plate ? " · " + esc(s.plate) : ""} · ${maskId(s)}</span></span>${ic("chevR")}</button>`).join("")
    : `<div class="empty">ไม่พบผู้ขายที่ตรงกับคำค้น</div>`;
}
function sheetScan() {
  const cards = S.sellers.filter((s) => s.card.issued);
  return `<h3>สแกนบัตร QR ผู้ขาย<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <div class="viewfinder" aria-hidden="true">${ic("camera")}</div>
    <p class="muted small">ตัวจำลองเปิดกล้องจริงไม่ได้ — แตะบัตรด้านล่างแทนการยื่นบัตรให้กล้อง ระบบจริงอ่าน QR ด้วยกล้องของมือถือ</p>
    <div class="cards">${cards.map((s) => `<button class="qrcard ${s.card.revoked ? "revoked" : ""}" data-p="scanCard" data-v="${s.code}">${qrSvg("seller:" + s.code + ":" + s.card.no, 100, "บัตรของ " + s.name)}<div>${esc(s.name)}</div><div class="muted">${s.card.revoked ? "บัตรถูกยกเลิก" : "ใบที่ " + s.card.no}</div></button>`).join("") || `<p class="muted small">ยังไม่มีผู้ขายที่ออกบัตร — ออกบัตรได้ที่โปรแกรมหลังร้าน › ข้อมูลหลัก › ผู้ขาย</p>`}</div>`;
}
function sheetAddSeller() {
  return `<h3>เพิ่มผู้ขายใหม่<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <label class="f">ชื่อผู้ขาย<input id="nsName" placeholder="ชื่อ-นามสกุล"></label>
    <div class="two"><label class="f">เบอร์โทร<input id="nsPhone" inputmode="tel"></label><label class="f">เกรด<select id="nsGrade">${S.grades.map((g) => `<option value="${g.code}" ${g.code === "C" ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label></div>
    <label class="f">ทะเบียนรถ<input id="nsPlate"></label>
    <label class="f" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" id="nsConsent" style="width:22px;height:22px;min-height:0;margin-top:2px" data-p="consentToggle"> <span>ผู้ขายยินยอมให้ถ่ายรูปและเก็บข้อมูล (PDPA) เพื่อบันทึกการซื้อและป้องกันการรับซื้อของโจร</span></label>
    <div class="two"><button class="btn" id="nsPhoto" data-p="photo" disabled>${ic("camera")}ถ่ายรูปผู้ขาย</button><button class="btn" id="nsId" data-p="photo" disabled>${ic("card")}ถ่ายรูปบัตรประชาชน</button></div>
    <p class="muted small">ถ่ายรูปได้เมื่อผู้ขายให้ความยินยอมแล้วเท่านั้น</p>
    <div class="errline note bad" id="nsErr" hidden></div>
    <button class="btn pri block" data-p="saveSeller" style="margin-top:6px;min-height:48px">บันทึกผู้ขาย</button>`;
}
function sheetHistory() {
  const s = Server.seller(P.cart.seller);
  const bills = S.bills.filter((b) => b.seller === s.code).sort((a, b) => b.serverAt.localeCompare(a.serverAt));
  const tot = bills.filter((b) => !b.void).reduce((a, b) => a + b.total, 0);
  return `<h3>ประวัติผู้ขาย<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <div class="sf pad" style="margin-bottom:10px"><b>${esc(s.name)}</b> · เกรด ${s.grade}<br><span class="muted small">ความยินยอม PDPA: ${s.consent && s.consent.given ? "ให้แล้ว " + thDate(s.consent.at) : "ยังไม่มีการบันทึกความยินยอม"}</span></div>
    <div class="sf">${bills.slice(0, 8).map((b) => `<div class="row"><span class="grow"><b class="num">${b.docNo}</b><span>${thDate(b.serverAt)} · ${b.lines.map((l) => Server.product(l.code).name).join(", ")}</span></span><span class="amt num ${b.void ? "strike" : ""}">${money(b.total)}</span></div>`).join("") || `<div class="empty">ยังไม่มีบิล</div>`}</div>
    <p class="small muted" style="margin-top:8px">รวม <b class="num">${money(tot)}</b> บาท จาก ${bills.filter((b) => !b.void).length} บิล</p>`;
}
function sheetReview() {
  const c = P.cart, s = Server.seller(c.seller);
  const b = Server.buildBill({ seller: c.seller, plate: c.plate, lines: c.lines, by: P.user });
  const bad = b.lines.find((l) => l.err);
  return `<h3>ตรวจบิลก่อนบันทึก<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <div class="sf pad"><div class="muted small">ผู้ขาย</div><b>${esc(s.name)}</b> · เกรด ${s.grade}${c.plate ? ` · ${esc(c.plate)}` : ""}
      <div class="muted small" style="margin-top:8px">${b.lines.length} รายการ · ยอดเงิน</div><div class="amt num" style="font-size:30px">${baht(b.total)}</div></div>
    ${bad ? `<div class="note bad">${ic("warn")}รายการ ${esc(Server.product(bad.code).name)}: ${bad.err}</div>` : ""}
    <div class="note info">${ic("info")}<span>บันทึกลงเครื่องก่อน แล้วรอส่งเข้าระบบ — เลขที่บิลออกโดยเซิร์ฟเวอร์ตอนส่งถึง</span></div>
    <div class="note warn">${ic("warn")}<span>บันทึกแล้วแก้ไม่ได้ ถ้าผิดต้องให้หลังร้านยกเลิกพร้อมเหตุผล แล้วออกบิลใหม่</span></div>
    <div class="two"><button class="btn" data-p="close">กลับไปแก้</button><button class="btn pri" data-p="saveBill" ${bad ? "disabled" : ""}>ยืนยันบันทึก</button></div>`;
}
function sheetBill() {
  const b = S.phone.find((x) => x.id === P.sheet.id);
  const sv = S.bills.find((x) => x.key === b.key);
  return `<h3>${b.docNo ? "บิล " + esc(b.docNo) : "บิลที่ยังไม่มีเลขที่"}<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <div style="margin-bottom:8px">${stChip(b)} <span class="muted small">บันทึกที่เครื่อง ${thTime(b.deviceAt)}${b.serverAt ? ` · เซิร์ฟเวอร์รับ ${thTime(b.serverAt)}` : ""}</span></div>
    <div class="sf">${b.lines.map((l) => `<div class="row"><span class="grow"><b>${esc(Server.product(l.code).name)}</b><span class="num">${lineText(l)}${l.reason ? ` · ${esc(l.reason)}` : ""}</span></span><span class="amt num">${baht(l.amount)}</span></div>`).join("")}</div>
    <p class="num" style="text-align:right;font-weight:600">รวม <span class="amt" style="font-size:20px">${baht(b.total)}</span> บาท</p>
    ${sv && sv.void ? `<div class="note bad">${ic("x")}หลังร้านยกเลิกบิลนี้: ${esc(sv.void.reason)}</div>` : ""}
    ${sv && !sv.void ? `<div class="note ${Server.paid(sv) >= sv.total ? "ok" : "warn"}">${ic("cash")}${Server.paid(sv) >= sv.total ? "จ่ายเงินแล้ว" : "ยังไม่จ่ายเงิน — จ่ายที่เคาน์เตอร์"}</div>` : ""}
    ${b.err ? `<div class="note bad">${ic("warn")}${esc(b.err)}</div>` : ""}
    <p class="muted small mono">กุญแจกันซ้ำ ${b.key}</p>
    ${b.sync === "synced" && !(sv && sv.void) ? `<button class="btn block" data-p="resend" data-v="${b.id}">${ic("refresh")}ส่งซ้ำ (ทดสอบ) — ต้องไม่เกิดบิลใหม่</button>` : ""}`;
}
function sheetOutbox() {
  const q = [...S.phone.map((b) => ({ ...b, k: "บิลรับซื้อ", who: Server.seller(b.seller).name })), ...S.phoneSales.map((s) => ({ ...s, k: "บิลขาย", who: Server.buyer(s.buyer).name }))].filter((x) => x.sync !== "synced");
  return `<h3>งานค้างในเครื่องนี้<button class="x" data-p="close" aria-label="ปิด">${ic("x")}</button></h3>
    <p class="muted small">ทุกบัญชีในเครื่องนี้ · ส่งให้เองเมื่อเชื่อมต่อได้ ตามลำดับเวลาที่ชั่ง</p>
    <div class="sf">${q.length ? q.map((x) => `<div class="row">${stChip(x)}<span class="grow"><b>${x.k} · ${esc(x.who)}</b><span>${thTime(x.deviceAt)}${x.err ? " · " + esc(x.err) : ""}</span></span><span class="amt num">${baht(x.total)}</span></div>`).join("") : `<div class="empty">${ic("check")}<br>ไม่มีงานค้างในเครื่องนี้ · ส่งครบแล้ว</div>`}</div>
    ${q.length ? `<button class="btn pri block" style="margin-top:10px" data-p="sendNow">${ic("upload")}ลองส่งตอนนี้</button>` : ""}`;
}

function scrSell() {
  if (!can("sales.create")) return `${appbar("ขายสินค้า")}<div class="body"><div class="note bad">${ic("lock")}บัญชีนี้ไม่มีสิทธิ์ขายสินค้า</div></div>`;
  P.sale = P.sale || { buyer: "C001", lines: [{ code: "FE-HEAVY", q: "", price: plain2(Server.product("FE-HEAVY").sell) }], received: "", method: "cash" };
  const d = P.sale;
  const lines = d.lines.map((l) => { const q = grams(l.q) ?? 0, pr = satang(l.price) ?? 0; return { ...l, qn: q, pn: pr, amount: mulDiv(q, pr, 1000) }; });
  const total = lines.reduce((a, l) => a + l.amount, 0);
  const local = [...S.phoneSales].sort((a, b) => b.deviceAt.localeCompare(a.deviceAt)).slice(0, 3);
  return `${appbar("ขายสินค้า")}
  <div class="body">
    <label class="f">ผู้ซื้อ<select data-pf="buyer">${S.buyers.filter((b) => b.active).map((b) => `<option value="${b.code}" ${b.code === d.buyer ? "selected" : ""}>${b.code} · ${esc(b.name)}</option>`).join("")}</select></label>
    ${lines.map((l, i) => { const p = Server.product(l.code); const stock = p.qtyM; return `<div class="linecard"><div class="hd"><span class="badge-n">${i + 1}</span><b>สินค้า</b>${d.lines.length > 1 ? `<button class="btn sm quiet" data-p="sDel" data-v="${i}">ลบรายการนี้</button>` : ""}</div>
      <label class="f" style="margin-top:8px"><span class="sr">เลือกสินค้า</span><select data-pf="sCode" data-i="${i}">${S.products.filter((x) => x.active).map((x) => `<option value="${x.code}" ${x.code === l.code ? "selected" : ""}>${esc(x.name)} (คงเหลือ ${qty(x.qtyM)} ${Server.unitShort(x.code)})</option>`).join("")}</select></label>
      <div class="two"><label class="f">${p.method === "piece" ? "จำนวน" : "น้ำหนักสุทธิ (กก.)"}<input inputmode="decimal" data-pf="sQ" data-i="${i}" value="${esc(l.q)}"></label>
      <label class="f">ราคาขาย/${Server.unitShort(l.code)}<input inputmode="decimal" data-pf="sP" data-i="${i}" value="${esc(l.price)}"></label></div>
      <div class="calc" id="sCalc${i}"><span class="small">${l.qn > stock ? "เกินสต็อกที่มี — ระบบยอมให้ติดลบและแสดงในหน้าสินค้าคงเหลือ" : `คงเหลือหลังขาย ${qty(stock - l.qn)} ${Server.unitShort(l.code)}`}</span><b class="num">${baht(l.amount)}</b></div></div>`; }).join("")}
    <button class="btn block" data-p="sAdd">${ic("plus")}เพิ่มรายการ</button>
    <div class="two" style="margin-top:12px"><label class="f">รับเงินแล้ว (บาท) — เว้นว่างถ้ายังไม่รับ<input inputmode="decimal" data-pf="sRecv" value="${esc(d.received)}"></label>
    <label class="f">รับเป็น<select data-pf="sMethod"><option value="cash" ${d.method === "cash" ? "selected" : ""}>เงินสด</option><option value="transfer" ${d.method === "transfer" ? "selected" : ""}>โอน</option></select></label></div>
    <div class="note info">${ic("info")}<span>บันทึกลงเครื่องก่อน แล้วส่งเมื่อมีสัญญาณ — เลขที่บิลมาจากระบบตอนส่งสำเร็จ</span></div>
    ${local.length ? `<div class="kick">บิลขายในเครื่องนี้</div><div class="sf">${local.map((s) => `<div class="row">${stChip(s)}<span class="grow"><b class="num">${s.docNo ? esc(s.docNo) : `<span class="nodoc">ยังไม่มีเลขที่บิล</span>`}</b><span>${esc(Server.buyer(s.buyer).name)}</span></span><span class="amt num">${baht(s.total)}</span></div>`).join("")}</div>` : ""}
  </div>
  <div class="foot"><div class="tot"><small>ยอดขาย</small><b class="num" id="sTotal">${baht(total)}</b></div><button class="btn pri" data-p="saveSale" ${total > 0 ? "" : "disabled"} id="sSave">บันทึกบิลขาย</button></div>`;
}

function scrMore() {
  const g = (title, rows) => `<div class="kick">${title}</div><div class="sf moreg">${rows.map(([v, l, icon, sub]) => `<button class="row" data-p="sub" data-v="${v}">${ic(icon)}<span class="grow"><b>${l}</b>${sub ? `<span>${sub}</span>` : ""}</span>${ic("chevR")}</button>`).join("")}</div>`;
  return `${appbar("เพิ่มเติม")}
  <div class="body">
    <div class="sf pad" style="display:flex;gap:10px;align-items:center"><span class="avatar">${ic("user")}</span><span style="flex:1"><b>${esc(me().name)}</b><br><span class="muted small">${ROLES.find((r) => r.code === me().role).name} · ร้านสาธิต</span></span></div>
    ${g("งานประจำวัน", [["dashboard", "ยอดวันนี้", "chart", "รับซื้อ ขาย และรายจ่ายตามช่วงวันที่"], ["counter", "เคาน์เตอร์จ่ายเงิน", "cash", `${Fig.unpaid().length} บิลยังไม่จ่าย`], ["entries", "รายจ่าย-รายรับอื่น", "wallet", "บันทึกค่าน้ำมัน ค่าแรง รายรับอื่น"]])}
    ${g("สินค้าและราคา", [["stock", "สินค้าคงเหลือ", "box", ""], ["prices", "ราคารับซื้อ", "book", can("prices.edit") ? "แก้ไขได้" : "ดูได้อย่างเดียว"]])}
    ${g("ร้านและบัญชี", [["settings", "ตั้งค่าร้าน", "gear", "ธีมของแอป ข้อมูลร้าน เครื่องนี้"], ["account", "บัญชีของฉัน", "user", ""]])}
    <button class="btn block" data-p="logout">${ic("logout")}ออกจากระบบ</button>
  </div>`;
}
function scrSub() {
  const v = P.sub;
  if (v === "dashboard") {
    if (!can("money.read")) return `${appbar("ยอดวันนี้", true)}<div class="body"><div class="note bad">${ic("lock")}<span>บัญชีนี้ไม่มีสิทธิ์ดูยอดเงินทั้งร้าน — เจ้าของร้านเปิดสิทธิ์ได้ที่ <b>โปรแกรมหลังร้าน › ร้านและพนักงาน › สิทธิ์ตามตำแหน่ง</b></span></div></div>`;
    if (me().role === "staff") done("t_perm_money");
    const days = P.range; const keys = [...Array(days)].map((_, i) => dayKey(new Date(Date.now() - i * 86400000).toISOString()));
    const sum = keys.map((k) => Fig.day(k)).reduce((a, f) => { for (const x in f) a[x] = (a[x] || 0) + f[x]; return a; }, {});
    return `${appbar("ยอดวันนี้", true)}<div class="body">
      <div class="seg2" role="group" aria-label="ช่วงวันที่">${[[1, "วันนี้"], [7, "7 วัน"], [30, "30 วัน"]].map(([n, l]) => `<button data-p="range" data-v="${n}" aria-pressed="${P.range === n}">${l}</button>`).join("")}</div>
      <div class="figs"><div class="sf fig money"><small>รับซื้อ</small><b class="num">${baht(sum.buy)}</b><small>${sum.bills} ใบ · ${qty(sum.weight)} กก.</small></div>
      <div class="sf fig money"><small>ขาย</small><b class="num">${baht(sum.sell)}</b><small>${sum.sales} ใบ</small></div>
      <div class="sf fig"><small>กำไรขั้นต้นจากการขาย</small><b class="num">${baht(sum.gp)}</b></div>
      <div class="sf fig"><small>รายจ่ายอื่น − รายรับอื่น</small><b class="num">${baht(sum.exp - sum.inc)}</b></div></div>
      <div class="note info">${ic("info")}<span>ระบบไม่เรียกตัวเลขใดว่า “กำไรสุทธิ” เพราะรู้เฉพาะรายการที่บันทึกไว้เท่านั้น</span></div></div>`;
  }
  if (v === "counter") {
    if (!can("purchase.pay")) return `${appbar("เคาน์เตอร์จ่ายเงิน", true)}<div class="body"><div class="note bad">${ic("lock")}บัญชีนี้ไม่มีสิทธิ์จ่ายเงินบิล</div></div>`;
    const list = Fig.unpaid().sort((a, b) => a.serverAt.localeCompare(b.serverAt));
    if (P.counterSel) {
      const b = S.bills.find((x) => x.id === P.counterSel); const due = b.total - Server.paid(b);
      return `${appbar("จ่ายเงินบิล " + esc(b.docNo), true)}<div class="body">
        <button class="btn sm quiet" data-p="counterBack">‹ กลับไปที่รายการ</button>
        <div class="sf pad"><div class="muted small">ยอดที่จะจ่าย</div><div class="amt num" style="font-size:32px">${baht(due)}</div><div>${esc(Server.seller(b.seller).name)} · ${b.lines.length} รายการ</div></div>
        <div class="kick">วิธีจ่าย</div><div class="seg2"><button data-p="payMethod" data-v="cash" aria-pressed="${(P.payMethod || "cash") === "cash"}">เงินสด</button><button data-p="payMethod" data-v="transfer" aria-pressed="${P.payMethod === "transfer"}">โอน</button></div>
        ${P.payMethod === "transfer" ? `<label class="f">เลขอ้างอิงการโอน (ถ้ามี)<input id="payRef"></label>` : `<p class="muted small">เงินสดออกจากลิ้นชักของกะที่เปิดอยู่</p>`}
        ${S.sys.net === "off" ? `<div class="note warn">${ic("wifioff")}ต้องต่อเน็ตก่อนจ่ายเงิน — การจ่ายเงินบันทึกที่เซิร์ฟเวอร์ทันที</div>` : ""}
        <button class="btn pri block" data-p="pay" data-v="${b.id}" style="min-height:52px" ${S.sys.net === "off" ? "disabled" : ""}>ยืนยันจ่าย ${baht(due)} บาท ให้ ${esc(Server.seller(b.seller).name)}</button></div>`;
    }
    return `${appbar("เคาน์เตอร์จ่ายเงิน", true)}<div class="body">
      ${list.length ? `<div class="sf">${list.map((b) => `<button class="row" data-p="counterPick" data-v="${b.id}"><span class="st unpaid">ค้างจ่าย</span><span class="grow"><b class="num">${b.docNo}</b><span>${esc(Server.seller(b.seller).name)} · ${thTime(b.serverAt)}</span></span><span class="amt num">${baht(b.total - Server.paid(b))}</span></button>`).join("")}</div>`
        : `<div class="empty">${ic("check")}<br>ไม่มีบิลค้างจ่าย</div>`}
      <p class="muted small" style="margin-top:10px">บิลที่ยังไม่ได้ส่งถึงเซิร์ฟเวอร์จะยังไม่ขึ้นที่นี่ — จ่ายได้เฉพาะบิลที่มีเลขที่แล้ว</p></div>`;
  }
  if (v === "entries") {
    const types = S.entryTypes.filter((t) => t.active);
    const hist = S.entries.slice(0, 12);
    return `${appbar("รายจ่าย-รายรับอื่น", true)}<div class="body">
      <div class="seg2"><button data-p="entryTab" data-v="new" aria-pressed="${P.entryTab === "new"}">บันทึกใหม่</button><button data-p="entryTab" data-v="hist" aria-pressed="${P.entryTab === "hist"}">ประวัติ</button></div>
      ${P.entryTab === "new" ? `<label class="f">ประเภท<select id="enType">${types.map((t) => `<option value="${t.code}">${t.kind === "expense" ? "รายจ่าย" : "รายรับ"} · ${esc(t.name)}</option>`).join("")}</select></label>
        <div class="two"><label class="f">จำนวนเงิน (บาท)<input id="enAmt" inputmode="decimal"></label><label class="f">จ่าย/รับเป็น<select id="enMethod"><option value="cash">เงินสด</option><option value="transfer">โอน</option></select></label></div>
        <div class="seg2" role="group" aria-label="วันที่ของรายการ"><button data-p="enDay" data-v="0" aria-pressed="${!P.enYesterday}">วันนี้</button><button data-p="enDay" data-v="1" aria-pressed="${!!P.enYesterday}">เมื่อวาน</button></div>
        <label class="f">หมายเหตุ<input id="enNote"></label><div class="note bad" id="enErr" hidden></div>
        <button class="btn pri block" data-p="saveEntry" style="min-height:48px">บันทึก</button>
        <p class="muted small">บันทึกย้อนหลังได้ไม่เกินเมื่อวาน · รายการผิดให้ยกเลิกพร้อมเหตุผลที่โปรแกรมหลังร้าน</p>`
      : `<div class="sf">${hist.map((e) => `<div class="row"><span class="grow"><b>${esc(S.entryTypes.find((t) => t.code === e.type).name)}</b><span>${thDay(e.date)} · ${e.method === "cash" ? "เงินสด" : "โอน"}${e.void ? " · ยกเลิกแล้ว" : ""}</span></span><span class="num ${e.void ? "strike" : ""}" style="font-weight:600;color:${e.kind === "income" ? "var(--syncedInk)" : "var(--money)"}">${e.kind === "income" ? "+" : "−"}${baht(e.amount)}</span></div>`).join("")}</div>`}</div>`;
  }
  if (v === "stock") {
    const q = (P.stockQ || "").trim();
    const list = S.products.filter((p) => !q || p.name.includes(q) || p.code.includes(q.toUpperCase()));
    return `${appbar("สินค้าคงเหลือ", true)}<div class="body">
      <label class="f"><span class="sr">ค้นหาสินค้า</span><input data-pf="stockQ" value="${esc(P.stockQ || "")}" placeholder="ค้นหาชื่อหรือรหัสสินค้า"></label>
      <div class="sf" id="stockList">${stockRows(list)}</div>
      ${can("money.read") ? `<p class="num" style="text-align:right;font-weight:600;margin-top:8px">มูลค่าสต็อกรวม ${baht(Fig.stockValue())} บาท</p>` : ""}</div>`;
  }
  if (v === "prices") {
    const ed = can("prices.edit");
    return `${appbar("ราคารับซื้อ", true)}<div class="body">
      ${ed ? `<p class="muted small">บาทต่อหน่วย แยกตามเกรดผู้ขาย · ราคาใหม่ใช้กับบิลที่เปิดหลังจากนี้เท่านั้น</p>` : `<div class="note warn">${ic("lock")}<span>บัญชีนี้ดูราคาได้อย่างเดียว — สิทธิ์ “แก้ราคารับซื้อ” ถูกปิดสำหรับตำแหน่งนี้</span></div>`}
      ${S.products.filter((p) => p.active && p.buy).map((p) => `<div class="linecard"><b>${esc(p.name)}</b> <span class="muted small">${p.code}</span>
        <div class="two" style="grid-template-columns:repeat(3,1fr);margin-top:6px">${S.grades.map((g) => `<label class="f" style="margin:0">เกรด ${g.code}<input inputmode="decimal" data-price="${p.code}|${g.code}" value="${p.buy[g.code] != null ? plain2(p.buy[g.code]) : ""}" ${ed ? "" : "readonly"}></label>`).join("")}</div></div>`).join("")}
      ${ed ? `<div class="note bad" id="prErr" hidden></div><button class="btn pri block" data-p="savePrices" style="min-height:48px">บันทึกราคา</button>` : ""}</div>`;
  }
  if (v === "settings") {
    return `${appbar("ตั้งค่าร้าน", true)}<div class="body">
      <div class="kick">ธีมของแอป</div><div class="seg2">${[["light", "สว่าง", "sun"], ["dark", "มืด", "moon"], ["system", "ตามระบบ", "gear"]].map(([t, l]) => `<button data-p="theme" data-v="${t}" aria-pressed="${(S.phoneTheme || "light") === t}">${l}</button>`).join("")}</div>
      <div class="kick">ข้อมูลร้าน</div><div class="sf pad"><b>${esc(S.shop.name)}</b><br><span class="muted small">${esc(S.shop.addr)} · ${esc(S.shop.phone)}</span><p class="muted small" style="margin:6px 0 0">ชื่อร้านพิมพ์บนสลิปทุกใบ จึงเปลี่ยนได้ผ่านผู้ให้บริการเท่านั้น</p></div>
      <div class="kick">เกรดผู้ขาย</div><div class="sf">${S.grades.map((g) => `<div class="row"><span class="badge-n">${g.code}</span><span class="grow"><b>${esc(g.name)}</b></span></div>`).join("")}</div>
      <div class="kick">เครื่องนี้</div><div class="sf pad small">รหัสร้าน DEMO2569 · เวอร์ชัน ${S.sys.version}<br><span class="muted">เปิดจากเบราว์เซอร์ · กด “เพิ่มลงหน้าจอโฮม” เพื่อให้เก็บข้อมูลในเครื่องได้นานขึ้น</span></div></div>`;
  }
  if (v === "account") {
    const u = me();
    return `${appbar("บัญชีของฉัน", true)}<div class="body">
      <div class="sf pad"><b>${esc(u.name)}</b><br><span class="muted small">ชื่อผู้ใช้ ${u.u} · ${ROLES.find((r) => r.code === u.role).name} · รหัสพนักงาน ${u.emp}</span></div>
      <div class="kick">สิ่งที่บัญชีนี้ทำได้</div><div class="sf">${PERMS.map(([k, l]) => `<div class="row"><span class="grow"><b style="font-weight:500">${l}</b></span>${can(k) ? `<span class="st synced">${ic("check")}ได้</span>` : `<span class="st void">ไม่ได้</span>`}</div>`).join("")}</div>
      <p class="muted small">สิทธิ์ติ๊กที่ตำแหน่ง ไม่ใช่ที่ตัวคน — แก้ได้ที่โปรแกรมหลังร้าน</p></div>`;
  }
  return "";
}
function stockRows(list) {
  return list.map((p) => `<div class="row"><span class="grow"><b>${esc(p.name)}</b><span>${p.code}${can("money.read") ? ` · ต้นทุน ${baht(p.avg)}/${Server.unitShort(p.code)}` : ""}</span></span><span class="num" style="font-weight:600;${p.qtyM < 0 ? "color:var(--error)" : ""}">${qty(p.qtyM)} ${Server.unitShort(p.code)}</span></div>`).join("") || `<div class="empty">ไม่พบสินค้า</div>`;
}

/* ---------- render ---------- */
function renderPhone() {
  const el = $("#ph"); if (!el) return;
  const theme = S.phoneTheme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : S.phoneTheme || "light";
  el.dataset.theme = theme;
  const sbar = `<div class="sbar"><span class="num">${NOW().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" })}</span><span style="display:flex;gap:6px;align-items:center">${S.sys.net === "off" ? "ไม่มีสัญญาณ" : "5G"} ${netIcon()}</span></div>`;
  if (!P.signed) { el.innerHTML = sbar + scrLogin(); return; }
  let screen = P.sub ? scrSub() : P.tab === "home" ? scrHome() : P.tab === "bills" ? scrBills() : P.tab === "weigh" ? scrWeigh() : P.tab === "sell" ? scrSell() : scrMore();
  let sheet = "";
  if (P.sheet) {
    const k = P.sheet.k;
    const inner = k === "line" ? sheetLine() : k === "sellers" ? sheetSellers() : k === "scan" ? sheetScan() : k === "addSeller" ? sheetAddSeller() : k === "history" ? sheetHistory() : k === "review" ? sheetReview() : k === "bill" ? sheetBill() : k === "outbox" ? sheetOutbox() : "";
    sheet = `<div class="sheet" data-p="backdrop"><div class="in" role="dialog" aria-modal="true"><div class="grab"></div>${inner}</div></div>`;
  }
  const scrollTop = $(".body", el)?.scrollTop || 0;
  const sheetScroll = $(".sheet .in", el)?.scrollTop || 0;
  el.innerHTML = sbar + screen + tabbar() + sheet + (P.toast ? `<div class="toastp" role="status">${esc(P.toast)}</div>` : "");
  const b = $(".body", el); if (b && P.keepScroll) b.scrollTop = scrollTop;
  const si = $(".sheet .in", el); if (si && P.keepScroll) si.scrollTop = sheetScroll;
  P.keepScroll = false;
}

function phoneAct(a, v, t, e) {
  switch (a) {
    case "setupOk": P.setup = false; break;
    case "setupAgain": P.setup = true; break;
    case "login": { const u = $("#pUser").value, pw = $("#pPass").value; if (!pw) { phoneToast("ใส่รหัสผ่าน"); break; } P.user = u; P.signed = true; P.tab = "home"; P.sub = null; log("dim", `POST /auth/login ${u} → 200`); break; }
    case "logout": P.signed = false; P.sub = null; P.sheet = null; P.cart = null; break;
    case "tab": P.tab = v; P.sub = null; P.sheet = null; P.counterSel = null; break;
    case "sub": P.sub = v; P.counterSel = null; if (v === "entries") P.entryTab = "new"; break;
    case "back": P.sub = null; P.counterSel = null; break;
    case "hideMoney": P.hideMoney = !P.hideMoney; break;
    case "sheet":
      if (v === "addSeller") P.sheet = { k: "addSeller" };
      else { P.sheet = { k: v }; if (v === "sellers") P.pick.q = ""; }
      break;
    case "close": P.sheet = null; break;
    case "backdrop": if (e.target === t) P.sheet = null; else return; break;
    case "pickSeller": P.cart = P.cart || newCart(); P.cart.seller = v; P.cart.plate = Server.seller(v).plate; P.sheet = null; break;
    case "scanCard": {
      const s = Server.seller(v);
      if (s.card.revoked) { phoneToast("บัตรนี้ถูกยกเลิกแล้ว — สแกนไม่ได้ ให้ร้านออกบัตรใหม่"); log("bad", `GET /sellers/by-card → 404 บัตรถูกยกเลิก (${s.code})`); break; }
      P.cart = P.cart || newCart(); P.cart.seller = v; P.cart.plate = s.plate; P.sheet = null; log("ok", `GET /sellers/by-card → 200 ${s.code}`); done("t_qr"); phoneToast("สแกนบัตรแล้ว: " + s.name); break;
    }
    case "consentToggle": { const on = $("#nsConsent").checked; $("#nsPhoto").disabled = !on; $("#nsId").disabled = !on; return; }
    case "photo": t.innerHTML = ic("check") + "ถ่ายแล้ว (ตัวอย่าง)"; t.disabled = true; return;
    case "saveSeller": {
      const name = $("#nsName").value.trim(); const err = $("#nsErr");
      if (name.length < 2) { err.textContent = "ใส่ชื่อผู้ขาย"; err.hidden = false; return; }
      if (S.sys.net === "off") { err.textContent = "ต้องต่อเน็ตก่อนเพิ่มผู้ขาย — รหัสผู้ขายออกโดยเซิร์ฟเวอร์"; err.hidden = false; return; }
      try { Server.guardWrite("POST /sellers"); } catch (x) { err.textContent = x.message; err.hidden = false; return; }
      const code = "S" + String(S.sellers.length + 1).padStart(3, "0");
      S.sellers.push({ code, name, grade: $("#nsGrade").value, phone: $("#nsPhone").value, plate: $("#nsPlate").value, idno: "", addr: "", consent: $("#nsConsent").checked ? { given: true, at: iso() } : null, photo: $("#nsConsent").checked, card: { issued: false, no: 0, revoked: false }, active: true });
      log("ok", `POST /sellers → 201 · ${code} ${name}`);
      P.cart = P.cart || newCart(); P.cart.seller = code; P.cart.plate = $("#nsPlate").value; P.sheet = null; phoneToast("เพิ่มผู้ขาย " + code + " แล้ว"); break;
    }
    case "clearCart": P.cart = newCart(); break;
    case "addLine": P.editIdx = -1; P.pick.cat = "ALL"; P.line = blankDraft("CU-WIRE"); P.sheet = { k: "line" }; break;
    case "editLine": P.editIdx = +v; P.line = draftFromLine(P.cart.lines[+v]); P.sheet = { k: "line" }; break;
    case "delLine": P.cart.lines.splice(+v, 1); break;
    case "cat": P.pick.cat = v; P.keepScroll = true; break;
    case "prod": { const keep = P.line; P.line = blankDraft(v); if (keep.gross) P.line.gross = keep.gross; P.keepScroll = true; break; }
    case "method": P.line.method = v; P.keepScroll = true; break;
    case "dedMode": P.line.dedMode = v; P.line.ded = "0"; P.keepScroll = true; break;
    case "saveLine": {
      const s = Server.seller(P.cart.seller); const l = lineFromDraft(P.line); const r = Server.calcLine(l, s.grade);
      if (r.err) { phoneToast(r.err); return renderPhone(); }
      if (P.editIdx >= 0) P.cart.lines[P.editIdx] = l; else P.cart.lines.push(l);
      if (P.cart.lines.length >= 2) S.done.__twoLines = true;
      P.sheet = null; break;
    }
    case "review": P.sheet = { k: "review" }; break;
    case "saveBill": {
      const b = Server.buildBill({ seller: P.cart.seller, plate: P.cart.plate, lines: P.cart.lines, by: P.user });
      b.sync = "pending"; b.docNo = null; b.wasOffline = S.sys.net !== "on";
      S.phone.push(b);
      log("dim", `บันทึกบิลลงเครื่อง id=${short(b.id)} key=${short(b.key)} (ยังไม่มีเลขที่บิล)`);
      if (b.lines.length >= 2) done("t_weigh");
      P.cart = newCart(); P.sheet = null; P.tab = "bills";
      phoneToast(S.sys.net === "on" ? "บันทึกลงเครื่องแล้ว กำลังส่งเข้าระบบ…" : "บันทึกลงเครื่องแล้ว จะส่งเองเมื่อมีเน็ต");
      save(); renderAll(); pump(); return;
    }
    case "openBill": P.sheet = { k: "bill", id: v }; break;
    case "resend": {
      const b = S.phone.find((x) => x.id === v);
      if (S.sys.net !== "on") { phoneToast("ส่งซ้ำได้เฉพาะตอนออนไลน์"); break; }
      try { Server.createBill(b); done("t_retry"); phoneToast("เซิร์ฟเวอร์ตอบว่า “มีแล้ว” — ไม่เกิดบิลใหม่"); } catch (x) { phoneToast(x.message); }
      break;
    }
    case "sendNow": pump(); phoneToast(S.sys.net === "off" ? "ยังออฟไลน์อยู่ — จะส่งเองเมื่อมีเน็ต" : "กำลังส่ง…"); break;
    case "sAdd": P.sale.lines.push({ code: "PA-CARTON", q: "", price: plain2(Server.product("PA-CARTON").sell) }); break;
    case "sDel": P.sale.lines.splice(+v, 1); break;
    case "saveSale": {
      const d = P.sale; const lines = d.lines.map((l) => ({ code: l.code, q: grams(l.q) ?? 0, price: satang(l.price) ?? 0 })).filter((l) => l.q > 0);
      const total = lines.reduce((a, l) => a + mulDiv(l.q, l.price, 1000), 0); const rec = satang(d.received || "0") ?? 0;
      if (!lines.length) { phoneToast("ใส่จำนวนอย่างน้อยหนึ่งรายการ"); break; }
      if (rec > total) { phoneToast("ยอดรับเงินมากกว่ายอดขาย"); break; }
      S.phoneSales.push({ id: uuid(), key: uuid(), buyer: d.buyer, lines, total, received: rec, method: d.method, deviceAt: iso(), sync: "pending", docNo: null });
      log("dim", "บันทึกบิลขายลงเครื่อง (ยังไม่มีเลขที่บิล)");
      P.sale = null; phoneToast(S.sys.net === "on" ? "บันทึกบิลขายแล้ว กำลังส่ง…" : "บันทึกในเครื่องแล้ว — ยังส่งไม่ได้ จะส่งให้เองเมื่อมีสัญญาณ");
      save(); renderAll(); pump(); return;
    }
    case "range": P.range = +v; break;
    case "counterPick": P.counterSel = v; P.payMethod = "cash"; break;
    case "counterBack": P.counterSel = null; break;
    case "payMethod": P.payMethod = v; break;
    case "pay": {
      try { const amt = Server.payBill(v, P.payMethod || "cash", $("#payRef")?.value || ""); done("t_pay"); phoneToast("จ่ายแล้ว " + baht(amt) + " บาท"); P.counterSel = null; }
      catch (x) { phoneToast(x.message); }
      break;
    }
    case "entryTab": P.entryTab = v; break;
    case "enDay": P.enYesterday = v === "1"; break;
    case "saveEntry": {
      const amt = satang($("#enAmt").value); const err = $("#enErr");
      if (!amt) { err.textContent = "ใส่จำนวนเงินมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง"; err.hidden = false; return; }
      if (S.sys.net === "off") { err.textContent = "ต้องต่อเน็ตก่อนบันทึกรายการนี้"; err.hidden = false; return; }
      try { Server.addEntry({ type: $("#enType").value, amount: amt, method: $("#enMethod").value, date: P.enYesterday ? dayKey(new Date(Date.now() - 86400000).toISOString()) : today(), ref: "", note: $("#enNote").value, by: P.user }); done("t_entry"); P.entryTab = "hist"; phoneToast("บันทึกแล้ว"); }
      catch (x) { err.textContent = x.message; err.hidden = false; return; }
      break;
    }
    case "savePrices": {
      const ch = []; let bad = false;
      $$("[data-price]", $("#ph")).forEach((inp) => { const [c, g] = inp.dataset.price.split("|"); const val = satang(inp.value); if (val == null || val === 0) bad = true; else ch.push([c, g, val]); });
      if (bad) { const e2 = $("#prErr"); e2.textContent = "ราคาต้องเป็นตัวเลขมากกว่า 0 ทศนิยมไม่เกิน 2 ตำแหน่ง"; e2.hidden = false; return; }
      try { const n = Server.setPrices(ch, P.user); phoneToast(n ? `บันทึกราคาแล้ว ${n} รายการ` : "ราคาไม่เปลี่ยน"); if (n) done("t_price_phone"); } catch (x) { phoneToast(x.message); }
      break;
    }
    case "theme": S.phoneTheme = v; done("t_theme"); break;
    default: return;
  }
  save(); renderAll();
}
function phoneInput(t) {
  const f = t.dataset.pf; if (!f || !t.isConnected) return;
  if ((["gross", "tare", "ded", "reason", "unit", "lump"].includes(f) && !P.line) || (["buyer", "sMethod", "sRecv", "sCode", "sQ", "sP"].includes(f) && !P.sale) || (f === "plate" && !P.cart)) return;
  if (f === "plate") { P.cart.plate = t.value; return; }
  if (f === "sq") { P.pick.q = t.value; const q = t.value.trim(); const list = S.sellers.filter((s) => s.active && (!q || s.name.includes(q) || s.code.includes(q.toUpperCase()) || s.phone.includes(q) || s.plate.includes(q) || (q.length === 4 && s.idno.endsWith(q)))); $("#sellerList").innerHTML = sellerRows(list); return; }
  if (f === "stockQ") { P.stockQ = t.value; const q = t.value.trim(); $("#stockList").innerHTML = stockRows(S.products.filter((p) => !q || p.name.includes(q) || p.code.includes(q.toUpperCase()))); return; }
  if (["gross", "tare", "ded", "reason", "unit", "lump"].includes(f)) {
    P.line[f] = t.value;
    const r = Server.calcLine(lineFromDraft(P.line), Server.seller(P.cart.seller).grade);
    const c = $("#lineCalc"); c.className = "calc" + (r.err ? " err" : ""); c.innerHTML = calcHtml(r); return;
  }
  if (f === "buyer") { P.sale.buyer = t.value; return; }
  if (f === "sMethod") { P.sale.method = t.value; return; }
  if (f === "sRecv") { P.sale.received = t.value; return; }
  if (f === "sCode") { const i = +t.dataset.i; P.sale.lines[i].code = t.value; P.sale.lines[i].price = plain2(Server.product(t.value).sell); P.keepScroll = true; renderPhone(); return; }
  if (f === "sQ" || f === "sP") {
    const i = +t.dataset.i; P.sale.lines[i][f === "sQ" ? "q" : "price"] = t.value;
    const l = P.sale.lines[i]; const amt = mulDiv(grams(l.q) ?? 0, satang(l.price) ?? 0, 1000);
    $(`#sCalc${i} b`).textContent = baht(amt);
    const total = P.sale.lines.reduce((a, x) => a + mulDiv(grams(x.q) ?? 0, satang(x.price) ?? 0, 1000), 0);
    $("#sTotal").textContent = baht(total); $("#sSave").disabled = !(total > 0);
  }
}
