const mongoose = require('mongoose');

const crowdReportSchema = new mongoose.Schema({
    trainNumber: { type: String, required: true },
    compartmentType: { type: String, enum: ['General', 'Sleeper', 'AC'], required: true },
    crowdLevel: { type: String, enum: ['Low', 'Medium', 'High'], required: true },
    reportedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('CrowdReport', crowdReportSchema);
