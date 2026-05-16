const express = require('express');
const router = express.Router();
const Train = require('../models/Train');
const LevelCrossing = require('../models/LevelCrossing');
const { getLiveState } = require('../engine/simulation');
const { predictCrossing, explainDelay, estimateCrowd, findBestCrossing } = require('../engine/prediction');

router.get('/crossing', async (req, res) => {
    const { t1, t2 } = req.query;
    try {
        const live = getLiveState();
        const allTrains = await Train.find({});

        if (t2) {
            const trainsStatic = allTrains.filter(t => [t1, t2].includes(t.trainNumber));
            const prediction = await predictCrossing(t1, t2, live, trainsStatic);
            res.json(prediction);
        } else {
            const prediction = await findBestCrossing(t1, live, allTrains);
            res.json(prediction);
        }
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

router.get('/intelligence/:trainNumber', async (req, res) => {
    try {
        const live = getLiveState().find(l => l.id === req.params.trainNumber);
        if (!live) return res.status(404).json({ message: 'Train live state not found' });

        const train = await Train.findOne({ trainNumber: req.params.trainNumber });
        const lcs = await LevelCrossing.find({ nearStation: live.lastStation });

        // Simple gate prediction logic
        const gatePredictions = lcs.map(lc => {
            const dist = Math.abs(lc.kmMarker - live.currentKm);
            const closesIn = Math.max(0, Math.round((dist / (live.currentSpeed || 60)) * 60 - 2));
            return {
                name: lc.name,
                closesIn,
                distanceKm: dist.toFixed(2)
            };
        });

        res.json({
            delayExplanation: explainDelay(live),
            crowdEstimation: estimateCrowd(train, live.lastStation),
            confidence: live.status === 'COMPLETED' ? 100 : (80 + Math.random() * 20).toFixed(0),
            next30MinPrediction: "Expected to reach next station on time.",
            gates: gatePredictions
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
