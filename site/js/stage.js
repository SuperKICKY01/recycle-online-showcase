"use strict";
/* The stage: scenario controls, device panes, guided tours, server log, and deep links from the feature map. */

const ST = { pane: "desk", show: "phone" };

const GO = {
  "phone:home": () => { P.signed = true; P.sub = null; P.tab = "home"; P.sheet = null; },
  "phone:weigh": () => { P.signed = true; P.sub = null; P.tab = "weigh"; P.sheet = null; },
  "phone:scan": () => { GO["phone:weigh"](); P.sheet = { k: "scan" }; },
  "phone:sellers": () => { GO["phone:weigh"](); P.sheet = { k: "sellers" }; P.pick.q = ""; },
  "phone:addSeller": () => { GO["phone:weigh"](); P.sheet = { k: "addSeller" }; },
  "phone:bills": () => { P.signed = true; P.sub = null; P.tab = "bills"; P.sheet = null; },
  "phone:outbox": () => { GO["phone:bills"](); P.sheet = { k: "outbox" }; },
  "phone:sell": () => { P.signed = true; P.sub = null; P.tab = "sell"; P.sheet = null; },
  "phone:more": () => { P.signed = true; P.sub = null; P.tab = "more"; P.sheet = null; },
  "phone:login": () => { P.signed = false; P.setup = false; P.sheet = null; },
  ...Object.fromEntries(["dashboard", "counter", "entries", "stock", "prices", "settings", "account"].map((s) => [`phone:${s}`, () => { P.signed = true; P.tab = "more"; P.sub = s; P.sheet = null; P.counterSel = null; }])),
  ...Object.fromEntries(NAV.map(([p]) => [`desk:${p}`, () => { D.page = p; D.drawer = null; D.ov = null; }])),
  ...Object.fromEntries(Object.entries(TABS).flatMap(([p, ts]) => ts.map(([t]) => [`desk:${p}/${t}`, () => { D.page = p; D.tab[p] = t; D.drawer = null; D.ov = null; }]))),
  "desk:bill": () => { D.page = "bills"; D.tab.bills = "list"; D.sel.bill = [...S.bills].filter((b) => !b.void).sort((a, b) => b.serverAt.localeCompare(a.serverAt))[0].id; D.ov = null; },
  "desk:unpaid": () => { const u = Fig.unpaid()[0]; D.page = "bills"; D.tab.bills = "list"; if (u) D.sel.bill = u.id; D.ov = null; },
  "desk:sellerCard": () => { D.page = "master"; D.tab.master = "sellers"; D.drawer = "sellers:S003"; },
  "desk:sellerFiles": () => { D.page = "master"; D.tab.master = "sellers"; D.drawer = "sellers:S001"; },
  "desk:import": () => { D.page = "master"; D.tab.master = "sellers"; D.ov = "import"; D.wiz = null; },
  "desk:staffCard": () => { D.page = "people"; D.tab.people = "users"; D.drawer = "users:fai"; },
  "desk:palette": () => { D.palette = true; D.pq = ""; },
  "desk:stockItem": () => { D.page = "stock"; D.sel.stock = "FE-HEAVY"; },
  "prov:shops": () => { V.signed = true; V.tab = "shops"; },
  "prov:invoices": () => { V.signed = true; V.tab = "invoices"; },
  "prov:login": () => { V.signed = false; },
  "net:off": () => { S.sys.net = "off"; }, "net:lost": () => { S.sys.net = "lost"; }, "net:on": () => { S.sys.net = "on"; },
  "srv:recovery": () => { if (!S.sys.recovery) Server.enterRecovery(); }
};
function go(spec, scroll = true) {
  const parts = spec.split(" ");
  if (parts.some((p) => p.startsWith("desk:"))) Object.assign(D, { drawer: null, ov: null, palette: false, msg: null });
  if (parts.some((p) => p.startsWith("prov:"))) Object.assign(V, { ov: null, msg: null });
  for (const p of parts) { (GO[p] || (() => {}))(); }
  const dev = parts.map((p) => p.split(":")[0]).filter((d) => ["phone", "desk", "prov"].includes(d));
  if (dev.includes("desk")) ST.pane = "desk"; if (dev.includes("prov")) ST.pane = "prov";
  ST.show = dev[dev.length - 1] || ST.show; if (ST.show === "desk" || ST.show === "prov") ST.pane = ST.show;
  save(); renderAll(); pump();
  if (scroll) $("#try").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}

const TOURS = [
  { id: "t_weigh", title: "ชั่งรับซื้อ 2 รายการบนมือถือ", hint: "กด “ชั่ง” เลือกผู้ขาย เพิ่ม 2 รายการ แล้วบันทึก", go: "phone:weigh" },
  { id: "t_offline", title: "เน็ตหลุดก็บันทึกได้", hint: "บันทึกตอนออฟไลน์ → ขึ้น “รอส่ง” → กด “ออนไลน์” แล้วได้เลขที่บิล", go: "net:off phone:weigh" },
  { id: "t_retry", title: "คำตอบหายกลางทาง แต่ไม่เกิดบิลซ้ำ", hint: "โหมด “คำตอบหาย” แล้วบันทึกบิล จากนั้นกด “ออนไลน์” ดูบันทึกเซิร์ฟเวอร์", go: "net:lost phone:weigh" },
  { id: "t_qr", title: "สแกนบัตร QR ผู้ขาย", hint: "เลือกผู้ขายด้วยบัตร — บัตรที่ยกเลิกแล้วสแกนไม่ได้", go: "phone:scan" },
  { id: "t_pay", title: "จ่ายเงินบิลที่เคาน์เตอร์", hint: "เลือกบิลค้างจ่าย แล้วจ่ายเงินสดหรือโอน", go: "phone:counter" },
  { id: "t_void", title: "ยกเลิกบิลพร้อมเหตุผล ไม่ลบ", hint: "เปิดบิลที่โปรแกรมหลังร้าน แล้วกด “ยกเลิกบิลนี้”", go: "desk:bill" },
  { id: "t_slip", title: "พิมพ์สลิปใบรับซื้อ 58/80 มม.", hint: "ดูตัวอย่างสลิป แล้วส่งไปเครื่องพิมพ์", go: "desk:bill" },
  { id: "t_sale", title: "ขายแล้วตัดสต็อก เห็นกำไรขั้นต้น", hint: "ขายที่โปรแกรมหลังร้านหรือมือถือ แล้วดูสินค้าคงเหลือ", go: "desk:sales/new" },
  { id: "t_perm", title: "ปิดสิทธิ์แก้ราคาของพนักงานหน้าลาน", hint: "บันทึกสิทธิ์ แล้วเปิด “ราคารับซื้อ” บนมือถือ", go: "desk:people/roles phone:prices" },
  { id: "t_perm_money", title: "ให้พนักงานเห็นยอดเงินทั้งร้าน", hint: "ติ๊ก “ดูยอดเงินทั้งร้าน” ให้พนักงานหน้าลาน แล้วเปิด “ยอดวันนี้”", go: "desk:people/roles phone:dashboard" },
  { id: "t_recovery", title: "กู้ข้อมูลจากสำรอง โดยไม่ออกเลขซ้ำ", hint: "เซิร์ฟเวอร์ไม่รับบันทึก จนผู้ดูแลขยับตัวนับเลขที่ข้ามช่วงเสี่ยง", go: "srv:recovery desk:home" },
  { id: "t_card", title: "ออกบัตร QR ให้ผู้ขาย", hint: "ข้อมูลหลัก › ผู้ขาย › บัตรคิวอาร์ แล้วไปสแกนบนมือถือ", go: "desk:sellerCard" },
  { id: "t_staffcard", title: "บัตรพนักงานต้องมี PIN", hint: "ออกบัตรเข้าใช้งาน แล้วตั้ง PIN 4-6 หลัก", go: "desk:staffCard" },
  { id: "t_import", title: "นำเข้าจาก Excel ทั้งไฟล์หรือไม่บันทึกเลย", hint: "ไฟล์ตัวอย่างมีแถวผิด — แก้ก่อนจึงบันทึกได้", go: "desk:import" },
  { id: "t_xls", title: "ส่งออก Excel แยกชีตตามหมวด", hint: "รายงาน › สรุปรับซื้อ › ส่งออก Excel แยกหมวด", go: "desk:reports/sum" },
  { id: "t_suspend", title: "ระงับร้านจากเว็บผู้ให้บริการ", hint: "ระงับ DEMO01 แล้วดูโปรแกรมหลังร้าน จากนั้นเปิดใช้งานกลับ", go: "prov:shops" },
  { id: "t_invoice", title: "ออกใบแจ้งค่าบริการพร้อม QR", hint: "ใบแจ้งหนี้ › ออกใบแจ้งหนี้ › บันทึกการชำระ", go: "prov:invoices" },
  { id: "t_theme", title: "มือถือแบบธีมมืด", hint: "เพิ่มเติม › ตั้งค่าร้าน › ธีมของแอป", go: "phone:settings" }
];
globalThis.TOURS = TOURS;

function renderStage() {
  $$("[data-s=net]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === S.sys.net)));
  $$("[data-s=srv]").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.v === "recovery") === S.sys.recovery)));
  $$("[data-s=pane]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === ST.pane)));
  $$("[data-s=show]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === ST.show)));
  $(".devices").dataset.show = ST.show === "phone" ? "phone" : "right";
  $("#desk").hidden = ST.pane !== "desk"; $("#prov").hidden = ST.pane !== "prov";
  const n = TOURS.filter((t) => S.done[t.id]).length;
  $("#tours").innerHTML = `<h2>${ic("check")}ลองทำ <span class="count">${n}/${TOURS.length} สำเร็จ</span></h2>
    <div class="tlist">${TOURS.map((t) => `<button class="tour ${S.done[t.id] ? "done" : ""}" data-s="tour" data-v="${t.id}"><span class="tick">${ic("check")}</span><span class="t"><b>${t.title}</b><span>${t.hint}</span></span></button>`).join("")}</div>`;
  $("#log").innerHTML = S.log.length ? S.log.map((l) => `<div class="${l.cls}"><span class="t">${thTime(l.at)}</span>${esc(l.text)}</div>`).join("") : `<div class="dim">ยังไม่มีคำขอ — ลองบันทึกบิลจากมือถือ ทุกคำขอที่ไปถึงเซิร์ฟเวอร์จะขึ้นที่นี่</div>`;
}

/* keep keyboard focus across re-renders */
function sigOf(el) {
  if (!el || el === document.body) return null;
  if (el.id) return "#" + CSS.escape(el.id);
  const keys = ["data-p", "data-d", "data-pv", "data-s", "data-v", "data-pf", "data-df", "data-nb", "data-ns", "data-i", "data-perm", "data-price", "data-mprice", "data-rv"];
  const sel = keys.filter((k) => el.hasAttribute(k)).map((k) => `[${k}="${CSS.escape(el.getAttribute(k))}"]`).join("");
  return sel ? el.tagName.toLowerCase() + sel : null;
}
function renderAll() {
  const sig = sigOf(document.activeElement);
  renderPhone(); renderDesk(); renderProv(); renderStage();
  if (sig && !document.activeElement?.matches?.("input,textarea,select") ) { const el = document.querySelector(sig); if (el && el !== document.activeElement) el.focus({ preventScroll: true }); }
}

function stageAct(a, v) {
  switch (a) {
    case "net": S.sys.net = v; log("dim", v === "on" ? "— เน็ตมือถือกลับมา: คิวส่งเริ่มส่งงานที่ค้าง —" : v === "off" ? "— มือถือออฟไลน์ —" : "— จำลอง: เซิร์ฟเวอร์รับคำขอได้ แต่คำตอบหายก่อนถึงมือถือ —"); break;
    case "srv": if (v === "recovery" && !S.sys.recovery) Server.enterRecovery(); if (v === "normal" && S.sys.recovery) Server.leaveRecovery(); break;
    case "pane": ST.pane = v; ST.show = v; break;
    case "show": ST.show = v; if (v !== "phone") ST.pane = v; break;
    case "tour": { const t = TOURS.find((x) => x.id === v); go(t.go, false); return; }
    case "reset":
      if (!confirm("ล้างทุกอย่างที่ลองทำ แล้วเริ่มจากข้อมูลตัวอย่างใหม่?")) return;
      seed(); Object.assign(P, { signed: true, user: "fai", tab: "home", sub: null, sheet: null, cart: null, sale: null });
      Object.assign(D, { page: "home", tab: {}, sel: {}, ov: null, drawer: null, palette: false, newBill: null, newSale: null, recv: null, msg: null, permDraft: null });
      Object.assign(V, { signed: false, tab: "shops", ov: null, msg: null }); toast("เริ่มใหม่จากข้อมูลตัวอย่างแล้ว"); break;
    default: return;
  }
  save(); renderAll(); pump();
}

/* ---------- wiring ---------- */
document.addEventListener("click", (e) => {
  const go_ = e.target.closest("[data-go]"); if (go_) { e.preventDefault(); go(go_.dataset.go); return; }
  const s = e.target.closest("[data-s]"); if (s) { stageAct(s.dataset.s, s.dataset.v); return; }
  const p = e.target.closest("#ph [data-p]"); if (p) { phoneAct(p.dataset.p, p.dataset.v, p, e); return; }
  const d = e.target.closest("#desk [data-d]"); if (d) { deskAct(d.dataset.d, d.dataset.v, d, e); return; }
  const pv = e.target.closest("#prov [data-pv]"); if (pv) { provAct(pv.dataset.pv, pv.dataset.v, pv, e); return; }
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.closest("#ph")) phoneInput(t);
  else if (t.closest("#desk") && t.type !== "checkbox" && t.type !== "file") deskInput(t, e);
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.closest("#ph") && t.tagName === "SELECT") phoneInput(t);
  else if (t.closest("#desk")) deskInput(t, e);
});
document.addEventListener("keydown", (e) => {
  deskKey(e);
  if (e.key === "Escape" && P.sheet && $("#ph").contains(document.activeElement)) { P.sheet = null; renderAll(); }
});
matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (S.phoneTheme === "system") renderPhone(); });

load();
renderAll(); pump();
setInterval(() => { const sb = $("#ph .sbar .num"); if (sb) sb.textContent = NOW().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }); }, 30000);
if (location.hash.startsWith("#go=")) go(decodeURIComponent(location.hash.slice(4)), true);
