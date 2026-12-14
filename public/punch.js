const $ = (id) => document.getElementById(id);
const TZ = "Asia/Tokyo";
const fmtTime = (d) => new Intl.DateTimeFormat("ja-JP", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
let staff = [];
let selected = null;
let resetTimer = null;

function tick() {
  const now = new Date();
  $("date").textContent = new Intl.DateTimeFormat("ja-JP", { timeZone: TZ, year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(now);
  $("time").textContent = new Intl.DateTimeFormat("ja-JP", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(now);
}
setInterval(tick, 1000);
tick();

function show(step) {
  for (const id of ["step-select", "step-action", "step-result"]) $(id).classList.toggle("hidden", id !== step);
}

async function loadStaff() {
  const res = await fetch("/api/staff");
  const data = await res.json();
  staff = data.staff || [];
  const list = $("staff-list");
  list.replaceChildren();
  for (const s of staff) {
    const b = document.createElement("button");
    b.className = "staff-btn" + (s.workingSince ? " working" : "");
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = s.name;
    const st = document.createElement("span");
    st.className = "badge";
    st.textContent = s.workingSince ? `勤務中 ${fmtTime(new Date(s.workingSince))}〜` : "";
    b.append(name, st);
    b.onclick = () => select(s);
    list.append(b);
  }
  $("empty").classList.toggle("hidden", staff.length > 0);
}

function select(s) {
  selected = s;
  $("sel-name").textContent = s.name;
  $("sel-status").textContent = s.workingSince ? `${fmtTime(new Date(s.workingSince))} から勤務中です` : "まだ出勤していません";
  $("btn-in").disabled = !!s.workingSince;
  $("btn-out").disabled = !s.workingSince;
  show("step-action");
}

function getLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ error: "この端末は位置情報に対応していません" });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) => resolve({ error: e.code === 1 ? "位置情報の利用が許可されていません" : "位置情報を取得できませんでした" }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

async function punch(action) {
  const label = action === "in" ? "出勤" : "退勤";
  show("step-result");
  $("result-msg").textContent = "位置情報を取得しています…";
  $("result-msg").className = "result";
  $("result-sub").textContent = "";

  let location = await getLocation();
  if (location.error) {
    const ok = confirm(`${location.error}。\n位置情報なしで${label}を記録しますか？`);
    if (!ok) return select(selected);
    location = null;
  }

  $("result-msg").textContent = "記録しています…";
  try {
    const res = await fetch("/api/clock", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ staffId: selected.id, action, location }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "記録できませんでした");
    $("result-msg").textContent = `${data.name}さん　${label}しました`;
    $("result-msg").className = "result ok " + action;
    $("result-sub").textContent = `${fmtTime(new Date(data.at))}` + (data.hasLocation ? "" : "（位置情報なし）") + (action === "in" ? "　今日もよろしくお願いします" : "　おつかれさまでした");
  } catch (e) {
    $("result-msg").textContent = e.message;
    $("result-msg").className = "result ng";
  }
  clearTimeout(resetTimer);
  resetTimer = setTimeout(reset, 4000);
}

async function reset() {
  selected = null;
  await loadStaff().catch(() => {});
  show("step-select");
}

$("btn-in").onclick = () => punch("in");
$("btn-out").onclick = () => punch("out");
$("btn-back").onclick = () => show("step-select");
$("step-result").onclick = () => { clearTimeout(resetTimer); reset(); };
loadStaff().catch(() => { $("empty").textContent = "読み込みに失敗しました。再読み込みしてください。"; $("empty").classList.remove("hidden"); });
// 置きっぱなしの端末でも状態が古くならないよう定期更新
setInterval(() => { if (!$("step-select").classList.contains("hidden")) loadStaff().catch(() => {}); }, 60000);
