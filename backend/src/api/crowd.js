const express = require('express');
const router = express.Router();
const CrowdReport = require('../models/CrowdReport');

// Submit a crowd report
router.post('/report', async (req, res) => {
    try {
        const { trainNumber, compartmentType, crowdLevel } = req.body;
        const report = new CrowdReport({
            trainNumber,
            compartmentType,
            crowdLevel
        });
        await report.save();
        res.status(201).json({ message: 'Report submitted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get crowd status for a train
router.get('/status/:trainNumber', async (req, res) => {
    try {
        const { trainNumber } = req.params;
        const reports = await CrowdReport.find({
            trainNumber,
            reportedAt: { $gt: new Date(Date.now() - 2 * 60 * 60 * 1000) } // Last 2 hours
        });

        const status = {
            General: { Low: 0, Medium: 0, High: 0, total: 0 },
            Sleeper: { Low: 0, Medium: 0, High: 0, total: 0 },
            AC: { Low: 0, Medium: 0, High: 0, total: 0 }
        };

        reports.forEach(r => {
            status[r.compartmentType][r.crowdLevel]++;
            status[r.compartmentType].total++;
        });

        // Calculate average or dominant level
        const finalStatus = {};
        ['General', 'Sleeper', 'AC'].forEach(type => {
            const s = status[type];
            if (s.total < 3) {
                finalStatus[type] = 'Unknown (Need more reports)';
            } else {
                // Dominant logic
                if (s.High > s.Medium && s.High > s.Low) finalStatus[type] = 'High';
                else if (s.Medium >= s.Low) finalStatus[type] = 'Medium';
                else finalStatus[type] = 'Low';
            }
        });

        res.json({ trainNumber, status: finalStatus, reportCount: reports.length });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
