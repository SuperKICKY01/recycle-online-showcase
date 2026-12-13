"use strict";
/* The Windows back office (Electron in the real system). Signed in as the shop owner. */

const D = { page: "home", tab: {}, sel: {}, ov: null, drawer: null, palette: false, f: {}, newBill: null, newSale: null, recv: null, wiz: null, msg: null };
const DUSER = "owner";
const NAV = [
  ["home", "หน้าหลัก", "home"], ["bills", "บิลรับซื้อ", "receipt"], ["sales", "บิลขาย", "tag"], ["stock", "สินค้าคงเหลือ", "box"],
  ["entries", "รายจ่าย-รายรับอื่น", "wallet"], ["master", "ข้อมูลหลัก", "layers"], ["people", "ร้านและพนักงาน", "users"],
  ["reports", "รายงาน", "chart"], ["printer", "เครื่องพิมพ์", "printer"]
];
const TABS = {
  bills: [["list", "รายการบิล"], ["new", "บิลใหม่"]],
  sales: [["new", "ขายใหม่"], ["list", "บิลขาย"], ["recv", "การรับเงิน"]],
  entries: [["list", "รายการ"], ["types", "ประเภท"]],
  master: [["products", "สินค้าและราคา"], ["sellers", "ผู้ขาย"], ["buyers", "ผู้ซื้อ"], ["grades", "เกรด"], ["cats", "หมวดหมู่"], ["units", "หน่วยนับ"]],
  people: [["users", "พนักงาน"], ["roles", "สิทธิ์ตามตำแหน่ง"], ["shop", "ข้อมูลร้าน"]],
  reports: [["sum", "สรุปรับซื้อ"], ["lines", "รายการรับซื้อ"], ["sales", "ขายและกำไรขั้นต้น"], ["money", "สรุปการเงินประจำวัน"], ["stock", "สินค้าคงเหลือ"], ["master", "พิมพ์รายการข้อมูลหลัก"]]
};
const tabOf = (p) => D.tab[p] || TABS[p]?.[0][0];
const dmsg = (kind, text) => { D.msg = { kind, text }; };
function guarded(fn) {
  try { fn(); return true; }
  catch (e) { if (e instanceof Refusal) { dmsg("bad", e.message); return false; } throw e; }
}

/* ---------- shared bits ---------- */
const sName = (c) => Server.seller(c)?.name || c;
const pName = (c) => Server.product(c)?.name || c;
function payChip(b) {
  if (b.void) return `<span class="st void">ยกเลิกแล้ว</span>`;
  const p = Server.paid(b);
  return p >= b.total ? `<span class="st paid">จ่ายแล้ว</span>` : p > 0 ? `<span class="st unpaid">จ่ายบางส่วน</span>` : `<span class="st unpaid">ยังไม่จ่าย</span>`;
}
const dtabs = (page) => `<div class="dtabs" role="tablist">${TABS[page].map(([id, l]) => `<button role="tab" data-d="tab" data-v="${id}" aria-selected="${tabOf(page) === id}">${l}</button>`).join("")}</div>`;
const msgBox = () => (D.msg ? `<div class="msg ${D.msg.kind}">${ic(D.msg.kind === "bad" ? "warn" : D.msg.kind === "ok" ? "check" : "info")}<span>${esc(D.msg.text)}</span></div>` : "");
function dateRange(prefix, from, to) {
  return `<label class="f">ตั้งแต่<input type="date" data-df="${prefix}From" value="${from}"></label><label class="f">ถึง<input type="date" data-df="${prefix}To" value="${to}"></label>`;
}
const inRange = (k, from, to) => (!from || k >= from) && (!to || k <= to);
const daysAgo = (n) => dayKey(new Date(Date.now() - n * 86400000).toISOString());
D.f = { bFrom: daysAgo(6), bTo: today(), bSeller: "", rFrom: daysAgo(6), rTo: today(), rCat: "", rProd: "", rSeller: "", rStatus: "live", rGroup: "date", eFrom: daysAgo(6), eTo: today(), eType: "", sq: "", showZero: false, mq: "" };

/* ---------- pages ---------- */
function pgHome() {
  const f = Fig.day(today()); const dr = Fig.drawer();
  const recent = [...S.bills].sort((a, b) => b.serverAt.localeCompare(a.serverAt)).slice(0, 7);
  const go = [["bills", "receipt", "บิลรับซื้อ", "บิลของวันนี้ ยกเลิกบิล พิมพ์สลิป"], ["sales", "tag", "บิลขาย", "ขายให้ผู้ซื้อ รับเงิน"], ["stock", "box", "สินค้าคงเหลือ", "ยอดคงเหลือแต่ละสินค้า ปรับยอดสต็อก"], ["reports", "chart", "รายงาน", "รายงานรับซื้อ ขาย เงินประจำวัน"]];
  return `<h2>ภาพรวมวันนี้</h2><div class="sub">${thDate(iso())} · ${esc(S.shop.name)} · ตัวเลขของวันนี้จากเซิร์ฟเวอร์</div>
    <div class="kpis"><div class="kpi money"><small>รับซื้อวันนี้ (บาท)</small><b class="num">${baht(f.buy)}</b><small>${f.bills} บิล · ${qty(f.weight)} กก.</small></div>
    <div class="kpi money"><small>ขายวันนี้ (บาท)</small><b class="num">${baht(f.sell)}</b><small>กำไรขั้นต้น ${baht(f.gp)}</small></div>
    <div class="kpi"><small>ยังจ่ายไม่ครบ</small><b class="num">${Fig.unpaid().length} บิล</b><small>${baht(Fig.unpaid().reduce((a, b) => a + b.total - Server.paid(b), 0))} บาท</small></div>
    <div class="kpi"><small>เงินสดในลิ้นชัก (ตามระบบ)</small><b class="num">${baht(dr.expected)}</b><small>กะเปิด ${thTime(S.shift.openedAt)} · ตั้งต้น ${baht(dr.opening)}</small></div></div>
    <div class="split"><div><div class="bar"><b>บิลรับซื้อล่าสุด</b><span class="sp"></span><button class="btn sm" data-d="nav" data-v="bills">ดูทั้งหมด</button></div>
      <div class="tw"><table class="t"><thead><tr><th>เลขที่บิล</th><th>เวลา</th><th>ผู้ขาย</th><th class="r">ยอดเงิน</th><th>การจ่าย</th></tr></thead><tbody>
      ${recent.map((b) => `<tr class="click" data-d="openBill" data-v="${b.id}"><td class="nw ${b.void ? "strike" : ""}"><b>${b.docNo}</b></td><td class="nw">${thShort(b.serverAt)}</td><td>${esc(sName(b.seller))}</td><td class="r num ${b.void ? "strike" : ""}">${baht(b.total)}</td><td>${payChip(b)}</td></tr>`).join("")}</tbody></table></div>
      <p class="hint">บิลที่พนักงานบันทึกจากโทรศัพท์จะขึ้นที่นี่เมื่อส่งถึงเซิร์ฟเวอร์</p></div>
    <div><div class="bar"><b>ไปที่</b></div><div class="dgrid">${go.map(([p, i, t, s]) => `<button class="card" style="text-align:left;display:flex;gap:12px;align-items:center" data-d="nav" data-v="${p}"><span style="color:var(--primaryInk)">${ic(i)}</span><span><b>${t}</b><br><span class="hint">${s}</span></span></button>`).join("")}</div></div></div>`;
}

function billDetail(b) {
  if (!b) return `<div class="card hint">เลือกบิลจากตารางเพื่อดูรายละเอียด</div>`;
  const paid = Server.paid(b);
  return `<div class="card">
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><h3 style="margin:0;flex:1;font-size:17px">บิล ${b.docNo}</h3>${b.void ? `<span class="stamp">ยกเลิกแล้ว</span>` : payChip(b)}</div>
    <div class="hint" style="margin:4px 0 10px">${esc(sName(b.seller))} (${b.seller} · เกรด ${b.grade})${b.plate ? ` · ทะเบียน ${esc(b.plate)}` : ""} · บันทึกที่เครื่อง ${thDate(b.deviceAt)} ${thTime(b.deviceAt)} · เซิร์ฟเวอร์รับ ${thTime(b.serverAt)} · โดย ${esc(b.by)}</div>
    <div class="tw"><table class="t"><thead><tr><th>สินค้า</th><th class="r">รวม</th><th class="r">ภาชนะ</th><th class="r">หัก</th><th class="r">สุทธิ</th><th class="r">ราคา@</th><th class="r">รวมเงิน</th></tr></thead><tbody>
    ${b.lines.map((l) => `<tr><td>${esc(pName(l.code))}${l.reason ? `<div class="mini">หัก: ${esc(l.reason)}</div>` : ""}${l.unit != null && l.list != null && l.unit !== l.list ? `<div class="mini">ราคาตั้ง ${baht(l.list)}</div>` : ""}</td>
      <td class="r num">${qty(l.gross)}</td><td class="r num">${l.method === "piece" ? "—" : qty(l.tare)}</td><td class="r num">${l.dedG ? qty(l.dedG) : "—"}</td><td class="r num"><b>${qty(l.net)}</b> ${Server.unitShort(l.code)}</td>
      <td class="r num">${l.method === "lump" ? "เหมา" : baht(l.unit)}</td><td class="r num"><b>${baht(l.amount)}</b></td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="6">รวมทั้งบิล</td><td class="r num ${b.void ? "strike" : ""}">${baht(b.total)}</td></tr></tfoot></table></div>
    ${b.payments.length ? `<div class="hint" style="margin-top:8px">การจ่าย: ${b.payments.map((p) => `${p.method === "cash" ? "เงินสด" : "โอน"} ${baht(p.amount)} เมื่อ ${thTime(p.at)}${p.ref ? ` (${esc(p.ref)})` : ""}`).join(" · ")}</div>` : ""}
    <div class="bar">${!b.void && paid < b.total ? `<button class="btn sm pri" data-d="ov" data-v="pay">${ic("cash")}จ่ายเงินบิลนี้</button>` : ""}<button class="btn sm" data-d="ov" data-v="slip">${ic("printer")}พิมพ์สลิป</button><span class="sp"></span>${b.void ? "" : `<button class="btn sm danger" data-d="ov" data-v="void">ยกเลิกบิลนี้</button>`}</div>
    ${b.void ? `<div class="msg bad">${ic("x")}<span>ยกเลิกโดย ${esc(b.void.by)} เมื่อ ${thDate(b.void.at)} ${thTime(b.void.at)} · เหตุผล: ${esc(b.void.reason)}<br>บิลที่ยกเลิกจะยังอยู่ในประวัติพร้อมเหตุผล และเลขที่บิลจะไม่ถูกนำกลับมาใช้</span></div>` : ""}
  </div>`;
}
function pgBills() {
  const t = tabOf("bills");
  if (t === "new") return pgNewBill();
  const F = D.f;
  const rows = S.bills.filter((b) => inRange(dayKey(b.serverAt), F.bFrom, F.bTo) && (!F.bSeller || b.seller === F.bSeller)).sort((a, b) => b.serverAt.localeCompare(a.serverAt));
  const sel = S.bills.find((b) => b.id === D.sel.bill);
  return `<h2>บิลรับซื้อ</h2><div class="sub">บิลที่ยกเลิกยังอยู่ในประวัติพร้อมเหตุผล · ไม่มีการลบ</div>${dtabs("bills")}${msgBox()}
    <div class="d-form" style="margin-bottom:10px">${dateRange("b", F.bFrom, F.bTo)}<label class="f">ผู้ขาย<select data-df="bSeller"><option value="">ทุกคน</option>${S.sellers.map((s) => `<option value="${s.code}" ${F.bSeller === s.code ? "selected" : ""}>${s.code} · ${esc(s.name)}</option>`).join("")}</select></label></div>
    <div class="split"><div class="tw" style="max-height:540px"><table class="t"><thead><tr><th>เลขที่บิล</th><th>วันที่ เวลา</th><th>ผู้ขาย</th><th class="r">ยอดเงิน</th><th>การจ่าย</th></tr></thead><tbody>
      ${rows.map((b) => `<tr class="click ${D.sel.bill === b.id ? "sel" : ""}" data-d="openBill" data-v="${b.id}"><td class="nw ${b.void ? "strike" : ""}"><b>${b.docNo}</b></td><td class="nw">${thShort(b.serverAt)}</td><td>${esc(sName(b.seller))}</td><td class="r num ${b.void ? "strike" : ""}">${baht(b.total)}</td><td>${payChip(b)}</td></tr>`).join("") || `<tr><td colspan="5" class="hint">ไม่มีบิลในช่วงนี้ — ลองเปลี่ยนวันที่หรือผู้ขาย</td></tr>`}
      </tbody><tfoot><tr><td colspan="3">${rows.filter((b) => !b.void).length} บิล (ไม่นับบิลที่ยกเลิก)</td><td class="r num">${baht(rows.filter((b) => !b.void).reduce((a, b) => a + b.total, 0))}</td><td></td></tr></tfoot></table></div>
    <div>${billDetail(sel)}</div></div>`;
}
function blankNB() { return { seller: "S001", plate: S.sellers[0].plate, rows: [{ code: "CU-WIRE", gross: "", tare: "0", ded: "0", reason: "", unit: null }] }; }
function nbCalc() {
  const nb = D.newBill; const g = Server.seller(nb.seller).grade;
  return nb.rows.map((r) => { const p = Server.product(r.code); return Server.calcLine({ code: r.code, method: p.method, gross: grams(r.gross) ?? 0, tare: p.method === "piece" ? 0 : grams(r.tare || "0") ?? 0, dedMode: "kg", ded: grams(r.ded || "0") ?? 0, reason: r.reason, unit: r.unit == null || r.unit === "" ? null : satang(r.unit) }, g); });
}
function pgNewBill() {
  D.newBill = D.newBill || blankNB(); const nb = D.newBill; const s = Server.seller(nb.seller);
  const calc = nbCalc(); const total = calc.reduce((a, l) => a + l.amount, 0);
  return `<h2>บิลรับซื้อ</h2><div class="sub">บันทึกที่หน้าร้านจากคอมพิวเตอร์ · <span class="kbdh"><b>F8</b> บันทึก · <b>F9</b> บันทึกและพิมพ์สลิป</span></div>${dtabs("bills")}${msgBox()}
    <div class="d-form" style="margin-bottom:10px"><label class="f">ผู้ขาย<select data-df="nbSeller">${S.sellers.filter((x) => x.active).map((x) => `<option value="${x.code}" ${x.code === nb.seller ? "selected" : ""}>${x.code} · ${esc(x.name)} (เกรด ${x.grade})</option>`).join("")}</select></label>
    <label class="f">ทะเบียนรถ<input data-df="nbPlate" value="${esc(nb.plate)}"></label></div>
    <div class="tw"><table class="t" id="nbGrid"><thead><tr><th style="min-width:170px">สินค้า</th><th class="r">น้ำหนักรวม / จำนวน</th><th class="r">หักภาชนะ</th><th class="r">หักสิ่งเจือปน</th><th>เหตุผลที่หัก</th><th class="r">ราคา@</th><th class="r">คงเหลือ (สุทธิ)</th><th class="r">รวมเงิน</th><th></th></tr></thead><tbody>
    ${nb.rows.map((r, i) => { const c = calc[i]; const p = Server.product(r.code); return `<tr>
      <td><select class="cell" data-nb="code" data-i="${i}">${S.products.filter((x) => x.active).map((x) => `<option value="${x.code}" ${x.code === r.code ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></td>
      <td><input class="cell" data-nb="gross" data-i="${i}" value="${esc(r.gross)}" inputmode="decimal" aria-label="น้ำหนักรวม แถว ${i + 1}"></td>
      <td><input class="cell" data-nb="tare" data-i="${i}" value="${esc(r.tare)}" ${p.method === "piece" ? "disabled" : ""} inputmode="decimal" aria-label="ภาชนะ แถว ${i + 1}"></td>
      <td><input class="cell" data-nb="ded" data-i="${i}" value="${esc(r.ded)}" ${p.method === "piece" ? "disabled" : ""} inputmode="decimal" aria-label="หักสิ่งเจือปน แถว ${i + 1}"></td>
      <td><input class="cell" style="text-align:left" data-nb="reason" data-i="${i}" value="${esc(r.reason)}" aria-label="เหตุผลที่หัก แถว ${i + 1}"></td>
      <td><input class="cell" data-nb="unit" data-i="${i}" value="${esc(r.unit ?? (p.buy[s.grade] != null ? plain2(p.buy[s.grade]) : ""))}" inputmode="decimal" aria-label="ราคา แถว ${i + 1}"></td>
      <td class="r num" data-nbo="net${i}">${c.err ? "" : qty(c.net) + " " + Server.unitShort(r.code)}</td>
      <td class="r num" data-nbo="amt${i}">${c.err ? `<span class="mini" style="color:var(--error)">${c.err}</span>` : `<b>${baht(c.amount)}</b>`}</td>
      <td>${nb.rows.length > 1 ? `<button class="btn sm quiet" data-d="nbDel" data-v="${i}" aria-label="ลบแถว ${i + 1}">${ic("x")}</button>` : ""}</td></tr>`; }).join("")}
    </tbody><tfoot><tr><td colspan="7">รวมทั้งบิล · เกรด ${s.grade}</td><td class="r num" id="nbTotal">${baht(total)}</td><td></td></tr></tfoot></table></div>
    <div class="bar"><button class="btn sm" data-d="nbAdd">${ic("plus")}เพิ่มแถว</button><span class="sp"></span><button class="btn" data-d="nbSave" data-v="print">${ic("printer")}F9 บันทึกและพิมพ์สลิป</button><button class="btn pri" data-d="nbSave">F8 บันทึก</button></div>`;
}

function pgSales() {
  const t = tabOf("sales");
  if (t === "new") {
    D.newSale = D.newSale || { buyer: "C001", rows: [{ code: "FE-HEAVY", q: "", price: plain2(Server.product("FE-HEAVY").sell) }], recv: "", method: "transfer" };
    const ns = D.newSale; const rows = ns.rows.map((r) => { const p = Server.product(r.code); const q = grams(r.q) ?? 0; const pr = satang(r.price) ?? 0; return { ...r, amount: mulDiv(q, pr, 1000), cost: mulDiv(q, p.avg, 1000), q2: q }; });
    const total = rows.reduce((a, r) => a + r.amount, 0), cost = rows.reduce((a, r) => a + r.cost, 0);
    return `<h2>บิลขาย</h2><div class="sub">ราคาขายเติมให้จากราคาขาย@ ของสินค้า แก้ได้ที่บรรทัด · บันทึกแล้วตัดสต็อกทันที</div>${dtabs("sales")}${msgBox()}
      <div class="d-form"><label class="f">ผู้ซื้อ<select data-df="nsBuyer">${S.buyers.filter((b) => b.active).map((b) => `<option value="${b.code}" ${b.code === ns.buyer ? "selected" : ""}>${b.code} · ${esc(b.name)}</option>`).join("")}</select></label></div>
      <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>สินค้า</th><th class="r">คงเหลือ</th><th class="r">ปริมาณ</th><th class="r">ราคาต่อหน่วย</th><th class="r">ยอดขาย</th><th class="r">ต้นทุน</th><th></th></tr></thead><tbody>
      ${rows.map((r, i) => { const p = Server.product(r.code); return `<tr><td><select class="cell" data-ns="code" data-i="${i}">${S.products.filter((x) => x.active).map((x) => `<option value="${x.code}" ${x.code === r.code ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></td>
        <td class="r num ${p.qtyM < r.q2 ? "" : ""}">${qty(p.qtyM)} ${Server.unitShort(r.code)}</td><td><input class="cell" data-ns="q" data-i="${i}" value="${esc(r.q)}" aria-label="ปริมาณ แถว ${i + 1}"></td>
        <td><input class="cell" data-ns="price" data-i="${i}" value="${esc(r.price)}" aria-label="ราคา แถว ${i + 1}"></td><td class="r num" data-nso="amt${i}"><b>${baht(r.amount)}</b></td><td class="r num" data-nso="cost${i}">${baht(r.cost)}</td>
        <td>${ns.rows.length > 1 ? `<button class="btn sm quiet" data-d="nsDel" data-v="${i}" aria-label="ลบแถว">${ic("x")}</button>` : ""}</td></tr>`; }).join("")}
      </tbody><tfoot><tr id="nsFoot"><td colspan="4">ยอดขาย · กำไรขั้นต้นโดยประมาณ ${baht(total - cost)}</td><td class="r num">${baht(total)}</td><td class="r num">${baht(cost)}</td><td></td></tr></tfoot></table></div>
      <div class="bar"><button class="btn sm" data-d="nsAdd">${ic("plus")}เพิ่มรายการ</button></div>
      <div class="d-form"><label class="f">รับเงินแล้ว (บาท) — เว้นว่างถ้ายังไม่รับ<input data-df="nsRecv" value="${esc(ns.recv)}"></label><label class="f">รับเป็น<select data-df="nsMethod"><option value="cash" ${ns.method === "cash" ? "selected" : ""}>เงินสด</option><option value="transfer" ${ns.method === "transfer" ? "selected" : ""}>โอน</option></select></label></div>
      <div class="bar"><span class="sp"></span><button class="btn pri" data-d="nsSave">บันทึกบิลขาย</button></div>`;
  }
  if (t === "list") {
    const list = [...S.sales].sort((a, b) => b.at.localeCompare(a.at)); const sel = S.sales.find((s) => s.id === D.sel.sale);
    return `<h2>บิลขาย</h2><div class="sub">ยกเลิกบิลขายแล้ว สต็อกถูกคืนให้อัตโนมัติ</div>${dtabs("sales")}${msgBox()}
      <div class="split"><div class="tw"><table class="t"><thead><tr><th>เลขที่</th><th>วันที่</th><th>ผู้ซื้อ</th><th class="r">ยอดขาย</th><th class="r">กำไรขั้นต้น</th><th class="r">ค้างรับ</th></tr></thead><tbody>
      ${list.map((s) => { const due = s.void ? 0 : s.total - Server.received(s.id); return `<tr class="click ${D.sel.sale === s.id ? "sel" : ""}" data-d="selSale" data-v="${s.id}"><td class="nw ${s.void ? "strike" : ""}"><b>${s.docNo}</b></td><td class="nw">${thDate(s.at)}</td><td>${esc(Server.buyer(s.buyer).name)}</td><td class="r num ${s.void ? "strike" : ""}">${baht(s.total)}</td><td class="r num">${s.void ? "—" : baht(s.total - s.cost)}</td><td class="r num">${due ? baht(due) : "—"}</td></tr>`; }).join("")}</tbody></table></div>
      <div>${sel ? `<div class="card"><h3 style="margin:0 0 4px">บิลขาย ${sel.docNo} ${sel.void ? `<span class="stamp">ยกเลิกแล้ว</span>` : ""}</h3><div class="hint">${esc(Server.buyer(sel.buyer).name)} · ${thDate(sel.at)} ${thTime(sel.at)}</div>
        <div class="tw" style="margin-top:8px"><table class="t"><thead><tr><th>สินค้า</th><th class="r">ปริมาณ</th><th class="r">ราคา</th><th class="r">ยอดขาย</th><th class="r">ต้นทุน</th></tr></thead><tbody>${sel.lines.map((l) => `<tr><td>${esc(pName(l.code))}</td><td class="r num">${qty(l.q)}</td><td class="r num">${baht(l.price)}</td><td class="r num">${baht(l.amount)}</td><td class="r num">${baht(l.cost)}</td></tr>`).join("")}</tbody>
        <tfoot><tr><td colspan="3">กำไรขั้นต้น ${baht(sel.total - sel.cost)}</td><td class="r num">${baht(sel.total)}</td><td class="r num">${baht(sel.cost)}</td></tr></tfoot></table></div>
        <div class="hint" style="margin-top:6px">รับเงินแล้ว ${baht(Server.received(sel.id))} · ค้างรับ ${baht(sel.void ? 0 : sel.total - Server.received(sel.id))}</div>
        ${sel.void ? `<div class="msg bad">${ic("x")}ยกเลิกแล้ว — ${esc(sel.void.reason)}</div>` : `<div class="bar"><span class="sp"></span><button class="btn sm danger" data-d="ov" data-v="voidSale">ยกเลิกบิลขาย</button></div>`}</div>` : `<div class="card hint">เลือกบิลขายเพื่อดูรายละเอียด</div>`}</div></div>`;
  }
  D.recv = D.recv || { buyer: "C002", amount: "", method: "cash", alloc: {} };
  const R = D.recv; const open = S.sales.filter((s) => s.buyer === R.buyer && !s.void && s.total - Server.received(s.id) > 0);
  return `<h2>บิลขาย</h2><div class="sub">รับเงินจากผู้ซื้อ แล้วจัดสรรเข้าบิลที่ค้าง · ยอดที่จัดสรรรวมกันต้องไม่เกินยอดรับ และไม่เกินยอดค้างของแต่ละบิล</div>${dtabs("sales")}${msgBox()}
    <div class="d-form"><label class="f">ผู้ซื้อ<select data-df="rvBuyer">${S.buyers.map((b) => `<option value="${b.code}" ${b.code === R.buyer ? "selected" : ""}>${b.code} · ${esc(b.name)}</option>`).join("")}</select></label>
    <label class="f">จำนวนเงิน (บาท)<input data-df="rvAmount" value="${esc(R.amount)}"></label><label class="f">รับเป็น<select data-df="rvMethod"><option value="cash">เงินสด</option><option value="transfer" ${R.method === "transfer" ? "selected" : ""}>โอน</option></select></label></div>
    <div class="tw" style="margin-top:10px"><table class="t"><thead><tr><th>บิลขาย</th><th>วันที่</th><th class="r">ยอดขาย</th><th class="r">ค้างรับ</th><th class="r">จัดสรรรอบนี้</th></tr></thead><tbody>
    ${open.map((s) => `<tr><td><b>${s.docNo}</b></td><td>${thDate(s.at)}</td><td class="r num">${baht(s.total)}</td><td class="r num">${baht(s.total - Server.received(s.id))}</td><td><input class="cell" data-rv="${s.id}" value="${esc(R.alloc[s.id] || "")}" aria-label="จัดสรรให้ ${s.docNo}"></td></tr>`).join("") || `<tr><td colspan="5" class="hint">ผู้ซื้อรายนี้ไม่มีบิลค้างรับ</td></tr>`}</tbody></table></div>
    <div class="bar"><span class="hint">ยอดที่ไม่ได้จัดสรรจะเป็นเงินรับล่วงหน้าของผู้ซื้อ</span><span class="sp"></span><button class="btn pri" data-d="rvSave">บันทึกการรับเงิน</button></div>
    <div class="bar"><b>การรับเงินล่าสุด</b></div><div class="tw"><table class="t"><thead><tr><th>เลขที่</th><th>ผู้ซื้อ</th><th>วันที่</th><th>วิธี</th><th class="r">จำนวน</th></tr></thead><tbody>${[...S.receipts].reverse().slice(0, 6).map((r) => `<tr><td>${r.docNo}</td><td>${esc(Server.buyer(r.buyer).name)}</td><td>${thDate(r.at)}</td><td>${r.method === "cash" ? "เงินสด" : "โอน"}</td><td class="r num">${baht(r.amount)}</td></tr>`).join("")}</tbody></table></div>`;
}

function pgStock() {
  const q = D.f.sq.trim();
  const list = S.products.filter((p) => (D.f.showZero || p.qtyM !== 0) && (!q || p.name.includes(q) || p.code.includes(q.toUpperCase())));
  const sel = S.products.find((p) => p.code === D.sel.stock);
  return `<h2>สินค้าคงเหลือ</h2><div class="sub">ต้นทุนต่อหน่วย = ต้นทุนที่ระบบจะใช้กับการขายครั้งถัดไป: ต้นทุนเฉลี่ยของสต็อกที่มี</div>${msgBox()}
    <div class="bar"><label class="f" style="min-width:240px"><span class="sr">ค้นหาสินค้า</span><input data-df="sq" value="${esc(D.f.sq)}" placeholder="ค้นหาสินค้า — รหัสหรือชื่อ"></label>
    <label class="hint" style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-df="showZero" ${D.f.showZero ? "checked" : ""}> แสดงสินค้าที่คงเหลือ 0</label></div>
    <div class="split"><div class="tw"><table class="t"><thead><tr><th>รหัส</th><th>สินค้า</th><th class="r">ต้นทุนต่อหน่วย</th><th class="r">คงเหลือ</th><th class="r">มูลค่า</th></tr></thead><tbody>
    ${list.map((p) => `<tr class="click ${D.sel.stock === p.code ? "sel" : ""}" data-d="selStock" data-v="${p.code}"><td class="nw">${p.code}</td><td>${esc(p.name)}</td><td class="r num">${baht(p.avg)}</td><td class="r num" ${p.qtyM < 0 ? 'style="color:var(--error)"' : ""}>${qty(p.qtyM)} ${Server.unitShort(p.code)}${p.qtyM < 0 ? " · ติดลบ" : ""}</td><td class="r num">${baht(mulDiv(p.qtyM, p.avg, 1000))}</td></tr>`).join("")}</tbody>
    <tfoot><tr><td colspan="4">มูลค่าสต็อกรวม</td><td class="r num">${baht(Fig.stockValue())}</td></tr></tfoot></table></div>
    <div>${sel ? `<div class="card"><h3 style="margin:0 0 6px">${esc(sel.name)}</h3><div class="hint">คงเหลือ ${qty(sel.qtyM)} ${Server.unitShort(sel.code)} · ต้นทุน ${baht(sel.avg)} บาท/${Server.unitShort(sel.code)}</div>
      <div class="bar"><b>ปรับยอดสต็อก</b></div><div class="hint" style="margin-bottom:8px">ใส่จำนวนที่นับได้ต่างจากระบบ: บวกเมื่อเจอเพิ่ม ลบเมื่อหายหรือเสียหาย ระบบไม่แก้รายการเดิม</div>
      <div class="d-form"><label class="f">ประเภทการปรับ<select id="adjKind"><option>นับสต็อกได้ต่างจากระบบ</option><option>ของเสียหาย</option><option>ของหาย</option></select></label><label class="f">จำนวน (${Server.unitShort(sel.code)})<input id="adjQ" placeholder="เช่น -2.5"></label></div>
      <label class="f" style="margin-top:8px">เหตุผล (จำเป็น)<input id="adjWhy"></label><div class="bar"><span class="sp"></span><button class="btn pri sm" data-d="adjust">บันทึกการปรับ</button></div>
      <div class="bar"><b>ย้อนหลัง</b></div><div class="tw" style="max-height:220px"><table class="t"><thead><tr><th>วันที่ เวลา</th><th>รายการ</th><th class="r">จำนวน</th></tr></thead><tbody>
      ${S.moves.filter((m) => m.code === sel.code).slice(0, 20).map((m) => `<tr><td class="nw">${thDate(m.at)} ${thTime(m.at)}</td><td>${esc(m.ref)}</td><td class="r num" style="color:${m.q < 0 ? "var(--error)" : "var(--syncedInk)"}">${m.q > 0 ? "+" : ""}${qty(m.q)}</td></tr>`).join("") || `<tr><td colspan="3" class="hint">ยังไม่มีความเคลื่อนไหว</td></tr>`}</tbody></table></div></div>` : `<div class="card hint">เลือกสินค้าเพื่อดูความเคลื่อนไหวและปรับยอด</div>`}</div></div>`;
}

function pgEntries() {
  const t = tabOf("entries");
  if (t === "types") return `<h2>รายจ่าย-รายรับอื่น</h2><div class="sub">ประเภทไม่ถูกลบ — ปิดใช้งานแทน รายการเดิมยังแสดงชื่อประเภทนี้</div>${dtabs("entries")}${msgBox()}
    <div class="d-form"><label class="f">ชนิด<select id="etKind"><option value="expense">รายจ่าย</option><option value="income">รายรับอื่น</option></select></label><label class="f">ชื่อประเภท<input id="etName"></label><label class="f">รหัส<input id="etCode" placeholder="เว้นว่าง ระบบตั้งให้"></label></div>
    <div class="bar"><span class="sp"></span><button class="btn pri sm" data-d="addType">เพิ่มประเภท</button></div>
    <div class="tw"><table class="t"><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ชนิด</th><th>สถานะ</th><th></th></tr></thead><tbody>${S.entryTypes.map((x) => `<tr><td>${x.code}</td><td>${esc(x.name)}</td><td>${x.kind === "expense" ? "รายจ่าย" : "รายรับอื่น"}</td><td>${x.active ? `<span class="st paid">ใช้งาน</span>` : `<span class="st void">ปิดใช้งาน</span>`}</td><td class="r"><button class="btn sm" data-d="toggleType" data-v="${x.code}">${x.active ? "ปิดใช้งาน" : "เปิดใช้งานอีกครั้ง"}</button></td></tr>`).join("")}</tbody></table></div>`;
  const F = D.f; const list = S.entries.filter((e) => inRange(e.date, F.eFrom, F.eTo) && (!F.eType || e.type === F.eType));
  const sumK = (k) => list.filter((e) => !e.void && e.kind === k).reduce((a, e) => a + e.amount, 0);
  return `<h2>รายจ่าย-รายรับอื่น</h2><div class="sub">ค่าน้ำมัน ค่าแรง ค่าไฟ และรายรับอื่นนอกจากการขาย · ผู้บันทึก: ${DUSER}</div>${dtabs("entries")}${msgBox()}
    <div class="card" style="margin-bottom:12px"><b>บันทึกรายการใหม่</b><div class="d-form" style="margin-top:8px"><label class="f">วันที่ของรายการ<input type="date" id="enDate" value="${today()}"></label>
      <label class="f">ประเภท<select id="enTypeD">${S.entryTypes.filter((x) => x.active).map((x) => `<option value="${x.code}">${x.kind === "expense" ? "รายจ่าย" : "รายรับ"} · ${esc(x.name)}</option>`).join("")}</select></label>
      <label class="f">จำนวนเงิน (บาท)<input id="enAmtD"></label><label class="f">จ่าย/รับเป็น<select id="enMethodD"><option value="cash">เงินสด</option><option value="transfer">โอน</option></select></label>
      <label class="f">เอกสารอ้างอิง<input id="enRefD"></label><label class="f">หมายเหตุ<input id="enNoteD"></label></div>
      <div class="bar"><span class="hint">เงินสดอยู่ในกะที่เปิด · ${S.shift.open ? "กะเปิดอยู่" : "ไม่มีกะเปิดตอนบันทึก"}</span><span class="sp"></span><button class="btn pri sm" data-d="addEntry">บันทึก</button></div></div>
    <div class="d-form" style="margin-bottom:10px">${dateRange("e", F.eFrom, F.eTo)}<label class="f">ประเภท<select data-df="eType"><option value="">ทุกประเภท</option>${S.entryTypes.map((x) => `<option value="${x.code}" ${F.eType === x.code ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label></div>
    <div class="tw"><table class="t"><thead><tr><th>เลขที่</th><th>วันที่</th><th>ประเภท</th><th>จ่าย/รับเป็น</th><th>หมายเหตุ</th><th class="r">จำนวนเงิน</th><th></th></tr></thead><tbody>
    ${list.map((e) => `<tr><td class="nw ${e.void ? "strike" : ""}">${e.docNo}</td><td class="nw">${thDay(e.date)}</td><td>${esc(S.entryTypes.find((x) => x.code === e.type).name)}</td><td>${e.method === "cash" ? "เงินสด" : "โอน"}</td><td>${esc(e.note || "")}${e.void ? `<div class="mini" style="color:var(--error)">ยกเลิกแล้ว: ${esc(e.void.reason)}</div>` : ""}</td>
      <td class="r num ${e.void ? "strike" : ""}" style="color:${e.kind === "income" ? "var(--syncedInk)" : "inherit"}">${e.kind === "income" ? "+" : "−"}${baht(e.amount)}</td><td class="r">${e.void ? "" : `<button class="btn sm quiet" data-d="ov" data-v="voidEntry" data-x="${e.id}">ยกเลิกรายการนี้</button>`}</td></tr>`).join("") || `<tr><td colspan="7" class="hint">ไม่มีรายการในช่วงนี้</td></tr>`}</tbody>
    <tfoot><tr><td colspan="5">รายรับอื่น ${baht(sumK("income"))} · รายจ่ายอื่น ${baht(sumK("expense"))}</td><td class="r num">${baht(sumK("income") - sumK("expense"))}</td><td></td></tr></tfoot></table></div>`;
}

function pgMaster() {
  const t = tabOf("master");
  const head = `<h2>ข้อมูลหลัก</h2><div class="sub">รหัสแก้ไขไม่ได้ — ถ้าผิด ให้เพิ่มรายการใหม่แล้วปิดใช้งานรายการเดิม · ไม่มีการลบ</div>${dtabs("master")}${msgBox()}
    <div class="bar"><span class="sp"></span><button class="btn sm" data-d="ov" data-v="import">${ic("upload")}นำเข้าจาก Excel</button><button class="btn sm pri" data-d="drawer" data-v="new:${t}">${ic("plus")}เพิ่ม</button></div>`;
  if (t === "products") return head + `<div class="tw"><table class="t"><thead><tr><th>รหัสสินค้า</th><th>ชื่อสินค้า</th><th>หมวดหมู่</th><th>หน่วยนับ</th>${S.grades.map((g) => `<th class="r">เกรด ${g.code}</th>`).join("")}<th class="r">ราคาขาย@</th><th>สถานะ</th></tr></thead><tbody>
    ${S.products.map((p) => `<tr class="click" data-d="drawer" data-v="products:${p.code}"><td>${p.code}</td><td>${esc(p.name)}</td><td><span class="swatch" style="background:${Server.cat(p.cat).color}"></span>${esc(Server.cat(p.cat).name)}</td><td>${Server.unit(p.unit).name}</td>${S.grades.map((g) => `<td class="r num">${p.buy[g.code] != null ? baht(p.buy[g.code]) : `<span class="mini">ยังไม่ตั้งราคา</span>`}</td>`).join("")}<td class="r num">${baht(p.sell)}</td><td>${p.active ? `<span class="st paid">ใช้งาน</span>` : `<span class="st void">ปิดใช้งาน</span>`}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">ราคารับซื้อแยกตามเกรดผู้ขาย · ราคาใหม่ใช้กับบิลที่เปิดหลังจากนี้เท่านั้น บิลเก่าเก็บราคาที่ใช้ตอนนั้นไว้แล้ว</p>`;
  if (t === "sellers") {
    const q = D.f.mq.trim();
    const list = S.sellers.filter((s) => !q || s.name.includes(q) || s.code.includes(q.toUpperCase()) || s.phone.includes(q) || s.plate.includes(q) || (q.length === 4 && s.idno.endsWith(q)));
    return head + `<label class="f" style="max-width:420px;margin-bottom:10px"><span class="sr">ค้นหาผู้ขาย</span><input data-df="mq" value="${esc(D.f.mq)}" placeholder="ค้นหาชื่อ รหัส เบอร์โทร ทะเบียนรถ หรือเลขบัตร 4 ตัวท้าย"></label>
    <div class="tw"><table class="t"><thead><tr><th>รหัสผู้ขาย</th><th>ชื่อผู้ขาย</th><th>เกรด</th><th>เบอร์โทร</th><th>ทะเบียนรถประจำ</th><th>เลขบัตร</th><th>บัตร QR</th><th>PDPA</th></tr></thead><tbody>
    ${list.map((s) => `<tr class="click" data-d="drawer" data-v="sellers:${s.code}"><td>${s.code}</td><td>${esc(s.name)}${s.active ? "" : " (ปิดใช้งาน)"}</td><td>${s.grade}</td><td>${esc(s.phone)}</td><td>${esc(s.plate)}</td><td class="num">${s.idno ? "•••• " + s.idno.slice(-4) : "—"}</td><td>${s.card.issued ? (s.card.revoked ? `<span class="st void">ยกเลิก</span>` : `<span class="st paid">ใบที่ ${s.card.no}</span>`) : "—"}</td><td>${s.consent && s.consent.given ? `<span class="st paid">ยินยอม</span>` : `<span class="mini">ยังไม่มี</span>`}</td></tr>`).join("")}</tbody></table></div>
    <p class="hint">รายการแสดงเลขบัตรแค่ 4 ตัวท้าย · เลขเต็มและที่อยู่เห็นได้เฉพาะบัญชีที่มีสิทธิ์ดูข้อมูลส่วนบุคคล</p>`;
  }
  if (t === "buyers") return head + `<div class="tw"><table class="t"><thead><tr><th>รหัสผู้ซื้อ</th><th>ชื่อผู้ซื้อ / บริษัท</th><th>เบอร์โทร</th><th>เลขประจำตัวผู้เสียภาษี</th></tr></thead><tbody>${S.buyers.map((b) => `<tr class="click" data-d="drawer" data-v="buyers:${b.code}"><td>${b.code}</td><td>${esc(b.name)}</td><td>${esc(b.phone)}</td><td class="num">${b.taxId || "—"}</td></tr>`).join("")}</tbody></table></div>`;
  if (t === "grades") return head + `<div class="tw"><table class="t"><thead><tr><th>รหัสเกรด</th><th>ชื่อเกรด</th><th class="r">ผู้ขายในเกรดนี้</th></tr></thead><tbody>${S.grades.map((g) => `<tr class="click" data-d="drawer" data-v="grades:${g.code}"><td>${g.code}</td><td>${esc(g.name)}</td><td class="r">${S.sellers.filter((s) => s.grade === g.code).length}</td></tr>`).join("")}</tbody></table></div><p class="hint">รหัสเกรดแก้ไขไม่ได้ — ผู้ขายและราคาอ้างถึงรหัสนี้</p>`;
  if (t === "cats") return head + `<div class="tw"><table class="t"><thead><tr><th>รหัส</th><th>หมวดหมู่</th><th>สีของหมวดหมู่</th><th class="r">สินค้า</th></tr></thead><tbody>${S.cats.map((c) => `<tr class="click" data-d="drawer" data-v="cats:${c.code}"><td>${c.code}</td><td>${esc(c.name)}</td><td><span class="swatch" style="background:${c.color}"></span>${c.color}</td><td class="r">${S.products.filter((p) => p.cat === c.code).length}</td></tr>`).join("")}</tbody></table></div>`;
  return head + `<div class="tw"><table class="t"><thead><tr><th>รหัส</th><th>ชื่อหน่วยนับ</th><th>ตัวย่อ</th></tr></thead><tbody>${S.units.map((u) => `<tr class="click" data-d="drawer" data-v="units:${u.code}"><td>${u.code}</td><td>${esc(u.name)}</td><td>${esc(u.short)}</td></tr>`).join("")}</tbody></table></div><p class="hint">รหัสหน่วยซ้ำไม่ได้</p>`;
}
function drawerHtml() {
  const [kind, id] = D.drawer.split(":"); const isNew = kind === "new";
  const k = isNew ? id : kind; const close = `<button class="btn sm quiet" data-d="drawerClose" aria-label="ปิด">${ic("x")}</button>`;
  const actions = (extra = "") => `<div class="bar"><span class="sp"></span>${extra}<button class="btn pri sm" data-d="saveMaster" data-v="${k}:${isNew ? "" : id}">บันทึก</button></div>`;
  if (k === "products") {
    const p = isNew ? { code: "", name: "", cat: "CU", unit: "KG", method: "weight", buy: {}, sell: 0, active: true } : Server.product(id);
    return `<div class="bar"><h3 style="margin:0">${isNew ? "เพิ่มสินค้า" : esc(p.name)}</h3><span class="sp"></span>${close}</div>${msgBox()}
      <div class="d-form"><label class="f">รหัสสินค้า<input id="mCode" value="${esc(p.code)}" ${isNew ? "" : "readonly"}></label><label class="f">ชื่อสินค้า<input id="mName" value="${esc(p.name)}"></label>
      <label class="f">หมวดหมู่<select id="mCat">${S.cats.map((c) => `<option value="${c.code}" ${c.code === p.cat ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="f">หน่วยนับ<select id="mUnit">${S.units.map((u) => `<option value="${u.code}" ${u.code === p.unit ? "selected" : ""}>${esc(u.name)}</option>`).join("")}</select></label></div>
      <div class="bar"><b>ราคารับซื้อต่อ${Server.unit(p.unit).name}</b></div>
      <div class="d-form">${S.grades.map((g) => `<label class="f">เกรด ${esc(g.name)}<input data-mprice="${g.code}" value="${p.buy[g.code] != null ? plain2(p.buy[g.code]) : ""}"></label>`).join("")}</div>
      <div class="msg info" style="margin-top:10px">${ic("info")}<span>ราคาขาย@ ${p.sell ? baht(p.sell) : "—"} — ระบบเก็บไว้และเติมให้อัตโนมัติตอนบันทึกบิลขาย แก้ได้ที่บรรทัดบิลขาย (หน้าตั้งราคาขายกำลังทำ)</span></div>
      ${actions(isNew ? "" : `<button class="btn sm" data-d="toggleActive" data-v="products:${p.code}">${p.active ? "ปิดใช้งาน" : "เปิดใช้งานอีกครั้ง"}</button>`)}`;
  }
  if (k === "sellers") {
    const s = isNew ? { code: "", name: "", grade: "C", phone: "", plate: "", idno: "", addr: "", consent: null, photo: false, card: { issued: false, no: 0, revoked: false }, active: true } : Server.seller(id);
    const full = D.showId === s.code;
    return `<div class="bar"><h3 style="margin:0">${isNew ? "เพิ่มผู้ขาย" : esc(s.name)}</h3><span class="sp"></span>${close}</div>${msgBox()}
      <div class="d-form"><label class="f">รหัสผู้ขาย<input id="mCode" value="${esc(s.code)}" readonly placeholder="ระบบออกให้"></label><label class="f">ชื่อผู้ขาย<input id="mName" value="${esc(s.name)}"></label>
      <label class="f">เบอร์โทร<input id="mPhone" value="${esc(s.phone)}"></label><label class="f">ทะเบียนรถประจำ<input id="mPlate" value="${esc(s.plate)}"></label>
      <label class="f">เกรด<select id="mGrade">${S.grades.map((g) => `<option value="${g.code}" ${g.code === s.grade ? "selected" : ""}>${esc(g.name)}</option>`).join("")}</select></label>
      <label class="f">เลขบัตรประชาชน / เลขผู้เสียภาษี<input id="mId" value="${esc(full || isNew ? s.idno : s.idno ? "•••••••••" + s.idno.slice(-4) : "")}" ${full || isNew ? "" : "readonly"}></label></div>
      ${!isNew && s.idno && !full ? `<button class="btn sm quiet" data-d="showId" data-v="${s.code}">${ic("eye")}แสดงเลขเต็ม (สิทธิ์ดูข้อมูลส่วนบุคคล)</button>` : ""}
      <label class="f" style="margin-top:8px">ที่อยู่<input id="mAddr" value="${esc(full || isNew ? s.addr : s.addr ? "••••••" : "")}" ${full || isNew ? "" : "readonly"}></label>
      ${actions()}
      ${isNew ? "" : `<div class="card" style="margin-top:6px"><b>ความยินยอม (PDPA)</b><div class="hint">${s.consent && s.consent.given ? `ให้เมื่อ ${thDate(s.consent.at)} · ช่องทาง: หน้าร้าน · เรื่อง: ถ่ายรูปและเก็บข้อมูลผู้ขาย` : s.consent && s.consent.withdrawn ? `ถอนแล้ว ${thDate(s.consent.withdrawnAt)}` : "ยังไม่มีการบันทึกความยินยอม"}</div>
        <div class="bar">${s.consent && s.consent.given ? `<button class="btn sm" data-d="consent" data-v="${s.code}:withdraw">ถอนความยินยอม</button>` : `<button class="btn sm pri" data-d="consent" data-v="${s.code}:give">บันทึกความยินยอม</button>`}</div></div>
      <div class="card" style="margin-top:10px"><b>รูปถ่ายผู้ขาย</b>${s.consent && s.consent.given ? (s.photo ? `<div style="display:flex;gap:12px;align-items:center;margin-top:8px"><div style="width:84px;height:84px;border-radius:12px;background:var(--sunk);display:grid;place-items:center;color:var(--muted)">${ic("user")}</div><span class="hint">รูปตัวอย่าง · ลบได้พร้อมเหตุผล</span><span class="sp"></span><button class="btn sm" data-d="photo" data-v="${s.code}:del">ลบรูปนี้</button></div>` : `<div class="bar"><button class="btn sm" data-d="photo" data-v="${s.code}:add">${ic("camera")}เพิ่มรูป</button></div>`) : `<div class="hint">ต้องบันทึกความยินยอมก่อน จึงถ่ายหรือเก็บรูปได้</div>`}</div>
      <div class="card" style="margin-top:10px"><b>บัตรคิวอาร์ของผู้ขาย</b><div class="hint">ยื่นบัตรนี้ให้พนักงานสแกนตอนขายของ</div>
        ${s.card.issued && !s.card.revoked ? `<div style="display:flex;gap:14px;align-items:center;margin-top:8px">${qrSvg("seller:" + s.code + ":" + s.card.no, 96, "คิวอาร์ของผู้ขาย " + s.name)}<div><b>${esc(s.name)}</b><div class="hint">${s.code} · ใบที่ ${s.card.no}</div></div></div>
          <div class="bar"><button class="btn sm" data-d="card" data-v="${s.code}:print">${ic("printer")}พิมพ์บัตร</button><button class="btn sm" data-d="card" data-v="${s.code}:reissue">ออกบัตรใหม่ (ยกเลิกใบเดิม)</button><button class="btn sm danger" data-d="card" data-v="${s.code}:revoke">ยกเลิกบัตร</button></div>`
          : `<div class="bar"><span class="hint">${s.card.revoked ? "บัตรใบเดิมถูกยกเลิกแล้ว — สแกนไม่ได้อีก" : "ยังไม่มีบัตร"}</span><span class="sp"></span><button class="btn sm pri" data-d="card" data-v="${s.code}:issue">${ic("qr")}ออกบัตร</button></div>`}</div>
      <div class="bar"><span class="sp"></span><button class="btn sm" data-d="toggleActive" data-v="sellers:${s.code}">${s.active ? "ปิดใช้งาน" : "เปิดใช้งานอีกครั้ง"}</button></div>`}`;
  }
  if (k === "buyers") {
    const b = isNew ? { code: "", name: "", phone: "", taxId: "", addr: "" } : Server.buyer(id);
    return `<div class="bar"><h3 style="margin:0">${isNew ? "เพิ่มผู้ซื้อ" : esc(b.name)}</h3><span class="sp"></span>${close}</div>${msgBox()}
      <div class="d-form"><label class="f">รหัสผู้ซื้อ<input id="mCode" value="${esc(b.code)}" ${isNew ? "" : "readonly"} placeholder="เว้นว่าง ระบบตั้งให้"></label><label class="f">ชื่อผู้ซื้อ / บริษัท<input id="mName" value="${esc(b.name)}"></label><label class="f">เบอร์โทร<input id="mPhone" value="${esc(b.phone)}"></label>
      <label class="f">เลขประจำตัวผู้เสียภาษี (ถ้ามี)<input id="mTax" value="${esc(b.taxId)}"></label></div><div class="hint" style="margin-top:4px">ตัวเลข 13 หลัก สำหรับออกใบกำกับภาษี — ไม่เก็บเลขบัตรประชาชน</div>
      <label class="f" style="margin-top:8px">ที่อยู่<input id="mAddr" value="${esc(b.addr)}"></label>${actions()}`;
  }
  if (k === "grades" || k === "cats" || k === "units") {
    const o = isNew ? {} : (k === "grades" ? S.grades : k === "cats" ? S.cats : S.units).find((x) => x.code === id);
    const colors = ["#B8592A", "#595E66", "#7C8796", "#A27B3B", "#2E7D5B", "#5B4B8A", "#2F6F9F", "#B42318"];
    return `<div class="bar"><h3 style="margin:0">${isNew ? "เพิ่ม" : "แก้ไข"}${k === "grades" ? "เกรด" : k === "cats" ? "หมวดหมู่" : "หน่วยนับ"}</h3><span class="sp"></span>${close}</div>${msgBox()}
      <div class="d-form"><label class="f">รหัส<input id="mCode" value="${esc(o.code || "")}" ${isNew ? "" : "readonly"}></label><label class="f">ชื่อ<input id="mName" value="${esc(o.name || "")}"></label>${k === "units" ? `<label class="f">ตัวย่อ<input id="mShort" value="${esc(o.short || "")}"></label>` : ""}</div>
      ${k === "cats" ? `<div class="bar" role="radiogroup" aria-label="สีของหมวดหมู่">${colors.map((c) => `<button class="btn sm" role="radio" aria-checked="${(o.color || colors[0]) === c}" aria-label="สี ${c}" data-d="pickColor" data-v="${c}" style="${(D.pickColor || o.color || colors[0]) === c ? "outline:2px solid var(--ink)" : ""}"><span class="swatch" style="background:${c};margin:0"></span></button>`).join("")}</div>` : ""}${actions()}`;
  }
  return "";
}

function pgPeople() {
  const t = tabOf("people");
  if (t === "roles") {
    const draft = D.permDraft || (D.permDraft = JSON.parse(JSON.stringify(S.perms)));
    return `<h2>ร้านและพนักงาน</h2><div class="sub">ติ๊กสิทธิ์ที่แต่ละตำแหน่งทำได้ ทุกบัญชีในตำแหน่งนั้นได้สิทธิ์เดียวกันทันทีที่บันทึก สิทธิ์ของเจ้าของร้านแก้ไขไม่ได้</div>${dtabs("people")}${msgBox()}
      <div class="tw"><table class="t perm"><thead><tr><th>สิทธิ์</th>${ROLES.map((r) => `<th style="text-align:center">${r.name}</th>`).join("")}</tr></thead><tbody>
      ${PERMS.map(([k, l]) => `<tr><td>${l}</td>${ROLES.map((r) => `<td><input type="checkbox" data-perm="${r.code}|${k}" ${r.code === "owner" || draft[r.code]?.[k] ? "checked" : ""} ${r.code === "owner" ? "disabled" : ""} aria-label="${l} — ${r.name}"></td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <div class="bar"><span class="hint">ลองปิด “แก้ราคารับซื้อ” ของพนักงานหน้าลาน แล้วดูหน้า “ราคารับซื้อ” บนมือถือ</span><span class="sp"></span><button class="btn pri" data-d="savePerms">บันทึกสิทธิ์</button></div>`;
  }
  if (t === "shop") return `<h2>ร้านและพนักงาน</h2><div class="sub">ข้อมูลนี้พิมพ์บนสลิปและหัวรายงาน</div>${dtabs("people")}${msgBox()}
    <div class="card" style="max-width:640px"><div class="d-form"><label class="f">ชื่อร้าน<input value="${esc(S.shop.name)}" readonly></label><label class="f">รหัสร้าน<input value="${S.shop.code}" readonly></label></div>
    <div class="hint" style="margin:4px 0 8px">ชื่อร้านพิมพ์อยู่บนสลิปทุกใบ จึงเปลี่ยนได้ผ่านผู้ให้บริการเท่านั้น</div>
    <label class="f">ที่อยู่ (พิมพ์บนสลิป)<input id="shAddr" value="${esc(S.shop.addr)}"></label><label class="f" style="margin-top:8px">เบอร์โทร (พิมพ์บนสลิป)<input id="shPhone" value="${esc(S.shop.phone)}"></label>
    <div class="bar"><span class="sp"></span><button class="btn pri sm" data-d="saveShop">บันทึก</button></div></div>`;
  return `<h2>ร้านและพนักงาน</h2><div class="sub">ไม่มีการลบบัญชี — ใช้ “ปิดใช้งานบัญชี” แทน เข้าระบบไม่ได้อีก แต่ประวัติยังอยู่</div>${dtabs("people")}${msgBox()}
    <div class="bar"><span class="sp"></span><button class="btn sm pri" data-d="drawer" data-v="new:users">${ic("plus")}เพิ่มบัญชี</button></div>
    <div class="tw"><table class="t"><thead><tr><th>ชื่อผู้ใช้</th><th>ชื่อ-นามสกุล</th><th>ตำแหน่ง</th><th>รหัสพนักงาน</th><th>บัตรเข้าใช้งาน</th><th>สถานะ</th></tr></thead><tbody>
    ${S.users.map((u) => `<tr class="click" data-d="drawer" data-v="users:${u.u}"><td>${u.u}</td><td>${esc(u.name)}</td><td>${ROLES.find((r) => r.code === u.role).name}</td><td>${u.emp}</td><td>${u.card.issued && !u.card.revoked ? `<span class="st paid">มีบัตร${u.card.pin ? " · ตั้ง PIN แล้ว" : ""}</span>` : "—"}</td><td>${u.active ? `<span class="st paid">ใช้งาน</span>` : `<span class="st void">ปิดใช้งาน</span>`}</td></tr>`).join("")}</tbody></table></div>`;
}
function userDrawer() {
  const [kind, id] = D.drawer.split(":"); const isNew = kind === "new";
  const u = isNew ? { u: "", name: "", role: "staff", emp: "", phone: "", addr1: "", addr2: "", note: "", active: true, card: { issued: false, pin: false, revoked: false } } : S.users.find((x) => x.u === id);
  const close = `<button class="btn sm quiet" data-d="drawerClose" aria-label="ปิด">${ic("x")}</button>`;
  return `<div class="bar"><h3 style="margin:0">${isNew ? "เพิ่มบัญชีพนักงาน" : "ข้อมูลพนักงาน"}</h3><span class="sp"></span>${close}</div>${msgBox()}
    <div class="d-form"><label class="f">ชื่อผู้ใช้ (ใช้เข้าสู่ระบบ)<input id="uU" value="${esc(u.u)}" ${isNew ? "" : "readonly"}></label><label class="f">ชื่อ-นามสกุล<input id="uName" value="${esc(u.name)}"></label>
    <label class="f">ตำแหน่ง<select id="uRole" ${u.role === "owner" ? "disabled" : ""}>${ROLES.map((r) => `<option value="${r.code}" ${r.code === u.role ? "selected" : ""} ${r.code === "owner" && u.role !== "owner" ? "disabled" : ""}>${r.name}</option>`).join("")}</select></label>
    <label class="f">รหัสพนักงาน<input id="uEmp" value="${esc(u.emp)}"></label>
    ${isNew ? `<label class="f">รหัสผ่านแรก<input id="uPw" type="password" value=""></label>` : ""}
    <label class="f">เบอร์โทร<input id="uPhone" value="${esc(u.phone)}"></label><label class="f">ที่อยู่ บรรทัด 1<input id="uA1" value="${esc(u.addr1)}"></label><label class="f">ที่อยู่ บรรทัด 2<input id="uA2" value="${esc(u.addr2)}"></label><label class="f">หมายเหตุ<input id="uNote" value="${esc(u.note)}"></label></div>
    ${isNew ? `<div class="hint">แจ้งรหัสนี้กับพนักงานโดยตรง เขาเปลี่ยนเองได้ภายหลัง</div>` : ""}
    <div class="bar"><span class="sp"></span><button class="btn pri sm" data-d="saveUser" data-v="${isNew ? "" : u.u}">บันทึกข้อมูลพนักงาน</button></div>
    ${isNew ? "" : `<div class="card"><b>บัตรเข้าใช้งานของพนักงาน</b><div class="hint">สแกนบัตรที่มือถือแล้วต้องใส่ PIN ของตัวเองอีกชั้น — บัตรใบเดียวเข้าระบบไม่ได้</div>
      ${u.card.issued && !u.card.revoked ? `<div style="display:flex;gap:14px;align-items:center;margin-top:8px">${qrSvg("staff:" + u.u, 96, "คิวอาร์บัตรเข้าใช้งาน")}<div><b>${esc(u.name)}</b><div class="hint">${u.emp} · สแกนที่มือถือแล้วใส่ PIN</div><div class="hint">${u.card.pin ? "ตั้ง PIN แล้ว" : "ยังไม่ได้ตั้ง PIN"}</div></div></div>
        <div class="d-form" style="margin-top:8px"><label class="f">${u.card.pin ? "ตั้ง PIN ใหม่ (ตัวเลข 4-6 หลัก)" : "ตั้ง PIN (ตัวเลข 4-6 หลัก)"}<input id="uPin" inputmode="numeric" type="password"></label></div>
        <div class="bar"><button class="btn sm" data-d="pin" data-v="${u.u}">บันทึก PIN</button><button class="btn sm" data-d="ucard" data-v="${u.u}:print">${ic("printer")}พิมพ์บัตร</button><span class="sp"></span><button class="btn sm danger" data-d="ucard" data-v="${u.u}:revoke">ยกเลิกบัตร</button></div>`
        : `<div class="bar"><span class="hint">${u.card.revoked ? "บัตรนี้จะสแกนเข้าใช้งานไม่ได้อีก" : "ยังไม่มีบัตร"}</span><span class="sp"></span><button class="btn sm pri" data-d="ucard" data-v="${u.u}:issue">${ic("qr")}ออกบัตร</button></div>`}</div>
      <div class="card" style="margin-top:10px"><b>รหัสผ่าน</b><div class="d-form" style="margin-top:6px"><label class="f">ตั้งรหัสผ่านใหม่ให้บัญชีนี้<input id="uNewPw" type="password"></label></div><div class="bar"><span class="sp"></span><button class="btn sm" data-d="resetPw" data-v="${u.u}">ตั้งรหัสผ่านใหม่</button></div></div>
      ${u.role !== "owner" ? `<div class="bar"><span class="sp"></span><button class="btn sm ${u.active ? "danger" : ""}" data-d="userActive" data-v="${u.u}">${u.active ? "ปิดใช้งานบัญชี" : "เปิดใช้งานบัญชีอีกครั้ง"}</button></div>` : ""}`}`;
}

/* ---------- reports ---------- */
function purchaseLines(F, opts = {}) {
  const rows = [];
  for (const b of S.bills) {
    const k = dayKey(b.serverAt);
    if (!inRange(k, F.rFrom, F.rTo)) continue;
    if (F.rStatus === "live" && b.void) continue; if (F.rStatus === "void" && !b.void) continue;
    if (F.rSeller && b.seller !== F.rSeller) continue;
    for (const l of b.lines) {
      const p = Server.product(l.code);
      if (!opts.ignoreCat && F.rCat && p.cat !== F.rCat) continue; if (F.rProd && l.code !== F.rProd) continue;
      rows.push({ b, l, p, day: k });
    }
  }
  return rows;
}
function groupRows(rows, by) {
  const key = { date: (r) => r.day, product: (r) => r.l.code, seller: (r) => r.b.seller, staff: (r) => r.b.by, bill: (r) => r.b.docNo }[by];
  const label = { date: (k) => thDay(k), product: (k) => pName(k), seller: (k) => `${k} · ${sName(k)}`, staff: (k) => k, bill: (k) => k }[by];
  const m = new Map();
  for (const r of rows) { const k = key(r); const g = m.get(k) || { k, bills: new Set(), weight: 0, amount: 0 }; g.bills.add(r.b.id); if (r.l.method !== "piece") g.weight += r.l.net; g.amount += r.l.amount; m.set(k, g); }
  return [...m.values()].sort((a, b) => (by === "date" ? b.k.localeCompare(a.k) : b.amount - a.amount)).map((g) => ({ label: label(g.k), bills: g.bills.size, weight: g.weight, amount: g.amount }));
}
function reportModel() {
  const t = tabOf("reports"); const F = D.f;
  if (t === "sum") {
    const g = groupRows(purchaseLines(F), F.rGroup);
    return { title: "สรุปรับซื้อ", head: [{ GROUP: "จัดกลุ่ม" }[0] || { date: "วันที่", product: "สินค้า", seller: "ผู้ขาย", staff: "พนักงาน", bill: "เลขที่บิล" }[F.rGroup], "บิล", "น้ำหนัก (กก.)", "ยอดเงิน (บาท)"], num: [false, true, true, true],
      rows: g.map((x) => [x.label, String(x.bills), qty(x.weight), baht(x.amount)]), foot: ["รวม", String(g.reduce((a, x) => a + x.bills, 0)), qty(g.reduce((a, x) => a + x.weight, 0)), baht(g.reduce((a, x) => a + x.amount, 0))] };
  }
  if (t === "lines") {
    const r = purchaseLines(F).sort((a, b) => b.b.serverAt.localeCompare(a.b.serverAt));
    return { title: "รายการรับซื้อ", head: ["เลขที่บิล", "วันที่", "ผู้ขาย", "สินค้า", "สุทธิ", "ราคา@", "รวมเงิน"], num: [false, false, false, false, true, true, true],
      rows: r.map((x) => [x.b.docNo + (x.b.void ? " (ยกเลิก)" : ""), thDay(x.day), sName(x.b.seller), x.p.name, qty(x.l.net) + " " + Server.unitShort(x.l.code), x.l.method === "lump" ? "เหมา" : baht(x.l.unit), baht(x.l.amount)]), foot: ["รวม", "", "", "", "", "", baht(r.reduce((a, x) => a + x.l.amount, 0))] };
  }
  if (t === "sales") {
    const r = S.sales.filter((s) => !s.void && inRange(dayKey(s.at), F.rFrom, F.rTo));
    return { title: "ขายและกำไรขั้นต้น", head: ["เลขที่", "วันที่", "ผู้ซื้อ", "ยอดขาย", "ต้นทุน", "กำไรขั้นต้น"], num: [false, false, false, true, true, true],
      rows: r.map((s) => [s.docNo, thDate(s.at), Server.buyer(s.buyer).name, baht(s.total), baht(s.cost), baht(s.total - s.cost)]), foot: ["รวม", "", "", baht(r.reduce((a, s) => a + s.total, 0)), baht(r.reduce((a, s) => a + s.cost, 0)), baht(r.reduce((a, s) => a + s.total - s.cost, 0))] };
  }
  if (t === "money") {
    const days = []; for (let d = new Date(F.rTo + "T12:00:00"); dayKey(d.toISOString()) >= F.rFrom; d = new Date(d.getTime() - 86400000)) days.push(dayKey(d.toISOString()));
    const fs = days.map((k) => [k, Fig.day(k)]);
    const sum = (x) => fs.reduce((a, [, f]) => a + f[x], 0);
    return { title: "สรุปการเงินประจำวัน", head: ["วันที่", "ยอดขาย", "ยอดรับซื้อ", "กำไรขั้นต้น", "รายรับอื่น", "รายจ่ายอื่น", "เงินเข้าหักเงินออก", "ผลจากรายการที่บันทึก"], num: [false, true, true, true, true, true, true, true],
      rows: fs.map(([k, f]) => [thDay(k), baht(f.sell), baht(f.buy), baht(f.gp), baht(f.inc), baht(f.exp), baht(f.cashNet), baht(f.result)]), foot: ["รวม", baht(sum("sell")), baht(sum("buy")), baht(sum("gp")), baht(sum("inc")), baht(sum("exp")), baht(sum("cashNet")), baht(sum("result"))] };
  }
  if (t === "stock") return { title: "สินค้าคงเหลือ", head: ["รหัส", "สินค้า", "ต้นทุนต่อหน่วย", "คงเหลือ", "มูลค่า"], num: [false, false, true, true, true],
    rows: S.products.map((p) => [p.code, p.name, baht(p.avg), qty(p.qtyM) + " " + Server.unitShort(p.code), baht(mulDiv(p.qtyM, p.avg, 1000))]), foot: ["มูลค่าสต็อกรวม", "", "", "", baht(Fig.stockValue())] };
  const which = D.f.mList || "products";
  const L = {
    products: { title: "สินค้าและราคา", head: ["รหัส", "สินค้า", "หมวดหมู่", "หน่วย", ...S.grades.map((g) => "เกรด " + g.code)], rows: S.products.map((p) => [p.code, p.name, Server.cat(p.cat).name, Server.unit(p.unit).name, ...S.grades.map((g) => (p.buy[g.code] != null ? baht(p.buy[g.code]) : "—"))]) },
    sellers: { title: "ผู้ขาย", head: ["รหัส", "ชื่อ", "เกรด", "เบอร์โทร", "ทะเบียนรถ"], rows: S.sellers.map((s) => [s.code, s.name, s.grade, s.phone, s.plate]) },
    buyers: { title: "ผู้ซื้อ", head: ["รหัส", "ชื่อ", "เบอร์โทร", "เลขผู้เสียภาษี"], rows: S.buyers.map((b) => [b.code, b.name, b.phone, b.taxId || "—"]) },
    grades: { title: "เกรด", head: ["รหัส", "ชื่อเกรด"], rows: S.grades.map((g) => [g.code, g.name]) },
    cats: { title: "หมวดหมู่", head: ["รหัส", "หมวดหมู่"], rows: S.cats.map((c) => [c.code, c.name]) },
    units: { title: "หน่วยนับ", head: ["รหัส", "หน่วยนับ"], rows: S.units.map((u) => [u.code, u.name]) }
  }[which];
  return { ...L, title: "รายการข้อมูลหลัก — " + L.title, num: L.head.map((_, i) => which === "products" && i >= 4) };
}
function pgReports() {
  const t = tabOf("reports"); const F = D.f; const M = reportModel();
  const filters = t === "sum" || t === "lines"
    ? `<div class="d-form">${dateRange("r", F.rFrom, F.rTo)}<label class="f">หมวดหมู่<select data-df="rCat"><option value="">ทุกหมวด</option>${S.cats.map((c) => `<option value="${c.code}" ${F.rCat === c.code ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="f">สินค้า<select data-df="rProd"><option value="">ทุกสินค้า</option>${S.products.map((p) => `<option value="${p.code}" ${F.rProd === p.code ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <label class="f">ผู้ขาย<select data-df="rSeller"><option value="">ทุกราย</option>${S.sellers.map((s) => `<option value="${s.code}" ${F.rSeller === s.code ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
      <label class="f">สถานะบิล<select data-df="rStatus"><option value="live" ${F.rStatus === "live" ? "selected" : ""}>บิลปกติ</option><option value="void" ${F.rStatus === "void" ? "selected" : ""}>บิลที่ยกเลิก</option><option value="all" ${F.rStatus === "all" ? "selected" : ""}>ทั้งหมด</option></select></label></div>
      ${t === "sum" ? `<div class="bar" role="group" aria-label="จัดกลุ่มตาม"><span class="hint">จัดกลุ่มตาม</span>${[["date", "ตามวันที่"], ["product", "ตามสินค้า"], ["seller", "ตามผู้ขาย"], ["staff", "ตามพนักงาน"], ["bill", "ตามเลขที่บิล"]].map(([g, l]) => `<button class="fpill" data-d="group" data-v="${g}" aria-pressed="${F.rGroup === g}">${l}</button>`).join("")}</div>` : ""}`
    : t === "master" ? `<div class="bar" role="group" aria-label="รายการที่จะพิมพ์"><span class="hint">รายการที่จะพิมพ์</span>${[["products", "สินค้าและราคา"], ["sellers", "ผู้ขาย"], ["buyers", "ผู้ซื้อ"], ["grades", "เกรด"], ["cats", "หมวดหมู่"], ["units", "หน่วยนับ"]].map(([g, l]) => `<button class="fpill" data-d="mList" data-v="${g}" aria-pressed="${(F.mList || "products") === g}">${l}</button>`).join("")}</div>`
    : t === "stock" ? "" : `<div class="d-form">${dateRange("r", F.rFrom, F.rTo)}</div>`;
  const filtered = !!(F.rCat || F.rProd || F.rSeller);
  return `<h2>รายงาน</h2><div class="sub">หัวกระดาษเป็นชื่อร้าน · ส่งออก Excel หรือพิมพ์ / บันทึกเป็น PDF ได้ทุกรายงาน</div>${dtabs("reports")}${msgBox()}${filters}
    <div class="bar"><b>${esc(M.title)}</b><span class="sp"></span><button class="btn sm" data-d="print">${ic("printer")}พิมพ์</button><button class="btn sm" data-d="print">${ic("file")}บันทึกเป็น PDF</button><button class="btn sm" data-d="xls">${ic("download")}ส่งออก Excel</button>
      ${t === "sum" ? `<button class="btn sm pri" data-d="xlsCat" ${filtered ? "disabled" : ""}>${ic("download")}ส่งออก Excel แยกหมวด</button>` : ""}</div>
    ${t === "sum" && filtered ? `<div class="hint" style="text-align:right">ล้างตัวกรองก่อน — ไฟล์แยกหมวดคือบิลทั้งช่วงวันที่</div>` : ""}
    <div class="tw"><table class="t"><thead><tr>${M.head.map((h, i) => `<th class="${M.num[i] ? "r" : ""}">${esc(h)}</th>`).join("")}</tr></thead><tbody>
    ${M.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${M.num[i] ? "r num" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${M.head.length}" class="hint">ไม่มีข้อมูลในช่วงนี้</td></tr>`}</tbody>
    ${M.foot ? `<tfoot><tr>${M.foot.map((c, i) => `<td class="${M.num[i] ? "r num" : ""}">${esc(c)}</td>`).join("")}</tr></tfoot>` : ""}</table></div>
    ${t === "money" ? `<div class="msg info">${ic("info")}<span>แสดงสองตัวเลขคู่กัน ไม่ใช่ “กำไรสุทธิ” ช่องเดียว: <b>เงินเข้าหักเงินออก</b> คือเงินที่รับจริงลบเงินที่จ่ายจริง และ <b>ผลจากรายการที่บันทึก</b> คือกำไรขั้นต้น + รายรับอื่น − รายจ่ายอื่น — ค่าใช้จ่ายที่ไม่ได้บันทึกไม่ถูกหัก</span></div>` : ""}`;
}
function xmlSheet(name, head, rows) {
  const cell = (v) => `<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
  return `<Worksheet ss:Name="${esc(name.slice(0, 30))}"><Table><Row>${head.map(cell).join("")}</Row>${rows.map((r) => `<Row>${r.map(cell).join("")}</Row>`).join("")}</Table></Worksheet>`;
}
function downloadXls(filename, sheets) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${sheets.join("")}</Workbook>`;
  const url = URL.createObjectURL(new Blob([xml], { type: "application/vnd.ms-excel" }));
  const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function printReport(M) {
  $("#printArea").innerHTML = `<h2>${esc(S.shop.name)}</h2><div>${esc(S.shop.addr)} · ${esc(S.shop.phone)}</div><h3>${esc(M.title)}</h3><div>พิมพ์เมื่อ ${thDate(iso())} ${thTime(iso())}</div>
    <table><thead><tr>${M.head.map((h, i) => `<th class="${M.num[i] ? "r" : ""}">${esc(h)}</th>`).join("")}</tr></thead><tbody>${M.rows.map((r) => `<tr>${r.map((c, i) => `<td class="${M.num[i] ? "r" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>${M.foot ? `<tfoot><tr>${M.foot.map((c) => `<td>${esc(c)}</td>`).join("")}</tr></tfoot>` : ""}</table>`;
  window.print();
}

function pgPrinter() {
  const p = D.printerDraft || (D.printerDraft = { ...S.printer });
  return `<h2>เครื่องพิมพ์</h2><div class="sub">สลิป thermal ESC/POS ขนาด 58 หรือ 80 มม.</div>${msgBox()}
    <div class="split"><div class="card"><div class="d-form"><label class="f">ขนาดกระดาษ<select id="prPaper"><option value="58" ${p.paper == 58 ? "selected" : ""}>58 มม.</option><option value="80" ${p.paper == 80 ? "selected" : ""}>80 มม.</option></select></label>
      <label class="f">เลือกวิธีต่อเครื่องพิมพ์<select id="prVia" data-df="prVia"><option value="net" ${p.via === "net" ? "selected" : ""}>เครือข่าย (LAN / Wi-Fi)</option><option value="usb" ${p.via === "usb" ? "selected" : ""}>USB ที่แชร์ใน Windows</option></select></label></div>
      ${p.via === "net" ? `<div class="d-form" style="margin-top:8px"><label class="f">ที่อยู่เครื่องพิมพ์<input id="prHost" value="${esc(p.host)}"></label><label class="f">พอร์ต<input id="prPort" value="${esc(p.port)}"></label></div>`
        : `<label class="f" style="margin-top:8px">ชื่อเครื่องพิมพ์ที่แชร์<input id="prShare" value="${esc(p.share)}" placeholder="\\\\ชื่อเครื่อง\\XP58"></label>`}
      <label class="f" style="margin-top:8px">หน้ารหัสภาษาไทย (n)<input id="prCp" value="${esc(p.codepage)}"></label>
      <div class="bar"><button class="btn sm" data-d="testPrint">ส่งหน้าทดสอบ</button><span class="sp"></span><button class="btn pri sm" data-d="savePrinter">บันทึก</button></div>
      <div class="hint">ส่งหน้าทดสอบแล้ว เลือกหมายเลข n ของบรรทัดที่อ่านภาษาไทยได้ถูกต้อง แล้วบันทึกอีกครั้ง</div></div>
    <div>${D.testPage ? `<div class="slip ${p.paper == 80 ? "w80" : ""}"><div class="c"><b>หน้าทดสอบเครื่องพิมพ์</b></div><hr>${[255, 26, 21, 20].map((n) => `<div class="r"><span>n=${n}</span><span>${n === 255 ? "ภาษาไทย ทดสอบ" : n === 26 ? "Àêäã¤Ã×èÍ§" : n === 21 ? "à¤Ãè×Í§¾ÔÁ¾ì" : "????"}</span></div>`).join("")}<hr><div class="c">ส่งไป ${p.via === "net" ? esc(p.host + ":" + p.port) : esc(p.share || "—")}</div></div>` : `<div class="card hint">กด “ส่งหน้าทดสอบ” เพื่อดูตัวอย่างหน้าที่เครื่องพิมพ์จะพิมพ์</div>`}</div></div>`;
}

/* ---------- overlays ---------- */
function slipHtml(b) {
  const w = S.printer.paper == 80 ? "w80" : "";
  return `<div class="slip ${w}"><div class="c"><b>${esc(S.shop.name)}</b><br>${esc(S.shop.addr)}<br>โทร ${esc(S.shop.phone)}<br><b>ใบรับซื้อ</b>${b.void ? "<br>*** ยกเลิกแล้ว ***" : ""}</div><hr>
    <div class="r"><span>เลขที่</span><span>${b.docNo}</span></div><div class="r"><span>วันที่</span><span>${thDate(b.serverAt)} ${thTime(b.serverAt)}</span></div>
    <div class="r"><span>ผู้ขาย</span><span>${b.seller} ${esc(sName(b.seller))}</span></div>${b.plate ? `<div class="r"><span>ทะเบียน</span><span>${esc(b.plate)}</span></div>` : ""}<hr>
    ${b.lines.map((l) => `<div>${esc(pName(l.code))}</div><div class="r"><span>${qty(l.net)} ${Server.unitShort(l.code)}${l.method === "lump" ? " เหมา" : " × " + baht(l.unit)}</span><span>${baht(l.amount)}</span></div>${l.dedG ? `<div class="r"><span>  หัก ${qty(l.dedG)} ${esc(l.reason)}</span><span></span></div>` : ""}`).join("")}<hr>
    <div class="r"><b>รวม (บาท)</b><b>${baht(b.total)}</b></div><div class="r"><span>จ่ายแล้ว</span><span>${baht(Server.paid(b))}</span></div><hr><div class="c">ขอบคุณที่ใช้บริการ</div></div>`;
}
function overlayHtml() {
  const o = D.ov; const b = S.bills.find((x) => x.id === D.sel.bill);
  const box = (title, inner) => `<div class="overlay" data-d="ovClose"><div class="in" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${title}</h3>${inner}</div></div>`;
  if (o === "slip") return box("ตัวอย่างสลิป", `<p class="hint">ขนาด ${S.printer.paper} มม. · ระบบจริงส่งคำสั่ง ESC/POS ไปเครื่องพิมพ์ thermal</p>${slipHtml(b)}<div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ปิด</button><button class="btn pri" data-d="sendPrint">ส่งไปเครื่องพิมพ์</button></div>`);
  if (o === "pay") { const due = b.total - Server.paid(b); return box("จ่ายเงินบิลนี้", `<div class="hint">${b.docNo} · ${esc(sName(b.seller))}</div><div class="num" style="font-size:28px;font-weight:600;color:var(--money)">${baht(due)} บาท</div>
    <div class="d-form" style="margin-top:8px"><label class="f">จ่ายเป็น<select id="pmM"><option value="cash">เงินสด</option><option value="transfer">โอน</option></select></label><label class="f">เลขอ้างอิงการโอน (ถ้ามี)<input id="pmRef"></label></div>
    <div class="hint" style="margin-top:6px">เงินสดออกจากลิ้นชักของกะที่เปิดอยู่ · โอนไม่เกี่ยวกับลิ้นชักเงินสด</div><div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ยกเลิก</button><button class="btn pri" data-d="doPay">ยืนยันจ่าย</button></div>`); }
  if (o === "void") return box("ยกเลิกบิล " + b.docNo, `<p class="hint">บิลที่ยกเลิกจะยังอยู่ในประวัติพร้อมเหตุผล และเลขที่บิลจะไม่ถูกนำกลับมาใช้ · สต็อกที่รับเข้าถูกปรับออก</p>
    <label class="f">เหตุผลที่ยกเลิก<textarea id="vReason" rows="3" placeholder="เช่น ชั่งผิดรายการ"></textarea></label><div class="msg bad" id="vErr" hidden></div>
    <div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ไม่ยกเลิก</button><button class="btn danger" data-d="doVoid">ยืนยันยกเลิกบิล</button></div>`);
  if (o === "voidSale") return box("ยกเลิกบิลขาย", `<label class="f">เหตุผลที่ยกเลิก<textarea id="vReason" rows="3"></textarea></label><div class="msg bad" id="vErr" hidden></div><div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ไม่ยกเลิก</button><button class="btn danger" data-d="doVoidSale">ยืนยันยกเลิก</button></div>`);
  if (o === "voidEntry") return box("ยกเลิกรายการนี้", `<label class="f">เหตุผลที่ยกเลิก<textarea id="vReason" rows="3"></textarea></label><div class="msg bad" id="vErr" hidden></div><div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ไม่ยกเลิก</button><button class="btn danger" data-d="doVoidEntry">ยืนยันยกเลิก</button></div>`);
  if (o === "cardPrint") return box("พิมพ์บัตร", `<div style="display:flex;justify-content:center"><div class="card" style="width:280px;text-align:center">${qrSvg(D.cardSeed, 150, "บัตรคิวอาร์")}<div><b>${esc(D.cardName)}</b></div><div class="hint">${esc(S.shop.name)}</div></div></div><div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ปิด</button><button class="btn pri" data-d="ovClose">${ic("printer")}พิมพ์</button></div>`);
  if (o === "import") return box("นำเข้าจาก Excel", importHtml());
  return "";
}
const SAMPLE = {
  sellers: { head: ["รหัสผู้ขาย", "ชื่อผู้ขาย", "เบอร์โทร", "เกรด"], rows: [["S101", "นายตัวอย่าง หนึ่ง", "080-000-1001", "B"], ["S102", "นางตัวอย่าง สอง", "080-000-1002", "A"], ["S103", "", "080-000-1003", "C"], ["S104", "นายตัวอย่าง สี่", "080-000-1004", "Z"]] },
  products: { head: ["รหัสสินค้า", "ชื่อสินค้า", "หมวดหมู่", "หน่วยนับ"], rows: [["CU-BRASS", "ทองเหลือง", "CU", "KG"], ["PL-HDPE", "พลาสติกแข็ง HDPE", "PL", "KG"], ["CU-WIRE", "ทองแดงสายไฟ (ซ้ำ)", "CU", "KG"]] },
  buyers: { head: ["รหัสผู้ซื้อ", "ชื่อผู้ซื้อ / บริษัท", "เบอร์โทร"], rows: [["C101", "ร้านรับซื้อปลายทาง ตัวอย่าง", "02-333-3333"], ["C102", "โรงหลอมตัวอย่าง", "02-444-4444"]] }
};
function checkImport(kind, rows) {
  return rows.map((r) => {
    if (kind === "sellers") { if (!r[1]) return "ไม่มีชื่อผู้ขาย"; if (!S.grades.some((g) => g.code === r[3])) return "ไม่มีเกรด " + r[3]; if (S.sellers.some((s) => s.code === r[0])) return "รหัสซ้ำกับที่มีอยู่"; }
    if (kind === "products") { if (S.products.some((p) => p.code === r[0])) return "รหัสสินค้าซ้ำกับที่มีอยู่"; if (!S.cats.some((c) => c.code === r[2])) return "ไม่มีหมวด " + r[2]; }
    if (kind === "buyers") { if (S.buyers.some((b) => b.code === r[0])) return "รหัสซ้ำกับที่มีอยู่"; if (!r[1]) return "ไม่มีชื่อ"; }
    return "";
  });
}
function importHtml() {
  const W = D.wiz || (D.wiz = { kind: "sellers", rows: null });
  const sm = SAMPLE[W.kind];
  const res = W.rows ? checkImport(W.kind, W.rows) : [];
  const bad = res.filter(Boolean).length;
  return `<div class="wiz"><div class="step"><i>1</i>นำเข้าอะไร</div><div class="bar">${[["sellers", "ผู้ขาย"], ["products", "สินค้า"], ["buyers", "ผู้ซื้อ"]].map(([k, l]) => `<button class="fpill" data-d="wizKind" data-v="${k}" aria-pressed="${W.kind === k}">${l}</button>`).join("")}</div>
    <div class="step"><i>2</i>เลือกไฟล์</div><div class="hint">ระบบจริงรับ .xlsx ไม่เกิน 2 MB, ไม่เกิน 2,000 แถว · ตัวจำลองนี้รับ .csv หรือใช้ไฟล์ตัวอย่าง (มีแถวผิดให้ลองดู)</div>
    <div class="bar"><button class="btn sm" data-d="wizSample">ใช้ไฟล์ตัวอย่าง</button><label class="btn sm">${ic("upload")}เลือกไฟล์ .csv<input type="file" accept=".csv,text/csv" data-df="wizFile" hidden></label></div>
    ${W.rows ? `<div class="step"><i>3</i>ตรวจไฟล์</div><div class="tw"><table class="t"><thead><tr><th>แถว</th><th>ผล</th>${sm.head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>
      ${W.rows.map((r, i) => `<tr class="${res[i] ? "bad-row" : ""}"><td>${i + 2}</td><td>${res[i] ? `<span style="color:var(--error)">${res[i]}</span>` : "ผ่าน"}</td>${sm.head.map((_, j) => `<td>${esc(r[j] || "")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      ${bad ? `<div class="msg bad">${ic("warn")}<span>ผิด ${bad} แถว — แก้แถวที่ผิดพลาดในไฟล์แล้วตรวจใหม่ ระบบบันทึกทั้งไฟล์หรือไม่บันทึกเลย</span></div><div class="bar"><button class="btn sm" data-d="wizFix">แก้แถวที่ผิดในไฟล์ตัวอย่าง แล้วตรวจใหม่</button></div>`
        : `<div class="msg ok">${ic("check")}ทุกแถวผ่าน พร้อมบันทึก ${W.rows.length} แถว</div>`}
      <div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ปิด</button><button class="btn pri" data-d="wizSave" ${bad ? "disabled" : ""}>บันทึก</button></div>` : `<div class="bar"><span class="sp"></span><button class="btn" data-d="ovClose">ปิด</button></div>`}</div>`;
}
function paletteHtml() {
  const q = (D.pq || "").trim();
  const sel = S.sellers.filter((s) => !q || s.name.includes(q) || s.code.includes(q.toUpperCase()) || s.phone.includes(q)).slice(0, 6).map((s) => ({ k: "sellers", id: s.code, t: s.name, s: `ผู้ขาย · ${s.code} · ${s.phone}` }));
  const pr = S.products.filter((p) => !q || p.name.includes(q) || p.code.includes(q.toUpperCase())).slice(0, 6).map((p) => ({ k: "products", id: p.code, t: p.name, s: `สินค้า · ${p.code}` }));
  const all = [...sel, ...pr];
  return `<div class="palette" data-d="palClose"><div class="in" role="dialog" aria-modal="true" aria-label="ค้นหาผู้ขายหรือสินค้า"><input id="palIn" data-df="pq" value="${esc(D.pq || "")}" placeholder="ค้นหาผู้ขายหรือสินค้า — รหัส ชื่อ หรือเบอร์โทร" autocomplete="off">
    <div class="res" id="palRes">${all.map((r, i) => `<button data-d="palGo" data-v="${r.k}:${r.id}" class="${i === 0 ? "on" : ""}">${ic(r.k === "sellers" ? "user" : "box")}<span><b>${esc(r.t)}</b><br><span class="hint">${esc(r.s)}</span></span></button>`).join("") || `<div class="hint" style="padding:14px 16px">ไม่พบผู้ขายหรือสินค้าที่ตรงกับคำค้น</div>`}</div>
    <div class="foot">พิมพ์เพื่อค้นหา · Enter เปิด · Esc ปิด</div></div></div>`;
}

/* ---------- render ---------- */
function renderDesk() {
  const el = $("#desk"); if (!el) return;
  const pages = { home: pgHome, bills: pgBills, sales: pgSales, stock: pgStock, entries: pgEntries, master: pgMaster, people: pgPeople, reports: pgReports, printer: pgPrinter };
  const scroll = $(".dmain", el)?.scrollTop || 0;
  const recovery = S.sys.recovery ? `<div class="msg bad" style="margin:-4px 0 12px">${ic("server")}<span><b>ระบบกำลังกู้ข้อมูลจากสำรอง</b> — ตอนนี้ยังบันทึกไม่ได้ ข้อมูลเดิมยังเปิดดูได้ตามปกติ · ผู้ดูแลต้องขยับตัวนับเลขที่เอกสารข้ามช่วงเสี่ยงก่อนเปิดรับบันทึก</span><button class="btn sm" data-d="leaveRecovery" style="margin-left:auto;flex:none">ขยับตัวนับแล้วเปิดรับบันทึก</button></div>` : "";
  const blocked = S.shop.status === "suspended" ? `<div class="blocked"><div class="in">${ic("lock")}<h2 style="margin:10px 0 6px">ร้านนี้ถูกระงับการใช้งาน</h2><p class="hint">${esc(S.shop.suspendReason || "")}</p><p>ยังเข้าสู่ระบบอยู่ ข้อมูลของร้านยังอยู่ครบ — เมื่อเปิดใช้งานแล้วให้กดลองอีกครั้ง</p><button class="btn pri" data-d="retry">ลองอีกครั้ง</button></div></div>` : "";
  let drawer = "";
  if (D.drawer) drawer = `<div class="drawer" role="dialog" aria-modal="false">${D.drawer.startsWith("users") || D.drawer === "new:users" ? userDrawer() : drawerHtml()}</div>`;
  el.innerHTML = `<div class="wbar"><i></i><i></i><i></i><span class="t">Recycle Online — สำนักงาน · ${esc(S.shop.name)}</span><span class="mono" style="font-size:11px">v${S.sys.version}</span></div>
    <div class="app"><nav class="dnav" aria-label="เมนูหลัก"><div class="who"><b>Recycle Online</b>สำนักงาน · เจ้าของร้าน</div>
      ${NAV.map(([id, l, i]) => `<button data-d="nav" data-v="${id}" ${D.page === id ? 'aria-current="page"' : ""}>${ic(i)}${l}</button>`).join("")}
      <div class="navfoot"><button data-d="palette" style="padding:6px 8px">${ic("search")}ค้นหา <span class="kbd" style="margin-left:auto">Ctrl K</span></button><span>อัปเดตอัตโนมัติ · ${S.sys.version}</span></div></nav>
    <main class="dmain" tabindex="-1">${recovery}${pages[D.page]()}${drawer}</main></div>
    ${D.ov ? overlayHtml() : ""}${D.palette ? paletteHtml() : ""}${blocked}`;
  const m = $(".dmain", el); if (m && D.keepScroll) m.scrollTop = scroll; D.keepScroll = false;
  if (D.palette) { const i = $("#palIn"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}

function deskAct(a, v, t, e) {
  const keepMsg = ["tab"].includes(a);
  if (!keepMsg && a !== "ovClose") D.msg = null;
  switch (a) {
    case "nav": D.page = v; D.drawer = null; D.ov = null; D.msg = null; D.newBill = D.page === "bills" ? D.newBill : D.newBill; break;
    case "tab": D.tab[D.page] = v; D.drawer = null; D.msg = null; break;
    case "openBill": D.page = "bills"; D.tab.bills = "list"; D.sel.bill = v; done("t_desk_open"); break;
    case "ov": D.ov = v; if (t.dataset.x) D.sel.entry = t.dataset.x; if (v === "import") D.wiz = null; break;
    case "ovClose": if (e && t.classList.contains("overlay") && e.target !== t) return; D.ov = null; break;
    case "sendPrint": D.ov = null; log("ok", `ESC/POS → ${S.printer.via === "net" ? S.printer.host + ":" + S.printer.port : S.printer.share} · พิมพ์สลิป ${S.bills.find((b) => b.id === D.sel.bill).docNo} (${S.printer.paper} มม.)`); done("t_slip"); toast("ส่งไปเครื่องพิมพ์แล้ว (จำลอง)"); break;
    case "doPay": { const b = D.sel.bill; if (guarded(() => Server.payBill(b, $("#pmM").value, $("#pmRef").value))) { D.ov = null; dmsg("ok", "บันทึกการจ่ายเงินแล้ว"); done("t_pay"); } else D.ov = null; break; }
    case "doVoid": {
      const r = $("#vReason").value.trim(); if (r.length < 5) { const x = $("#vErr"); x.textContent = "ต้องระบุเหตุผลที่ยกเลิก อย่างน้อย 5 ตัวอักษร"; x.hidden = false; return; }
      if (guarded(() => Server.voidBill(D.sel.bill, r, "owner"))) { dmsg("ok", "ยกเลิกบิลแล้ว — บิลยังอยู่ในประวัติพร้อมเหตุผล"); done("t_void"); } D.ov = null; break;
    }
    case "doVoidSale": { const r = $("#vReason").value.trim(); if (r.length < 5) { const x = $("#vErr"); x.textContent = "ต้องระบุเหตุผลที่ยกเลิก"; x.hidden = false; return; } if (guarded(() => Server.voidSale(D.sel.sale, r, "owner"))) dmsg("ok", "ยกเลิกบิลขายแล้ว — บิลยังอยู่ในประวัติพร้อมเหตุผล และสต็อกถูกคืนแล้ว"); D.ov = null; break; }
    case "doVoidEntry": { const r = $("#vReason").value.trim(); if (r.length < 5) { const x = $("#vErr"); x.textContent = "ต้องระบุเหตุผลที่ยกเลิก"; x.hidden = false; return; } if (guarded(() => { Server.guardWrite("POST /entries/void"); S.entries.find((x) => x.id === D.sel.entry).void = { at: iso(), reason: r }; log("ok", "POST /entries/void → 200 · ไม่ลบ"); })) dmsg("ok", "ยกเลิกรายการแล้ว"); D.ov = null; break; }
    case "nbDel": D.newBill.rows.splice(+v, 1); break;
    case "nbAdd": D.newBill.rows.push({ code: "PA-CARTON", gross: "", tare: "0", ded: "0", reason: "", unit: null }); break;
    case "nbSave": return deskSaveBill(v === "print");
    case "nsAdd": D.newSale.rows.push({ code: "PA-CARTON", q: "", price: plain2(Server.product("PA-CARTON").sell) }); break;
    case "nsDel": D.newSale.rows.splice(+v, 1); break;
    case "nsSave": {
      const ns = D.newSale; const lines = ns.rows.map((r) => ({ code: r.code, q: grams(r.q) ?? 0, price: satang(r.price) ?? 0 })).filter((l) => l.q > 0);
      if (!lines.length) { dmsg("bad", "ใส่ปริมาณอย่างน้อยหนึ่งรายการ"); break; }
      let sale; if (guarded(() => { sale = Server.createSale({ buyer: ns.buyer, lines, received: satang(ns.recv || "0") ?? 0, method: ns.method, by: "owner" }); })) { dmsg("ok", `บันทึกบิลขาย ${sale.docNo} แล้ว · กำไรขั้นต้น ${baht(sale.total - sale.cost)} บาท · ตัดสต็อกแล้ว`); D.newSale = null; done("t_sale"); }
      break;
    }
    case "selSale": D.sel.sale = v; break;
    case "rvSave": {
      const R = D.recv; const amt = satang(R.amount || ""); if (!amt) { dmsg("bad", "กรอกยอดรับเงิน"); break; }
      const alloc = Object.entries(R.alloc).map(([sale, s]) => ({ sale, amount: satang(s) ?? 0 })).filter((x) => x.amount > 0);
      if (alloc.reduce((a, x) => a + x.amount, 0) > amt) { dmsg("bad", "ยอดที่จัดสรรรวมกันมากกว่ายอดรับเงิน"); break; }
      if (guarded(() => Server.receive(R.buyer, amt, R.method, alloc))) { dmsg("ok", "บันทึกการรับเงินแล้ว"); D.recv = null; done("t_receipt"); }
      break;
    }
    case "selStock": D.sel.stock = v; break;
    case "adjust": {
      const q = $("#adjQ").value.trim(); const neg = q.startsWith("-"); const g = grams(neg ? q.slice(1) : q); const why = $("#adjWhy").value.trim();
      if (!g) { dmsg("bad", "ใส่จำนวนที่ต้องการปรับ เช่น -2.5 หรือ 3"); break; }
      if (!why) { dmsg("bad", "ต้องระบุเหตุผล"); break; }
      if (guarded(() => Server.adjust(D.sel.stock, neg ? -g : g, $("#adjKind").value + " — " + why, "owner"))) { dmsg("ok", "บันทึกการปรับสต็อกแล้ว"); done("t_adjust"); }
      break;
    }
    case "addEntry": {
      const amt = satang($("#enAmtD").value); if (!amt) { dmsg("bad", "ใส่จำนวนเงินมากกว่า 0"); break; }
      if (guarded(() => Server.addEntry({ type: $("#enTypeD").value, amount: amt, method: $("#enMethodD").value, date: $("#enDate").value || today(), ref: $("#enRefD").value, note: $("#enNoteD").value, by: "owner" }))) { dmsg("ok", "บันทึกรายการแล้ว"); done("t_entry"); }
      break;
    }
    case "addType": {
      const name = $("#etName").value.trim(); if (!name) { dmsg("bad", "ใส่ชื่อประเภท"); break; }
      const kind = $("#etKind").value; const code = ($("#etCode").value.trim() || (kind === "expense" ? "EX-" : "IN-") + String(S.entryTypes.length + 1).padStart(2, "0")).toUpperCase();
      if (S.entryTypes.some((x) => x.code === code)) { dmsg("bad", "รหัสนี้มีอยู่แล้ว"); break; }
      if (guarded(() => Server.guardWrite("POST /entry-types"))) { S.entryTypes.push({ code, name, kind, active: true }); log("ok", `POST /entry-types → 201 ${code}`); dmsg("ok", "เพิ่มประเภทแล้ว"); }
      break;
    }
    case "toggleType": { const x = S.entryTypes.find((y) => y.code === v); x.active = !x.active; dmsg("ok", x.active ? "เปิดใช้งานอีกครั้งแล้ว" : "ปิดใช้งานแล้ว — รายการเดิมยังแสดงชื่อประเภทนี้"); break; }
    case "drawer": D.drawer = v; D.showId = null; D.pickColor = null; break;
    case "drawerClose": D.drawer = null; break;
    case "showId": D.showId = v; log("dim", `GET /sellers/${v} (ข้อมูลส่วนบุคคล) → 200 · บันทึกการเปิดดูแล้ว`); break;
    case "pickColor": D.pickColor = v; break;
    case "saveMaster": return deskSaveMaster(v);
    case "toggleActive": { const [k, id] = v.split(":"); const o = (k === "products" ? S.products : S.sellers).find((x) => x.code === id); o.active = !o.active; dmsg("ok", o.active ? "เปิดใช้งานอีกครั้งแล้ว" : "ปิดใช้งานแล้ว — บิลเก่ายังแสดงชื่อนี้ตามเดิม"); break; }
    case "consent": { const [c, op] = v.split(":"); const s = Server.seller(c); if (op === "give") { s.consent = { given: true, at: iso() }; dmsg("ok", "บันทึกความยินยอมแล้ว"); } else { s.consent = { given: false, withdrawn: true, withdrawnAt: iso() }; s.photo = false; dmsg("ok", "บันทึกการถอนความยินยอมแล้ว — รูปถ่ายถูกเอาออกจากการใช้งาน"); } log("ok", `POST /sellers/${c}/consent ${op} → 201`); break; }
    case "photo": { const [c, op] = v.split(":"); Server.seller(c).photo = op === "add"; log("ok", `${op === "add" ? "POST" : "DELETE"} /sellers/${c}/photos → ${op === "add" ? 201 : 200}${op === "del" ? " · เก็บเหตุผลการลบ" : ""}`); break; }
    case "card": {
      const [c, op] = v.split(":"); const s = Server.seller(c);
      if (op === "print") { D.ov = "cardPrint"; D.cardSeed = "seller:" + c + ":" + s.card.no; D.cardName = s.name; break; }
      if (op === "issue" || op === "reissue") { s.card = { issued: true, no: s.card.no + 1, revoked: false }; dmsg("ok", op === "issue" ? "ออกบัตรแล้ว" : "ออกบัตรใหม่แล้ว — บัตรใบเดิมใช้ไม่ได้อีก"); done("t_card"); }
      if (op === "revoke") { s.card.revoked = true; dmsg("ok", "ยกเลิกบัตรแล้ว — สแกนบัตรนี้ไม่ได้อีก"); }
      log("ok", `POST /sellers/${c}/card ${op} → 200`); break;
    }
    case "savePerms": {
      const before = JSON.stringify(S.perms);
      const np = { owner: S.perms.owner, admin: {}, cashier: {}, staff: {} };
      $$("[data-perm]", $("#desk")).forEach((i) => { const [r, k] = i.dataset.perm.split("|"); if (r !== "owner" && i.checked) np[r][k] = true; });
      if (!guarded(() => Server.guardWrite("PUT /roles/permissions"))) break;
      S.perms = np; D.permDraft = null; log("ok", "PUT /roles/permissions → 200 · มีผลกับทุกบัญชีในตำแหน่งทันที");
      dmsg("ok", "บันทึกสิทธิ์แล้ว"); if (before !== JSON.stringify(np) && !np.staff["prices.edit"]) done("t_perm");
      break;
    }
    case "saveShop": { if (guarded(() => Server.guardWrite("PUT /shop"))) { S.shop.addr = $("#shAddr").value; S.shop.phone = $("#shPhone").value; log("ok", "PUT /shop → 200"); dmsg("ok", "บันทึกข้อมูลร้านแล้ว — สลิปที่พิมพ์ต่อจากนี้ใช้ข้อมูลใหม่"); } break; }
    case "saveUser": return deskSaveUser(v);
    case "ucard": {
      const [u, op] = v.split(":"); const x = S.users.find((y) => y.u === u);
      if (op === "print") { D.ov = "cardPrint"; D.cardSeed = "staff:" + u; D.cardName = x.name; break; }
      if (op === "issue") { x.card = { issued: true, pin: false, revoked: false }; dmsg("ok", "ออกบัตรแล้ว — ตั้ง PIN ก่อนใช้งาน"); }
      if (op === "revoke") { x.card.revoked = true; dmsg("ok", "ยกเลิกบัตรแล้ว — บัตรนี้จะสแกนเข้าใช้งานไม่ได้อีก"); }
      log("ok", `POST /users/${u}/login-card ${op} → 200`); break;
    }
    case "pin": { const pin = $("#uPin").value; if (!/^\d{4,6}$/.test(pin)) { dmsg("bad", "PIN ต้องเป็นตัวเลข 4-6 หลัก"); break; } S.users.find((y) => y.u === v).card.pin = true; log("ok", `PUT /users/${v}/login-card/pin → 200 (เก็บแบบแฮช)`); dmsg("ok", "ตั้ง PIN แล้ว"); done("t_staffcard"); break; }
    case "resetPw": { if ($("#uNewPw").value.length < 8) { dmsg("bad", "รหัสผ่านอย่างน้อย 8 ตัวอักษร"); break; } log("ok", `PUT /users/${v}/password → 200`); dmsg("ok", "ตั้งรหัสผ่านใหม่แล้ว"); break; }
    case "userActive": { const x = S.users.find((y) => y.u === v); x.active = !x.active; log("ok", `PUT /users/${v} active=${x.active} → 200`); dmsg("ok", x.active ? "เปิดใช้งานบัญชีแล้ว" : "ปิดใช้งานบัญชีแล้ว — เข้าสู่ระบบไม่ได้อีก แต่ประวัติยังอยู่"); break; }
    case "group": D.f.rGroup = v; break;
    case "mList": D.f.mList = v; break;
    case "print": { printReport(reportModel()); done("t_report"); return; }
    case "xls": { const M = reportModel(); downloadXls(`${M.title}.xls`, [xmlSheet(M.title, M.head, M.foot ? [...M.rows, M.foot] : M.rows)]); log("ok", `ส่งออก Excel: ${M.title}`); done("t_report"); break; }
    case "xlsCat": {
      const F = D.f; const rows = purchaseLines(F, { ignoreCat: true });
      const sheets = S.cats.map((c) => { const r = rows.filter((x) => x.p.cat === c.code); return r.length ? xmlSheet(c.name, ["เลขที่บิล", "วันที่", "ผู้ขาย", "สินค้า", "สุทธิ", "ราคา@", "รวมเงิน"], r.map((x) => [x.b.docNo, thDay(x.day), sName(x.b.seller), x.p.name, qty(x.l.net), x.l.method === "lump" ? "เหมา" : baht(x.l.unit), baht(x.l.amount)])) : ""; }).filter(Boolean);
      downloadXls(`สรุปรับซื้อแยกหมวด ${F.rFrom} ถึง ${F.rTo}.xls`, sheets); log("ok", `ส่งออก Excel แยกหมวด: ${sheets.length} ชีต`); done("t_xls"); break;
    }
    case "testPrint": D.printerDraft = readPrinter(); D.testPage = true; log("ok", "ESC/POS → หน้าทดสอบ (n=255, 26, 21, 20)"); break;
    case "savePrinter": {
      const p = readPrinter();
      if (p.via === "net" && !/^(\d{1,3}\.){3}\d{1,3}$|^[A-Za-z0-9-]+$/.test(p.host)) { dmsg("bad", "ที่อยู่เครื่องพิมพ์ไม่ถูกต้อง — ใส่เป็นตัวเลข เช่น 192.168.1.50 หรือชื่อเครื่อง"); break; }
      if (p.via === "net" && !(p.port >= 1 && p.port <= 65535)) { dmsg("bad", "พอร์ตต้องเป็นตัวเลข 1–65535 (เครื่องพิมพ์ส่วนใหญ่ใช้ 9100)"); break; }
      if (p.via === "usb" && !/^\\\\[^\\]+\\[^\\]+$/.test(p.share)) { dmsg("bad", "ชื่อเครื่องพิมพ์ที่แชร์ต้องเป็นแบบ \\\\ชื่อเครื่อง\\ชื่อที่แชร์"); break; }
      if (!(p.codepage >= 0 && p.codepage <= 255)) { dmsg("bad", "หน้ารหัสต้องเป็นตัวเลข 0–255"); break; }
      S.printer = p; D.printerDraft = null; dmsg("ok", "บันทึกการตั้งค่าเครื่องพิมพ์แล้ว"); break;
    }
    case "palette": D.palette = true; D.pq = ""; break;
    case "palClose": if (e && e.target !== t) return; D.palette = false; break;
    case "palGo": { const [k, id] = v.split(":"); D.palette = false; D.page = "master"; D.tab.master = k; D.drawer = k + ":" + id; done("t_palette"); break; }
    case "wizKind": D.wiz = { kind: v, rows: null }; break;
    case "wizSample": D.wiz.rows = SAMPLE[D.wiz.kind].rows.map((r) => [...r]); log("dim", "POST /imports/preview → 200 · ตรวจไฟล์"); break;
    case "wizFix": D.wiz.rows = D.wiz.rows.map((r) => { const x = [...r]; if (D.wiz.kind === "sellers") { if (!x[1]) x[1] = "นายตัวอย่าง สาม"; if (!S.grades.some((g) => g.code === x[3])) x[3] = "C"; } if (D.wiz.kind === "products" && S.products.some((p) => p.code === x[0])) { x[0] = "CU-WIRE2"; x[1] = "ทองแดงสายไฟ ชนิดสอง"; } return x; }); break;
    case "wizSave": {
      const W = D.wiz; if (!guarded(() => Server.guardWrite("POST /imports/commit"))) { D.ov = null; break; }
      for (const r of W.rows) {
        if (W.kind === "sellers") S.sellers.push({ code: r[0], name: r[1], grade: r[3], phone: r[2], plate: "", idno: "", addr: "", consent: null, photo: false, card: { issued: false, no: 0, revoked: false }, active: true });
        if (W.kind === "products") S.products.push({ code: r[0], name: r[1], cat: r[2], unit: r[3] || "KG", method: "weight", buy: {}, sell: 0, qtyM: 0, avg: 0, active: true });
        if (W.kind === "buyers") S.buyers.push({ code: r[0], name: r[1], phone: r[2] || "", taxId: "", addr: "", active: true });
      }
      log("ok", `POST /imports/commit → 201 · บันทึก ${W.rows.length} แถวใน transaction เดียว`); D.ov = null; D.page = "master"; D.tab.master = W.kind; dmsg("ok", `นำเข้า ${W.rows.length} แถวแล้ว`); done("t_import"); break;
    }
    case "leaveRecovery": Server.leaveRecovery(); dmsg("ok", "เปิดรับบันทึกแล้ว — เลขที่เอกสารถัดไปข้ามช่วงเสี่ยงแล้ว"); pump(); break;
    case "retry": toast(S.shop.status === "suspended" ? "ร้านยังถูกระงับอยู่ — เปิดใช้งานได้ที่เว็บผู้ให้บริการ" : "เปิดใช้งานแล้ว"); break;
    default: return;
  }
  save(); renderAll();
}
function readPrinter() {
  return { paper: +$("#prPaper").value, via: $("#prVia").value, host: $("#prHost")?.value ?? S.printer.host, port: +($("#prPort")?.value ?? S.printer.port), share: $("#prShare")?.value ?? S.printer.share, codepage: +$("#prCp").value };
}
function deskSaveBill(print) {
  const nb = D.newBill; const calc = nbCalc(); const bad = calc.findIndex((c) => c.err);
  if (bad >= 0) { dmsg("bad", `แถว ${bad + 1}: ${calc[bad].err}`); return renderAll(); }
  const b = Server.buildBill({ seller: nb.seller, plate: nb.plate, by: "owner", lines: nb.rows.map((r, i) => ({ ...calc[i], unit: calc[i].unit })) });
  let res; if (!guarded(() => { res = Server.createBill(b); })) return renderAll();
  D.newBill = null; D.tab.bills = "list"; D.sel.bill = res.bill.id; dmsg("ok", `บันทึกบิล ${res.bill.docNo} แล้ว`); done("t_desk_bill");
  if (print) { D.ov = "slip"; }
  save(); renderAll();
}
function deskSaveMaster(v) {
  const [k, id] = v.split(":"); const isNew = !id; const name = $("#mName").value.trim();
  if (!name) { dmsg("bad", "ต้องใส่ชื่อ"); return renderAll(); }
  if (!guarded(() => Server.guardWrite(`${isNew ? "POST" : "PUT"} /${k}`))) return renderAll();
  if (k === "products") {
    const code = isNew ? $("#mCode").value.trim().toUpperCase() : id;
    if (isNew && (!code || S.products.some((p) => p.code === code))) { dmsg("bad", "รหัสสินค้าว่างหรือซ้ำ"); return renderAll(); }
    const p = isNew ? { code, qtyM: 0, avg: 0, sell: 0, method: "weight", buy: {}, active: true } : Server.product(id);
    p.name = name; p.cat = $("#mCat").value; p.unit = $("#mUnit").value; p.method = p.unit === "PC" ? "piece" : "weight";
    $$("[data-mprice]", $("#desk")).forEach((i) => { const val = satang(i.value); if (val) p.buy[i.dataset.mprice] = val; });
    if (isNew) S.products.push(p);
    done("t_master");
  } else if (k === "sellers") {
    const s = isNew ? { code: "S" + String(S.sellers.length + 1).padStart(3, "0"), idno: "", addr: "", consent: null, photo: false, card: { issued: false, no: 0, revoked: false }, active: true } : Server.seller(id);
    s.name = name; s.phone = $("#mPhone").value; s.plate = $("#mPlate").value; s.grade = $("#mGrade").value;
    if (isNew || D.showId === s.code) { s.idno = $("#mId").value.replace(/\D/g, ""); s.addr = $("#mAddr").value; }
    if (isNew) S.sellers.push(s);
    done("t_master");
  } else if (k === "buyers") {
    const code = isNew ? ($("#mCode").value.trim() || "C" + String(S.buyers.length + 1).padStart(3, "0")).toUpperCase() : id;
    const tax = $("#mTax").value.trim(); if (tax && !/^\d{13}$/.test(tax)) { dmsg("bad", "เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก"); return renderAll(); }
    const b = isNew ? { code, active: true } : Server.buyer(id); b.name = name; b.phone = $("#mPhone").value; b.taxId = tax; b.addr = $("#mAddr").value;
    if (isNew) S.buyers.push(b);
  } else {
    const arr = k === "grades" ? S.grades : k === "cats" ? S.cats : S.units;
    const code = isNew ? $("#mCode").value.trim().toUpperCase() : id;
    if (isNew && (!code || arr.some((x) => x.code === code))) { dmsg("bad", "รหัสว่างหรือซ้ำ"); return renderAll(); }
    const o = isNew ? { code } : arr.find((x) => x.code === id); o.name = name;
    if (k === "units") o.short = $("#mShort").value || name;
    if (k === "cats") o.color = D.pickColor || o.color || "#B8592A";
    if (isNew) arr.push(o);
  }
  log("ok", `${isNew ? "POST" : "PUT"} /${k} → ${isNew ? 201 : 200}`);
  D.drawer = null; dmsg("ok", "บันทึกแล้ว"); save(); renderAll();
}
function deskSaveUser(v) {
  const isNew = !v; const u = isNew ? $("#uU").value.trim() : v;
  if (isNew && (!/^[a-z0-9._-]{3,}$/.test(u) || S.users.some((x) => x.u === u))) { dmsg("bad", "ชื่อผู้ใช้ต้องเป็นตัวอักษรอังกฤษ/ตัวเลขอย่างน้อย 3 ตัว และไม่ซ้ำ"); return renderAll(); }
  if (isNew && ($("#uPw").value || "").length < 8) { dmsg("bad", "รหัสผ่านแรกอย่างน้อย 8 ตัวอักษร"); return renderAll(); }
  if (!guarded(() => Server.guardWrite(isNew ? "POST /users" : "PUT /users"))) return renderAll();
  const x = isNew ? { u, active: true, card: { issued: false, pin: false, revoked: false } } : S.users.find((y) => y.u === u);
  x.name = $("#uName").value.trim() || u; if (x.role !== "owner") x.role = $("#uRole").value; x.emp = $("#uEmp").value; x.phone = $("#uPhone").value; x.addr1 = $("#uA1").value; x.addr2 = $("#uA2").value; x.note = $("#uNote").value;
  if (isNew) S.users.push(x);
  log("ok", `${isNew ? "POST" : "PUT"} /users/${u} → ${isNew ? 201 : 200}`); dmsg("ok", "บันทึกข้อมูลพนักงานแล้ว"); if (!isNew) D.drawer = "users:" + u; else D.drawer = null;
  save(); renderAll();
}
function deskInput(t, ev) {
  const f = t.dataset.df; const nb = t.dataset.nb; const ns = t.dataset.ns; const rv = t.dataset.rv; const perm = t.dataset.perm;
  if (perm) return;
  if (!t.isConnected) return;
  if ((nb && !D.newBill) || (ns && !D.newSale) || (rv && !D.recv)) return;
  if (nb) {
    const i = +t.dataset.i; D.newBill.rows[i][nb] = t.value;
    if (nb === "code") { D.newBill.rows[i].unit = null; D.keepScroll = true; return renderDesk(); }
    const c = nbCalc(); const r = c[i];
    $(`[data-nbo="net${i}"]`).textContent = r.err ? "" : qty(r.net) + " " + Server.unitShort(r.code);
    $(`[data-nbo="amt${i}"]`).innerHTML = r.err ? `<span class="mini" style="color:var(--error)">${r.err}</span>` : `<b>${baht(r.amount)}</b>`;
    $("#nbTotal").textContent = baht(c.reduce((a, x) => a + x.amount, 0));
    return;
  }
  if (ns) {
    const i = +t.dataset.i; D.newSale.rows[i][ns] = t.value;
    if (ns === "code") { D.newSale.rows[i].price = plain2(Server.product(t.value).sell); if (ev.type === "change") { D.keepScroll = true; renderDesk(); } return; }
    let tot = 0, cost = 0;
    D.newSale.rows.forEach((r, j) => { const p = Server.product(r.code); const q = grams(r.q) ?? 0; const a = mulDiv(q, satang(r.price) ?? 0, 1000); const c = mulDiv(q, p.avg, 1000); tot += a; cost += c;
      const ea = $(`[data-nso="amt${j}"]`); if (ea) ea.innerHTML = `<b>${baht(a)}</b>`; const ec = $(`[data-nso="cost${j}"]`); if (ec) ec.textContent = baht(c); });
    const ft = $("#nsFoot"); if (ft) ft.innerHTML = `<td colspan="4">ยอดขาย · กำไรขั้นต้นโดยประมาณ ${baht(tot - cost)}</td><td class="r num">${baht(tot)}</td><td class="r num">${baht(cost)}</td><td></td>`;
    return;
  }
  if (rv) { D.recv.alloc[rv] = t.value; return; }
  if (!f) return;
  if (f === "pq") { D.pq = t.value; const q = t.value.trim(); const res = $("#palRes"); const tmp = document.createElement("div"); tmp.innerHTML = paletteHtml(); res.innerHTML = $("#palRes", tmp).innerHTML; return; }
  if (f === "wizFile") { const file = t.files[0]; if (!file) return; file.text().then((txt) => { const rows = txt.replace(/^﻿/, "").split(/\r?\n/).filter(Boolean).map((l) => l.split(",").map((c) => c.replace(/^"|"$/g, "").trim())); D.wiz.rows = rows.slice(1); log("dim", `POST /imports/preview (${file.name}) → 200`); renderDesk(); }); return; }
  if (f === "nbSeller") { D.newBill.seller = t.value; D.newBill.plate = Server.seller(t.value).plate; D.newBill.rows.forEach((r) => (r.unit = null)); D.keepScroll = true; return renderDesk(); }
  if (f === "nbPlate") { D.newBill.plate = t.value; return; }
  if (f === "nsBuyer") { D.newSale.buyer = t.value; return; }
  if (f === "nsRecv") { D.newSale.recv = t.value; return; }
  if (f === "nsMethod") { D.newSale.method = t.value; return; }
  if (f === "rvBuyer") { D.recv = { buyer: t.value, amount: D.recv.amount, method: D.recv.method, alloc: {} }; return renderDesk(); }
  if (f === "rvAmount") { D.recv.amount = t.value; return; }
  if (f === "rvMethod") { D.recv.method = t.value; return; }
  if (f === "prVia") { D.printerDraft = { ...readPrinter(), via: t.value }; return renderDesk(); }
  if (f === "showZero") { D.f.showZero = t.checked; return renderDesk(); }
  if (f === "sq" || f === "mq") {
    if (ev.type !== "input") return;
    D.f[f] = t.value; D.keepScroll = true; renderDesk();
    const el = $(`#desk [data-df="${f}"]`); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
    return;
  }
  D.f[f] = t.value; D.keepScroll = true; renderDesk();
}
function deskKey(e) {
  if (!$("#desk") || $("#desk").offsetParent === null) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); D.palette = true; D.pq = ""; renderDesk(); return; }
  if (e.key === "Escape") { if (D.palette) { D.palette = false; renderDesk(); } else if (D.ov) { D.ov = null; renderDesk(); } else if (D.drawer) { D.drawer = null; renderDesk(); } return; }
  if (D.palette && e.key === "Enter") { const b = $("#palRes button"); if (b) b.click(); return; }
  if (D.page === "bills" && tabOf("bills") === "new" && (e.key === "F8" || e.key === "F9")) { e.preventDefault(); deskSaveBill(e.key === "F9"); }
}
