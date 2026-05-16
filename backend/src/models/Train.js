const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
    station: { type: String, required: true },
    arrival: { type: String, required: true }, // HH:mm
    departure: { type: String, required: true }, // HH:mm
    distance: { type: Number, required: true }, // KM from source
});

const trainSchema = new mongoose.Schema({
    trainNumber: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    source: { type: String, required: true },
    destination: { type: String, required: true },
    runsOn: [{ type: String }],
    schedule: [scheduleSchema],
    historicalPunctuality: { type: Number, default: 100 },
    type: { type: String, enum: ['Express', 'Passenger', 'Superfast'], default: 'Express' }
});

module.exports = mongoose.model('Train', trainSchema);
