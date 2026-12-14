const $ = (id) => document.getElementById(id);
const TZ = "Asia/Tokyo";
const dtf = (opts) => new Intl.DateTimeFormat("ja-JP", { timeZone: TZ, ...opts });
const fDate = dtf({ month: "numeric", day: "numeric", weekday: "short" });
const fTime = dtf({ hour: "2-digit", minute: "2-digit" });
const fYmd = dtf({ year: "numeric", month: "2-digit", day: "2-digit" });
let report = null;
let staffAll = [];
const expanded = new Set();

async function api(path, opts = {}) {
  const res = await fetch(path, {
    ...opts,
    headers: opts.body ? { "content-type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && !path.endsWith("/login")) { showLogin(); throw new Error(data.error); }
  if (!res.ok) throw new Error(data.error || "エラーが発生しました");
  return data;
}

const hm = (min) => `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
const hmJa = (min) => `${Math.floor(min / 60)}時間${String(min % 60).padStart(2, "0")}分`;
// ISO → datetime-local 用の日本時間文字列
function toLocalInput(iso) {
  if (!iso) return "";
  return new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 16);
}
const fromLocalInput = (v) => (v ? new Date(v + ":00+09:00").toISOString() : null);
function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...children.filter((c) => c != null));
  return e;
}
function mapLink(lat, lng, acc) {
  if (lat == null) return el("span", { className: "muted", textContent: "なし" });
  return el("a", {
    href: `https://www.google.com/maps?q=${lat},${lng}`,
    target: "_blank",
    rel: "noopener",
    textContent: "地図",
    title: acc ? `誤差 約${Math.round(acc)}m` : "",
  });
}

// ---------- ログイン ----------
function showLogin() { $("app").classList.add("hidden"); $("login").classList.remove("hidden"); $("password").focus(); }
function showApp() { $("login").classList.add("hidden"); $("app").classList.remove("hidden"); }
$("login-form").onsubmit = async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  try {
    await api("/api/admin/login", { method: "POST", body: { password: $("password").value } });
    $("password").value = "";
    showApp();
    loadAll();
  } catch (err) { $("login-error").textContent = err.message; }
};
$("logout").onclick = async () => { await api("/api/admin/logout", { method: "POST" }).catch(() => {}); showLogin(); };

// ---------- タブ ----------
document.querySelectorAll("button[data-tab]").forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll("button[data-tab]").forEach((x) => x.classList.toggle("active", x === b));
    $("tab-report").classList.toggle("hidden", b.dataset.tab !== "report");
    $("tab-staff").classList.toggle("hidden", b.dataset.tab !== "staff");
  };
});

// ---------- 月次集計 ----------
function currentMonth() { return fYmd.format(new Date()).replaceAll("/", "-").slice(0, 7); }
function shiftMonth(delta) {
  const [y, m] = $("month").value.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  $("month").value = d.toISOString().slice(0, 7);
  loadReport();
}
$("prev").onclick = () => shiftMonth(-1);
$("next").onclick = () => shiftMonth(1);
$("month").onchange = () => loadReport();

async function loadReport() {
  report = await api(`/api/admin/report?month=${$("month").value}`);
  renderReport();
}

function renderReport() {
  const body = $("summary-body");
  body.replaceChildren();
  for (const s of report.staff) {
    const open = expanded.has(s.id);
    const row = el("tr", { className: "staff-row" + (open ? " open" : "") },
      el("td", {}, (open ? "▼ " : "▶ ") + s.name, s.active ? null : el("span", { className: "muted", textContent: "（無効）" })),
      el("td", { textContent: `${s.days}日` }),
      el("td", { textContent: hmJa(s.totalMinutes) }),
      el("td", {}, s.openCount ? el("span", { className: "badge warn", textContent: `勤務中/退勤なし ${s.openCount}件` }) : null),
    );
    row.onclick = () => { open ? expanded.delete(s.id) : expanded.add(s.id); renderReport(); };
    body.append(row);
    if (open) body.append(el("tr", { className: "detail" }, el("td", { colSpan: 4 }, detailTable(s))));
  }
  if (!report.staff.length) body.append(el("tr", {}, el("td", { colSpan: 4, className: "muted", textContent: "データがありません" })));
}

function detailTable(s) {
  if (!s.shifts.length) return el("p", { className: "muted", textContent: "この月の記録はありません" });
  const tbody = el("tbody");
  for (const sh of s.shifts) {
    const edit = el("button", { textContent: "修正" });
    edit.onclick = () => openShiftDialog(sh);
    const del = el("button", { textContent: "削除", className: "danger" });
    del.onclick = async () => {
      if (!confirm(`${s.name}さん ${fDate.format(new Date(sh.clockInAt))} の記録を削除しますか？`)) return;
      try { await api(`/api/admin/shifts/${sh.id}`, { method: "DELETE" }); loadReport(); } catch (e) { alert(e.message); }
    };
    tbody.append(el("tr", {},
      el("td", { textContent: fDate.format(new Date(sh.clockInAt)) }),
      el("td", {}, fTime.format(new Date(sh.clockInAt)), " ", mapLink(sh.clockInLat, sh.clockInLng, sh.clockInAccuracy)),
      el("td", {}, sh.clockOutAt ? fTime.format(new Date(sh.clockOutAt)) : el("span", { className: "badge warn", textContent: "未退勤" }),
        " ", sh.clockOutAt ? mapLink(sh.clockOutLat, sh.clockOutLng, sh.clockOutAccuracy) : null),
      el("td", { textContent: sh.minutes != null ? hm(sh.minutes) : "-" }),
      el("td", {}, sh.edited ? el("span", { className: "muted", textContent: "修正済" }) : null),
      el("td", { className: "ops" }, edit, del),
    ));
  }
  return el("table", { className: "detail-table" },
    el("thead", {}, el("tr", {}, ...["日付", "出勤", "退勤", "勤務時間", "", ""].map((t) => el("th", { textContent: t })))),
    tbody);
}

// ---------- 打刻の修正・追加 ----------
let editing = null; // null = 新規追加
function openShiftDialog(sh) {
  editing = sh;
  $("shift-title").textContent = sh ? "打刻の修正" : "打刻を追加";
  $("shift-staff-label").classList.toggle("hidden", !!sh);
  $("shift-staff").replaceChildren(...staffAll.filter((s) => s.active).map((s) => el("option", { value: s.id, textContent: s.name })));
  $("shift-in").value = sh ? toLocalInput(sh.clockInAt) : "";
  $("shift-out").value = sh ? toLocalInput(sh.clockOutAt) : "";
  $("shift-error").textContent = "";
  $("shift-dialog").showModal();
}
$("add-shift").onclick = () => openShiftDialog(null);
$("shift-save").onclick = async (e) => {
  e.preventDefault();
  if (!$("shift-in").value) { $("shift-error").textContent = "出勤時刻を入力してください"; return; }
  const body = { clockIn: fromLocalInput($("shift-in").value), clockOut: fromLocalInput($("shift-out").value) };
  try {
    if (editing) await api(`/api/admin/shifts/${editing.id}`, { method: "PATCH", body });
    else await api("/api/admin/shifts", { method: "POST", body: { ...body, staffId: Number($("shift-staff").value) } });
    $("shift-dialog").close();
    loadReport();
  } catch (err) { $("shift-error").textContent = err.message; }
};

// ---------- CSV ----------
$("csv").onclick = () => {
  if (!report) return;
  const rows = [["スタッフ", "日付", "出勤", "退勤", "勤務時間(分)", "勤務時間", "出勤位置", "退勤位置"]];
  for (const s of report.staff) {
    for (const sh of s.shifts) {
      const loc = (lat, lng) => (lat == null ? "" : `${lat},${lng}`);
      rows.push([
        s.name,
        fYmd.format(new Date(sh.clockInAt)),
        fTime.format(new Date(sh.clockInAt)),
        sh.clockOutAt ? fTime.format(new Date(sh.clockOutAt)) : "",
        sh.minutes ?? "",
        sh.minutes != null ? hm(sh.minutes) : "",
        loc(sh.clockInLat, sh.clockInLng),
        loc(sh.clockOutLat, sh.clockOutLng),
      ]);
    }
  }
  rows.push([]);
  rows.push(["集計", "出勤日数", "", "", "勤務時間(分)", "勤務時間"]);
  for (const s of report.staff) rows.push([s.name, s.days, "", "", s.totalMinutes, hm(s.totalMinutes)]);
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv" }); // BOM 付きで Excel でも文字化けしない
  const a = el("a", { href: URL.createObjectURL(blob), download: `timecard-${report.month}.csv` });
  a.click();
  URL.revokeObjectURL(a.href);
};

// ---------- スタッフ管理 ----------
async function loadStaff() {
  staffAll = (await api("/api/admin/staff")).staff;
  const body = $("staff-body");
  body.replaceChildren();
  for (const s of staffAll) {
    const rename = el("button", { textContent: "名前変更" });
    rename.onclick = async () => {
      const name = prompt("新しい名前", s.name);
      if (!name || name === s.name) return;
      try { await api(`/api/admin/staff/${s.id}`, { method: "PATCH", body: { name } }); loadAll(); } catch (e) { alert(e.message); }
    };
    const toggle = el("button", { textContent: s.active ? "無効にする" : "有効にする", className: s.active ? "danger" : "" });
    toggle.onclick = async () => {
      if (s.active && !confirm(`${s.name}さんを無効にしますか？（打刻画面に表示されなくなります。記録は残ります）`)) return;
      try { await api(`/api/admin/staff/${s.id}`, { method: "PATCH", body: { active: !s.active } }); loadAll(); } catch (e) { alert(e.message); }
    };
    body.append(el("tr", {},
      el("td", { textContent: s.name }),
      el("td", {}, s.active ? "有効" : el("span", { className: "muted", textContent: "無効" })),
      el("td", { className: "ops" }, rename, toggle)));
  }
}
$("staff-form").onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api("/api/admin/staff", { method: "POST", body: { name: $("staff-name").value } });
    $("staff-name").value = "";
    loadAll();
  } catch (err) { alert(err.message); }
};

async function loadAll() { await Promise.all([loadStaff(), loadReport()]); }

// ---------- 起動 ----------
$("month").value = currentMonth();
api("/api/admin/session").then(() => { showApp(); loadAll(); }).catch(() => showLogin());
