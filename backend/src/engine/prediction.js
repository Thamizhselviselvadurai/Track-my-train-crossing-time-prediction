const Train = require('../models/Train');
const Station = require('../models/Station');
const LevelCrossing = require('../models/LevelCrossing');

/**
 * Calculates arrival time confidence score based on various factors
 */
function calculateConfidence(train, currentState, weather = 'Clear') {
    let score = train.historicalPunctuality || 90;

    // Factor 1: Current Delay
    if (currentState.delayMinutes > 30) score -= 10;
    if (currentState.delayMinutes > 60) score -= 20;

    // Factor 2: Weather
    if (weather === 'Rainy') score -= 15;
    if (weather === 'Foggy') score -= 30;

    // Factor 3: Time of day (Night/Peak hours)
    const hour = new Date().getHours();
    if (hour >= 8 && hour <= 11) score -= 5; // Morning rush
    if (hour >= 17 && hour <= 20) score -= 5; // Evening rush

    return Math.max(0, Math.min(100, score));
}

/**
 * Explains delay in human-readable language
 */
function explainDelay(currentState) {
    if (currentState.delayMinutes === 0) return "Train is running on time. No issues reported.";
    if (currentState.delayMinutes < 15) return "Minor signal wait or slow approach. Expect minimal impact.";
    if (currentState.delayMinutes < 45) return "Operational delay. Possible crossing wait or platform unavailability.";
    return "Significant operational delay. Potential line maintenance or major crossing conflict ahead.";
}

/**
 * Basic crowd estimation logic
 */
function estimateCrowd(train, stationCode) {
    const hour = new Date().getHours();
    const isWeekend = [0, 6].includes(new Date().getDay());

    if (isWeekend) {
        if (hour >= 10 && hour <= 20) return "High";
        return "Medium";
    }

    if ((hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 19)) return "High";
    if (hour >= 11 && hour <= 16) return "Medium";
    return "Low";
}

/**
 * Predicts crossing of two trains and finds the crossing station/location
 */

function calculateCrossingTime(distanceBetween, speedA, speedB) {
    if (speedA + speedB === 0) return 0;
    const timeToCrossHrs = distanceBetween / (speedA + speedB);
    return Math.round(timeToCrossHrs * 60); // In minutes
}

async function predictCrossing(train1Id, train2Id, liveState, trainsStatic) {
    const t1State = liveState.find(s => s.id === train1Id);
    const t2State = liveState.find(s => s.id === train2Id);
    const t1Static = trainsStatic.find(t => t.trainNumber === train1Id);
    const t2Static = trainsStatic.find(t => t.trainNumber === train2Id);

    if (!t1State || !t2State || !t1Static || !t2Static) return null;

    // To compare, we need a common route reference if they are sharing the same track.
    // For this simulation/demo, we assume they are on the same line segment.
    // T1: Source -> Destination (Increasing KM)
    // T2: Destination -> Source (Decreasing KM relative to T1's direction, OR its own source)

    // Let's normalize everything to T1's route markers.
    // We need to find where T2 is on T1's route.

    const pos1 = t1State.currentKm;

    // T2 is at t2State.currentKm from its own source.
    // T2's source (usually T1's destination or a station further ahead)
    // For simplicity in this logic, we assume they are on the exact same linear path.
    const routeLength = t1Static.schedule[t1Static.schedule.length - 1].distance;

    // If T2 is moving in opposite direction on same track:
    // T2's position on T1's scale = routeLength - t2State.currentKm
    const globalPos2 = routeLength - t2State.currentKm;

    const v1 = t1State.currentSpeed || 70;
    const v2 = t2State.currentSpeed || 70;

    const distanceBetween = globalPos2 - pos1;

    if (distanceBetween <= 0) {
        return { status: "ALREADY_CROSSED", trainSide: t2Static.name };
    }

    const relativeSpeed = v1 + v2;
    const timeToCrossMins = calculateCrossingTime(distanceBetween, v1, v2);
    const timeToCrossHrs = timeToCrossMins / 60;

    const crossingGlobalKm = pos1 + (v1 * timeToCrossHrs);

    // Find nearest station to crossingKm
    const stationsOnRoute = t1Static.schedule;
    let nearestStation = stationsOnRoute[0];
    let minDiff = Math.abs(stationsOnRoute[0].distance - crossingGlobalKm);

    stationsOnRoute.forEach(s => {
        const diff = Math.abs(s.distance - crossingGlobalKm);
        if (diff < minDiff) {
            minDiff = diff;
            nearestStation = s;
        }
    });

    const baseTime = new Date(Date.now() + timeToCrossMins * 60000);
    const minTime = new Date(baseTime.getTime() - 5 * 60000);
    const maxTime = new Date(baseTime.getTime() + 5 * 60000);
    const formatTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

    return {
        opposingTrain: t2Static.name,
        opposingTrainNumber: t2Static.trainNumber,
        timeToCrossMins: Math.round(timeToCrossMins),
        crossingKm: crossingGlobalKm.toFixed(2),
        crossingStation: nearestStation.station,
        expectedBetween: `${formatTime(minTime)} \u2013 ${formatTime(maxTime)}`,
        estimatedTime: formatTime(baseTime),
        confidence: calculateConfidence(t1Static, t1State)
    };
}

/**
 * Detects train crossings using schedule-based logic
 */
function calculateScheduleCrossing(trainA, trainB) {
    // Check if they are on the same route but opposite directions
    // For this demo, we assume they share the same mainline stations if their source/dest are flipped
    if (!(trainA.source === trainB.destination && trainA.destination === trainB.source)) {
        return null;
    }

    // Find overlapping segments
    const scheduleA = trainA.schedule;
    const scheduleB = trainB.schedule;

    for (let i = 0; i < scheduleA.length - 1; i++) {
        const segAStart = scheduleA[i];
        const segAEnd = scheduleA[i+1];

        // Find corresponding segment in B (which is reversed)
        // In B, the train goes from segAEnd.station to segAStart.station
        const segBStart = scheduleB.find(s => s.station === segAEnd.station);
        const segBEnd = scheduleB.find(s => s.station === segAStart.station);

        if (segBStart && segBEnd) {
            // Check if times overlap
            // Train A is in segment [segAStart.departure, segAEnd.arrival]
            // Train B is in segment [segBStart.departure, segBEnd.arrival]
            
            const aDep = segAStart.departure;
            const aArr = segAEnd.arrival;
            const bDep = segBStart.departure;
            const bArr = segBEnd.arrival;

            // Simple overlap check (assuming same day)
            if (aDep < bArr && bDep < aArr) {
                // They cross in this segment. 
                // Using formula: max(trainA.departureStationTime, trainB.departureStationTime)
                const crossingTime = aDep > bDep ? aDep : bDep;
                
                return {
                    trainA: trainA.trainNumber,
                    trainB: trainB.trainNumber,
                    opposingTrain: trainB.name,
                    opposingTrainNumber: trainB.trainNumber,
                    station: segAEnd.station, // Marking the "next" station as the crossing vicinity
                    crossingStation: segAEnd.station,
                    estimatedTime: crossingTime,
                    expectedBetween: `${aDep} - ${aArr}`,
                    confidence: 85
                };
            }
        }
    }
    return null;
}

/**
 * Finds the best (soonest) crossing candidate for a specific train
 */
async function findBestCrossing(trainId, liveState, allTrainsStatic) {
    const t1Static = allTrainsStatic.find(t => t.trainNumber === trainId);
    if (!t1Static) return null;

    const oncomingCandidates = allTrainsStatic.filter(t =>
        t.trainNumber !== trainId &&
        (t.source === t1Static.destination || t.destination === t1Static.source)
    );

    for (const t2 of oncomingCandidates) {
        const crossing = calculateScheduleCrossing(t1Static, t2);
        if (crossing) return crossing;
    }

    return null;
}

/**
 * Detects if a train is delayed based on its current vs scheduled speed
 */
function detectDelay(currentSpeed, scheduledSpeed) {
    // Determine significant difference (e.g., more than 15 km/h slower)
    if (currentSpeed < scheduledSpeed - 15) {
        const speedDiff = scheduledSpeed - currentSpeed;
        // Example delay formula: ~7 mins for 25km/h diff -> mult by roughly 0.28
        const delayMins = Math.max(1, Math.round(speedDiff * 0.28));
        return {
            status: "Delayed",
            delay: `${delayMins} minutes`
        };
    }
    return {
        status: "On Time",
        delay: "0 minutes"
    };
}

module.exports = {
    calculateConfidence,
    explainDelay,
    estimateCrowd,
    predictCrossing,
    findBestCrossing,
    calculateCrossingTime,
    detectDelay
};
