const Train = require('../models/Train');
const { detectDelay } = require('./prediction');

let liveState = [];
let simInterval = null;

// Convert HH:mm to total minutes
function parseTime(timeStr) {
    if (!timeStr || timeStr === 'END' || timeStr === 'START') return null;
    const [hrs, mins] = timeStr.split(':').map(Number);
    return hrs * 60 + mins;
}

// Convert HH:mm to hours as float
function parseTimeHours(timeStr) {
    if (!timeStr || timeStr === 'END' || timeStr === 'START') return null;
    const [hrs, mins] = timeStr.split(':').map(Number);
    return hrs + mins / 60;
}

async function initializeSimulation() {
    const trains = await Train.find({});
    liveState = trains.map(train => ({
        id: train.trainNumber,
        name: train.name,
        currentKm: 0,
        currentSpeed: 0,
        lastStation: train.source,
        nextStation: train.schedule[1] ? train.schedule[1].station : train.destination,
        delayMinutes: 0,
        status: 'YET TO START',
        lastUpdate: Date.now(),
        schedule: train.schedule,
        route: train.schedule
    }));
}

function start(io) {
    initializeSimulation().then(() => {
        if (simInterval) clearInterval(simInterval);
        simInterval = setInterval(async () => {
            await updateTrains();
            io.emit('trainUpdate', liveState);
        }, 2000);
    });
}

function getSystemTimeHours() {
    const now = new Date();
    return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}

async function updateTrains() {
    const currentHours = getSystemTimeHours();

    liveState = liveState.map(state => {
        const schedule = state.schedule;
        if (!schedule || schedule.length < 2) return state;

        const firstDeparture = parseTimeHours(schedule[0].departure);
        const lastArrival = parseTimeHours(schedule[schedule.length - 1].arrival);

        // Handle cases where train has not started or already completed
        if (currentHours < firstDeparture) {
            return {
                ...state,
                status: 'NOT STARTED',
                currentKm: 0,
                currentSpeed: 0,
                lastStation: schedule[0].station,
                nextStation: schedule[1].station,
                nextStationEta: null,
                distToNext: schedule[1].distance,
                lastUpdate: Date.now()
            };
        }

        if (currentHours >= lastArrival) {
            return {
                ...state,
                status: 'COMPLETED',
                currentKm: schedule[schedule.length - 1].distance,
                currentSpeed: 0,
                lastStation: schedule[schedule.length - 1].station,
                nextStation: null,
                nextStationEta: null,
                distToNext: 0,
                lastUpdate: Date.now()
            };
        }

        // Find current segment
        let lastCrossed = schedule[0];
        let nextStation = schedule[1];
        let isHalted = false;
        let speed = 90; // Default speed
        let scheduledSpeed = 90;

        for (let i = 0; i < schedule.length - 1; i++) {
            const thisStation = schedule[i];
            const nextStat = schedule[i + 1];

            const arrTime = parseTimeHours(thisStation.arrival) || parseTimeHours(thisStation.departure);
            const depTime = parseTimeHours(thisStation.departure) || arrTime;
            const nextArrTime = parseTimeHours(nextStat.arrival);

            if (currentHours >= arrTime && currentHours < depTime) {
                // Halted at thisStation
                lastCrossed = thisStation;
                nextStation = nextStat;
                isHalted = true;
                break;
            } else if (currentHours >= depTime && currentHours < nextArrTime) {
                // Running between thisStation and nextStat
                lastCrossed = thisStation;
                nextStation = nextStat;
                isHalted = false;
                break;
            }
        }

        let currentKm = lastCrossed.distance;
        let distToNext = nextStation.distance - currentKm;

        if (isHalted) {
            speed = 0;
            distToNext = nextStation.distance - currentKm;
        } else {
            const depTime = parseTimeHours(lastCrossed.departure);
            const arrTime = parseTimeHours(nextStation.arrival);
            const timeDiff = arrTime - depTime; 
            const distDiff = nextStation.distance - lastCrossed.distance;

            scheduledSpeed = timeDiff > 0 ? distDiff / timeDiff : 90; // km/h
            speed = scheduledSpeed;
            // Let's emulate occasional slow down
            const delaySim = Math.sin(currentHours * 10) * 10;
            if(delaySim < -5 && state.id === '12636') { 
                speed = scheduledSpeed - 25; // force some delay
            }
            
            const elapsedTime = currentHours - depTime;

            currentKm = lastCrossed.distance + (elapsedTime * speed);
            currentKm = Math.min(currentKm, nextStation.distance); // Clamp distance
            distToNext = nextStation.distance - currentKm;
        }

        const remainingDistance = distToNext;
        let etaMinutes = 0;
        if (speed > 0) {
            etaMinutes = Math.round((remainingDistance / speed) * 60);
        } else if (isHalted) {
            const depTime = parseTimeHours(lastCrossed.departure);
            const timeToDep = depTime - currentHours;
            const seqDistance = nextStation.distance - lastCrossed.distance;
            
            const nextArrTime = parseTimeHours(nextStation.arrival);
            const expectedSpeed = (nextArrTime - depTime) > 0 ? seqDistance / (nextArrTime - depTime) : 90;
            
            etaMinutes = Math.round((timeToDep + (seqDistance / expectedSpeed)) * 60);
        }

        const delayInfo = isHalted ? { status: "On Time", delay: "0 minutes" } : detectDelay(speed, scheduledSpeed);

        return {
            ...state,
            status: isHalted ? 'HALTED' : delayInfo.status === "Delayed" ? 'DELAYED' : 'RUNNING',
            currentSpeed: Math.round(speed),
            scheduledSpeed: Math.round(scheduledSpeed),
            delayInfo: delayInfo,
            currentKm: currentKm,
            lastStation: lastCrossed.station,
            lastCrossedStation: lastCrossed.station,
            nextStation: nextStation.station,
            nextStationEta: etaMinutes,
            distToNext: remainingDistance.toFixed(1),
            lastUpdate: Date.now()
        };
    });
}

function getLiveState() {
    return liveState;
}

module.exports = { start, getLiveState, getSystemTimeHours };
