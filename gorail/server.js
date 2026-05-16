// ── Load environment variables from .env ──
require("dotenv").config();

const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// ── API Config (from .env) ──
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = process.env.RAPIDAPI_HOST || "irctc1.p.rapidapi.com";
const BASE_URL = `https://${RAPIDAPI_HOST}`;

if (!RAPIDAPI_KEY) {
  console.warn("⚠️  RAPIDAPI_KEY not found in .env — live API calls will fail, fallback data will be used.");
}

const apiHeaders = {
  "x-rapidapi-host": RAPIDAPI_HOST,
  "x-rapidapi-key": RAPIDAPI_KEY,
};

// ── Fallback Data ──
const trainData = require("./data/trains.json");
const allTrainsMap = {};
[...trainData.tamilnadu, ...trainData.allIndia].forEach(t => {
  allTrainsMap[t.trainNumber] = t;
});

app.use(express.static(path.join(__dirname, "public")));

// ── Helper: call RapidAPI with timeout ──
async function callAPI(endpoint) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      headers: apiHeaders,
      signal: controller.signal,
    });
    clearTimeout(timeout);
    return await res.json();
  } catch {
    clearTimeout(timeout);
    return null;
  }
}

// ═══════════════════════════════════════════
//  ROUTE 1: Search trains between stations
//  GET /api/trains?from=TPJ&to=MS&date=YYYY-MM-DD     (spec path)
//  GET /api/trains-between?from=...&to=...&date=...    (alias)
//  Tries real API first, falls back to local
// ═══════════════════════════════════════════
app.get(["/api/trains-between", "/api/trains"], async (req, res) => {
  const { from, to, date } = req.query;
  if (!from || !to) return res.status(400).json({ status: false, message: "from and to are required" });

  const fromUpper = from.toUpperCase();
  const toUpper = to.toUpperCase();
  const journeyDate = date || new Date().toISOString().split("T")[0];

  // Try real API
  const apiData = await callAPI(
    `/api/v3/trainBetweenStations?fromStationCode=${encodeURIComponent(fromUpper)}&toStationCode=${encodeURIComponent(toUpper)}&dateOfJourney=${encodeURIComponent(journeyDate)}`
  );

  if (apiData && apiData.status && Array.isArray(apiData.data) && apiData.data.length > 0) {
    // Normalize real API data
    const trains = apiData.data.map(t => ({
      trainNumber: t.train_number || "",
      trainName: t.train_name || "",
      type: t.train_type || t.type_code || "Express",
      source: t.train_src || fromUpper,
      sourceName: t.from_station_name || t.train_src || fromUpper,
      destination: t.train_dstn || toUpper,
      destinationName: t.to_station_name || t.train_dstn || toUpper,
      departureTime: t.from_std || "--:--",
      arrivalTime: t.to_std || "--:--",
      duration: t.duration || "",
      runsOn: t.run_days || [],
      classes: Array.isArray(t.class_type) ? t.class_type : [],
      fromDay: t.from_day || 0,
      toDay: t.to_day || 0,
      distance: t.distance || null,
    }));
    return res.json({ status: true, source: "live", count: trains.length, trains });
  }

  // ── Station code aliases (cities with multiple major terminals) ──
  // When one of these codes is searched, any equivalent code also matches.
  const STATION_ALIASES = {
    "MAS": ["MAS", "MS"],     // Chennai Central / Egmore
    "MS":  ["MS", "MAS"],
    "CSTM":["CSTM", "BCT", "LTT"],  // Mumbai terminals
    "BCT": ["BCT", "CSTM", "LTT"],
    "LTT": ["LTT", "BCT", "CSTM"],
    "NDLS":["NDLS", "DLI", "DEE"],  // Delhi
    "DLI": ["DLI", "NDLS", "DEE"],
    "SBC": ["SBC", "YPR", "KJM"],   // Bangalore
    "YPR": ["YPR", "SBC", "KJM"],
  };
  const fromAliases = STATION_ALIASES[fromUpper] || [fromUpper];
  const toAliases = STATION_ALIASES[toUpper] || [toUpper];

  // Fallback to local data (use aliases for broader matching)
  const all = [...trainData.tamilnadu, ...trainData.allIndia];
  const matched = all.filter(train => {
    const codes = train.schedule.map(s => s.station);
    // Find first index where ANY from-alias appears
    const fi = codes.findIndex(c => fromAliases.includes(c));
    const ti = codes.findIndex(c => toAliases.includes(c));
    return fi !== -1 && ti !== -1 && fi < ti;
  }).map(train => {
    const fs = train.schedule.find(s => fromAliases.includes(s.station));
    const ts = train.schedule.find(s => toAliases.includes(s.station));
    return {
      ...train,
      // Tell the UI which actual station code matched
      source: fs ? fs.station : train.source,
      sourceName: fs ? fs.stationName : train.sourceName,
      destination: ts ? ts.station : train.destination,
      destinationName: ts ? ts.stationName : train.destinationName,
      departureTime: fs ? fs.departure : train.departureTime,
      arrivalTime: ts ? ts.arrival : train.arrivalTime,
      distance: ts && fs ? ts.distance - fs.distance : null,
    };
  });

  if (matched.length > 0) {
    return res.json({ status: true, source: "fallback", count: matched.length, trains: matched });
  }

  // ── No direct trains: try via-routing through popular hubs ──
  // For each hub, find a train from→hub and a separate train hub→to.
  const HUBS = ["TPJ", "MDU", "MAS", "MS", "CBE", "ED", "VM", "SBC", "KPD", "BZA", "BPL", "JBP"];
  const connections = [];

  const trainsFromOrigin = (origin) => all.filter(train => {
    const codes = train.schedule.map(s => s.station);
    const fi = codes.findIndex(c => fromAliases.includes(c));
    const oi = codes.findIndex(c => c === origin);
    return fi !== -1 && oi !== -1 && fi < oi;
  });

  const trainsToDest = (hub) => all.filter(train => {
    const codes = train.schedule.map(s => s.station);
    const hi = codes.findIndex(c => c === hub);
    const ti = codes.findIndex(c => toAliases.includes(c));
    return hi !== -1 && ti !== -1 && hi < ti;
  });

  for (const hub of HUBS) {
    if (fromAliases.includes(hub) || toAliases.includes(hub)) continue;
    const leg1 = trainsFromOrigin(hub)[0];
    const leg2 = trainsToDest(hub)[0];
    if (leg1 && leg2) {
      const fs1 = leg1.schedule.find(s => fromAliases.includes(s.station));
      const ts1 = leg1.schedule.find(s => s.station === hub);
      const fs2 = leg2.schedule.find(s => s.station === hub);
      const ts2 = leg2.schedule.find(s => toAliases.includes(s.station));
      connections.push({
        viaCode: hub,
        viaName: ts1?.stationName || hub,
        leg1: {
          trainNumber: leg1.trainNumber, trainName: leg1.trainName, type: leg1.type,
          from: fs1?.station, fromName: fs1?.stationName,
          to: ts1?.station, toName: ts1?.stationName,
          departureTime: fs1?.departure, arrivalTime: ts1?.arrival,
        },
        leg2: {
          trainNumber: leg2.trainNumber, trainName: leg2.trainName, type: leg2.type,
          from: fs2?.station, fromName: fs2?.stationName,
          to: ts2?.station, toName: ts2?.stationName,
          departureTime: fs2?.departure, arrivalTime: ts2?.arrival,
        },
      });
      if (connections.length >= 4) break;
    }
  }

  res.json({
    status: true,
    source: "fallback",
    count: 0,
    trains: [],
    connections,
    message: connections.length
      ? `No direct trains. ${connections.length} connecting option(s) found.`
      : `No direct or connecting trains available in the local dataset between ${fromUpper} and ${toUpper}.`,
  });
});

// ═══════════════════════════════════════════
//  ROUTE 2: Train schedule + live status
//  GET /api/train/:trainNumber
//  Returns full schedule and simulated live
// ═══════════════════════════════════════════
app.get("/api/train/:trainNumber", async (req, res) => {
  const { trainNumber } = req.params;

  // Try real schedule API
  const apiData = await callAPI(`/api/v1/getTrainSchedule?trainNo=${encodeURIComponent(trainNumber)}`);

  let train = null;
  let source = "fallback";

  if (apiData && apiData.status && apiData.data) {
    source = "live";
    const d = apiData.data;
    const route = (d.route || []).filter(s => s.stop !== false);

    // Convert minutes-from-midnight to HH:MM
    function minsToTime(m) {
      if (m == null || m === 0) return null;
      const h = Math.floor(m / 60) % 24;
      const min = m % 60;
      return `${String(h).padStart(2,"0")}:${String(min).padStart(2,"0")}`;
    }

    const firstStn = route[0] || {};
    const lastStn = route[route.length - 1] || {};

    train = {
      trainNumber: d.trainNumber || trainNumber,
      trainName: d.trainName || "",
      type: d.trainType || "",
      source: firstStn.station_code || "",
      sourceName: firstStn.station_name || "",
      destination: lastStn.station_code || "",
      destinationName: lastStn.station_name || "",
      runsOn: d.runDays || {},
      schedule: route.map((s, i) => {
        const isFirst = i === 0;
        const isLast = i === route.length - 1;
        const arr = isFirst ? "START" : (minsToTime(s.sta) || "--");
        const dep = isLast ? "END" : (minsToTime(s.std_min) || minsToTime(s.sta) || "--");
        return {
          station: s.station_code || "",
          stationName: s.station_name || "",
          arrival: arr,
          departure: dep,
          distance: parseFloat(s.distance_from_source) || 0,
          day: s.day || s.d_day || 1,
          halt: s.halt > 0 ? s.halt + " min" : "--",
        };
      }),
    };
  }

  // Fallback
  if (!train) {
    const local = allTrainsMap[trainNumber];
    if (!local) {
      return res.status(404).json({ status: false, message: `Train ${trainNumber} not found` });
    }
    train = { ...local };
  }

  // Generate simulated live status
  train.liveStatus = generateLiveStatus(train);

  // Attach per-station predictions (scheduled/expected/remaining)
  train.schedule = addTimePredictions(train);

  res.json({ status: true, source, train });
});

// ═══════════════════════════════════════════════════════
//  ROUTE 2b: LIVE status only (lightweight for polling)
//  GET /api/live/:trainNumber
//
//  Returns JUST the live portion of the train — useful for
//  frontend polling every few seconds without refetching the
//  full schedule. Also includes a `waitingFor` field when
//  the current station has an imminent crossing.
// ═══════════════════════════════════════════════════════
app.get("/api/live/:trainNumber", async (req, res) => {
  const { trainNumber } = req.params;

  // Reuse /api/train internally (full pipeline: schedule + live + predictions)
  let fullData;
  try {
    const r = await fetch(`http://localhost:${PORT}/api/train/${encodeURIComponent(trainNumber)}`);
    fullData = await r.json();
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }
  if (!fullData.status) return res.status(404).json(fullData);

  const train = fullData.train;
  const live = train.liveStatus || {};

  // Check if the CURRENT or NEXT station has a near-by crossing,
  // so we can surface "Waiting for Train X" text.
  const pool = [...trainData.tamilnadu, ...trainData.allIndia];
  const currentCode = live.currentCode || live.nextCode;
  let waitingFor = null;

  if (currentCode) {
    const schedule = train.schedule || [];
    const myStop = schedule.find(s => (s.station || "").toUpperCase() === currentCode.toUpperCase());
    if (myStop) {
      const myMins = parseTimeStr(myStop.arrival === "START" ? myStop.departure : myStop.arrival);
      const crossings = findCrossingsForStation(currentCode, myMins, trainNumber, pool);
      if (crossings.length > 0) {
        const c = crossings[0];
        waitingFor = {
          station: currentCode,
          otherTrainNumber: c.otherTrainNumber,
          otherTrainName: c.otherTrainName,
          waitingMinutes: c.timeDifferenceMinutes,
          expectedCrossingTime: c.expectedCrossingTime,
          message: `${train.trainName} ${c.whoArrivesFirst === "this" ? "waiting for" : "will be crossed by"} ${c.otherTrainName} at ${myStop.stationName || currentCode} for ${c.timeDifferenceMinutes} minutes`,
        };
      }
    }
  }

  res.json({
    status: true,
    source: fullData.source,
    trainNumber: train.trainNumber,
    trainName: train.trainName,
    live,
    waitingFor,
    timestamp: new Date().toISOString(),
  });
});

// ═══════════════════════════════════════════
//  ROUTE 3: Search train by name/number
//  GET /api/search-train?query=vaigai
// ═══════════════════════════════════════════
app.get("/api/search-train", async (req, res) => {
  const { query } = req.query;
  if (!query) return res.status(400).json({ status: false, message: "query required" });

  const apiData = await callAPI(`/api/v1/searchTrain?query=${encodeURIComponent(query)}`);

  if (apiData && apiData.status && Array.isArray(apiData.data) && apiData.data.length > 0) {
    return res.json({ status: true, source: "live", data: apiData.data });
  }

  // Fallback: search local
  const q = query.toLowerCase();
  const all = [...trainData.tamilnadu, ...trainData.allIndia];
  const results = all.filter(t =>
    t.trainNumber.includes(q) || t.trainName.toLowerCase().includes(q)
  );
  res.json({ status: true, source: "fallback", data: results });
});

// ═══════════════════════════════════════════
//  ROUTE 4: PNR Status (real API only)
// ═══════════════════════════════════════════
app.get("/api/pnr-status", async (req, res) => {
  const { pnr } = req.query;
  if (!pnr) return res.status(400).json({ status: false, message: "pnr required" });
  const data = await callAPI(`/api/v3/getPNRStatus?pnrNumber=${encodeURIComponent(pnr)}`);
  if (data) return res.json(data);
  res.status(500).json({ status: false, message: "API unavailable" });
});

// ═══════════════════════════════════════════
//  Live status simulation engine
//  Creates realistic train position data
//  based on current system time
// ═══════════════════════════════════════════
function generateLiveStatus(train) {
  const schedule = train.schedule || [];
  if (schedule.length < 2) {
    return { status: "UNKNOWN", currentStation: "N/A", nextStation: "N/A", speed: 0, delay: 0, progress: 0 };
  }

  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();

  function parseT(s) {
    if (!s || s === "START" || s === "END" || s === "--") return null;
    const p = s.split(":");
    return parseInt(p[0]) * 60 + parseInt(p[1]);
  }

  const firstDep = parseT(schedule[0].departure);
  const lastArr = parseT(schedule[schedule.length - 1].arrival);
  const totalDist = schedule[schedule.length - 1].distance || 1;

  if (firstDep !== null && mins < firstDep) {
    const minsUntil = firstDep - mins;
    return {
      status: "NOT STARTED",
      statusText: `Departs in ${Math.floor(minsUntil/60)}h ${minsUntil%60}m`,
      currentStation: schedule[0].stationName,
      currentCode: schedule[0].station,
      nextStation: schedule[1].stationName,
      nextCode: schedule[1].station,
      speed: 0,
      delay: 0,
      progress: 0,
      currentKm: 0,
      lastUpdated: now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };
  }

  if (lastArr !== null && mins > lastArr && lastArr >= firstDep) {
    return {
      status: "ARRIVED",
      statusText: "Journey completed",
      currentStation: schedule[schedule.length - 1].stationName,
      currentCode: schedule[schedule.length - 1].station,
      nextStation: null,
      nextCode: null,
      speed: 0,
      delay: 0,
      progress: 100,
      currentKm: totalDist,
      lastUpdated: now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };
  }

  // Find current segment
  let segFrom = schedule[0], segTo = schedule[1], halted = false;

  for (let i = 0; i < schedule.length - 1; i++) {
    const arr = parseT(schedule[i].arrival) || parseT(schedule[i].departure);
    const dep = parseT(schedule[i].departure) || arr;
    const nArr = parseT(schedule[i + 1].arrival);
    if (arr && dep && mins >= arr && mins < dep) {
      segFrom = schedule[i]; segTo = schedule[i + 1]; halted = true; break;
    }
    if (dep && nArr && mins >= dep && mins < nArr) {
      segFrom = schedule[i]; segTo = schedule[i + 1]; halted = false; break;
    }
  }

  // Calculate position
  const depTime = parseT(segFrom.departure) || parseT(segFrom.arrival);
  const arrTime = parseT(segTo.arrival);
  const segDist = (segTo.distance || 0) - (segFrom.distance || 0);
  let currentKm = segFrom.distance || 0;
  let speed = 0;
  let etaMinutes = 0;

  if (!halted && depTime && arrTime && arrTime > depTime) {
    const elapsed = mins - depTime;
    const segDuration = arrTime - depTime;
    const fraction = Math.min(Math.max(elapsed / segDuration, 0), 1);
    currentKm += segDist * fraction;
    speed = Math.round(segDist / (segDuration / 60));
    etaMinutes = Math.round((1 - fraction) * segDuration);
  }

  // Slight randomized delay for realism
  const seed = parseInt(train.trainNumber || "0") % 7;
  const delay = seed <= 2 ? 0 : seed <= 4 ? Math.floor(Math.random() * 10) + 2 : Math.floor(Math.random() * 25) + 5;
  const progress = Math.round((currentKm / totalDist) * 100);

  // Count passed stations
  let passedCount = 0;
  for (const s of schedule) {
    const a = parseT(s.arrival) || parseT(s.departure);
    if (a !== null && mins >= a) passedCount++;
  }

  return {
    status: halted ? "HALTED" : delay > 10 ? "DELAYED" : "RUNNING",
    statusText: halted
      ? `Halted at ${segFrom.stationName}`
      : `Running between ${segFrom.stationName} → ${segTo.stationName}`,
    currentStation: segFrom.stationName,
    currentCode: segFrom.station,
    nextStation: segTo.stationName,
    nextCode: segTo.station,
    speed: halted ? 0 : speed,
    delay,
    progress,
    currentKm: Math.round(currentKm),
    totalKm: totalDist,
    etaNextStation: etaMinutes,
    passedStations: passedCount,
    totalStations: schedule.length,
    lastUpdated: now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
  };
}

// ═══════════════════════════════════════════════════════════
//  Smart Time Prediction
//  For each station in the schedule, attach:
//    - scheduledTime: the planned arrival (e.g. "14:55")
//    - expectedTime:  scheduled + delay minutes (e.g. "15:00")
//    - remainingMinutes: minutes from NOW until expected arrival
//    - remainingText: human label ("Arriving in 5 mins",
//                     "Arrived", "Expected tomorrow")
//    - state: "passed" | "current" | "upcoming"
//
//  Formula:
//    Expected Time    = Scheduled Time + Delay
//    Remaining Time   = Expected Arrival − Current Time
// ═══════════════════════════════════════════════════════════
function addTimePredictions(train) {
  const schedule = train.schedule || [];
  const live = train.liveStatus || {};
  const delay = live.delay || 0;
  const passedCount = live.passedStations || 0;

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  function parseT(s) {
    if (!s || s === "START" || s === "END" || s === "--") return null;
    const [h, m] = s.split(":").map(Number);
    return h * 60 + m;
  }
  function formatT(mins) {
    mins = ((mins % (24 * 60)) + 24 * 60) % (24 * 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  return schedule.map((stop, i) => {
    // Use arrival; for the starting station fall back to departure
    const rawTime = stop.arrival === "START" ? stop.departure : stop.arrival;
    const schedMins = parseT(rawTime);

    let state = "upcoming";
    if (i < passedCount) state = "passed";
    else if (i === passedCount) state = "current";

    // Expected time = scheduled + delay (in minutes)
    let expectedTime = null;
    let remainingMinutes = null;
    let remainingText = "";

    if (schedMins !== null) {
      const expectedMins = schedMins + delay;
      expectedTime = formatT(expectedMins);

      // Remaining minutes from NOW until expected arrival (clamped)
      let diff = expectedMins - nowMins;
      if (diff < -12 * 60) diff += 24 * 60;       // passed midnight wrap
      remainingMinutes = diff;

      if (state === "passed") {
        remainingText = "Departed";
      } else if (diff <= 0) {
        remainingText = "Arrived";
      } else if (diff < 60) {
        remainingText = `Arriving in ${diff} min${diff > 1 ? "s" : ""}`;
      } else {
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        remainingText = `In ${h}h ${m}m`;
      }
    }

    return {
      ...stop,
      scheduledTime: rawTime,
      expectedTime: expectedTime || rawTime,
      remainingMinutes,
      remainingText,
      state,
    };
  });
}

// ═══════════════════════════════════════════
//  ROUTE 5: Tamil Nadu trains
//  GET /api/tamilnadu-trains
//  Fetches trains across major TN station
//  pairs from the real API in parallel,
//  deduplicates, and returns them.
//  Falls back to local data if API fails.
// ═══════════════════════════════════════════

// Key station pairs that cover most TN routes
// Sequential calls (RapidAPI rate-limits parallel requests on free tier)
const TN_PAIRS = [
  ["MAS", "MDU"],
  ["MS", "TPJ"],
  ["MAS", "CBE"],
  ["MS", "NCJ"],
];

// In-memory cache (refreshes every 30 minutes)
let tnTrainCache = null;
let tnCacheTime = 0;
const TN_CACHE_TTL = 30 * 60 * 1000;

app.get("/api/tamilnadu-trains", async (req, res) => {
  const now = Date.now();

  // Return cache if fresh
  if (tnTrainCache && (now - tnCacheTime) < TN_CACHE_TTL) {
    return res.json(tnTrainCache);
  }

  const journeyDate = new Date();
  journeyDate.setDate(journeyDate.getDate() + 1);
  const dateStr = journeyDate.toISOString().split("T")[0];

  // Call API sequentially for each pair (avoids rate limits)
  const seen = new Set();
  const trains = [];

  for (const [from, to] of TN_PAIRS) {
    const apiData = await callAPI(
      `/api/v3/trainBetweenStations?fromStationCode=${from}&toStationCode=${to}&dateOfJourney=${dateStr}`
    );

    if (!apiData || !apiData.status || !Array.isArray(apiData.data)) continue;

    apiData.data.forEach(t => {
      const num = t.train_number || "";
      if (seen.has(num)) return;
      seen.add(num);

      trains.push({
        trainNumber: num,
        trainName: t.train_name || "",
        type: t.train_type || t.type_code || "Express",
        source: t.train_src || "",
        sourceName: t.from_station_name || t.train_src || "",
        destination: t.train_dstn || "",
        destinationName: t.to_station_name || t.train_dstn || "",
        departureTime: t.from_std || "--:--",
        arrivalTime: t.to_std || "--:--",
        duration: t.duration || "",
        runsOn: t.run_days || [],
        classes: Array.isArray(t.class_type) ? t.class_type : [],
        distance: t.distance || null,
      });
    });
  }

  if (trains.length > 0) {
    trains.sort((a, b) => (a.departureTime || "").localeCompare(b.departureTime || ""));
    const response = { status: true, source: "live", region: "Tamil Nadu", count: trains.length, trains };
    tnTrainCache = response;
    tnCacheTime = now;
    return res.json(response);
  }

  // Fallback: return local TN data
  const fallback = trainData.tamilnadu.map(t => ({ ...t }));
  const response = { status: true, source: "fallback", region: "Tamil Nadu", count: fallback.length, trains: fallback };
  res.json(response);
});

// ═══════════════════════════════════════════
//  ROUTE 6: All trains
//  GET /api/all-trains
//  Returns TN + all-India trains
// ═══════════════════════════════════════════
app.get("/api/all-trains", async (req, res) => {
  // Try to get TN trains from cache or API
  let tnResult;
  try {
    const tnRes = await fetch(`http://localhost:${PORT}/api/tamilnadu-trains`);
    tnResult = await tnRes.json();
  } catch {
    tnResult = { trains: trainData.tamilnadu };
  }

  const allTrains = [...(tnResult.trains || [])];
  const seen = new Set(allTrains.map(t => t.trainNumber));

  // Add all-India trains from fallback that aren't already included
  trainData.allIndia.forEach(t => {
    if (!seen.has(t.trainNumber)) {
      allTrains.push(t);
      seen.add(t.trainNumber);
    }
  });

  res.json({
    status: true,
    source: tnResult.source || "fallback",
    region: "All India",
    count: allTrains.length,
    trains: allTrains,
  });
});

// ═══════════════════════════════════════════════════════════════
//  🚨 STATION-LEVEL CROSSING INSIGHTS
//  GET /api/routes/cross-insights/:trainNumber
//
//  Returns the full route of the train with a `crossings` array
//  attached to each station. A crossing is added only when:
//    1. Another train passes through the SAME station, AND
//    2. The arrival-time difference is ≤ 15 minutes.
//
//  Comparison pool = all trains in data/trains.json.
//  (This keeps the feature fast and works without API quota.)
// ═══════════════════════════════════════════════════════════════

// Max allowed gap (in minutes) to count as "crossing"
const CROSSING_THRESHOLD_MINUTES = 15;

// Helper: "HH:MM" → minutes from midnight (null if unparseable)
function parseTimeStr(s) {
  if (!s || s === "START" || s === "END" || s === "--") return null;
  const [h, m] = s.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

// Helper: minutes → "HH:MM"
function formatMins(mins) {
  mins = ((mins % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// For a given station code + target-train arrival time,
// return all OTHER trains crossing within the threshold.
function findCrossingsForStation(stationCode, targetMins, targetTrainNumber, pool) {
  if (!stationCode || targetMins === null) return [];

  const crossings = [];
  const codeUpper = stationCode.toUpperCase();

  for (const other of pool) {
    if (!other || other.trainNumber === targetTrainNumber) continue;
    const sched = other.schedule || [];

    // Does this other train stop at our station?
    const stop = sched.find(s => (s.station || "").toUpperCase() === codeUpper);
    if (!stop) continue;

    // Use arrival; for origin use departure
    const otherTimeStr = stop.arrival === "START" ? stop.departure : stop.arrival;
    const otherMins = parseTimeStr(otherTimeStr);
    if (otherMins === null) continue;

    // Handle midnight wrap
    let diff = Math.abs(targetMins - otherMins);
    if (diff > 12 * 60) diff = 24 * 60 - diff;

    // Only include if within threshold
    if (diff <= CROSSING_THRESHOLD_MINUTES) {
      const avgMins = Math.round((targetMins + otherMins) / 2);
      crossings.push({
        otherTrainNumber: other.trainNumber,
        otherTrainName: other.trainName,
        otherTrainArrival: otherTimeStr,
        timeDifferenceMinutes: diff,
        expectedCrossingTime: formatMins(avgMins),
        whoArrivesFirst: targetMins < otherMins ? "this" : "other",
      });
    }
  }

  // Closest match first
  crossings.sort((a, b) => a.timeDifferenceMinutes - b.timeDifferenceMinutes);
  return crossings;
}

app.get("/api/routes/cross-insights/:trainNumber", async (req, res) => {
  const { trainNumber } = req.params;

  // Step 1: get the target train's full data via our own /api/train endpoint
  let trainData_;
  try {
    const r = await fetch(`http://localhost:${PORT}/api/train/${encodeURIComponent(trainNumber)}`);
    trainData_ = await r.json();
  } catch (err) {
    return res.status(500).json({ status: false, message: err.message });
  }

  if (!trainData_.status) return res.status(404).json(trainData_);

  const train = trainData_.train;
  const schedule = train.schedule || [];

  // Step 2: build comparison pool from local fallback data
  //   (this ensures crossings work even when the external API is rate-limited)
  const pool = [...trainData.tamilnadu, ...trainData.allIndia];

  // Step 3: for each station in the target route, find crossings
  let totalCrossings = 0;
  const enrichedSchedule = schedule.map(stop => {
    const code = stop.station || stop.stationCode || "";

    // Use expected time when available (scheduled + delay), else scheduled
    const timeStr = stop.arrival === "START" ? stop.departure : stop.arrival;
    const mins = parseTimeStr(timeStr);

    const crossings = findCrossingsForStation(code, mins, trainNumber, pool);
    totalCrossings += crossings.length;

    return { ...stop, crossings };
  });

  res.json({
    status: true,
    source: trainData_.source,
    train: {
      ...train,
      schedule: enrichedSchedule,
    },
    insights: {
      totalCrossingsFound: totalCrossings,
      stationsWithCrossings: enrichedSchedule.filter(s => s.crossings.length > 0).length,
      thresholdMinutes: CROSSING_THRESHOLD_MINUTES,
    },
  });
});

// ═══════════════════════════════════════════════════════════════
//  ROUTE 7: Full route of a train (alias for /api/train/:number)
//  GET /api/route/:trainNumber
//  Returns just the schedule (stations + times), no live status
// ═══════════════════════════════════════════════════════════════
app.get("/api/route/:trainNumber", async (req, res) => {
  const { trainNumber } = req.params;

  // Reuse the same fetch logic by calling our own /api/train endpoint
  try {
    const r = await fetch(`http://localhost:${PORT}/api/train/${encodeURIComponent(trainNumber)}`);
    const data = await r.json();

    if (!data.status) return res.status(404).json(data);

    // Return only the route portion
    res.json({
      status: true,
      source: data.source,
      trainNumber: data.train.trainNumber,
      trainName: data.train.trainName,
      source_station: data.train.source,
      destination_station: data.train.destination,
      schedule: data.train.schedule || [],
    });
  } catch (err) {
    res.status(500).json({ status: false, message: err.message });
  }
});

// ═══════════════════════════════════════════════════════════════
//  ROUTE 8: Crossing prediction between two trains 🚨
//  GET /api/crossing?trainA=12636&trainB=12635
//
//  ALGORITHM:
//  1. Fetch both trains' schedules
//  2. Find stations that appear in BOTH schedules (common stations)
//  3. For each common station:
//       - Get arrival time of Train A (in minutes-from-midnight)
//       - Get arrival time of Train B
//       - Compute absolute time difference
//  4. The station with MINIMUM time difference is the crossing point
//  5. Also determine which train reaches that station first
// ═══════════════════════════════════════════════════════════════
app.get("/api/crossing", async (req, res) => {
  const { trainA, trainB } = req.query;
  if (!trainA || !trainB) {
    return res.status(400).json({ status: false, message: "Both trainA and trainB are required" });
  }
  if (trainA === trainB) {
    return res.status(400).json({ status: false, message: "Please enter two different train numbers" });
  }

  // Step 1: fetch both schedules in parallel (from our own /api/train)
  let trainAData, trainBData;
  try {
    [trainAData, trainBData] = await Promise.all([
      fetch(`http://localhost:${PORT}/api/train/${encodeURIComponent(trainA)}`).then(r => r.json()),
      fetch(`http://localhost:${PORT}/api/train/${encodeURIComponent(trainB)}`).then(r => r.json()),
    ]);
  } catch (err) {
    return res.status(500).json({ status: false, message: "Could not fetch train data" });
  }

  if (!trainAData.status) return res.status(404).json({ status: false, message: `Train ${trainA} not found` });
  if (!trainBData.status) return res.status(404).json({ status: false, message: `Train ${trainB} not found` });

  const schedA = trainAData.train.schedule || [];
  const schedB = trainBData.train.schedule || [];

  if (schedA.length === 0 || schedB.length === 0) {
    return res.json({ status: false, message: "One of the trains has no route data" });
  }

  // Helper: "HH:MM" → minutes from midnight (ignoring day)
  function timeToMinutes(s) {
    if (!s || s === "START" || s === "END" || s === "--") return null;
    const parts = s.split(":");
    if (parts.length < 2) return null;
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }

  // Step 2: build a map of B's stations for fast lookup, then walk A
  const bStations = {};
  schedB.forEach((stop, idx) => {
    const code = stop.station || stop.stationCode;
    if (code) bStations[code.toUpperCase()] = { ...stop, idx };
  });

  // Step 3: find common stations and their time differences
  const commonStations = [];
  schedA.forEach((stopA, idxA) => {
    const code = (stopA.station || stopA.stationCode || "").toUpperCase();
    if (!code || !bStations[code]) return;

    const stopB = bStations[code];

    // Use arrival time if available, else departure
    const timeAStr = stopA.arrival === "START" ? stopA.departure : stopA.arrival;
    const timeBStr = stopB.arrival === "START" ? stopB.departure : stopB.arrival;

    const timeA = timeToMinutes(timeAStr);
    const timeB = timeToMinutes(timeBStr);

    if (timeA === null || timeB === null) return;

    // Minutes difference (account for trains crossing midnight)
    let diff = Math.abs(timeA - timeB);
    if (diff > 12 * 60) diff = 24 * 60 - diff;  // handle midnight wrap

    commonStations.push({
      station: code,
      stationName: stopA.stationName || stopA.station_name || stopB.stationName || code,
      trainATime: timeAStr,
      trainBTime: timeBStr,
      timeDiffMinutes: diff,
      indexA: idxA,
      indexB: stopB.idx,
    });
  });

  if (commonStations.length === 0) {
    return res.json({
      status: true,
      message: "No common stations found — these trains don't share a route",
      trainA: { number: trainA, name: trainAData.train.trainName },
      trainB: { number: trainB, name: trainBData.train.trainName },
      commonStations: [],
      crossing: null,
    });
  }

  // Step 4: the station with the MINIMUM time difference is the crossing point
  commonStations.sort((a, b) => a.timeDiffMinutes - b.timeDiffMinutes);
  const crossing = commonStations[0];

  // Step 5: which train arrives first?
  const minsA = timeToMinutes(crossing.trainATime);
  const minsB = timeToMinutes(crossing.trainBTime);
  const firstTrain = minsA <= minsB ? "A" : "B";
  const firstTrainNumber = firstTrain === "A" ? trainA : trainB;
  const firstTrainName = firstTrain === "A" ? trainAData.train.trainName : trainBData.train.trainName;

  // Average of the two times = expected meeting time
  const avgMins = Math.round((minsA + minsB) / 2);
  const expectedTime = `${String(Math.floor(avgMins / 60)).padStart(2, "0")}:${String(avgMins % 60).padStart(2, "0")}`;

  res.json({
    status: true,
    source: trainAData.source === "live" || trainBData.source === "live" ? "live" : "fallback",
    trainA: {
      number: trainA,
      name: trainAData.train.trainName,
      arrivalAtCrossing: crossing.trainATime,
    },
    trainB: {
      number: trainB,
      name: trainBData.train.trainName,
      arrivalAtCrossing: crossing.trainBTime,
    },
    crossing: {
      station: crossing.station,
      stationName: crossing.stationName,
      expectedCrossingTime: expectedTime,
      timeDifferenceMinutes: crossing.timeDiffMinutes,
      firstToArrive: {
        label: firstTrain === "A" ? "Train A" : "Train B",
        number: firstTrainNumber,
        name: firstTrainName,
        arrivalTime: firstTrain === "A" ? crossing.trainATime : crossing.trainBTime,
      },
    },
    // Top 5 nearest-diff stations, useful for debugging / UI
    topCommonStations: commonStations.slice(0, 5).map(c => ({
      station: c.station,
      stationName: c.stationName,
      trainATime: c.trainATime,
      trainBTime: c.trainBTime,
      diffMinutes: c.timeDiffMinutes,
    })),
    totalCommonStations: commonStations.length,
  });
});

app.listen(PORT, () => {
  console.log(`\n  GoRail server running at http://localhost:${PORT}\n`);
  console.log("  Endpoints:");
  console.log("    GET  /api/train/:number            Live status + schedule");
  console.log("    GET  /api/route/:number            Full route only");
  console.log("    GET  /api/trains-between?from&to   Trains between stations");
  console.log("    GET  /api/tamilnadu-trains         All TN trains");
  console.log("    GET  /api/crossing?trainA&trainB   Crossing prediction 🚨\n");
});
