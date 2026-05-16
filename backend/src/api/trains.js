const express = require('express');
const router = express.Router();
const Train = require('../models/Train');
const Station = require('../models/Station');
const { findBestCrossing } = require('../engine/prediction');
const { getLiveState } = require('../engine/simulation');

// 1. TRAIN SEARCH
// GET /api/trains/search?source=TPJ&destination=TJ or /api/trains/search?number=16843
router.get('/search', async (req, res) => {
    const { from, to, source, destination, number } = req.query;
    
    // Normalize parameters
    const start = (source || from)?.toUpperCase();
    const end = (destination || to)?.toUpperCase();
    const trainNum = number;

    try {
        if (trainNum) {
            // Search by number or name
            const trains = await Train.find({
                $or: [
                    { trainNumber: trainNum },
                    { name: { $regex: trainNum, $options: 'i' } }
                ]
            });
            // Frontend expects { forward: [], backward: [] }
            // For a single train search, we'll just put it in forward
            return res.json({ forward: trains, backward: [] });
        }

        if (!start || !end) {
            return res.status(400).json({ message: 'From/To or Source/Destination parameters are required' });
        }

        // Find trains passing through BOTH stations
        // We need both directions: source -> destination AND destination -> source
        const allTrains = await Train.find({
            'schedule.station': { $all: [start, end] }
        });

        // 1. Forward trains (start -> end)
        const forward = allTrains.filter(train => {
            const sIdx = train.schedule.findIndex(s => s.station === start);
            const dIdx = train.schedule.findIndex(s => s.station === end);
            return sIdx !== -1 && dIdx !== -1 && sIdx < dIdx;
        });

        // 2. Backward trains (end -> start)
        const backward = allTrains.filter(train => {
            const sIdx = train.schedule.findIndex(s => s.station === end);
            const dIdx = train.schedule.findIndex(s => s.station === start);
            return sIdx !== -1 && dIdx !== -1 && sIdx < dIdx;
        });

        res.json({ forward, backward });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// 2. GET TRAIN DETAIL
// GET /api/train/:trainId
router.get('/train/:trainId', async (req, res) => {
    try {
        const train = await Train.findOne({ trainNumber: req.params.trainId });
        if (!train) return res.status(404).json({ message: 'Train not found' });

        const live = getLiveState().find(l => l.id === req.params.trainId);
        res.json({ ...train.toObject(), live });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// 3. GET CROSSINGS
// GET /api/crossings/:trainId
router.get('/crossings/:trainId', async (req, res) => {
    try {
        const liveState = getLiveState();
        const allTrains = await Train.find({});
        
        // We can use the existing prediction engine or implement the specific logic
        // For now let's use the findBestCrossing from prediction engine or similar
        const crossing = await findBestCrossing(req.params.trainId, liveState, allTrains);
        
        if (!crossing) return res.json([]);
        
        // Return as an array since user example shows "crosses" plural potential
        res.json([crossing]);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
