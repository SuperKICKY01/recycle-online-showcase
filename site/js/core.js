"use strict";
/* Recycle Online showcase — core: utilities, icons, state, and the one "server" every client talks to.
   Money is integer satang, weight is integer grams (hard rule 1: never float). */

const LIVE = {
  url: "https://45-32-110-53.sslip.io",
  repo: "https://github.com/SuperKICKY01/recycle-online-showcase"
};

/* ---------- dom + text ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- integers only ---------- */
function parseDec(s, places) {
  s = String(s ?? "").trim().replace(/,/g, "");
  if (s === "") return null;
  if (!/^\d+(\.\d*)?$/.test(s)) return null;
  const [i, f = ""] = s.split(".");
  if (f.length > places) return null;
  return Number(i) * 10 ** places + Number((f + "0".repeat(places)).slice(0, places));
}
const grams = (s) => parseDec(s, 3);
const satang = (s) => parseDec(s, 2);
const fmtInt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
function fixed(v, p) {
  const neg = v < 0; v = Math.abs(Math.round(v)); const d = 10 ** p;
  return (neg ? "-" : "") + fmtInt(Math.floor(v / d)) + "." + String(v % d).padStart(p, "0");
}
const baht = (s) => fixed(s, 2);
const qty = (g) => { const t = fixed(g, 3).replace(/0+$/, "").replace(/\.$/, ""); return t || "0"; };
const plain2 = (s) => fixed(s, 2).replace(/,/g, "");
const mulDiv = (a, b, d) => Math.floor((a * b + Math.floor(d / 2)) / d); // round half up, integers
const lineAmount = (netG, priceS) => mulDiv(netG, priceS, 1000);

/* ---------- dates (store ISO, show พ.ศ.) ---------- */
const NOW = () => new Date();
const iso = (d = NOW()) => d.toISOString();
const dayKey = (isoStr) => { const d = new Date(isoStr); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const today = () => dayKey(iso());
const thDate = (s) => new Date(s).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" });
const thDay = (k) => thDate(k + "T12:00:00");
const thShort = (s) => new Date(s).toLocaleDateString("th-TH", { day: "numeric", month: "short" }) + " " + new Date(s).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
const thTime = (s) => new Date(s).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 3) | 8).toString(16); }));
const short = (id) => id.slice(0, 8) + "…";

/* ---------- icons: one stroke family, 24px grid, 1.75 stroke ---------- */
const ICONS = {
  home: "M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
  scale: "M5 20h14M12 4v16M7 7h10M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z",
  tag: "M3 12V4h8l10 10-8 8zM7.5 7.5h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  wifi: "M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01",
  wifioff: "M3 3l18 18M8.5 16a5 5 0 0 1 7 0M12 19.5h.01M5 12.5a10 10 0 0 1 5-2.7M2 9a15 15 0 0 1 4.5-3M17 10.7a10 10 0 0 1 2 1.8M12 4.5a15 15 0 0 1 10 4.5",
  bolt: "M13 2 4 14h7l-1 8 9-12h-7z",
  check: "M5 12.5l4.5 4.5L19 7",
  x: "M6 6l12 12M18 6 6 18",
  plus: "M12 5v14M5 12h14",
  search: "M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14zM20 20l-4-4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18h2v2M18 18h2v2",
  camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  card: "M3 6h18v12H3zM7 10h4M7 14h7M16 10h1",
  cash: "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v4M18 10v4",
  box: "M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8",
  chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-1-3-2 .2-1.3-1.3L17 5l-3-1-1 2h-2L10 4 7 5l.3 1.9L6 8.2 4 8l-1 3 2 1v0l-2 1 1 3 2-.2 1.3 1.3L7 19l3 1 1-2h2l1 2 3-1-.3-1.9 1.3-1.3 2 .2 1-3z",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  users: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 3.5 6",
  printer: "M7 8V3h10v5M7 17H4v-7h16v7h-3M7 14h10v7H7z",
  file: "M6 3h8l5 5v13H6zM14 3v5h5",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7",
  wallet: "M3 7h15a3 3 0 0 1 3 3v8H3zM3 7V6a2 2 0 0 1 2-2h11M16 13h2",
  store: "M4 9h16l-1-5H5zM5 9v11h14V9M9 20v-6h6v6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  lock: "M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
  arrowR: "M5 12h14M13 6l6 6-6 6",
  chevR: "M9 6l6 6-6 6",
  chevL: "M15 6l-6 6 6 6",
  refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeoff: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.5 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  warn: "M12 3 2 20h20zM12 10v4M12 17h.01",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  upload: "M12 20V9M7 14l5-5 5 5M5 4h14",
  key: "M15 9a4 4 0 1 1-3.6 5.7L4 22H2v-2l1-1h2v-2h2l2.3-2.3A4 4 0 0 1 15 9zM16.5 7.5h.01",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4",
  moon: "M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  history: "M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  server: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01",
  invoice: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4",
  pin: "M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6"
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[n] || ""}"/></svg>`;

/* ---------- decorative QR (never payable, never scannable to anything real) ---------- */
function qrSvg(seedStr, size = 132, label = "") {
  let h = 2166136261 >>> 0; for (const ch of seedStr) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const n = 25, c = 6; let r = "";
  const finder = (x, y) => `<rect x="${x * c}" y="${y * c}" width="${7 * c}" height="${7 * c}"/><rect x="${(x + 1) * c}" y="${(y + 1) * c}" width="${5 * c}" height="${5 * c}" fill="#fff"/><rect x="${(x + 2) * c}" y="${(y + 2) * c}" width="${3 * c}" height="${3 * c}"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if ((x < 8 && y < 8) || (x > 16 && y < 8) || (x < 8 && y > 16)) continue;
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    if ((h >>> 16) & 1) r += `<rect x="${x * c}" y="${y * c}" width="${c}" height="${c}"/>`;
  }
  return `<svg class="qr" viewBox="0 0 ${n * c} ${n * c}" width="${size}" height="${size}" role="img" aria-label="${esc(label || "คิวอาร์ตัวอย่าง")}"><rect width="100%" height="100%" fill="#fff"/><g fill="#1C1F24">${r}${finder(0, 0)}${finder(18, 0)}${finder(0, 18)}</g></svg>`;
}

/* ---------- reference data ---------- */
const GRADES0 = [{ code: "A", name: "A · ราคาดี" }, { code: "B", name: "B · ทั่วไป" }, { code: "C", name: "C · ขาจร" }];
const ROLES = [
  { code: "owner", name: "เจ้าของร้าน" }, { code: "admin", name: "แอดมิน" },
  { code: "cashier", name: "แคชเชียร์" }, { code: "staff", name: "พนักงานหน้าลาน" }
];
const PERMS = [
  ["purchase.create", "บันทึกบิลรับซื้อ"], ["purchase.read", "ดูบิลรับซื้อ"], ["purchase.void", "ยกเลิกบิล"],
  ["purchase.pay", "จ่ายเงินบิล"], ["sales.create", "ขายสินค้าและรับเงิน"], ["money.read", "ดูยอดเงินทั้งร้าน"],
  ["prices.edit", "แก้ราคารับซื้อ"], ["master.edit", "จัดการข้อมูลหลัก"], ["stock.adjust", "ปรับยอดสต็อก"],
  ["entries.create", "บันทึกรายจ่าย-รายรับอื่น"], ["reports.export", "ส่งออกรายงาน"], ["personal.read", "ดูข้อมูลส่วนบุคคล"]
];

let S;
function seed() {
  const now = Date.now();
  const ago = (days, mins = 0) => new Date(now - days * 86400000 - mins * 60000).toISOString();
  S = {
    v: 3,
    sys: { net: "on", recovery: false, seqGap: 0, version: "1.4.0" },
    shop: { code: "DEMO01", name: "ร้านสาธิต รับซื้อของเก่า", addr: "99/9 ถนนตัวอย่าง ต.ตัวอย่าง อ.เมือง", phone: "02-000-0000", status: "active", suspendReason: "" },
    seq: { B: 0, S: 0, R: 0, P: 0, E: 0, INV: 1 },
    grades: JSON.parse(JSON.stringify(GRADES0)),
    units: [{ code: "KG", name: "กิโลกรัม", short: "กก." }, { code: "PC", name: "ชิ้น", short: "ชิ้น" }],
    cats: [
      { code: "CU", name: "ทองแดง", color: "#B8592A" }, { code: "FE", name: "เหล็ก", color: "#595E66" },
      { code: "AL", name: "อะลูมิเนียม", color: "#7C8796" }, { code: "PA", name: "กระดาษ", color: "#A27B3B" },
      { code: "PL", name: "พลาสติก", color: "#2E7D5B" }, { code: "BT", name: "แบตเตอรี่", color: "#5B4B8A" }
    ],
    products: [
      { code: "CU-WIRE", name: "ทองแดงสายไฟ", cat: "CU", unit: "KG", method: "weight", buy: { A: 21250, B: 20500, C: 19800 }, sell: 22800, qtyM: 0, avg: 0, active: true },
      { code: "CU-PIPE", name: "ทองแดงท่อ", cat: "CU", unit: "KG", method: "weight", buy: { A: 19800, B: 19200, C: 18500 }, sell: 21300, qtyM: 0, avg: 0, active: true },
      { code: "FE-HEAVY", name: "เหล็กหนา", cat: "FE", unit: "KG", method: "weight", buy: { A: 1225, B: 1180, C: 1120 }, sell: 1390, qtyM: 0, avg: 0, active: true },
      { code: "FE-THIN", name: "เหล็กบาง / สังกะสี", cat: "FE", unit: "KG", method: "weight", buy: { A: 850, B: 800, C: 750 }, sell: 980, qtyM: 0, avg: 0, active: true },
      { code: "AL-CAN", name: "กระป๋องอะลูมิเนียม", cat: "AL", unit: "KG", method: "weight", buy: { A: 4800, B: 4650, C: 4500 }, sell: 5300, qtyM: 0, avg: 0, active: true },
      { code: "PA-CARTON", name: "กระดาษลัง", cat: "PA", unit: "KG", method: "weight", buy: { A: 345, B: 320, C: 300 }, sell: 420, qtyM: 0, avg: 0, active: true },
      { code: "PET-CLEAR", name: "ขวด PET ใส", cat: "PL", unit: "KG", method: "weight", buy: { A: 950, B: 900, C: 850 }, sell: 1150, qtyM: 0, avg: 0, active: true },
      { code: "BAT-CAR", name: "แบตเตอรี่รถยนต์", cat: "BT", unit: "PC", method: "piece", buy: { A: 18000, B: 17000, C: 16000 }, sell: 21000, qtyM: 0, avg: 0, active: true }
    ],
    sellers: [
      { code: "S001", name: "สมชาย ใจดี", grade: "B", phone: "081-000-0001", plate: "1กข 1234", idno: "0000000000011", addr: "หมู่ 1 ต.ตัวอย่าง", consent: { given: true, at: ago(30) }, photo: true, card: { issued: true, no: 1, revoked: false }, active: true },
      { code: "S002", name: "มานี มีนา", grade: "A", phone: "081-000-0002", plate: "2ขค 5678", idno: "0000000000022", addr: "หมู่ 2 ต.ตัวอย่าง", consent: { given: true, at: ago(20) }, photo: false, card: { issued: true, no: 1, revoked: false }, active: true },
      { code: "S003", name: "ปิติ ชูใจ", grade: "C", phone: "081-000-0003", plate: "", idno: "", addr: "", consent: null, photo: false, card: { issued: false, no: 0, revoked: false }, active: true },
      { code: "S004", name: "วีระ กล้าหาญ", grade: "B", phone: "081-000-0004", plate: "70-1234", idno: "0000000000044", addr: "หมู่ 4 ต.ตัวอย่าง", consent: { given: true, at: ago(9) }, photo: false, card: { issued: false, no: 0, revoked: false }, active: true }
    ],
    buyers: [
      { code: "C001", name: "บริษัท โลหะรีไซเคิล ตัวอย่าง จำกัด", phone: "02-111-1111", taxId: "0000000000001", addr: "นิคมตัวอย่าง", active: true },
      { code: "C002", name: "โรงกระดาษตัวอย่าง", phone: "02-222-2222", taxId: "", addr: "", active: true }
    ],
    users: [
      { u: "owner", name: "คุณสมศรี เจ้าของ", role: "owner", emp: "E001", phone: "089-000-0001", addr1: "", addr2: "", note: "", active: true, card: { issued: true, pin: true, revoked: false } },
      { u: "admin", name: "คุณเอ แอดมิน", role: "admin", emp: "E002", phone: "089-000-0002", addr1: "", addr2: "", note: "", active: true, card: { issued: false, pin: false, revoked: false } },
      { u: "cashier", name: "คุณบี แคชเชียร์", role: "cashier", emp: "E003", phone: "", addr1: "", addr2: "", note: "", active: true, card: { issued: false, pin: false, revoked: false } },
      { u: "fai", name: "ฝ้าย หน้าลาน", role: "staff", emp: "E004", phone: "", addr1: "", addr2: "", note: "", active: true, card: { issued: true, pin: true, revoked: false } }
    ],
    perms: {
      owner: Object.fromEntries(PERMS.map(([k]) => [k, true])),
      admin: Object.fromEntries(PERMS.map(([k]) => [k, k !== "personal.read"])),
      cashier: { "purchase.read": true, "purchase.pay": true, "sales.create": true, "money.read": true, "entries.create": true },
      staff: { "purchase.create": true, "purchase.read": true, "prices.edit": true, "sales.create": true, "purchase.pay": true }
    },
    entryTypes: [
      { code: "EX-FUEL", name: "ค่าน้ำมันรถ", kind: "expense", active: true }, { code: "EX-WAGE", name: "ค่าแรงรายวัน", kind: "expense", active: true },
      { code: "EX-ELEC", name: "ค่าไฟ", kind: "expense", active: true }, { code: "IN-SCRAP", name: "ขายเศษคัดทิ้ง", kind: "income", active: true }
    ],
    bills: [], sales: [], receipts: [], entries: [], moves: [], phone: [], phoneSales: [],
    shift: { open: true, openedAt: ago(0, 480), opening: 2000000 },
    printer: { paper: 58, via: "net", host: "192.168.1.50", port: 9100, share: "", codepage: 255 },
    provider: {
      shops: [
        { code: "DEMO01", name: "ร้านสาธิต รับซื้อของเก่า", status: "active", note: "—", since: ago(60) },
        { code: "DEMO02", name: "ร้านตัวอย่าง ลำดับสอง", status: "active", note: "—", since: ago(40) },
        { code: "DEMO03", name: "ร้านตัวอย่าง ลำดับสาม", status: "suspended", note: "ค้างชำระค่าบริการ ต.ค.", since: ago(90) }
      ],
      invoices: [{ no: "INV-2026-1", shop: "DEMO02", amount: 99000, due: dayKey(ago(5)), status: "paid", note: "โอนแล้ว อ้างอิง 0042", at: ago(12) }],
      audit: []
    },
    log: [], done: {}
  };
  // history: a few days of real-looking activity, all through the same server rules
  const hist = [
    [4, 300, "S002", [["CU-WIRE", 25000, 500, 0], ["FE-HEAVY", 80000, 0, 0]], "1กข 1234"],
    [3, 200, "S001", [["PA-CARTON", 118000, 2000, 0], ["PET-CLEAR", 32500, 1500, 0]], ""],
    [3, 120, "S004", [["AL-CAN", 42300, 1300, 0]], "70-1234"],
    [2, 260, "S003", [["FE-THIN", 150000, 0, 4500]], ""],
    [1, 220, "S002", [["CU-PIPE", 18400, 400, 0], ["BAT-CAR", 4000, 0, 0]], "2ขค 5678"],
    [0, 150, "S001", [["CU-WIRE", 12500, 300, 0]], "1กข 1234"],
    [0, 70, "S004", [["FE-HEAVY", 210000, 6000, 0], ["PA-CARTON", 54000, 1000, 0]], "70-1234"]
  ];
  for (const [d, m, sel, lines, plate] of hist) {
    const at = ago(d, m);
    const b = Server.buildBill({ seller: sel, plate, lines: lines.map(([code, gross, tare, ded]) => ({ code, gross, tare, dedMode: "kg", ded, reason: ded ? "ดินติด" : "", method: Server.product(code).method })) }, at);
    Server.createBill(b, at, true);
  }
  const all = S.bills;
  for (const b of all.slice(0, 5)) Server.payBill(b.id, "cash", "", true);
  Server.payBill(all[5].id, "transfer", "โอน 11:02", true);
  const s1 = Server.createSale({ buyer: "C001", lines: [{ code: "FE-HEAVY", q: 250000, price: 1390 }, { code: "CU-WIRE", q: 20000, price: 22800 }], received: 600000, method: "transfer" }, ago(1, 100), true);
  Server.createSale({ buyer: "C002", lines: [{ code: "PA-CARTON", q: 120000, price: 420 }], received: 0, method: "cash" }, ago(0, 40), true);
  Server.addEntry({ type: "EX-FUEL", amount: 80000, method: "cash", date: dayKey(ago(1)), ref: "", note: "เติมรถกระบะ" }, ago(1, 30), true);
  Server.addEntry({ type: "EX-WAGE", amount: 120000, method: "cash", date: today(), ref: "", note: "ค่าแรง 3 คน" }, ago(0, 20), true);
  Server.addEntry({ type: "IN-SCRAP", amount: 15000, method: "cash", date: today(), ref: "", note: "" }, ago(0, 10), true);
  void s1;
  S.log = [];
  return S;
}

/* ---------- persistence ---------- */
const KEY = "recycle-showcase-v3";
function load() {
  try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
  if (!S || S.v !== 3) seed();
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage blocked: state stays in memory */ } };

/* ---------- log + progress ---------- */
function log(cls, text) { S.log.unshift({ cls, text, at: iso() }); S.log = S.log.slice(0, 80); }
const Hooks = { after: [] };
function done(id) { if (!S.done[id]) { S.done[id] = true; toastDone(id); } }
function toastDone(id) { const t = (globalThis.TOURS || []).find((x) => x.id === id); if (t) toast("สำเร็จ: " + t.title, "ok"); }
let toastT;
function toast(msg, kind = "") {
  const t = $("#toast"); if (!t) return;
  t.textContent = msg; t.className = "toast " + kind; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200);
}

/* ---------- the server: the only place business rules live ---------- */
class Refusal extends Error { constructor(code, th) { super(th); this.code = code; } }

const Server = {
  product: (c) => S.products.find((p) => p.code === c),
  seller: (c) => S.sellers.find((s) => s.code === c),
  buyer: (c) => S.buyers.find((s) => s.code === c),
  cat: (c) => S.cats.find((x) => x.code === c),
  unit: (c) => S.units.find((u) => u.code === c),
  unitShort(code) { const p = this.product(code); return this.unit(p.unit).short; },
  can(role, perm) { return role === "owner" || !!(S.perms[role] || {})[perm]; },
  guardWrite(what) {
    if (S.sys.recovery) {
      log("bad", `${what} → 503 server_in_recovery · ปฏิเสธการบันทึก ไม่มีแถวใดถูกเขียน`);
      throw new Refusal("server_in_recovery", "ระบบกำลังกู้ข้อมูลจากสำรอง — ตอนนี้ยังบันทึกไม่ได้ ข้อมูลเดิมยังเปิดดูได้ตามปกติ");
    }
  },
  nextDoc(kind) {
    S.seq[kind] += 1;
    const y = new Date().getFullYear() + 543;
    return `${kind === "B" ? "B" : kind === "S" ? "S" : kind === "R" ? "R" : "E"}-${y}-${S.seq[kind]}`;
  },
  /* a purchase line: gross − tare − deduction = net; amount = net × price (or pieces × price, or lump) */
  calcLine(l, grade) {
    const p = this.product(l.code);
    const list = p.buy[grade] ?? null;
    const unit = l.unit == null ? list : l.unit;
    const r = { code: l.code, method: l.method || p.method, gross: l.gross ?? 0, tare: l.tare ?? 0, dedMode: l.dedMode || "kg", ded: l.ded ?? 0, dedPct: l.dedPct ?? 0, reason: (l.reason || "").trim(), list, unit, net: 0, dedG: 0, amount: 0, err: "" };
    if (r.method === "piece") {
      if (!(r.gross > 0)) r.err = "กรอกจำนวนชิ้น";
      else if (unit == null) r.err = "ไม่มีราคาตามเกรด";
      r.net = r.gross; r.amount = r.err ? 0 : mulDiv(r.gross, unit, 1000);
      return r;
    }
    if (!(r.gross > 0)) { r.err = "กรอกน้ำหนักรวม"; return r; }
    if (r.tare > r.gross) { r.err = "ภาชนะหนักกว่าน้ำหนักรวม"; return r; }
    const base = r.gross - r.tare;
    r.dedG = r.dedMode === "pct" ? mulDiv(base, r.dedPct, 10000) : r.ded;
    if (r.dedG > base) { r.err = "หักมากกว่าน้ำหนักหลังหักภาชนะ"; return r; }
    if (r.dedG > 0 && !r.reason) { r.err = "ต้องระบุเหตุผลที่หัก"; return r; }
    r.net = base - r.dedG;
    if (r.method === "lump") { if (!(l.lump > 0)) { r.err = "กรอกราคาเหมา"; return r; } r.amount = l.lump; r.unit = null; return r; }
    if (unit == null) { r.err = "ไม่มีราคาตามเกรด"; return r; }
    r.amount = lineAmount(r.net, unit);
    return r;
  },
  buildBill(draft, at = iso()) {
    const s = this.seller(draft.seller);
    const lines = draft.lines.map((l) => this.calcLine(l, s.grade));
    return { id: uuid(), key: uuid(), seller: s.code, grade: s.grade, plate: draft.plate || "", lines, total: lines.reduce((a, l) => a + l.amount, 0), deviceAt: at, by: draft.by || "fai" };
  },
  stockIn(code, q, unitCost, ref, at) {
    const p = this.product(code);
    const newQ = p.qtyM + q;
    p.avg = newQ > 0 ? Math.floor((p.qtyM * p.avg + q * unitCost + Math.floor(newQ / 2)) / newQ) : unitCost;
    p.qtyM = newQ;
    S.moves.unshift({ at, code, q, cost: unitCost, ref });
  },
  stockOut(code, q, ref, at) {
    const p = this.product(code); const cost = mulDiv(q, p.avg, 1000);
    p.qtyM -= q; S.moves.unshift({ at, code, q: -q, cost: p.avg, ref }); return cost;
  },
  createBill(b, at = iso(), quiet = false) {
    const found = S.bills.find((x) => x.key === b.key);
    if (found) {
      if (found.total !== b.total || found.lines.length !== b.lines.length) {
        log("bad", `POST /bills key=${short(b.key)} → 409 เนื้อหาไม่ตรงกับครั้งแรก · ไม่บันทึก`);
        throw new Refusal("idempotency_mismatch", "กุญแจเดิมแต่ข้อมูลไม่ตรงกับครั้งแรก — ระบบไม่บันทึก");
      }
      log("warn", `POST /bills key=${short(b.key)} → 200 มีแล้ว · คืนบิลเดิม ${found.docNo} (ไม่สร้างใหม่)`);
      return { status: 200, bill: found };
    }
    if (!quiet) this.guardWrite(`POST /bills key=${short(b.key)}`);
    const nb = JSON.parse(JSON.stringify(b));
    nb.docNo = this.nextDoc("B"); nb.serverAt = at; nb.void = null; nb.payments = [];
    S.bills.push(nb);
    for (const l of nb.lines) {
      const unitCost = l.net > 0 ? Math.floor((l.amount * 1000 + Math.floor(l.net / 2)) / l.net) : 0;
      this.stockIn(l.code, l.net, unitCost, nb.docNo, at);
    }
    if (!quiet) log("ok", `POST /bills key=${short(b.key)} → 201 Created · ออกเลขที่ ${nb.docNo}`);
    return { status: 201, bill: nb };
  },
  paid(b) { return b.payments.reduce((a, p) => a + p.amount, 0); },
  payBill(id, method, ref, quiet = false) {
    const b = S.bills.find((x) => x.id === id);
    if (!quiet) this.guardWrite(`POST /bills/${b.docNo}/payments`);
    if (b.void) throw new Refusal("bill_voided", "บิลนี้ถูกยกเลิกแล้ว จ่ายเงินไม่ได้");
    const due = b.total - this.paid(b);
    if (due <= 0) throw new Refusal("already_paid", "บิลนี้จ่ายครบแล้ว");
    b.payments.push({ id: uuid(), amount: due, method, ref, at: iso(), shift: method === "cash" ? "open" : null });
    if (!quiet) log("ok", `POST /bills/${b.docNo}/payments ${method === "cash" ? "เงินสด" : "โอน"} ${baht(due)} → 201 · ${method === "cash" ? "เงินสดออกจากลิ้นชักของกะที่เปิดอยู่" : "ไม่เกี่ยวกับลิ้นชักเงินสด"}`);
    return due;
  },
  voidBill(id, reason, by) {
    const b = S.bills.find((x) => x.id === id);
    this.guardWrite(`POST /bills/${b.docNo}/void`);
    if (b.void) throw new Refusal("already_voided", "บิลนี้ถูกยกเลิกไปก่อนแล้ว — เหตุผลของคุณไม่ได้ถูกบันทึก");
    b.void = { at: iso(), by, reason };
    for (const l of b.lines) this.stockOut(l.code, l.net, `${b.docNo} ยกเลิก`, iso());
    log("ok", `POST /bills/${b.docNo}/void → 200 · ยกเลิกแล้ว ไม่ลบ · เลขที่ไม่ถูกใช้ซ้ำ`);
  },
  createSale(d, at = iso(), quiet = false) {
    if (d.key) { const f = S.sales.find((x) => x.key === d.key); if (f) { log("warn", `POST /sales key=${short(d.key)} → 200 มีแล้ว · ${f.docNo}`); return f; } }
    if (!quiet) this.guardWrite("POST /sales");
    const lines = d.lines.map((l) => ({ code: l.code, q: l.q, price: l.price, amount: mulDiv(l.q, l.price, 1000) }));
    const total = lines.reduce((a, l) => a + l.amount, 0);
    if (d.received > total) throw new Refusal("over_receive", "ยอดรับเงินมากกว่ายอดขาย");
    const sale = { id: uuid(), key: d.key || uuid(), docNo: this.nextDoc("S"), buyer: d.buyer, lines, total, cost: 0, at, void: null, by: d.by || "owner" };
    for (const l of lines) { l.cost = this.stockOut(l.code, l.q, sale.docNo, at); sale.cost += l.cost; }
    S.sales.push(sale);
    if (d.received > 0) this.receive(d.buyer, d.received, d.method, [{ sale: sale.id, amount: d.received }], at, true);
    if (!quiet) log("ok", `POST /sales → 201 · ${sale.docNo} ตัดสต็อก ${lines.length} รายการ · ต้นทุน ${baht(sale.cost)}`);
    return sale;
  },
  received(saleId) { return S.receipts.reduce((a, r) => a + r.alloc.filter((x) => x.sale === saleId).reduce((b, x) => b + x.amount, 0), 0); },
  receive(buyer, amount, method, alloc, at = iso(), quiet = false) {
    if (!quiet) this.guardWrite("POST /sale-receipts");
    for (const a of alloc) {
      const s = S.sales.find((x) => x.id === a.sale);
      if (s.void) throw new Refusal("bill_voided", "บิลขายที่เลือกถูกยกเลิกแล้ว");
      if (a.amount > s.total - this.received(s.id)) throw new Refusal("over_outstanding", "ยอดรับเงินมากกว่ายอดค้างรับ");
    }
    const r = { id: uuid(), docNo: this.nextDoc("R"), buyer, amount, method, alloc, at };
    S.receipts.push(r);
    if (!quiet) log("ok", `POST /sale-receipts ${baht(amount)} → 201 · ${r.docNo}`);
    return r;
  },
  voidSale(id, reason, by) {
    const s = S.sales.find((x) => x.id === id);
    this.guardWrite(`POST /sales/${s.docNo}/void`);
    s.void = { at: iso(), by, reason };
    for (const l of s.lines) this.stockIn(l.code, l.q, Math.floor((l.cost * 1000) / Math.max(l.q, 1)), `${s.docNo} ยกเลิก`, iso());
    log("ok", `POST /sales/${s.docNo}/void → 200 · คืนสต็อกแล้ว`);
  },
  adjust(code, q, reason, by) {
    this.guardWrite("POST /stock/adjustments");
    const p = this.product(code);
    if (q > 0) this.stockIn(code, q, p.avg, "ปรับยอด: " + reason, iso()); else this.stockOut(code, -q, "ปรับยอด: " + reason, iso());
    log("ok", `POST /stock/adjustments ${code} ${q > 0 ? "+" : ""}${qty(q)} → 201 · ไม่แก้รายการเดิม`);
  },
  addEntry(e, at = iso(), quiet = false) {
    if (!quiet) this.guardWrite("POST /entries");
    const t = S.entryTypes.find((x) => x.code === e.type);
    const en = { id: uuid(), docNo: this.nextDoc("E"), ...e, kind: t.kind, at, by: e.by || "owner", void: null };
    S.entries.unshift(en);
    if (!quiet) log("ok", `POST /entries ${t.name} ${baht(e.amount)} → 201 · ${en.docNo}`);
    return en;
  },
  setPrices(changes, by) {
    this.guardWrite("PUT /prices");
    let n = 0;
    for (const [code, g, v] of changes) { const p = this.product(code); if (p.buy[g] !== v) { p.buy[g] = v; n++; } }
    log("ok", `PUT /prices → 200 · เปลี่ยน ${n} ราคา โดย ${by} (บิลเก่าไม่ถูกคำนวณใหม่)`);
    return n;
  },
  /* restore drill: the server comes back from a backup in recovery mode and refuses writes until counters pass the high-water mark */
  enterRecovery() { S.sys.recovery = true; log("bad", "— จำลอง: กู้ฐานข้อมูลจากไฟล์สำรอง · เซิร์ฟเวอร์เข้าโหมดกู้คืน ปฏิเสธการบันทึกทุกชนิด —"); },
  leaveRecovery() {
    const gap = 20; S.sys.recovery = false;
    for (const k of ["B", "S", "R", "E"]) S.seq[k] += gap;
    log("ok", `POST /admin/recovery/raise-counters → 200 · ตัวนับเลขที่เอกสารขยับข้ามช่วงเสี่ยง +${gap} (ยอมให้เลขข้าม แต่ห้ามออกเลขที่พิมพ์ไปแล้วซ้ำ)`);
    done("t_recovery");
  }
};

/* ---------- derived figures ---------- */
const Fig = {
  dayBills: (k) => S.bills.filter((b) => dayKey(b.serverAt) === k),
  daySales: (k) => S.sales.filter((s) => dayKey(s.at) === k),
  day(k) {
    const bills = this.dayBills(k).filter((b) => !b.void), sales = this.daySales(k).filter((s) => !s.void);
    const ents = S.entries.filter((e) => e.date === k && !e.void);
    const buy = bills.reduce((a, b) => a + b.total, 0), sell = sales.reduce((a, s) => a + s.total, 0), cost = sales.reduce((a, s) => a + s.cost, 0);
    const inc = ents.filter((e) => e.kind === "income").reduce((a, e) => a + e.amount, 0);
    const exp = ents.filter((e) => e.kind === "expense").reduce((a, e) => a + e.amount, 0);
    const paidOut = S.bills.flatMap((b) => b.payments).filter((p) => dayKey(p.at) === k).reduce((a, p) => a + p.amount, 0);
    const recvIn = S.receipts.filter((r) => dayKey(r.at) === k).reduce((a, r) => a + r.amount, 0);
    const weight = bills.reduce((a, b) => a + b.lines.filter((l) => l.method !== "piece").reduce((x, l) => x + l.net, 0), 0);
    return { buy, sell, gp: sell - cost, inc, exp, cashNet: recvIn + inc - paidOut - exp, result: sell - cost + inc - exp, bills: bills.length, sales: sales.length, weight };
  },
  unpaid: () => S.bills.filter((b) => !b.void && Server.paid(b) < b.total),
  drawer() {
    const cashOut = S.bills.flatMap((b) => b.payments).filter((p) => p.method === "cash" && dayKey(p.at) === today()).reduce((a, p) => a + p.amount, 0);
    const cashIn = S.receipts.filter((r) => r.method === "cash" && dayKey(r.at) === today()).reduce((a, r) => a + r.amount, 0);
    const ent = S.entries.filter((e) => e.method === "cash" && e.date === today() && !e.void).reduce((a, e) => a + (e.kind === "income" ? e.amount : -e.amount), 0);
    return { opening: S.shift.opening, cashOut, cashIn, ent, expected: S.shift.opening - cashOut + cashIn + ent };
  },
  stockValue: () => S.products.reduce((a, p) => a + Math.max(0, mulDiv(p.qtyM, p.avg, 1000)), 0)
};
