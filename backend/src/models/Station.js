const mongoose = require('mongoose');

const stationSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    isSingleLine: { type: Boolean, default: false },
    location: {
        lat: { type: Number },
        lng: { type: Number }
    },
    facilities: [{ type: String }]
});

module.exports = mongoose.model('Station', stationSchema);
