const express = require('express');
const router = express.Router();
const LevelCrossing = require('../models/LevelCrossing');
const { getLiveState } = require('../engine/simulation');

router.get('/:station', async (req, res) => {
    try {
        const stationCode = req.params.station.toUpperCase();
        // Assume station code might be passed directly or by lowercase
        const lcs = await LevelCrossing.find({ nearStation: stationCode });
        
        if (lcs.length === 0) {
            return res.json({ message: "No level crossing near this station" });
        }

        const lc = lcs[0];
        const live = getLiveState();
        
        // Find train approaching this station
        const incomingTrain = live.find(t => 
            t.nextStation === stationCode || 
            (t.lastStation === stationCode && t.status === "HALTED")
        );

        if (!incomingTrain) {
            return res.json({ message: "No incoming trains to this level crossing" });
        }

        const dist = Math.abs(lc.kmMarker - incomingTrain.currentKm);
        
        let speed = incomingTrain.currentSpeed || 90;
        if (speed === 0) speed = 90; // Default if halted

        const timeToReachMins = (dist / speed) * 60;
        
        const reachTimeDate = new Date(Date.now() + timeToReachMins * 60000);
        // Assuming the gate opens 5 minutes after crossing
        const openTimeDate = new Date(reachTimeDate.getTime() + 5 * 60000);

        const formatTime = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

        res.json({
            station: stationCode,
            train: incomingTrain.name,
            closingTime: formatTime(reachTimeDate),
            openingTime: formatTime(openTimeDate),
            status: timeToReachMins < 10 ? "Closing Soon" : "Open"
        });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
