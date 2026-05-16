// RailTrack — clean frontend
const $ = (id) => document.getElementById(id);
let lastListContext = null;
let currentTrainNo = null;

// ============ View switching ============
function show(viewId) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  $(viewId).classList.add("active");
  window.scrollTo(0, 0);
}
function goHome() { show("home-view"); }
function goBackToList() {
  if (lastListContext) show("list-view");
  else show("home-view");
}

// ============ Tabs (route / number) ============
document.querySelectorAll(".stab").forEach(tab => {
  tab.onclick = () => {
    document.querySelectorAll(".stab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    const mode = tab.dataset.mode;
    $("route-form").classList.toggle("hidden", mode !== "route");
    $("number-form").classList.toggle("hidden", mode !== "number");
  };
});

// Default date = today
$("date").value = new Date().toISOString().split("T")[0];

function swapStations() {
  const f = $("from").value;
  $("from").value = $("to").value;
  $("to").value = f;
}

// ============ Search by route ============
async function searchRoute() {
  const from = $("from").value.trim().toUpperCase();
  const to = $("to").value.trim().toUpperCase();
  const date = $("date").value;
  if (!from || !to || !date) return alert("Enter From, To and Date");

  lastListContext = { from, to, date };
  $("top-route").textContent = `${from} → ${to}`;
  $("top-meta").textContent = date;
  $("list-results").innerHTML = skeletonList(3);
  show("list-view");

  try {
    const res = await fetch(`/api/trains-between?from=${from}&to=${to}&date=${date}`);
    const data = await res.json();
    const trains = Array.isArray(data) ? data : (data.trains || data.data || []);
    if (trains.length > 0) {
      renderTrainList(trains, from, to);
    } else if (Array.isArray(data.connections) && data.connections.length) {
      renderConnections(data.connections, from, to);
    } else {
      $("list-results").innerHTML = `
        <div class="empty">
          <div class="icon">🚉</div>
          <div class="msg">No trains found</div>
          <div class="hint">${data.message || `Between ${from} and ${to} on the selected date.`}</div>
        </div>`;
    }
  } catch (e) {
    $("list-results").innerHTML = `<div class="empty">Could not load trains.<br/>${e.message}</div>`;
  }
}

function renderConnections(conns, from, to) {
  $("list-results").innerHTML = `
    <div style="background:#fff7ed;border:1px solid #fdba74;color:#9a3412;padding:.7rem 1rem;border-radius:10px;margin-bottom:.8rem;font-size:.9rem">
      No direct trains between <b>${from}</b> and <b>${to}</b>. Here are connecting options:
    </div>
    ${conns.map(c => `
      <div class="train-card" style="cursor:default">
        <div class="card-head">
          <div class="card-num" style="background:#fef3c7;color:#92400e">Change at ${c.viaCode}</div>
          <div style="font-size:.75rem;color:#64748b">${c.viaName}</div>
        </div>
        <div class="card-name" style="font-size:.95rem;margin-top:.7rem">
          #${c.leg1.trainNumber} — ${c.leg1.trainName}
        </div>
        <div class="card-journey">
          <div class="card-point"><div class="code">${c.leg1.from}</div><div class="time">Dep ${c.leg1.departureTime}</div></div>
          <div class="card-arrow"><div class="line"></div></div>
          <div class="card-point end"><div class="code">${c.leg1.to}</div><div class="time">Arr ${c.leg1.arrivalTime}</div></div>
        </div>
        <div class="card-name" style="font-size:.95rem;margin-top:.9rem;padding-top:.7rem;border-top:1px dashed #e2e8f0">
          #${c.leg2.trainNumber} — ${c.leg2.trainName}
        </div>
        <div class="card-journey" style="margin-top:.5rem;padding-top:.5rem;border-top:none">
          <div class="card-point"><div class="code">${c.leg2.from}</div><div class="time">Dep ${c.leg2.departureTime}</div></div>
          <div class="card-arrow"><div class="line"></div></div>
          <div class="card-point end"><div class="code">${c.leg2.to}</div><div class="time">Arr ${c.leg2.arrivalTime}</div></div>
        </div>
      </div>
    `).join("")}
  `;
}

const DAYS = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];

function skeletonList(n = 3) {
  return Array(n).fill(0).map(() => `
    <div class="skel">
      <div class="bar sm"></div>
      <div class="bar md"></div>
      <div class="bar row"><span></span><span></span><span></span></div>
    </div>`).join("");
}

function typeClass(type = "") {
  const t = type.toLowerCase();
  if (t.includes("ac")) return "ac";
  if (t.includes("superfast")) return "superfast";
  if (t.includes("passenger")) return "passenger";
  return "express";
}

function renderTrainList(trains, from, to) {
  if (!trains.length) {
    $("list-results").innerHTML = `
      <div class="empty">
        <div class="icon">🚆</div>
        <div class="msg">No trains found</div>
        <div class="hint">Between ${from} and ${to} on the selected date.</div>
      </div>`;
    return;
  }

  $("top-meta").innerHTML = `${$("top-meta").textContent.split(" · ")[0]} · <span class="top-count">${trains.length} trains</span>`;

  $("list-results").innerHTML = trains.map(t => {
    const num = t.trainNumber || t.train_number || t.number || "";
    const name = t.trainName || t.train_name || t.name || "";
    const fromTime = t.departureTime || t.from_std || "—";
    const toTime = t.arrivalTime || t.to_sta || "—";
    const src = t.source || t.train_src || from;
    const dst = t.destination || t.train_dstn || to;
    const duration = t.duration || "";
    const type = t.type || "Express";
    const runsOn = Array.isArray(t.runsOn) ? t.runsOn : [];
    const daysHtml = DAYS.map(d =>
      `<span class="${runsOn.includes(d) ? "on" : ""}">${d[0]}</span>`
    ).join("");

    return `
      <div class="train-card" onclick="showDetails('${num}')">
        <div class="card-head">
          <div style="display:flex;gap:.45rem;align-items:center">
            <div class="card-num">#${num}</div>
            <div class="card-type ${typeClass(type)}">${type}</div>
          </div>
          ${duration ? `<div style="font-size:.75rem;color:var(--muted);font-weight:600">${duration}</div>` : ""}
        </div>
        <div class="card-name">${name}</div>
        <div class="card-days">${daysHtml}</div>
        <div class="card-journey">
          <div class="card-point">
            <div class="code">${src}</div>
            <div class="time">Dep ${fromTime}</div>
          </div>
          <div class="card-arrow"><div class="line"></div></div>
          <div class="card-point end">
            <div class="code">${dst}</div>
            <div class="time">Arr ${toTime}</div>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

// ============ Search by train number ============
async function searchTrain() {
  const no = $("trainNo").value.trim();
  if (!no) return alert("Enter train number");
  lastListContext = null;
  showDetails(no);
}

// ============ Details / timeline ============
async function showDetails(trainNo) {
  currentTrainNo = trainNo;
  $("detail-name").textContent = "Loading…";
  $("detail-num").textContent = `#${trainNo}`;
  $("detail-body").innerHTML = skeletonList(4);
  show("details-view");

  try {
    const res = await fetch(`/api/train/${trainNo}`);
    const body = await res.json();
    const data = body.train || body.data || body || {};
    const route = data.schedule || data.route || [];
    const name = data.trainName || data.train_name || "";
    const num = data.trainNumber || trainNo;
    const live = data.liveStatus || null;

    $("detail-name").textContent = name || `Train ${num}`;
    $("detail-num").textContent = `#${num}`;

    const first = route[0] || {};
    const last = route[route.length - 1] || {};
    // Prefer server-provided state ("current"/"passed"). Fallback to matching on code.
    const currIdxFromState = route.findIndex(s => s.state === "current" || s.state === "running");
    const currCode = live?.nextStation || live?.currentStation || null;
    const currIdxFromCode = currCode ? route.findIndex(s => (s.stationName || "") === currCode) : -1;
    const currIdx = currIdxFromState >= 0 ? currIdxFromState : currIdxFromCode;

    $("detail-body").innerHTML = `
      <div class="detail-head">
        <h2>${name || "Train " + num}</h2>
        <div class="sub">#${num}${live?.delay !== undefined ? ` · Delay ${live.delay} min` : ""}</div>
        <div class="endpoints">
          <div class="e">
            <div class="label">From</div>
            <div class="val">${data.sourceName || first.stationName || "—"}</div>
          </div>
          <div class="e end" style="text-align:right">
            <div class="label">To</div>
            <div class="val">${data.destinationName || last.stationName || "—"}</div>
          </div>
        </div>
      </div>

      <div class="timeline">
        ${route.map((s, i) => {
          const code = s.station || s.stationCode || "";
          const nm = s.stationName || s.station_name || "";
          const arr = s.arrival || s.arrives || "—";
          const dep = s.departure || s.departs || "—";
          const day = s.day || s.dayCount || 1;
          const dist = s.distance != null ? `${s.distance} km` : "";
          const isCurrent = s.state === "current" || s.state === "running" || i === currIdx;
          const isDone = s.state === "passed" || (currIdx >= 0 && i < currIdx);
          return `
            <div class="stop ${isCurrent ? "current" : ""} ${isDone ? "done" : ""}">
              <div class="stop-info">
                <div class="stop-name">
                  ${nm}<span class="stop-code">(${code})</span>
                  ${isCurrent ? `<span class="badge-now">Now</span>` : ""}
                </div>
                <div class="stop-extra">Day ${day}${dist ? " · " + dist : ""}</div>
              </div>
              <div class="stop-times">
                <span class="t">Arr <b>${arr}</b></span>
                <span class="t">Dep <b>${dep}</b></span>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  } catch (e) {
    $("detail-body").innerHTML = `<div class="empty">Failed to load details.<br/>${e.message}</div>`;
  }
}
