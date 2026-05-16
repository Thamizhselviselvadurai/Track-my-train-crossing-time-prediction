const express = require('express');
const router = express.Router();
const Train = require('../models/Train');
const { getLiveState } = require('../engine/simulation');
const { findBestCrossing } = require('../engine/prediction');

router.get('/:trainId', async (req, res) => {
    try {
        const trainId = req.params.trainId;
        const live = getLiveState();
        const allTrains = await Train.find({});

        const prediction = await findBestCrossing(trainId, live, allTrains);
        const t1Static = allTrains.find(t => t.trainNumber === trainId);

        if (!t1Static) {
            return res.status(404).json({ message: "Train not found." });
        }

        if (!prediction || prediction.status === "ALREADY_CROSSED") {
            return res.json({ message: "No upcoming crossings found." });
        }

        const exactDate = new Date();
        const formatTime = (date) => {
            return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
        };
        const scheduledCrossTime = new Date(exactDate.getTime() + (prediction.timeToCrossMins * 60000));

        res.json({
            trainA: t1Static.name,
            trainB: prediction.opposingTrain,
            crossingStation: prediction.crossingStation,
            predictedCrossingTime: prediction.expectedBetween || formatTime(scheduledCrossTime),
            expectedBetween: prediction.expectedBetween, // Also including this just in case
            confidence: prediction.confidence
        });

    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
