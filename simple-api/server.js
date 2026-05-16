// ============================================
//  TRACK MY TRAIN - Backend Server
//  Built with: Express.js + Axios
// ============================================

const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
const PORT = 4000;

// -------------------------------------------
// STEP 1: Enable CORS
// This allows the frontend (running on a
// different port) to call this backend API
// -------------------------------------------
app.use(cors());

// Parse JSON request bodies
app.use(express.json());

// -------------------------------------------
// STEP 2: Configuration
// Replace these with real values when you
// get access to an actual train API
// -------------------------------------------
const EXTERNAL_API_URL = 'https://api.example.com/trains'; // <-- Replace with real API URL
const API_KEY = 'YOUR_API_KEY';                             // <-- Replace with real API key

// -------------------------------------------
// STEP 3: Sample train data (fallback)
// Since we don't have a real external API,
// this acts as our mock database so you can
// test the full flow end-to-end
// -------------------------------------------
const sampleTrains = {
    '12636': {
        trainNumber: '12636',
        trainName: 'Vaigai Superfast Express',
        source: 'Trichy Junction (TPJ)',
        destination: 'Chennai Egmore (MS)',
        currentLocation: 'Near Villupuram',
        lastStation: 'Ariyalur (ALU)',
        nextStation: 'Villupuram (VM)',
        eta: '25 mins',
        speed: '92 km/h',
        delayStatus: 'On Time',
        delayMinutes: 0,
        status: 'RUNNING',
        schedule: [
            { station: 'TPJ', name: 'Trichy Junction', arrival: '14:00', departure: '14:05', distance: 0 },
            { station: 'ALU', name: 'Ariyalur', arrival: '15:15', departure: '15:17', distance: 70 },
            { station: 'VM', name: 'Villupuram', arrival: '16:40', departure: '16:45', distance: 180 },
            { station: 'MS', name: 'Chennai Egmore', arrival: '19:30', departure: 'END', distance: 340 },
        ]
    },
    '12606': {
        trainNumber: '12606',
        trainName: 'Pallavan Superfast Express',
        source: 'Trichy Junction (TPJ)',
        destination: 'Chennai Egmore (MS)',
        currentLocation: 'Departed from Trichy',
        lastStation: 'Trichy Junction (TPJ)',
        nextStation: 'Ariyalur (ALU)',
        eta: '55 mins',
        speed: '78 km/h',
        delayStatus: 'On Time',
        delayMinutes: 0,
        status: 'RUNNING',
        schedule: [
            { station: 'TPJ', name: 'Trichy Junction', arrival: '06:30', departure: '06:35', distance: 0 },
            { station: 'ALU', name: 'Ariyalur', arrival: '07:35', departure: '07:36', distance: 70 },
            { station: 'VM', name: 'Villupuram', arrival: '09:00', departure: '09:05', distance: 180 },
            { station: 'MS', name: 'Chennai Egmore', arrival: '12:15', departure: 'END', distance: 340 },
        ]
    },
    '16836': {
        trainNumber: '16836',
        trainName: 'Chennai - Trichy Express',
        source: 'Chennai Egmore (MS)',
        destination: 'Trichy Junction (TPJ)',
        currentLocation: 'Near Villupuram',
        lastStation: 'Chennai Egmore (MS)',
        nextStation: 'Villupuram (VM)',
        eta: '40 mins',
        speed: '85 km/h',
        delayStatus: 'Delayed',
        delayMinutes: 12,
        status: 'RUNNING',
        schedule: [
            { station: 'MS', name: 'Chennai Egmore', arrival: '08:00', departure: '08:15', distance: 0 },
            { station: 'VM', name: 'Villupuram', arrival: '10:45', departure: '10:50', distance: 160 },
            { station: 'ALU', name: 'Ariyalur', arrival: '12:05', departure: '12:07', distance: 270 },
            { station: 'TPJ', name: 'Trichy Junction', arrival: '13:30', departure: 'END', distance: 340 },
        ]
    },
    '12654': {
        trainNumber: '12654',
        trainName: 'Rock Fort Superfast Express',
        source: 'Trichy Junction (TPJ)',
        destination: 'Chennai Egmore (MS)',
        currentLocation: 'At Ariyalur Station',
        lastStation: 'Ariyalur (ALU)',
        nextStation: 'Villupuram (VM)',
        eta: '1 hr 20 mins',
        speed: '0 km/h',
        delayStatus: 'On Time',
        delayMinutes: 0,
        status: 'HALTED',
        schedule: [
            { station: 'TPJ', name: 'Trichy Junction', arrival: '20:30', departure: '20:35', distance: 0 },
            { station: 'ALU', name: 'Ariyalur', arrival: '21:45', departure: '21:47', distance: 70 },
            { station: 'VM', name: 'Villupuram', arrival: '23:10', departure: '23:15', distance: 180 },
            { station: 'MS', name: 'Chennai Egmore', arrival: '02:30', departure: 'END', distance: 340 },
        ]
    },
    '16233': {
        trainNumber: '16233',
        trainName: 'Myladuthurai - Trichy Express',
        source: 'Mayiladuthurai (MV)',
        destination: 'Trichy Junction (TPJ)',
        currentLocation: 'Near Thanjavur',
        lastStation: 'Kumbakonam (KMU)',
        nextStation: 'Thanjavur (TJ)',
        eta: '30 mins',
        speed: '65 km/h',
        delayStatus: 'Delayed',
        delayMinutes: 8,
        status: 'RUNNING',
        schedule: [
            { station: 'MV', name: 'Mayiladuthurai', arrival: '08:00', departure: '08:05', distance: 0 },
            { station: 'KMU', name: 'Kumbakonam', arrival: '08:35', departure: '08:37', distance: 30 },
            { station: 'TJ', name: 'Thanjavur', arrival: '09:20', departure: '09:25', distance: 70 },
            { station: 'TPJ', name: 'Trichy Junction', arrival: '10:30', departure: 'END', distance: 120 },
        ]
    }
};

// -------------------------------------------
// STEP 4: API Endpoint
// GET /api/train/:trainNumber
//
// First tries the external API.
// If that fails, falls back to sample data.
// -------------------------------------------
app.get('/api/train/:trainNumber', async (req, res) => {
    const { trainNumber } = req.params;

    try {
        // ---- Attempt to call external API ----
        const response = await axios.get(`${EXTERNAL_API_URL}/${trainNumber}`, {
            headers: {
                'Authorization': `Bearer ${API_KEY}`,
                'Content-Type': 'application/json'
            },
            timeout: 5000 // 5 second timeout
        });

        // If external API works, format and return its data
        const apiData = response.data;
        return res.json({
            success: true,
            source: 'external_api',
            train: {
                trainNumber: apiData.train_number || trainNumber,
                trainName: apiData.train_name || 'Unknown',
                currentLocation: apiData.current_location || 'Unknown',
                lastStation: apiData.last_station || 'Unknown',
                nextStation: apiData.next_station || 'Unknown',
                eta: apiData.eta || 'N/A',
                speed: apiData.speed || 'N/A',
                delayStatus: apiData.delay_status || 'Unknown',
                delayMinutes: apiData.delay_minutes || 0,
                status: apiData.status || 'Unknown',
                schedule: apiData.schedule || []
            }
        });

    } catch (apiError) {
        // ---- External API failed, use sample data ----
        console.log(`External API unavailable, using sample data for train ${trainNumber}`);

        const train = sampleTrains[trainNumber];

        if (!train) {
            return res.status(404).json({
                success: false,
                error: `Train ${trainNumber} not found. Try: 12636, 12606, 16836, 12654, or 16233`
            });
        }

        return res.json({
            success: true,
            source: 'sample_data',
            train: train
        });
    }
});

// -------------------------------------------
// STEP 5: Route Search endpoint
// GET /api/trains?from=TPJ&to=MS
//
// Finds all trains whose schedule passes
// through BOTH stations, with "from" appearing
// BEFORE "to" in the schedule order.
// -------------------------------------------
app.get('/api/trains', (req, res) => {
    const { from, to } = req.query;

    // Validate: both from and to are required
    if (!from || !to) {
        return res.status(400).json({
            success: false,
            error: 'Both "from" and "to" query parameters are required. Example: /api/trains?from=TPJ&to=MS'
        });
    }

    const fromUpper = from.toUpperCase();
    const toUpper = to.toUpperCase();

    // Loop through all trains and find matches
    const allTrains = Object.values(sampleTrains);
    const matchingTrains = [];

    allTrains.forEach(train => {
        // Find the position of FROM and TO in this train's schedule
        const fromIndex = train.schedule.findIndex(s => s.station === fromUpper);
        const toIndex = train.schedule.findIndex(s => s.station === toUpper);

        // Both stations must exist, and FROM must come before TO
        if (fromIndex !== -1 && toIndex !== -1 && fromIndex < toIndex) {
            const fromStop = train.schedule[fromIndex];
            const toStop = train.schedule[toIndex];

            matchingTrains.push({
                trainNumber: train.trainNumber,
                trainName: train.trainName,
                source: train.source,
                destination: train.destination,
                departureTime: fromStop.departure,  // Departure from the FROM station
                arrivalTime: toStop.arrival,         // Arrival at the TO station
                fromStation: fromStop.station + ' - ' + fromStop.name,
                toStation: toStop.station + ' - ' + toStop.name,
                totalDistance: toStop.distance - fromStop.distance,
                status: train.status
            });
        }
    });

    // Return results
    res.json({
        success: true,
        from: fromUpper,
        to: toUpper,
        count: matchingTrains.length,
        trains: matchingTrains
    });
});

// -------------------------------------------
// STEP 6: Health check endpoint
// GET /api/health
// -------------------------------------------
app.get('/api/health', (req, res) => {
    res.json({
        status: 'Server is running',
        timestamp: new Date().toISOString(),
        availableTrains: Object.keys(sampleTrains)
    });
});

// -------------------------------------------
// STEP 7: Start the server
// -------------------------------------------
app.listen(PORT, () => {
    console.log('============================================');
    console.log('  TRACK MY TRAIN - Backend Server');
    console.log(`  Running on: http://localhost:${PORT}`);
    console.log('============================================');
    console.log('');
    console.log('Available endpoints:');
    console.log(`  GET http://localhost:${PORT}/api/health`);
    console.log(`  GET http://localhost:${PORT}/api/trains?from=TPJ&to=MS   (Route search)`);
    console.log(`  GET http://localhost:${PORT}/api/train/12636             (Live tracking)`);
    console.log('');
    console.log('Sample train numbers: 12636, 12606, 16836, 12654, 16233');
    console.log('');
});
