const mongoose = require('mongoose');
const Train = require('./models/Train');
const Station = require('./models/Station');
const LevelCrossing = require('./models/LevelCrossing');
require('dotenv').config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/track-my-train';

const seedData = async () => {
    try {
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB for seeding...');

        // Clear existing data
        await Train.deleteMany({});
        await Station.deleteMany({});
        await LevelCrossing.deleteMany({});

        // Seed Stations
        const stations = [
            { code: 'TPJ', name: 'Trichy Junction', isSingleLine: false },
            { code: 'ALU', name: 'Ariyalur', isSingleLine: false },
            { code: 'SRU', name: 'Sendurai', isSingleLine: false },
            { code: 'VM', name: 'Villupuram Junction', isSingleLine: false },
            { code: 'MS', name: 'Chennai Egmore', isSingleLine: false },
            { code: 'TJ', name: 'Thanjavur Junction', isSingleLine: true },
            { code: 'BAL', name: 'Budalur', isSingleLine: true },
            { code: 'KRR', name: 'Karur Junction', isSingleLine: false },
            { code: 'VRI', name: 'Vriddhachalam Junction', isSingleLine: false },
            { code: 'KMU', name: 'Kumbakonam', isSingleLine: true },
            { code: 'MV', name: 'Mayiladuthurai Junction', isSingleLine: false },
        ];
        await Station.insertMany(stations);
        console.log('Stations seeded');

        // Seed Trains
        const trains = [
            {
                trainNumber: '12636',
                name: 'Vaigai Superfast Express',
                source: 'TPJ',
                destination: 'MS',
                type: 'Superfast',
                schedule: [
                    { station: 'TPJ', arrival: '14:00', departure: '14:05', distance: 0 },
                    { station: 'ALU', arrival: '15:15', departure: '15:17', distance: 70 },
                    { station: 'VM', arrival: '16:40', departure: '16:45', distance: 180 },
                    { station: 'MS', arrival: '19:30', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 98
            },
            {
                trainNumber: '12606',
                name: 'Pallavan Superfast Express',
                source: 'TPJ',
                destination: 'MS',
                type: 'Superfast',
                schedule: [
                    { station: 'TPJ', arrival: '06:30', departure: '06:35', distance: 0 },
                    { station: 'ALU', arrival: '07:35', departure: '07:36', distance: 70 },
                    { station: 'VM', arrival: '09:00', departure: '09:05', distance: 180 },
                    { station: 'MS', arrival: '12:15', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 97
            },
            {
                trainNumber: '16128',
                name: 'Guruvayur - Chennai Express',
                source: 'TPJ',
                destination: 'MS',
                type: 'Express',
                schedule: [
                    { station: 'TPJ', arrival: '15:40', departure: '15:50', distance: 0 },
                    { station: 'SRU', arrival: '17:10', departure: '17:11', distance: 90 },
                    { station: 'VM', arrival: '18:15', departure: '18:20', distance: 180 },
                    { station: 'MS', arrival: '21:00', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 90
            },
            {
                trainNumber: '12654',
                name: 'Rock Fort Superfast Express',
                source: 'TPJ',
                destination: 'MS',
                type: 'Superfast',
                schedule: [
                    { station: 'TPJ', arrival: '20:30', departure: '20:35', distance: 0 },
                    { station: 'ALU', arrival: '21:45', departure: '21:47', distance: 70 },
                    { station: 'VRI', arrival: '22:40', departure: '22:42', distance: 150 },
                    { station: 'VM', arrival: '23:10', departure: '23:15', distance: 180 },
                    { station: 'MS', arrival: '02:30', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 96
            },
            {
                trainNumber: '16854',
                name: 'Trichy - Chennai Passenger',
                source: 'TPJ',
                destination: 'MS',
                type: 'Passenger',
                schedule: [
                    { station: 'TPJ', arrival: '05:00', departure: '05:10', distance: 0 },
                    { station: 'ALU', arrival: '06:30', departure: '06:35', distance: 70 },
                    { station: 'SRU', arrival: '07:20', departure: '07:25', distance: 90 },
                    { station: 'VRI', arrival: '08:40', departure: '08:45', distance: 150 },
                    { station: 'VM', arrival: '09:30', departure: '09:40', distance: 180 },
                    { station: 'MS', arrival: '13:45', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 85
            },
            {
                trainNumber: '16836',
                name: 'Chennai - Trichy Express',
                source: 'MS',
                destination: 'TPJ',
                type: 'Express',
                schedule: [
                    { station: 'MS', arrival: '08:00', departure: '08:15', distance: 0 },
                    { station: 'VM', arrival: '10:45', departure: '10:50', distance: 160 },
                    { station: 'ALU', arrival: '12:05', departure: '12:07', distance: 270 },
                    { station: 'TPJ', arrival: '13:30', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 92
            },
            {
                trainNumber: '12635',
                name: 'Vaigai Superfast Express',
                source: 'MS',
                destination: 'TPJ',
                type: 'Superfast',
                schedule: [
                    { station: 'MS', arrival: '12:00', departure: '12:10', distance: 0 },
                    { station: 'VM', arrival: '14:30', departure: '14:35', distance: 160 },
                    { station: 'ALU', arrival: '16:00', departure: '16:02', distance: 270 },
                    { station: 'TPJ', arrival: '17:15', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 97
            },
            {
                trainNumber: '12605',
                name: 'Pallavan Superfast Express',
                source: 'MS',
                destination: 'TPJ',
                type: 'Superfast',
                schedule: [
                    { station: 'MS', arrival: '15:30', departure: '15:40', distance: 0 },
                    { station: 'VM', arrival: '18:00', departure: '18:05', distance: 160 },
                    { station: 'ALU', arrival: '19:25', departure: '19:27', distance: 270 },
                    { station: 'TPJ', arrival: '20:45', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 96
            },
            {
                trainNumber: '12653',
                name: 'Rock Fort Superfast Express',
                source: 'MS',
                destination: 'TPJ',
                type: 'Superfast',
                schedule: [
                    { station: 'MS', arrival: '21:30', departure: '21:40', distance: 0 },
                    { station: 'VM', arrival: '23:50', departure: '23:55', distance: 160 },
                    { station: 'VRI', arrival: '00:20', departure: '00:22', distance: 190 },
                    { station: 'ALU', arrival: '01:15', departure: '01:17', distance: 270 },
                    { station: 'TPJ', arrival: '02:30', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 94
            },
            {
                trainNumber: '16855',
                name: 'Chennai - Trichy Passenger',
                source: 'MS',
                destination: 'TPJ',
                type: 'Passenger',
                schedule: [
                    { station: 'MS', arrival: '06:00', departure: '06:10', distance: 0 },
                    { station: 'VM', arrival: '09:30', departure: '09:40', distance: 160 },
                    { station: 'SRU', arrival: '11:00', departure: '11:05', distance: 250 },
                    { station: 'ALU', arrival: '12:10', departure: '12:15', distance: 270 },
                    { station: 'TPJ', arrival: '13:50', departure: 'END', distance: 340 },
                ],
                historicalPunctuality: 83
            },
            {
                trainNumber: '16233',
                name: 'Myladuthurai - Trichy Express',
                source: 'MV',
                destination: 'TPJ',
                type: 'Express',
                schedule: [
                    { station: 'MV', arrival: '08:00', departure: '08:05', distance: 0 },
                    { station: 'KMU', arrival: '08:35', departure: '08:37', distance: 30 },
                    { station: 'TJ', arrival: '09:20', departure: '09:25', distance: 70 },
                    { station: 'BAL', arrival: '09:45', departure: '09:46', distance: 85 },
                    { station: 'TPJ', arrival: '10:30', departure: 'END', distance: 120 },
                ],
                historicalPunctuality: 95
            },
            {
                trainNumber: '16234',
                name: 'Trichy - Myladuthurai Express',
                source: 'TPJ',
                destination: 'MV',
                type: 'Express',
                schedule: [
                    { station: 'TPJ', arrival: '10:50', departure: '10:55', distance: 0 },
                    { station: 'BAL', arrival: '11:25', departure: '11:26', distance: 35 },
                    { station: 'TJ', arrival: '11:50', departure: '11:55', distance: 50 },
                    { station: 'KMU', arrival: '12:30', departure: '12:32', distance: 90 },
                    { station: 'MV', arrival: '13:15', departure: 'END', distance: 120 },
                ],
                historicalPunctuality: 94
            }
        ];
        await Train.insertMany(trains);
        console.log('Trains seeded');

        // Seed Level Crossings
        const lcs = [
            { lcId: 'LC_VM_1', name: 'Villupuram Outer Gate', nearStation: 'VM', kmMarker: 178 },
            { lcId: 'LC_ALU_1', name: 'Ariyalur Gate', nearStation: 'ALU', kmMarker: 68 },
            { lcId: 'LC_BAL_1', name: 'Budalur LC Gate', nearStation: 'BAL', kmMarker: 34 },
        ];
        await LevelCrossing.insertMany(lcs);
        console.log('Level Crossings seeded');


        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

seedData();
