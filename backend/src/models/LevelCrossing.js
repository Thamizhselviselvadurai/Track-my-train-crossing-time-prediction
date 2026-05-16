const mongoose = require('mongoose');

const lcSchema = new mongoose.Schema({
    lcId: { type: String, required: true, unique: true },
    name: { type: String },
    nearStation: { type: String, required: true },
    kmMarker: { type: Number, required: true },
    status: { type: String, enum: ['Open', 'Closed', 'About to Close'], default: 'Open' },
    lastUpdated: { type: Date, default: Date.now },
    updatedBy: { type: String, default: 'System' }
});

module.exports = mongoose.model('LevelCrossing', lcSchema);
