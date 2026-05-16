const API_URL = 'http://localhost:3000/api';
const socket = io('http://localhost:3000');

let selectedTrain = null;
let liveData = [];
let pollInterval = null;
let latestAlerts = new Set();
let lastCrossingAlert = "";

// Elements
const searchSection = document.getElementById('searchSection');
const fromInput = document.getElementById('fromInput');
const toInput = document.getElementById('toInput');
const searchBtn = document.getElementById('searchBtn');
const searchResults = document.getElementById('searchResults');
const trainList = document.getElementById('trainList');
const statusSection = document.getElementById('statusSection');
const timeline = document.getElementById('stationTimeline');
const backBtn = document.getElementById('backBtn');

// 1. TRAIN SEARCH
searchBtn.addEventListener('click', async () => {
    const from = fromInput.value.trim().toUpperCase();
    const to = toInput.value.trim().toUpperCase();
    
    if (!from || !to) return alert("Please enter both Source and Destination");

    try {
        const response = await fetch(`${API_URL}/search?from=${from}&to=${to}`);
        if (!response.ok) throw new Error("Search failed");

        const trains = await response.json();
        renderSearchResults(trains);
    } catch (err) {
        alert(err.message);
    }
});

function renderSearchResults(trains) {
    searchResults.classList.remove('hidden');
    trainList.innerHTML = "";

    if (trains.length === 0) {
        trainList.innerHTML = "<p>No trains found for this route.</p>";
        return;
    }

    trains.forEach(t => {
        const card = document.createElement('div');
        card.className = "train-card";
        card.innerHTML = `
            <div class="card-header">
                <span class="train-num">${t.trainNumber}</span>
                <span class="train-type">${t.type}</span>
            </div>
            <h4>${t.name}</h4>
            <div class="card-details">
                <p><strong>Dep:</strong> ${t.departureTime}</p>
                <p><strong>Arr:</strong> ${t.arrivalTime}</p>
                <p><strong>Dist:</strong> ${t.totalDistance} km</p>
                <p><strong>Status:</strong> ${t.liveStatus}</p>
            </div>
        `;
        card.addEventListener('click', () => selectTrain(t.trainNumber));
        trainList.appendChild(card);
    });
}

function selectTrain(trainId) {
    loadTrainDetail(trainId);
}

async function loadTrainDetail(trainId) {
    try {
        const response = await fetch(`${API_URL}/train/${trainId}`);
        if (!response.ok) throw new Error("Train info not found");

        selectedTrain = await response.json();
        showStatusPage();
    } catch (err) {
        alert(err.message);
    }
}

backBtn.addEventListener('click', () => {
    selectedTrain = null;
    statusSection.classList.add('hidden');
    searchSection.classList.remove('hidden');
    searchResults.classList.add('hidden');
    if (pollInterval) clearInterval(pollInterval);
    document.getElementById('alertBox').style.display = 'none';
});

function showStatusPage() {
    searchSection.classList.add('hidden');
    statusSection.classList.remove('hidden');
    document.getElementById('trainNameDisplay').textContent = `${selectedTrain.name} (${selectedTrain.trainNumber})`;
    
    // Initial fetches
    fetchCrossingPrediction(selectedTrain.trainNumber);
    refreshTrainData();

    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(refreshTrainData, 5000);
}

// Real-Time Auto Refresh
async function refreshTrainData() {
    if (!selectedTrain) return;
    try {
        const trainId = selectedTrain.trainNumber;
        const response = await fetch(`${API_URL}/train/${trainId}`);
        if (response.ok) {
            const trainData = await response.json();
            if (trainData.live) {
                const liveIdx = liveData.findIndex(l => l.id === trainId);
                if (liveIdx !== -1) liveData[liveIdx] = trainData.live;
                else liveData.push(trainData.live);
            }
            renderTimeline();
            updateTrackingInfo();
            await checkAlerts();
        }
    } catch (err) {
        console.error("Polling error:", err);
    }
}

// Fallback socket updates
socket.on('trainUpdate', (data) => {
    liveData = data;
    if (selectedTrain) {
        renderTimeline();
        updateTrackingInfo();
        checkAlerts();
    }
});

function updateTrackingInfo() {
    if (!selectedTrain) return;
    const live = liveData.find(s => s.id === selectedTrain.id || s.id === selectedTrain.trainNumber);
    if (!live) return;

    document.getElementById('lastStationDisplay').textContent = live.lastCrossedStation || live.lastStation || '--';
    document.getElementById('nextStationDisplay').textContent = live.nextStation || '--';
    document.getElementById('etaDisplay').textContent = live.nextStationEta ? `${live.nextStationEta} mins` : '--';
    document.getElementById('speedDisplay').textContent = live.currentSpeed !== undefined ? `${live.currentSpeed} km/h` : '0 km/h';
    
    // Updated Delay Display Check
    if (live.delayInfo && live.delayInfo.status === "Delayed") {
        document.getElementById('delayDisplay').textContent = live.delayInfo.delay;
    } else {
        document.getElementById('delayDisplay').textContent = live.delayMinutes ? `${live.delayMinutes} mins` : 'No delay';
    }
}

async function fetchCrossingPrediction(trainId) {
    try {
        const crossingRes = await fetch(`${API_URL}/crossings/${trainId}`);
        if (crossingRes.ok) {
            const crossings = await crossingRes.json();
            if (crossings.length > 0) {
                const crossingData = crossings[0];
                const timeStr = crossingData.estimatedTime || crossingData.predictedCrossingTime || crossingData.crossingTime;
                lastCrossingAlert = `${selectedTrain.name} will cross ${crossingData.opposingTrain} near ${crossingData.crossingStation} at ${timeStr}`;
            } else {
                lastCrossingAlert = "";
            }
        }
    } catch (err) {
        console.error("Failed to fetch crossing data", err);
    }
}

async function checkAlerts() {
    if (!selectedTrain) return;
    const live = liveData.find(s => s.id === selectedTrain.id || s.id === selectedTrain.trainNumber);
    if (!live) return;

    const currentAlerts = [];

    // Crossing Prediction Alert
    if (lastCrossingAlert) {
        currentAlerts.push(lastCrossingAlert);
    }

    // Delay Warning 
    if (live.delayInfo && live.delayInfo.status === "Delayed") {
        currentAlerts.push(`Train delayed by ${live.delayInfo.delay}`);
    }

    // Station Arrival
    if (live.nextStationEta !== null && live.nextStationEta <= 5 && live.status !== "HALTED" && live.status !== "COMPLETED") {
        currentAlerts.push(`Arriving at ${live.nextStation} in ${live.nextStationEta} minutes`);
    } else if (live.status === "HALTED") {
        currentAlerts.push(`Train is currently halted at ${live.lastStation}`);
    }

    // Level Crossing Alert API
    if (live.nextStation) {
        try {
            const lcRes = await fetch(`${API_URL}/levelcrossing/${live.nextStation}`);
            if (lcRes.ok) {
                const lcData = await lcRes.json();
                if (lcData.station && lcData.status === "Closing Soon") {
                    currentAlerts.push(`Level crossing near ${lcData.station} will close soon at ${lcData.closingTime}`);
                }
            }
        } catch(e) { console.error("LC Error:", e); }
    }

    const alertBox = document.getElementById('alertBox');
    const alertList = document.getElementById('alertList');

    if (currentAlerts.length > 0) {
        alertBox.style.display = 'block';
        alertList.innerHTML = currentAlerts.map(a => `<li style="margin-bottom: 5px;">⚠️ ${a}</li>`).join('');
    } else {
        alertBox.style.display = 'none';
        alertList.innerHTML = '';
    }
}

// Route Progress Visualization
function renderTimeline() {
    if (!selectedTrain) return;

    const live = liveData.find(s => s.id === selectedTrain.id);
    const delay = live && live.delayInfo && live.delayInfo.status === 'Delayed' ? parseInt(live.delayInfo.delay) : (live ? live.delayMinutes : 0);
    const currentKm = live ? live.currentKm : 0;

    document.getElementById('liveStatusLabel').textContent = delay > 0 ? `${delay} min delay` : "On Time";
    document.getElementById('liveStatusLabel').style.color = delay > 0 ? "var(--error)" : "var(--success)";

    const route = selectedTrain.schedule || selectedTrain.route || [];

    let timelineHTML = "";

    for (let i = 0; i < route.length; i++) {
        const st = route[i];
        let statusClass = "";
        const km = st.distance !== undefined ? st.distance : st.km;
        const stationCode = st.station || st.stationCode;
        if (currentKm >= km) statusClass = "crossed";
        if (live && live.lastStation === stationCode) statusClass = "active";

        const arrival = st.arrival || st.scheduledArr;
        const departure = st.departure || st.scheduledDep;

        timelineHTML += `
            <div class="station-item ${statusClass}">
                <div class="dot"></div>
                <div class="info">
                    <h4>${stationCode}</h4>
                    <p>${km} km</p>
                </div>
                <div class="time">
                    <div class="scheduled">${arrival === 'START' ? departure : (arrival === 'END' ? arrival : arrival)}</div>
                    ${statusClass === 'crossed' ? '<div class="actual">Departed</div>' : ''}
                </div>
            </div>
        `;

        // Check if train is between this station and the next
        if (live && live.status === 'RUNNING' && live.lastStation === stationCode && i < route.length - 1) {
            const nextSt = route[i + 1];
            const nextKm = nextSt.distance !== undefined ? nextSt.distance : nextSt.km;
            const nextStationCode = nextSt.station || nextSt.stationCode;
            
            if (live.nextStation === nextStationCode) {
                const progressDec = (currentKm - km) / (nextKm - km);
                const progressPct = Math.max(0, Math.min(100, Math.round(progressDec * 100)));
                
                timelineHTML += `
                    <div class="train-progress-visual" style="margin: 15px 0 15px 30px; font-size: 13px; color: #888; border-left: 2px dashed #444; padding-left: 15px;">
                        <span style="display:inline-block; font-size:16px; margin-right:8px; transform: translateX(${progressPct}px);">🚂</span>
                        Train is ${progressPct}% between ${stationCode} and ${nextStationCode}
                    </div>
                `;
            }
        }
    }

    timeline.innerHTML = timelineHTML;
}

