"use strict";
/* The provider console (Vite + React in the real system): the SaaS operator, not a shop. */

const V = { signed: false, tab: "shops", ov: null, open: null, msg: null, err: "" };

function provShopRow(s) {
  return `<tr><td class="nw"><b>${s.code}</b></td><td>${esc(s.name)}</td><td>${s.status === "active" ? `<span class="st paid">เปิดใช้งาน</span>` : `<span class="st failed">ระงับ</span>`}</td><td class="nw">${thDate(s.since)}</td><td>${esc(s.note)}</td>
    <td class="r">${s.status === "active" ? `<button class="btn sm danger" data-pv="ask" data-v="suspend:${s.code}">ระงับการใช้งาน</button>` : `<button class="btn sm pri" data-pv="ask" data-v="activate:${s.code}">เปิดใช้งาน</button>`}</td></tr>`;
}
function provPage() {
  if (!V.signed) return `<div class="login"><div class="mark" style="width:44px;height:44px">${ic("store")}</div><h2 style="margin:6px 0 0;font-size:20px">ผู้ให้บริการ</h2><p class="hint" style="margin:0">คอนโซลของเจ้าของระบบ ใช้กุญแจเข้าระบบแยกจากฝั่งร้าน</p>
    <label class="f">ชื่อผู้ใช้<input id="pvU" value="provider" autocomplete="username"></label><label class="f">รหัสผ่าน<input id="pvP" type="password" value="demo-provider" autocomplete="current-password"></label>
    ${V.err ? `<div class="msg bad">${ic("warn")}<span>${esc(V.err)}</span></div>` : ""}<button class="btn pri" data-pv="login">เข้าสู่ระบบ</button></div>`;
  const pv = S.provider;
  const head = `<div class="ptop"><b>Recycle Online · ผู้ให้บริการ</b><span class="sp"></span><div class="bar" style="margin:0" role="group" aria-label="เมนู">${[["shops", "ร้านค้า"], ["invoices", "ใบแจ้งหนี้"]].map(([k, l]) => `<button class="fpill" data-pv="tab" data-v="${k}" aria-pressed="${V.tab === k}">${l}</button>`).join("")}</div><button class="btn sm quiet" data-pv="logout">${ic("logout")}ออก</button></div>
    ${V.msg ? `<div class="msg ${V.msg.kind}">${ic(V.msg.kind === "ok" ? "check" : "warn")}<span>${esc(V.msg.text)}</span></div>` : ""}`;
  if (V.tab === "shops") {
    return head + `<div class="kpis"><div class="kpi"><small>ร้านทั้งหมด</small><b>${pv.shops.length}</b></div><div class="kpi"><small>เปิดใช้งาน</small><b>${pv.shops.filter((s) => s.status === "active").length}</b></div><div class="kpi"><small>ใบแจ้งหนี้รอชำระ</small><b>${pv.invoices.filter((i) => i.status === "open").length}</b></div></div>
      <div class="tw"><table class="t"><thead><tr><th>รหัสร้าน</th><th>ร้าน</th><th>สถานะ</th><th>เริ่มใช้</th><th>หมายเหตุ</th><th></th></tr></thead><tbody>${pv.shops.map(provShopRow).join("")}</tbody></table></div>
      <p class="hint">ทุกการเปิด/ระงับต้องใส่เหตุผล และถูกบันทึกว่าใครทำเมื่อไร · ลองระงับ DEMO01 แล้วดูโปรแกรมหลังร้าน</p>`;
  }
  const last = pv.invoices.filter((i) => i.status === "open").slice(-1)[0];
  return head + `<div class="card" style="margin-bottom:12px"><b>ออกใบแจ้งค่าบริการ</b><div class="d-form" style="margin-top:8px">
      <label class="f">ร้าน<select id="ivShop"><option value="">— เลือก —</option>${pv.shops.map((s) => `<option value="${s.code}">${s.code} · ${esc(s.name)}</option>`).join("")}</select></label>
      <label class="f">จำนวนเงิน (บาท)<input id="ivAmt" value="990.00"></label><label class="f">ครบกำหนด<input id="ivDue" type="date" value="${dayKey(new Date(Date.now() + 14 * 86400000).toISOString())}"></label></div>
      <div class="bar"><span class="hint">ระบบกำหนดเลขที่ให้เอง</span><span class="sp"></span><button class="btn pri sm" data-pv="issue">ออกใบแจ้งหนี้</button></div></div>
    ${last ? `<div class="card" style="margin-bottom:12px;display:flex;gap:18px;align-items:center;flex-wrap:wrap">${qrSvg("promptpay:" + last.no, 140, "คิวอาร์พร้อมเพย์ " + last.no)}
      <div><div class="kicker">คิวอาร์พร้อมเพย์ของใบล่าสุด</div><b>${last.no}</b> · ${last.shop}<div class="num" style="font-size:24px;font-weight:600;color:var(--money)">${baht(last.amount)} บาท</div><div class="hint">ครบกำหนด ${thDay(last.due)}</div>
      <p class="hint" style="max-width:340px;margin:6px 0 0">ระบบจริงสร้าง QR พร้อมเพย์ที่สแกนจ่ายได้จากบัญชีของผู้ให้บริการ — ในตัวจำลองนี้เป็นลายตัวอย่าง สแกนจ่ายไม่ได้</p></div></div>` : ""}
    <div class="tw"><table class="t"><thead><tr><th>เลขที่</th><th>ร้าน</th><th class="r">จำนวนเงิน</th><th>ครบกำหนด</th><th>สถานะ</th><th></th></tr></thead><tbody>
    ${[...pv.invoices].reverse().map((i) => `<tr><td class="nw"><b>${i.no}</b></td><td>${i.shop}</td><td class="r num">${baht(i.amount)}</td><td class="nw">${thDay(i.due)}</td>
      <td>${i.status === "paid" ? `<span class="st paid">ชำระแล้ว</span>` : i.status === "void" ? `<span class="st void">ยกเลิก</span>` : `<span class="st unpaid">รอชำระ</span>`}${i.note ? `<div class="mini">${esc(i.note)}</div>` : ""}</td>
      <td class="r">${i.status === "open" ? (V.open === i.no ? `<div style="display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap"><input id="ivNote" class="cell" style="text-align:left;min-width:180px" placeholder="หลักฐานการชำระ หรือเหตุผลการยกเลิก" aria-label="หลักฐานการชำระ หรือเหตุผลการยกเลิก ${i.no}"><button class="btn sm pri" data-pv="paid" data-v="${i.no}">ชำระแล้ว</button><button class="btn sm danger" data-pv="voidInv" data-v="${i.no}">ยกเลิก</button></div>` : `<button class="btn sm" data-pv="openInv" data-v="${i.no}">บันทึกการชำระหรือยกเลิก</button>`) : ""}</td></tr>`).join("")}</tbody></table></div>`;
}
function provOverlay() {
  if (!V.ov) return "";
  const [op, code] = V.ov.split(":");
  return `<div class="overlay" data-pv="ovClose"><div class="in" role="dialog" aria-modal="true" aria-label="${op === "suspend" ? "ระงับการใช้งาน" : "เปิดใช้งาน"}"><h3>${op === "suspend" ? "ระงับการใช้งานร้าน " : "เปิดใช้งานร้าน "}${code}</h3>
    <p class="hint">${op === "suspend" ? "ร้านที่ถูกระงับยังเข้าสู่ระบบได้ และข้อมูลยังอยู่ครบ แต่ใช้งานโปรแกรมหลังร้านไม่ได้จนกว่าจะเปิดใช้งาน" : "ร้านจะกลับมาใช้งานได้ทันที"}</p>
    <label class="f">เหตุผล (อย่างน้อย 5 ตัวอักษร)<textarea id="pvWhy" rows="3"></textarea></label><div class="msg bad" id="pvErr" hidden></div>
    <div class="bar"><span class="sp"></span><button class="btn" data-pv="ovClose">กลับ</button><button class="btn ${op === "suspend" ? "danger" : "pri"}" data-pv="confirm" data-v="${V.ov}">${op === "suspend" ? "ยืนยันระงับ" : "ยืนยันเปิดใช้งาน"}</button></div></div></div>`;
}
function renderProv() {
  const el = $("#prov"); if (!el) return;
  el.innerHTML = `<div class="wbar"><i></i><i></i><i></i><span class="url">${ic("lock")}provider.recycle-online.example${V.signed ? "/" + V.tab : "/login"}</span></div><div class="pv">${provPage()}</div>${provOverlay()}`;
}
function provAct(a, v, t, e) {
  V.msg = a === "ovClose" ? V.msg : null;
  const pv = S.provider;
  switch (a) {
    case "login": {
      const u = $("#pvU").value.trim(), p = $("#pvP").value;
      if (!u || !p) { V.err = "กรอกชื่อผู้ใช้และรหัสผ่าน"; break; }
      if (u !== "provider") { V.err = "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง — ถ้าใส่ผิดหลายครั้ง ระบบจะล็อกชื่อผู้ใช้นี้ชั่วคราว รอสักครู่แล้วลองอีกครั้ง"; log("bad", "POST /provider/auth/login → 401"); break; }
      V.err = ""; V.signed = true; log("ok", "POST /provider/auth/login → 200 · โทเคนของผู้ให้บริการ (ใช้กับ API ฝั่งร้านไม่ได้)"); break;
    }
    case "logout": V.signed = false; break;
    case "tab": V.tab = v; V.open = null; break;
    case "ask": V.ov = v; break;
    case "ovClose": if (e && t.classList.contains("overlay") && e.target !== t) return; V.ov = null; break;
    case "confirm": {
      const why = $("#pvWhy").value.trim(); if (why.length < 5) { const x = $("#pvErr"); x.textContent = "กรุณาใส่เหตุผลอย่างน้อย 5 ตัวอักษร"; x.hidden = false; return; }
      const [op, code] = v.split(":"); const s = pv.shops.find((x) => x.code === code);
      s.status = op === "suspend" ? "suspended" : "active"; s.note = why;
      if (code === S.shop.code) { S.shop.status = s.status; S.shop.suspendReason = why; }
      pv.audit.unshift({ at: iso(), who: "provider", what: `${op} ${code}`, why });
      log(op === "suspend" ? "warn" : "ok", `POST /provider/shops/${code}/${op} → 200 · บันทึกผู้ทำและเหตุผล`);
      V.ov = null; V.msg = { kind: "ok", text: op === "suspend" ? `ระงับ ${code} แล้ว` : `เปิดใช้งาน ${code} แล้ว` };
      if (op === "suspend" && code === "DEMO01") done("t_suspend");
      break;
    }
    case "issue": {
      const shop = $("#ivShop").value, amt = satang($("#ivAmt").value), due = $("#ivDue").value;
      if (!shop) { V.msg = { kind: "bad", text: "ต้องเลือกร้าน" }; break; }
      if (!amt) { V.msg = { kind: "bad", text: "จำนวนเงินต้องมากกว่า 0 และทศนิยมไม่เกิน 2 ตำแหน่ง" }; break; }
      S.seq.INV += 1; const no = "INV-2026-" + S.seq.INV;
      pv.invoices.push({ no, shop, amount: amt, due, status: "open", note: "", at: iso() });
      log("ok", `POST /provider/invoices → 201 · ${no} ${baht(amt)} บาท`); V.msg = { kind: "ok", text: `ออกใบแจ้งหนี้ ${no} แล้ว` }; done("t_invoice"); break;
    }
    case "openInv": V.open = v; break;
    case "paid": case "voidInv": {
      const note = $("#ivNote").value.trim(); const inv = pv.invoices.find((i) => i.no === v);
      if (a === "voidInv" && note.length < 5) { V.msg = { kind: "bad", text: "ใส่เหตุผลการยกเลิกอย่างน้อย 5 ตัวอักษร" }; break; }
      inv.status = a === "paid" ? "paid" : "void"; inv.note = note || (a === "paid" ? "ชำระแล้ว" : ""); V.open = null;
      log("ok", `POST /provider/invoices/${v}/${a === "paid" ? "paid" : "void"} → 200`); V.msg = { kind: "ok", text: a === "paid" ? `บันทึกว่า ${v} ชำระแล้ว` : `ยกเลิก ${v} แล้ว` };
      if (a === "paid") done("t_inv_paid");
      break;
    }
    default: return;
  }
  save(); renderAll();
}
